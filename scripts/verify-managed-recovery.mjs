// Zero-network synthetic W03 recovery acceptance. Never connects to Supabase or reads secrets.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";

export const services = Object.freeze(["publicDatabase","auth","storageMetadata","storageObjectBytes","realtime","vault","rolesAndGrants","extensions","providerConfiguration","applicationConfiguration"]);
export const hash = value => createHash("sha256").update(JSON.stringify(value)).digest("hex");
const keys = (obj, required, label) => {
  assert(obj && typeof obj === "object" && !Array.isArray(obj), label + ": object required");
  assert.deepEqual(Object.keys(obj).sort(), [...required].sort(), label + ": unexpected or missing fields");
};
const count = (n, label) => assert(Number.isSafeInteger(n) && n >= 0, label + ": invalid count");
const sha = (value, label) => assert.match(value, /^[a-f0-9]{64}$/, label + ": invalid digest");

export function verifySyntheticRecovery(evidence, scope) {
  keys(evidence, ["version","environment","records","readback","liveApproved"], "evidence");
  assert.equal(evidence.version, 1);
  assert.equal(evidence.environment, "isolated-synthetic");
  assert.equal(evidence.liveApproved, false, "synthetic evidence cannot approve live recovery");
  assert.equal(scope.environment, "synthetic-only");
  assert.equal(scope.fullProjectRestorable, false);
  assert.equal(scope.liveActionsEnabled, false);
  keys(scope.services, services, "scope");
  keys(evidence.records, services, "records");
  const data = {};
  for (const name of services) {
    assert.equal(scope.services[name].included, true, name + ": scope omission");
    assert.equal(scope.services[name].realRecoveryVerified, false, name + ": improper live approval");
    const rec = evidence.records[name];
    keys(rec, ["environment","status","data","checksum"], name);
    assert.equal(rec.environment, "isolated-synthetic", name + ": non-synthetic input");
    assert.equal(rec.status, "passed", name + ": evidence pending");
    sha(rec.checksum, name);
    assert.equal(rec.checksum, hash(rec.data), name + ": digest mismatch");
    data[name] = rec.data;
  }
  const db = data.publicDatabase;
  keys(db, ["tables","rows","catalogSha256"], "database");
  count(db.tables,"tables"); count(db.rows,"rows");
  assert.equal(db.tables,23); sha(db.catalogSha256,"catalog");
  const auth = data.auth;
  keys(auth, ["identities","loginRoundTrips","mfaReenrollmentValidated","sessionsReissued","staleSessionsRejected"],"auth");
  count(auth.identities,"identities");count(auth.loginRoundTrips,"login");count(auth.sessionsReissued,"sessions");
  assert(auth.loginRoundTrips > 0, "auth login test missing");
  assert.equal(auth.mfaReenrollmentValidated,true,"MFA restoration contract unverified");
  assert.equal(auth.staleSessionsRejected,true,"stale sessions must be rejected");
  const metadata=data.storageMetadata, bytes=data.storageObjectBytes;
  keys(metadata,["buckets","objects","policiesChecked"],"storageMetadata");
  keys(bytes,["objects","bytes","contentSha256","metadataMatched"],"storageBytes");
  count(metadata.buckets,"buckets");count(metadata.objects,"metadata objects");
  count(bytes.objects,"byte objects");count(bytes.bytes,"byte length");sha(bytes.contentSha256,"storage bytes");
  assert.equal(metadata.policiesChecked,true);
  assert.equal(bytes.metadataMatched,true);
  assert.equal(bytes.objects,metadata.objects,"Storage metadata and bytes mismatch");
  if(bytes.objects>0) assert(bytes.bytes>0,"empty bytes for nonempty objects");
  const realtime=data.realtime;
  keys(realtime,["publications","subscriptionRoundTrips","configRecreated"],"realtime");
  count(realtime.publications,"publications");count(realtime.subscriptionRoundTrips,"subscriptions");
  assert.equal(realtime.configRecreated,true);
  assert(realtime.subscriptionRoundTrips>0,"missing realtime subscription test");
  const vault=data.vault;
  keys(vault,["referencesReprovisioned","referencesVerified","secretValuesIncluded"],"vault");
  count(vault.referencesReprovisioned,"vault refs");count(vault.referencesVerified,"vault verified");
  assert.equal(vault.referencesReprovisioned,vault.referencesVerified);
  assert.equal(vault.secretValuesIncluded,false,"vault values cannot enter evidence");
  const roles=data.rolesAndGrants;
  keys(roles,["roles","rlsChecked","runtimeCannotMigrate"],"roles");
  count(roles.roles,"roles");assert.equal(roles.rlsChecked,true);assert.equal(roles.runtimeCannotMigrate,true);
  const ext=data.extensions;
  keys(ext,["count","versionsCompatible"],"extensions");
  count(ext.count,"extensions");assert.equal(ext.versionsCompatible,true);
  const provider=data.providerConfiguration;
  keys(provider,["settingsReviewed","secretValuesIncluded"],"provider");
  count(provider.settingsReviewed,"provider settings");assert.equal(provider.secretValuesIncluded,false);
  const app=data.applicationConfiguration;
  keys(app,["settingNamesReviewed","startupSmokePassed","secretValuesIncluded"],"app");
  count(app.settingNamesReviewed,"app settings");assert.equal(app.startupSmokePassed,true);
  assert.equal(app.secretValuesIncluded,false);
  keys(evidence.readback,["verified","digest"],"readback");
  assert.equal(evidence.readback.verified,true);sha(evidence.readback.digest,"readback");
  assert.equal(evidence.readback.digest,hash(services.map(name=>[name,evidence.records[name].checksum])),"readback mismatch");
  return { syntheticServicesVerified:10, realRecoveryVerified:false, liveActionsEnabled:false };
}

export function syntheticFixture() {
  const h=hash("invented-synthetic-only");
  const payload={
    publicDatabase:{tables:23,rows:8,catalogSha256:h},
    auth:{identities:2,loginRoundTrips:2,mfaReenrollmentValidated:true,sessionsReissued:2,staleSessionsRejected:true},
    storageMetadata:{buckets:1,objects:2,policiesChecked:true},
    storageObjectBytes:{objects:2,bytes:19,contentSha256:h,metadataMatched:true},
    realtime:{publications:1,subscriptionRoundTrips:1,configRecreated:true},
    vault:{referencesReprovisioned:1,referencesVerified:1,secretValuesIncluded:false},
    rolesAndGrants:{roles:2,rlsChecked:true,runtimeCannotMigrate:true},
    extensions:{count:1,versionsCompatible:true},
    providerConfiguration:{settingsReviewed:3,secretValuesIncluded:false},
    applicationConfiguration:{settingNamesReviewed:4,startupSmokePassed:true,secretValuesIncluded:false}
  };
  const records=Object.fromEntries(services.map(name=>[name,{environment:"isolated-synthetic",status:"passed",data:payload[name],checksum:hash(payload[name])}]));
  return {version:1,environment:"isolated-synthetic",liveApproved:false,records,readback:{verified:true,digest:hash(services.map(name=>[name,records[name].checksum]))}};
}
