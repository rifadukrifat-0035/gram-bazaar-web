import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { validateRecoveryScope, verifyMigrationSources, verifyStagingTemplate, verifyIntegratedSource } from "../scripts/verify-w03-w05-source.mjs";
const scope = JSON.parse(await readFile("docs/W03_W05_SOURCE_CONTRACT.json", "utf8"));
const manifest = JSON.parse(await readFile("docs/STEP_3_2D9_MIGRATION_MANIFEST.json", "utf8"));
const template = await readFile(".env.staging.example", "utf8");
test("integrated source gate is offline and refuses live readiness claims", async () => {
  const result=await verifyIntegratedSource();
  assert.equal(result.liveRecoveryReady, false);
  assert.equal(result.stagingDeployed, false);
});
test("W03 inventory is complete, explicit, and cannot silently omit providers", () => {
  assert.equal(validateRecoveryScope(scope), true);
  const omitted=structuredClone(scope);
  delete omitted.services.auth;
  assert.throws(()=>validateRecoveryScope(omitted));
  const claimed=structuredClone(scope);
  claimed.fullProjectRestorable=true;
  assert.throws(()=>validateRecoveryScope(claimed));
  const approved=structuredClone(scope);
  approved.ownerDecisions.rpo="24h";
  assert.throws(()=>validateRecoveryScope(approved));
  const fake=structuredClone(scope);
  fake.services.storageObjectBytes.realRecoveryVerified=true;
  assert.throws(()=>validateRecoveryScope(fake));
});
test("W04 immutable hashes and table count reject mutated migration evidence", async () => {
  await verifyMigrationSources(process.cwd(), manifest);
  const changed=structuredClone(manifest);
  changed.migrationFiles[0].sha256="0".repeat(64);
  await assert.rejects(verifyMigrationSources(process.cwd(), changed));
  const removed=structuredClone(manifest);
  removed.migrationFiles.pop();
  await assert.rejects(verifyMigrationSources(process.cwd(), removed));
  const reduced=structuredClone(manifest);
  reduced.expected.tables.pop();
  await assert.rejects(verifyMigrationSources(process.cwd(), reduced));
});
test("W05 staging template rejects unsafe role and TLS/runtime configuration",()=>{
  assert.equal(verifyStagingTemplate(template),true);
  assert.throws(()=>verifyStagingTemplate(template.replace("DATABASE_POOL_MAX=1","DATABASE_POOL_MAX=5")));
  assert.throws(()=>verifyStagingTemplate(template.replace("sslmode=verify-full","sslmode=require")));
  assert.throws(()=>verifyStagingTemplate(template+"\nDATABASE_POOL_MAX=1\n"), /duplicate staging runtime variable DATABASE_POOL_MAX/);
  assert.throws(()=>verifyStagingTemplate("NODE_ENV=development\n"+template), /duplicate staging runtime variable NODE_ENV/);
  assert.throws(()=>verifyStagingTemplate(template+"\nNODE_TLS_REJECT_UNAUTHORIZED=0\n"));
  assert.throws(()=>verifyStagingTemplate(template+"\nBACKUP_DATABASE_URL=postgresql://example.invalid\n"));
});
