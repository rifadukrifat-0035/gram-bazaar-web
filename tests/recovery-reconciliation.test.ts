import assert from "node:assert/strict";
import { test } from "node:test";
import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import {
  acceptSyntheticRecovery,
  type SyntheticRecoveryEvidence,
} from "../lib/recovery-evidence";
import {
  reconcile,
  reconcileCatalog,
  observedTables,
  observedForeignKeys,
} from "../scripts/reconcile-legacy.mjs";
const manifest = JSON.parse(
  await readFile("docs/STEP_3_2D9_MIGRATION_MANIFEST.json", "utf8"),
);
const matrix = JSON.parse(
  await readFile("docs/STEP_3_2D9_RECONCILIATION_MATRIX.json", "utf8"),
);
test("manifest pins all actual 001–016 sources and PostgreSQL evidence", async () => {
  const files = (await readdir("migrations"))
    .filter((f) => /^\d{3}_.*\.sql$/.test(f))
    .sort();
  assert.equal(files.length, 16);
  assert.deepEqual(
    manifest.migrationFiles.map((m: { filename: string }) => m.filename),
    files,
  );
  for (const m of manifest.migrationFiles)
    assert.equal(
      m.sha256,
      createHash("sha256")
        .update(await readFile("migrations/" + m.filename))
        .digest("hex"),
    );
  assert.equal(manifest.expected.tables.length, 23);
  assert.equal(
    manifest.expected.tables.reduce(
      (n: number, t: { columns: unknown[] }) => n + t.columns.length,
      0,
    ),
    182,
  );
});
test("historical comparison is reproducible and never invents missing legacy columns", () => {
  assert.deepEqual(reconcile(manifest), matrix);
  assert.equal(observedTables.length, 15);
  assert.equal(observedForeignKeys.length, 9);
  assert.equal(matrix.currentRowCount.status, "unknown");
  for (const t of matrix.tables) {
    assert.equal(
      t.columns.status,
      observedTables.includes(t.table) ? "unknown" : "not-applicable",
    );
    assert.equal(t.columns.verifiedLegacyColumns, null);
    assert.equal(t.columns.provablyMissingColumns, null);
    assert.equal(t.columns.provablyAdditionalColumns, null);
    assert.equal(
      t.privileges.status,
      observedTables.includes(t.table) ? "unknown" : "not-applicable",
    );
  }
  assert.equal(matrix.migrationHistory.status, "unknown");
});
test("versioned catalog evidence pins only the supplied historical gaps and security facts", async () => {
  const audit = JSON.parse(
    await readFile("docs/STEP_3_2D10_CATALOG_EVIDENCE.json", "utf8"),
  );
  const report = JSON.parse(
    await readFile("docs/STEP_3_2D11_RECONCILIATION.json", "utf8"),
  );
  assert.deepEqual(reconcileCatalog(manifest, audit), report);
  assert.equal(report.evidence.observedOn, "2026-11-18");
  assert.deepEqual(report.aggregate.columns, {
    status: "verified-difference",
    expected: 182,
    historical: 88,
  });
  assert.equal(
    report.aggregate.existingColumnTypeOrNullabilityMismatches.status,
    "verified-match",
  );
  assert.equal(
    report.security.forceRlsEnabledSharedTables.status,
    "verified-match",
  );
  assert.equal(report.security.exactAclComparison.status, "unknown");
  assert.equal(report.migrationHistory.status, "unknown");
  assert.equal(report.currentRowCounts.status, "unknown");
  const shared = report.tables.filter(
    (table: (typeof report.tables)[number]) =>
      table.existence.status === "verified-match",
  );
  assert.deepEqual(
    shared.map((table: (typeof report.tables)[number]) => table.table),
    observedTables,
  );
  assert.equal(report.tables.length - shared.length, 8);
  for (const [group, count] of [
    ["columns", 22],
    ["indexes", 8],
    ["constraints", 11],
  ] as const) {
    assert.equal(
      shared.flatMap(
        (table: (typeof report.tables)[number]) => table[group].observedMissing,
      ).length,
      count,
    );
    for (const table of shared) {
      assert.equal(table[group].remainingTargetCandidates.status, "inferred");
      assert.equal(table[group].exactExistingDefinitions.status, "unknown");
      assert.equal(table[group].additionalLegacyObjects.status, "unknown");
    }
  }
  assert.equal(
    report.tables.find(
      (table: (typeof report.tables)[number]) => table.table === "staff_mfa",
    ).columns.status,
    "not-applicable",
  );
});

test("catalog reconciliation refuses missing-object claims that do not resolve in the manifest", async () => {
  const audit = JSON.parse(
    await readFile("docs/STEP_3_2D10_CATALOG_EVIDENCE.json", "utf8"),
  );
  audit.missingIndexes.orders.push("orders_does_not_exist");
  assert.throws(
    () => reconcileCatalog(manifest, audit),
    /Unknown target indexes entry/,
  );
});
test("offline evidence acceptance rejects scope, version, migration checksum, ownership and ACL drift", () => {
  const reference: SyntheticRecoveryEvidence = {
    formatVersion: 1,
    scope: "public-application",
    migrationFiles: manifest.migrationFiles,
    catalog: manifest.expected,
  };
  assert.equal(
    acceptSyntheticRecovery(structuredClone(reference), reference)
      .realRecoveryReady,
    false,
  );
  const mutations = [
    (r: Record<string, unknown>) => {
      r.formatVersion = 2;
    },
    (r: Record<string, unknown>) => {
      r.scope = "complete-supabase";
    },
    (r: Record<string, unknown>) => {
      r.migrationFiles = [];
    },
    (r: Record<string, unknown>) => {
      r.catalog = {};
    },
  ];
  for (const mutate of mutations) {
    const r = structuredClone(reference);
    mutate(r);
    assert.throws(() => acceptSyntheticRecovery(r, reference));
  }
  for (const property of ["owner", "acl"]) {
    const r = structuredClone(reference);
    (r.catalog as typeof manifest.expected).tables[0][property] = "unexpected";
    assert.throws(() => acceptSyntheticRecovery(r, reference));
  }
  const altered = structuredClone(reference);
  altered.migrationFiles[0].sha256 = "0".repeat(64);
  assert.throws(() => acceptSyntheticRecovery(altered, reference));
});
test("recovery harness stays isolated, creates no ledger and has no live activation surface", async () => {
  const runner = await readFile("scripts/verify-recovery-postgres.mjs", "utf8");
  const fixture = await readFile("scripts/verify-recovery-postgres.ts", "utf8");
  assert.match(runner, /"--network",\s*"none"/);
  assert.match(runner, /"--pull=never"/);
  assert.match(runner, /"--tmpfs",\s*"\/var\/lib\/postgresql\/data"/);
  assert.match(runner, /--host=unix:\/\/\/var\/run\/docker.sock/);
  assert.match(fixture, /PGHOST: "\/var\/run\/postgresql"/);
  for (const source of [
    runner,
    fixture,
    await readFile("lib/recovery-evidence.ts", "utf8"),
  ])
    assert(
      !/process\.env|dotenv|fetch\s*\(|from ['"]pg['"]|CREATE TABLE.*schema_migrations|--adopt-legacy|--publish/.test(
        source,
      ),
    );
});
