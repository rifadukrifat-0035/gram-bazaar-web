import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import os from "node:os";
import path from "node:path";
import { initialize, query, close } from "../lib/db";
import { hash, passwordHashAsync } from "../lib/auth";
import {
  encryptMfaSecret, generateRecoveryCodes, newTotpSecret, recoveryCodeHash,
  recoveryCodeHashV2, mfaKeyRetirementStatus, totpCode
} from "../lib/mfa";
import { GET, POST } from "../app/api/[...path]/route";

// Independently owned PGlite fixture: never connects to a persistent database.
const ownerId="r6-rotate-owner", customerId="r6-rotate-customer";
const password="R6-standalone-recovery-password!";
const key=Buffer.alloc(32,0x6a);
const secret=newTotpSecret();
const existingCode=generateRecoveryCodes(1)[0];
const staffToken=randomUUID(), otherToken=randomUUID(), customerToken=randomUUID();
let directory:string;
before(async ()=>{
  directory=await mkdtemp(path.join(os.tmpdir(),"gram-r6-recovery-"));
  Reflect.set(process.env,"NODE_ENV","test");
  process.env.DATA_DIR=directory;
  process.env.R6_FORCE_STAFF_MFA="true";
  process.env.MFA_ENCRYPTION_KEY=key.toString("hex");
  delete process.env.DATABASE_URL;
  await initialize();
  const storedPassword=await passwordHashAsync(password);
  for(const [id,role] of [[ownerId,"owner"],[customerId,"customer"]]) {
    await query("INSERT INTO users(id,email,name,password,role) VALUES($1,$2,$3,$4,$5)",
      [id,id+"@example.test","Synthetic",storedPassword,role]);
  }
  await query("INSERT INTO staff_mfa(user_id,secret_ciphertext,enabled,last_step) VALUES($1,$2,true,-1)",
    [ownerId,encryptMfaSecret(ownerId,secret,key)]);
  for(const token of [staffToken,otherToken]) {
    await query("INSERT INTO sessions(token,user_id,expires_at,mfa_verified_at) VALUES($1,$2,now()+interval '1 day',now())",
      [hash(token),ownerId]);
  }
  await query("INSERT INTO sessions(token,user_id,expires_at) VALUES($1,$2,now()+interval '1 day')",
    [hash(customerToken),customerId]);
  await query("INSERT INTO mfa_recovery_codes(user_id,code_hash) VALUES($1,$2)",
    [ownerId,recoveryCodeHash(ownerId,existingCode,key)]);
  await query("INSERT INTO mfa_challenges(token_hash,user_id,expires_at) VALUES($1,$2,now()+interval '5 minutes')",
    [hash("synthetic-challenge"),ownerId]);
});
after(async ()=>{
  await close();
  await rm(directory,{recursive:true,force:true});
  for(const k of ["DATA_DIR","R6_FORCE_STAFF_MFA","MFA_ENCRYPTION_KEY","MFA_PREVIOUS_ENCRYPTION_KEY"]) delete process.env[k];
});
function session(token:string){return "gram_session="+token;}
async function post(body:unknown,token?:string,origin="http://localhost") {
  return POST(new Request("http://localhost/api/auth/mfa/recovery/regenerate",{
    method:"POST",
    headers:{"Origin":origin,"Content-Type":"application/json",...(token?{"Cookie":session(token)}:{})},
    body:JSON.stringify(body),
  }),{params:Promise.resolve({path:["auth","mfa","recovery","regenerate"]})});
}
async function who(token:string) {
  const r=await GET(new Request("http://localhost/api/auth/me",{headers:{Cookie:session(token)}}),
    {params:Promise.resolve({path:["auth","me"]})});
  return (await r.json()).user;
}
function issuedToken(response:Response):string {
  const token=response.headers.get("set-cookie")?.match(/gram_session=([a-f0-9]{64})/)?.[1];
  assert(token,"Expected rotated HttpOnly session cookie");
  return token;
}
test("R6B recovery regeneration rejects guests, customers, CSRF and incorrect step-up credentials",async()=>{
  const good={password,code:totpCode(secret)};
  assert.equal((await post(good)).status,403);
  assert.equal((await post(good,customerToken)).status,403);
  assert.equal((await post(good,staffToken,"https://evil.example.test")).status,403);
  assert.equal((await post({...good,password:"an-incorrect-password"},staffToken)).status,401);
  assert.equal((await post({...good,code:"abcdef"},staffToken)).status,400);
  assert.equal((await query("SELECT count(*)::int AS n FROM mfa_recovery_codes WHERE user_id=$1",[ownerId])).rows[0].n,1);
  assert((await who(staffToken))?.role==="owner");
});
test("R6B recovery regeneration replaces codes, revokes other sessions and pending challenges atomically",async()=>{
  // Simulate a staged key rotation using ONLY synthetic isolated fixture keys.
  // Recovery regeneration must migrate old factor ciphertext and both hash types.
  const newKey=Buffer.alloc(32,0x6b);
  process.env.MFA_PREVIOUS_ENCRYPTION_KEY=key.toString("hex");
  process.env.MFA_ENCRYPTION_KEY=newKey.toString("hex");
  // Removing the previous key too early must reject old privileged sessions.
  delete process.env.MFA_PREVIOUS_ENCRYPTION_KEY;
  assert.equal(await who(staffToken),null);
  process.env.MFA_PREVIOUS_ENCRYPTION_KEY=key.toString("hex");
  assert.equal((await who(staffToken))?.role,"owner");
  // Existing unversioned recovery HMACs remain valid only while the
  // former encryption key is explicitly configured as a predecessor.
  const legacyCode=generateRecoveryCodes(1)[0];
  await query("INSERT INTO mfa_recovery_codes(user_id,code_hash) VALUES($1,$2)",
    [ownerId,recoveryCodeHash(ownerId,legacyCode,key)]);
  const login=await POST(new Request("http://localhost/api/auth/login",{
    method:"POST",
    headers:{"Origin":"http://localhost","Content-Type":"application/json"},
    body:JSON.stringify({email:ownerId+"@example.test",password}),
  }),{params:Promise.resolve({path:["auth","login"]})});
  assert.equal(login.status,200);
  const challenge=login.headers.get("set-cookie")?.match(/gram_mfa_challenge=([a-f0-9]{64})/)?.[1];
  assert(challenge);
  const recovered=await POST(new Request("http://localhost/api/auth/mfa/verify",{
    method:"POST",
    headers:{"Origin":"http://localhost","Content-Type":"application/json","Cookie":"gram_mfa_challenge="+challenge},
    body:JSON.stringify({code:legacyCode}),
  }),{params:Promise.resolve({path:["auth","mfa","verify"]})});
  assert.equal(recovered.status,200);
  assert.equal((await who(issuedToken(recovered)))?.role,"owner");
  const before=mfaKeyRetirementStatus(
    newKey,
    (await query("SELECT user_id,secret_ciphertext FROM staff_mfa WHERE user_id=$1",[ownerId])).rows,
    (await query("SELECT code_hash FROM mfa_recovery_codes WHERE user_id=$1",[ownerId])).rows,
  );
  assert.equal(before.safe,false);
  assert.equal(before.factorsNeedingRekey,1);
  assert.equal(before.codesNeedingReissue,1);
  // Capture one exact TOTP value so the later replay assertion cannot
  // accidentally cross a 30-second window and become a genuinely new code.
  const rotationCode=totpCode(secret);
  const res=await post({password,code:rotationCode},staffToken);
  assert.equal(res.status,200);
  const body=await res.json();
  assert.equal(body.otherSessionsRevoked,true);
  assert.equal(body.recoveryCodes.length,10);
  assert.equal(new Set(body.recoveryCodes).size,10);
  const rotated=issuedToken(res);
  assert.notEqual(rotated,staffToken);
  assert.equal((await who(staffToken)),null);
  assert.equal((await who(otherToken)),null);
  assert.equal((await who(rotated))?.role,"owner");
  assert.equal((await query("SELECT count(*)::int AS n FROM mfa_challenges WHERE user_id=$1",[ownerId])).rows[0].n,0);
  assert.equal((await query("SELECT count(*)::int AS n FROM mfa_recovery_codes WHERE user_id=$1",[ownerId])).rows[0].n,10);
  assert.equal((await query("SELECT count(*)::int AS n FROM mfa_recovery_codes WHERE user_id=$1 AND code_hash=$2",
    [ownerId,recoveryCodeHash(ownerId,existingCode,key)])).rows[0].n,0);
  assert.equal((await query("SELECT count(*)::int AS n FROM mfa_recovery_codes WHERE user_id=$1 AND code_hash=$2",
    [ownerId,recoveryCodeHashV2(ownerId,body.recoveryCodes[0],newKey)])).rows[0].n,1);
  const rekeyStatus=mfaKeyRetirementStatus(
    newKey,
    (await query("SELECT user_id,secret_ciphertext FROM staff_mfa WHERE user_id=$1",[ownerId])).rows,
    (await query("SELECT code_hash FROM mfa_recovery_codes WHERE user_id=$1",[ownerId])).rows,
  );
  assert.deepEqual(rekeyStatus,{safe:true,factorsNeedingRekey:0,codesNeedingReissue:0});
  // The old key can now be removed for this fixture without owner lockout.
  delete process.env.MFA_PREVIOUS_ENCRYPTION_KEY;
  assert.equal((await who(rotated))?.role,"owner");
  const audit=(await query("SELECT detail FROM audit WHERE actor=$1 AND action='mfa.recovery_regenerated'",[ownerId])).rows;
  assert.equal(audit.length,1);
  assert(!JSON.stringify(audit).includes(body.recoveryCodes[0]));
  // Verify the new versioned recovery code can actually complete a second
  // login even after the previous encryption key has been retired.
  const reLogin=await POST(new Request("http://localhost/api/auth/login",{
    method:"POST",
    headers:{"Origin":"http://localhost","Content-Type":"application/json"},
    body:JSON.stringify({email:ownerId+"@example.test",password}),
  }),{params:Promise.resolve({path:["auth","login"]})});
  assert.equal(reLogin.status,200);
  const pendingChallenge=reLogin.headers.get("set-cookie")?.match(/gram_mfa_challenge=([a-f0-9]{64})/)?.[1];
  assert(pendingChallenge,"Expected password-authenticated challenge");
  const reAccess=await POST(new Request("http://localhost/api/auth/mfa/verify",{
    method:"POST",
    headers:{"Origin":"http://localhost","Content-Type":"application/json",
      "Cookie":"gram_mfa_challenge="+pendingChallenge},
    body:JSON.stringify({code:body.recoveryCodes[0]}),
  }),{params:Promise.resolve({path:["auth","mfa","verify"]})});
  assert.equal(reAccess.status,200);
  assert.equal((await who(issuedToken(reAccess)))?.role,"owner");
  assert.equal((await post({password,code:totpCode(secret)},staffToken)).status,403);
  assert.equal((await post({password,code:rotationCode},rotated)).status,401); // exact consumed TOTP step cannot replay
  // A concurrent follow-up race cannot resurrect a revoked cookie. Simulate
  // the next valid TOTP time step in this disposable fixture only.
  await query("UPDATE staff_mfa SET last_step=-1 WHERE user_id=$1",[ownerId]);
  const outcomes=await Promise.all([
    post({password,code:totpCode(secret)},rotated),
    post({password,code:totpCode(secret)},rotated),
  ]);
  // The losing request may fail at the preflight auth check (403) or after
  // entering the locked transaction (401); neither may issue a new session.
  assert.equal(outcomes.filter(r=>r.status===200).length,1);
  assert.equal(outcomes.filter(r=>[401,403].includes(r.status)).length,1);
  assert.equal((await query("SELECT count(*)::int AS n FROM sessions WHERE user_id=$1",[ownerId])).rows[0].n,1);
});
