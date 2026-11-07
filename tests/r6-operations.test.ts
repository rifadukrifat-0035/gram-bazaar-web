import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { initialize,close } from "../lib/db";
import { GET } from "../app/api/[...path]/route";

let dir:string;
before(async()=>{
  dir=await mkdtemp(path.join(os.tmpdir(),"gram-r6-ops-"));
  process.env.DATA_DIR=dir;
  delete process.env.DATABASE_URL;
  await initialize();
});
after(async()=>{
  await close();
  await rm(dir,{recursive:true,force:true});
  delete process.env.DATA_DIR;
});
async function route(name:string){
  return GET(new Request("http://localhost/api/"+name),{
    params:Promise.resolve({path:[name]}),
  });
}
test("R6G liveness and database readiness reveal no configuration or customer data",async()=>{
  const health=await route("health");
  assert.equal(health.status,200);
  assert.deepEqual(await health.json(),{status:"ok"});
  assert.equal(health.headers.get("cache-control"),"no-store");
  const ready=await route("ready");
  assert.equal(ready.status,200);
  assert.deepEqual(await ready.json(),{ready:true});
  const payload=JSON.stringify(await (await route("ready")).json());
  for(const forbidden of ["DATABASE_URL","postgresql:","users","password","host","SELECT","stack"])
    assert(!payload.includes(forbidden),forbidden);
});
