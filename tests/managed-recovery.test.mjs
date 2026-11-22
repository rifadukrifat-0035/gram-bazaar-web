import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { hash, services, verifySyntheticRecovery, syntheticFixture } from "../scripts/verify-managed-recovery.mjs";

const scope=JSON.parse(await readFile("docs/W03_W05_SOURCE_CONTRACT.json","utf8"));
const fixture=()=>syntheticFixture();
function reseal(item,name) {
  item.records[name].checksum=hash(item.records[name].data);
  item.readback.digest=hash(services.map(n=>[n,item.records[n].checksum]));
}
test("all ten synthetic domains covered, without live authorization",()=>{
  assert.deepEqual(verifySyntheticRecovery(fixture(),scope),{syntheticServicesVerified:10,realRecoveryVerified:false,liveActionsEnabled:false});
});
test("each missing provider and pending evidence must fail",()=>{
  for(const name of services) {
    const f=fixture();delete f.records[name];
    assert.throws(()=>verifySyntheticRecovery(f,scope));
  }
  const f=fixture(); f.records.auth.status="pending";
  assert.throws(()=>verifySyntheticRecovery(f,scope),/evidence pending/);
});
test("tampered digest, readback or production assertion must fail",()=>{
  const f=fixture();f.records.storageObjectBytes.data.objects=99;
  assert.throws(()=>verifySyntheticRecovery(f,scope),/digest mismatch/);
  const r=fixture();r.readback.digest="0".repeat(64);
  assert.throws(()=>verifySyntheticRecovery(r,scope),/readback mismatch/);
  const l=fixture();l.liveApproved=true;
  assert.throws(()=>verifySyntheticRecovery(l,scope),/cannot approve live/);
  const mode=fixture();mode.records.auth.environment="production";
  assert.throws(()=>verifySyntheticRecovery(mode,scope),/non-synthetic/);
});
test("even correctly rehashed evidence rejects missing MFA and inconsistent Storage",()=>{
  const a=fixture();a.records.auth.data.mfaReenrollmentValidated=false;reseal(a,"auth");
  assert.throws(()=>verifySyntheticRecovery(a,scope),/MFA restoration/);
  const s=fixture();s.records.storageObjectBytes.data.objects=1;reseal(s,"storageObjectBytes");
  assert.throws(()=>verifySyntheticRecovery(s,scope),/Storage metadata and bytes mismatch/);
});
test("vault values, missing Realtime and excessive runtime grants fail",()=>{
  const v=fixture();v.records.vault.data.secretValuesIncluded=true;reseal(v,"vault");
  assert.throws(()=>verifySyntheticRecovery(v,scope),/vault values/);
  const rt=fixture();rt.records.realtime.data.subscriptionRoundTrips=0;reseal(rt,"realtime");
  assert.throws(()=>verifySyntheticRecovery(rt,scope),/missing realtime subscription/);
  const roles=fixture();roles.records.rolesAndGrants.data.runtimeCannotMigrate=false;reseal(roles,"rolesAndGrants");
  assert.throws(()=>verifySyntheticRecovery(roles,scope));
});
test("unexpected fields including plaintext secrets are rejected",()=>{
  const f=fixture();f.records.auth.data.password="not-a-real-password";
  reseal(f,"auth");
  assert.throws(()=>verifySyntheticRecovery(f,scope),/unexpected or missing fields/);
});

test("reissued Auth sessions do not satisfy stale session rejection", () => {
  const evidence = fixture();
  for (const value of [undefined, false]) {
    const auth = evidence.records.auth.data;
    if (value === undefined) delete auth.staleSessionsRejected;
    else auth.staleSessionsRejected = value;
    reseal(evidence, "auth");
    assert.throws(() => verifySyntheticRecovery(evidence, scope), /missing fields|stale sessions/);
  }
});
