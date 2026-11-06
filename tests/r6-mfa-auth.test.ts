import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { initialize, query, close } from "../lib/db";
import { hash, passwordHashAsync } from "../lib/auth";
import { totpCode } from "../lib/mfa";
import { GET, POST } from "../app/api/[...path]/route";

let dir: string;
const staffEmail = "r6-privileged-" + randomUUID() + "@example.test";
const staffPass = "R6-test-owner-password!!";
const invite = "R6-local-owner-invitation-NEVER-PRODUCTION-2026";
const key = Buffer.alloc(32, 0x59).toString("hex");
before(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), "gram-mfa-r6-"));
  process.env.DATA_DIR = dir;
  process.env.NODE_ENV = "test";
  process.env.R6_FORCE_STAFF_MFA = "true";
  process.env.MFA_ENCRYPTION_KEY = key;
  process.env.MFA_ENROLLMENT_CODE = invite;
  delete process.env.DATABASE_URL;
  await initialize();
  await query(
    "INSERT INTO users(id,email,name,password,role) VALUES($1,$2,$3,$4,'owner')",
    ["r6-privileged-owner",staffEmail,"MFA Owner",await passwordHashAsync(staffPass)],
  );
  await query(
    "INSERT INTO users(id,email,name,password,role) VALUES($1,$2,$3,$4,'customer')",
    ["r6-mfa-customer","r6-customer@example.test","MFA Customer",await passwordHashAsync(staffPass)],
  );
});
after(async () => {
  await close();
  await rm(dir, { recursive: true, force: true });
  for (const k of ["DATA_DIR","R6_FORCE_STAFF_MFA","MFA_ENCRYPTION_KEY","MFA_ENROLLMENT_CODE"]) delete process.env[k];
});
function cookie(response: Response, name: string): string {
  const h = response.headers.get("set-cookie") ?? "";
  const token = h.match(new RegExp(name + "=([0-9a-f]{64})"))?.[1];
  assert(token, "Expected secure cookie: " + name);
  return name + "=" + token;
}
async function post(route: string, value: unknown, cookieHeader = ""): Promise<Response> {
  return POST(new Request("http://localhost/api/" + route, {
    method: "POST",
    headers: { Origin:"http://localhost", "Content-Type":"application/json",
      ...(cookieHeader ? {Cookie:cookieHeader} : {}) },
    body: JSON.stringify(value),
  }), { params:Promise.resolve({path:route.split("/")}) });
}
async function get(route: string, cookieHeader = ""): Promise<Response> {
  return GET(new Request("http://localhost/api/" + route, {
    headers: cookieHeader ? {Cookie:cookieHeader} : {},
  }), { params:Promise.resolve({path:route.split("/")}) });
}

test("R6B privileged MFA enrollment and recovery are enforced at the API, including historical cookies", async () => {
  // Historical unverified session is not a privileged login after enforcement.
  const legacyToken = "legacy-" + randomUUID();
  await query(
    "INSERT INTO sessions(token,user_id,expires_at) VALUES($1,$2,now()+interval '7 days')",
    [hash(legacyToken),"r6-privileged-owner"],
  );
  assert.equal((await get("admin/products","gram_session="+legacyToken)).status,403);
  const beforeKey = process.env.MFA_ENCRYPTION_KEY;
  delete process.env.MFA_ENCRYPTION_KEY;
  assert.equal((await get("auth/me","gram_session="+legacyToken)).status,200);
  assert.equal((await (await get("auth/me","gram_session="+legacyToken)).json()).user,null);
  process.env.MFA_ENCRYPTION_KEY = beforeKey;

  const login = await post("auth/login",{email:staffEmail,password:staffPass});
  assert.equal(login.status,200);
  const pending = await login.json();
  assert.equal(pending.mfaRequired,true);
  assert.equal(pending.setupRequired,true);
  assert.equal(pending.user,undefined);
  assert(!login.headers.get("set-cookie")?.includes("gram_session=" + /[0-9a-f]{64}/));
  const preauth = cookie(login,"gram_mfa_challenge");
  assert.equal((await get("admin/products",preauth)).status,403);
  assert.equal((await get("auth/me",preauth)).status,200);
  assert.equal((await (await get("auth/me",preauth)).json()).user,null);

  const bogus = await post("auth/mfa/setup",{enrollmentCode:"wrong-invite"},preauth);
  assert.equal(bogus.status,401);
  const setup = await post("auth/mfa/setup",{enrollmentCode:invite},preauth);
  assert.equal(setup.status,200);
  const enrollment = await setup.json();
  assert.match(enrollment.secret,/^[A-Z2-7]{32}$/);
  assert.match(enrollment.provisioningUri,/^otpauth:\/\/totp\//);
  assert.equal((await get("admin/products",preauth)).status,403);
  const badOtp = await post("auth/mfa/activate",{code:"12345!"},preauth);
  assert.equal(badOtp.status,401);

  const activation = await post("auth/mfa/activate",{code:totpCode(enrollment.secret)},preauth);
  assert.equal(activation.status,200,await activation.text().catch(()=>""));
  const activated = await activation.json();
  assert.equal(activated.user.role,"owner");
  assert.equal(activated.recoveryCodes.length,10);
  const staffSession = cookie(activation,"gram_session");
  assert.equal((await get("admin/products",staffSession)).status,200);
  assert.equal((await post("auth/mfa/activate",{code:totpCode(enrollment.secret)},preauth)).status,401);

  const secondLogin = await post("auth/login",{email:staffEmail,password:staffPass});
  assert.equal((await secondLogin.json()).setupRequired,false);
  const secondPending = cookie(secondLogin,"gram_mfa_challenge");
  // Already accepted time step is invalid, even if still inside the 30s window.
  assert.equal((await post("auth/mfa/verify",{code:totpCode(enrollment.secret)},secondPending)).status,401);
  const recovery = activated.recoveryCodes[0];
  const viaRecovery = await post("auth/mfa/verify",{code:recovery},secondPending);
  assert.equal(viaRecovery.status,200);
  const recoverySession = cookie(viaRecovery,"gram_session");
  assert.equal((await get("admin/products",recoverySession)).status,200);
  const thirdLogin = await post("auth/login",{email:staffEmail,password:staffPass});
  const thirdPending = cookie(thirdLogin,"gram_mfa_challenge");
  assert.equal((await post("auth/mfa/verify",{code:recovery},thirdPending)).status,401);
  const another = await post("auth/mfa/verify",{code:activated.recoveryCodes[1]},thirdPending);
  assert.equal(another.status,200);
  const newestSession = cookie(another,"gram_session");

  const list = await get("auth/sessions",newestSession);
  assert.equal(list.status,200);
  const sessions = (await list.json()).sessions;
  assert(sessions.length>=3);
  assert(sessions.every((s: {id:string})=>/^[a-f0-9]{64}$/.test(s.id)));
  assert.equal((await post("auth/sessions/revoke",{id:sessions[0].id},newestSession)).status,200);
  const all = await post("auth/logout-all",{},staffSession);
  assert.equal(all.status,200);
  assert.equal((await get("admin/products",staffSession)).status,403);
  assert.equal((await get("admin/products",recoverySession)).status,403);
});

test("R6B customer sessions remain password-only and cannot access admin", async () => {
  const login = await post("auth/login",{
    email:"r6-customer@example.test",password:staffPass,
  });
  assert.equal(login.status,200);
  assert.equal((await login.json()).user.role,"customer");
  const session = cookie(login,"gram_session");
  assert.equal((await get("admin/products",session)).status,403);
  assert.equal((await get("account",session)).status,200);
});
