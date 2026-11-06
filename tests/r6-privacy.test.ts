import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";
import os from "node:os";
import { initialize, query, close } from "../lib/db";
import { hash } from "../lib/auth";
import { GET, POST } from "../app/api/[...path]/route";

let dir: string;
const tokenA = randomUUID(), tokenB = randomUUID(),
  tokenOwner = randomUUID(), tokenOrdersStaff = randomUUID();
before(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(),"gram-r6-privacy-"));
  process.env.DATA_DIR = dir;
  delete process.env.DATABASE_URL;
  Reflect.set(process.env,"NODE_ENV","test");
  await initialize();
  for (const [id,role,token] of [
    ["privacy-user-a","customer",tokenA],
    ["privacy-user-b","customer",tokenB],
    ["privacy-owner","owner",tokenOwner],
    ["privacy-orders-staff","orders",tokenOrdersStaff],
  ]) {
    await query("INSERT INTO users(id,email,name,password,role) VALUES($1,$2,$3,$4,$5)",
      [id,id+"@example.test",id,"synthetic-unusable",role]);
    await query("INSERT INTO sessions(token,user_id,expires_at) VALUES($1,$2,now()+interval '1 day')",
      [hash(token),id]);
  }
  for (const [id,owner,cost] of [
    ["GB-A-PRIVACY","privacy-user-a",7000],
    ["GB-B-PRIVACY","privacy-user-b",9000],
  ]) {
    await query(
      "INSERT INTO orders(id,token_hash,request_key,request_hash,user_id,customer,items,subtotal,shipping,total,cost,method) VALUES($1,'not-public',$2,$3,$4,$5,$6,12000,1000,13000,$7,'home')",
      [id,id+"-key",id+"-hash",owner,
        JSON.stringify({name:owner,phone:"01700000000",address:"Private fixture road"}),
        JSON.stringify([{id:"fixture",quantity:1}]),cost],
    );
  }
});
after(async () => {
  await close();
  await rm(dir,{recursive:true,force:true});
  delete process.env.DATA_DIR;
});
async function get(route:string,token?:string) {
  return GET(new Request("http://localhost/api/"+route,{
    headers:token ? {Cookie:"gram_session="+token} : {},
  }),{params:Promise.resolve({path:route.split("/")})});
}
async function post(route:string,body:unknown,token?:string) {
  return POST(new Request("http://localhost/api/"+route,{
    method:"POST",
    headers:{
      Origin:"http://localhost",
      "Content-Type":"application/json",
      ...(token ? {Cookie:"gram_session="+token} : {}),
    },
    body:JSON.stringify(body),
  }),{params:Promise.resolve({path:route.split("/")})});
}

test("R6D private JSON export is user-scoped and excludes credentials, costs and internal records", async () => {
  assert.equal((await get("account/privacy/export")).status,403);
  // A legacy/imported JSON item containing internal procurement metadata
  // must not leak nested secrets through an otherwise safe SELECT projection.
  await query("UPDATE orders SET items=$1 WHERE id='GB-A-PRIVACY'",[
    JSON.stringify([{
      id:"fixture",weight:500,quantity:1,en:"Customer-facing product",
      price:12000,total:12000,cost:9000,internal_memo:"private",
      delivery_rules:{internalCourierCost:900},
      malformed:{token:"never-export"},
    }]),
  ]);
  const a=await get("account/privacy/export",tokenA);
  assert.equal(a.status,200);
  assert.match(a.headers.get("cache-control")??"",/no-store/);
  const payload=await a.json();
  assert.equal(payload.account.email,"privacy-user-a@example.test");
  assert.deepEqual(payload.orders.map((r:{id:string})=>r.id),["GB-A-PRIVACY"]);
  assert.equal(payload.orders[0].total,13000);
  assert.deepEqual(payload.orders[0].items,[{
    id:"fixture",en:"Customer-facing product",
    weight:500,quantity:1,price:12000,total:12000,
  }]);
  const exportedNested = JSON.stringify(payload.orders[0].items);
  for (const sensitive of ["cost","internal_memo","delivery_rules","malformed","never-export"]) {
    assert(!exportedNested.includes(sensitive), sensitive);
  }
  assert.equal(payload.moreOrdersAvailable,false);
  for (const sensitive of ["password","token_hash","request_key","request_hash","cost","session","cost_items"]) {
    assert(!Object.prototype.hasOwnProperty.call(payload.orders[0],sensitive),sensitive);
    assert(!Object.prototype.hasOwnProperty.call(payload.account,sensitive),sensitive);
  }
  const b=await get("account/privacy/export",tokenB);
  assert.deepEqual((await b.json()).orders.map((r:{id:string})=>r.id),["GB-B-PRIVACY"]);
  const log = await query("SELECT action,detail FROM audit WHERE actor=$1 AND action='privacy.exported'",["privacy-user-a"]);
  assert.equal(log.rows.length,1);
  assert(!JSON.stringify(log.rows[0].detail).includes("01700000000"));
});

test("R6D privacy requests are review-only, idempotent and role-scoped", async () => {
  assert.equal((await post("account/privacy/request",{kind:"delete_account"})).status,403);
  assert.equal((await get("account/privacy/requests")).status,403);
  assert.equal((await get("admin/privacy/requests",tokenA)).status,403);
  assert.equal((await get("admin/privacy/requests",tokenOrdersStaff)).status,403);
  const invalid=await post("account/privacy/request",{kind:"erase_now",userId:"privacy-user-b"},tokenA);
  assert.equal(invalid.status,400);
  const req=await post("account/privacy/request",{kind:"delete_account"},tokenA);
  assert.equal(req.status,201);
  const first=await req.json();
  assert.equal(first.deletionPerformed,false);
  assert.equal(first.status,"requested");
  const repeated=await post("account/privacy/request",{kind:"delete_account"},tokenA);
  assert.equal(repeated.status,201);
  assert.equal((await repeated.json()).id,first.id);
  assert.equal((await query("SELECT count(*)::int AS n FROM users WHERE id='privacy-user-a'")).rows[0].n,1);
  assert.equal((await query("SELECT count(*)::int AS n FROM orders WHERE user_id='privacy-user-a'")).rows[0].n,1);
  await post("account/privacy/request",{kind:"correct_data"},tokenA);
  const mine=await get("account/privacy/requests",tokenA);
  assert.equal((await mine.json()).requests.length,2);
  assert.equal((await (await get("account/privacy/requests",tokenB)).json()).requests.length,0);
  const admin=await get("admin/privacy/requests",tokenOwner);
  assert.equal(admin.status,200);
  const list=(await admin.json()).requests;
  assert.equal(list.length,2);
  assert(list.every((r:{email:string})=>r.email==="privacy-user-a@example.test"));
  assert.equal((await get("admin/privacy/requests",tokenOrdersStaff)).status,403);
});
