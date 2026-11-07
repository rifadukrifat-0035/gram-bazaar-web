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
  Reflect.set(process.env, "NODE_ENV", "test");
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
  assert(!/gram_session=[a-f0-9]{64}/.test(login.headers.get("set-cookie") ?? ""));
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
  assert.equal(activation.status,200);
  const activated = await activation.json();
  assert.equal(activated.user.role,"owner");
  assert.equal(activated.recoveryCodes.length,10);
  const staffSession = cookie(activation,"gram_session");
  assert.equal((await get("admin/products",staffSession)).status,200);
  // A valid-looking MFA key is required on every privileged request.
  delete process.env.MFA_ENCRYPTION_KEY;
  assert.equal((await get("admin/products",staffSession)).status,403);
  process.env.MFA_ENCRYPTION_KEY = Buffer.alloc(32,0x7b).toString("hex");
  // A well-formed but incorrect key is not sufficient for privileged access.
  assert.equal((await get("admin/products",staffSession)).status,403);
  process.env.MFA_ENCRYPTION_KEY = key;
  assert.equal((await get("admin/products",staffSession)).status,200);
  const originalFactor = (await query(
    "SELECT secret_ciphertext FROM staff_mfa WHERE user_id=$1",
    ["r6-privileged-owner"],
  )).rows[0].secret_ciphertext;
  await query("UPDATE staff_mfa SET secret_ciphertext=$1 WHERE user_id=$2",
    ["v1:tampered","r6-privileged-owner"]);
  assert.equal((await get("admin/products",staffSession)).status,403);
  await query("UPDATE staff_mfa SET secret_ciphertext=$1 WHERE user_id=$2",
    [originalFactor,"r6-privileged-owner"]);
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
  // New pending challenges must not survive a deliberate logout-all.
  const fourthLogin = await post("auth/login",{email:staffEmail,password:staffPass});
  const abandonedChallenge = cookie(fourthLogin,"gram_mfa_challenge");
  const all = await post("auth/logout-all",{},staffSession);
  assert.equal(all.status,200);
  assert.equal((await post("auth/mfa/verify",{
    code: activated.recoveryCodes[2],
  },abandonedChallenge)).status,401);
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

test("R6B concurrent recovery code submissions consume exactly once", async () => {
  const login = await post("auth/login",{email:staffEmail,password:staffPass});
  const challenge = cookie(login,"gram_mfa_challenge");
  const code = (await query(
    "SELECT code_hash FROM mfa_recovery_codes WHERE user_id='r6-privileged-owner' ORDER BY code_hash LIMIT 1"
  )).rows[0]?.code_hash;
  assert(code);
  // The server never exposes hashes as credentials. Generate a new controlled
  // recovery code in this isolated fixture, then compete over the same row.
  const { recoveryCodeHash, generateRecoveryCodes } = await import("../lib/mfa");
  const raw = generateRecoveryCodes(1)[0];
  await query(
    "INSERT INTO mfa_recovery_codes(user_id,code_hash) VALUES($1,$2)",
    ["r6-privileged-owner",recoveryCodeHash("r6-privileged-owner",raw,Buffer.from(key,"hex"))],
  );
  const outcomes = await Promise.all([
    post("auth/mfa/verify",{code:raw},challenge),
    post("auth/mfa/verify",{code:raw},challenge),
  ]);
  assert.deepEqual(outcomes.map((r)=>r.status).sort(),[200,401]);
  const remaining = await query(
    "SELECT count(*)::int AS n FROM mfa_recovery_codes WHERE user_id=$1 AND code_hash=$2",
    ["r6-privileged-owner",recoveryCodeHash("r6-privileged-owner",raw,Buffer.from(key,"hex"))],
  );
  assert.equal(remaining.rows[0].n,0);
});

test("R6B all staff roles reject stale password-only sessions and customer-to-staff upgrades", async () => {
  for (const role of ["admin","orders","inventory"]) {
    const id = "r6-mfa-" + role, token = randomUUID();
    await query(
      "INSERT INTO users(id,email,name,password,role) VALUES($1,$2,$3,$4,$5)",
      [id,role+"-r6@example.test","Test Staff",await passwordHashAsync(staffPass),role],
    );
    await query(
      "INSERT INTO sessions(token,user_id,expires_at) VALUES($1,$2,now()+interval '1 day')",
      [hash(token),id],
    );
    assert.equal((await get("auth/me","gram_session="+token)).status,200);
    assert.equal((await (await get("auth/me","gram_session="+token)).json()).user,null);
    assert.equal((await get("admin/products","gram_session="+token)).status,403);
  }
  const legacyCustomerToken = randomUUID();
  await query(
    "INSERT INTO sessions(token,user_id,expires_at) VALUES($1,$2,now()+interval '1 day')",
    [hash(legacyCustomerToken),"r6-mfa-customer"],
  );
  assert.equal((await (await get("auth/me","gram_session="+legacyCustomerToken)).json()).user.role,"customer");
  await query("UPDATE users SET role='orders' WHERE id='r6-mfa-customer'");
  try {
    assert.equal((await get("admin/products","gram_session="+legacyCustomerToken)).status,403);
  } finally {
    await query("UPDATE users SET role='customer' WHERE id='r6-mfa-customer'");
  }
});
