// Offline W03-W05 source gates. No network, secrets, database or provider access.
import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import assert from "node:assert/strict";

export const requiredServices = Object.freeze([
  "publicDatabase", "auth", "storageMetadata", "storageObjectBytes",
  "realtime", "vault", "rolesAndGrants", "extensions",
  "providerConfiguration", "applicationConfiguration",
]);

const ownerDecisionKeys = Object.freeze(["rpo", "rto", "cadence", "retention", "keyCustody", "offsiteCopies"]);
const expectedScopeKeys = Object.freeze(["formatVersion", "environment", "fullProjectRestorable", "liveActionsEnabled", "ownerDecisions", "services"]);

export function validateRecoveryScope(scope) {
  assert.deepEqual(Object.keys(scope).sort(), [...expectedScopeKeys].sort(), "unexpected recovery scope field");
  assert.deepEqual(Object.keys(scope.ownerDecisions).sort(), [...ownerDecisionKeys].sort(), "unexpected recovery owner decision");
  assert.equal(scope.formatVersion, 1);
  assert.equal(scope.environment, "synthetic-only");
  assert.deepEqual(Object.keys(scope.services).sort(), [...requiredServices].sort());
  for (const name of requiredServices) {
    const entry = scope.services[name];
    assert.deepEqual(Object.keys(entry).sort(), ["included", "realRecoveryVerified", "restoreContract"].sort(), name + " has unexpected recovery attributes");
    assert.equal(entry.included, true, name + " is not accounted for");
    assert.equal(entry.realRecoveryVerified, false, name + " cannot be preapproved");
    assert.match(entry.restoreContract, /^[A-Za-z0-9 .,:;/()_-]{12,}$/);
  }
  for (const key of ownerDecisionKeys) {
    assert.equal(scope.ownerDecisions[key], null, key + " requires owner decision");
  }
  assert.equal(scope.fullProjectRestorable, false);
  assert.equal(scope.liveActionsEnabled, false);
  return true;
}

export async function verifyMigrationSources(root, expected) {
  assert.equal(expected.formatVersion, 1);
  assert.equal(expected.migrationFiles.length, 16);
  assert.deepEqual([...new Set(expected.migrationFiles.map((m) => m.filename))].length, 16, "duplicate migration filename");
  for (const [index, migration] of expected.migrationFiles.entries()) {
    assert.match(migration.filename, /^[0-9]{3}_[a-z0-9_]+\.sql$/, "invalid migration filename");
    assert.equal(migration.filename.slice(0, 3), String(index + 1).padStart(3, "0"), "invalid migration sequence");
    assert.match(migration.sha256, /^[a-f0-9]{64}$/, "invalid migration SHA-256");
  }
  const names = (await readdir(root + "/migrations")).filter((n) => n.endsWith(".sql")).sort();
  assert.deepEqual(names, expected.migrationFiles.map((m) => m.filename));
  assert.deepEqual(names.map((n) => Number(n.slice(0, 3))), Array.from({length:16}, (_, i)=>i+1));
  for (const migration of expected.migrationFiles) {
    const source = await readFile(root + "/migrations/" + migration.filename);
    const checksum = createHash("sha256").update(source).digest("hex");
    assert.equal(checksum, migration.sha256, "immutable migration mismatch: " + migration.filename);
  }
  assert.equal(expected.expected.tables.length, 23);
  const tableNames = expected.expected.tables.map((table) => table.name);
  assert.equal(new Set(tableNames).size, 23, "duplicate expected table");
  for (const table of expected.expected.tables) {
    assert.match(table.name, /^[a-z][a-z0-9_]*$/, "invalid expected table name");
    assert(Array.isArray(table.columns) && table.columns.length > 0, "missing table columns: " + table.name);
    const columnNames = table.columns.map((column) => column.name);
    assert.equal(new Set(columnNames).size, columnNames.length, "duplicate column: " + table.name);
  }
  assert(expected.expected.tables.every((t)=>t.rls===true));
  return true;
}

export function verifyStagingTemplate(template) {
  const entries = new Map();
  for (const line of template.split(/\r?\n/)) {
    if (!line.trim() || /^\\s*#/.test(line)) continue;
    assert.match(line, /^[A-Z][A-Z0-9_]*=/, "malformed staging environment assignment");
    const index = line.indexOf("=");
    const key = line.slice(0, index);
    assert(!entries.has(key), "duplicate staging runtime variable " + key);
    entries.set(key, line.slice(index + 1));
  }
  assert.equal(entries.get("NODE_ENV"), "production");
  assert.equal(entries.get("DATABASE_RUNTIME_MODE"), "serverless-transaction-pooler");
  assert.equal(entries.get("DATABASE_POOL_MAX"), "1");
  assert.match(entries.get("DATABASE_URL") ?? "", /sslmode=verify-full$/);
  assert.match(entries.get("SITE_URL") ?? "", /^https:\/\//);
  assert.equal(entries.get("SITE_URL"), entries.get("ALLOWED_ORIGINS"));
  assert.match(entries.get("DATABASE_CA_CERT") ?? "", /^<APPROVED_CA_PEM>$/);
  for(const key of ["MIGRATION_DATABASE_URL", "BACKUP_DATABASE_URL", "ALLOW_LOCAL_DB", "OWNER_PREVIEW", "E2E_ISOLATED", "NODE_TLS_REJECT_UNAUTHORIZED"]) {
    assert(!entries.has(key), "unsafe staging runtime variable " + key);
  }
  assert.match(entries.get("MFA_ENCRYPTION_KEY") ?? "", /^<SET_64_HEX_CHARS_IN_SECRET_STORE>$/);
  return true;
}

export async function verifyIntegratedSource(root = process.cwd()) {
  const scope = JSON.parse(await readFile(root + "/docs/W03_W05_SOURCE_CONTRACT.json", "utf8"));
  const manifest = JSON.parse(await readFile(root + "/docs/STEP_3_2D9_MIGRATION_MANIFEST.json", "utf8"));
  validateRecoveryScope(scope);
  await verifyMigrationSources(root, manifest);
  verifyStagingTemplate(await readFile(root + "/.env.staging.example", "utf8"));
  const operator = await readFile(root + "/scripts/backup-operator.ts", "utf8");
  assert.match(operator, /configuredStorage\(\)/);
  const recovery = await readFile(root + "/scripts/verify-recovery-postgres.mjs", "utf8");
  assert.match(recovery, /"--network",\s*"none"/);
  const migration = await readFile(root + "/scripts/migrate.ts", "utf8");
  assert.match(migration, /--adopt-legacy/);
  return { scope: "W03-W05 offline contracts", migrationCount: 16, targetTables: 23, liveRecoveryReady: false, stagingDeployed: false };
}

if (process.argv[1] && import.meta.url === new URL("file://" + process.argv[1]).href) {
  verifyIntegratedSource().then((result)=>console.log(JSON.stringify(result))).catch(()=>{
    console.error("W03-W05 source gate failed; inspect source and immutable migration inputs");
    process.exitCode=1;
  });
}
