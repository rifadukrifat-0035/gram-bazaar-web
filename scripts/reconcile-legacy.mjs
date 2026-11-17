// Historical owner-supplied catalog summary, dated 2026-11-17; never refreshed here.
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
export const observedTables = [
  "audit",
  "carts",
  "categories",
  "customer_notes",
  "events",
  "inventory",
  "media",
  "orders",
  "preferences",
  "products",
  "rate_limits",
  "reviews",
  "sessions",
  "settings",
  "users",
];
export const observedForeignKeys = [
  ["carts", "user_id", "users"],
  ["inventory", "product_id", "products"],
  ["orders", "user_id", "users"],
  ["preferences", "user_id", "users"],
  ["products", "category", "categories"],
  ["reviews", "order_id", "orders"],
  ["reviews", "product_id", "products"],
  ["reviews", "user_id", "users"],
  ["sessions", "user_id", "users"],
];
export function reconcile(manifest) {
  const tables = manifest.expected.tables;
  const comparison = (status, expected, historical, evidence) => ({
    status,
    expected,
    historical,
    evidence,
  });
  const historical =
    "Owner-provided read-only audit summary as of 2026-11-17; not a fresh audit";
  return {
    formatVersion: 1,
    historicalEvidence: historical,
    currentRowCount: { status: "unknown", value: null },
    aggregate: {
      tables: comparison(
        "verified-difference",
        tables.length,
        15,
        "Complete historical table-name inventory versus executed source target",
      ),
      columns: comparison(
        "verified-difference",
        tables.reduce((n, t) => n + t.columns.length, 0),
        88,
        "Aggregate only; no column identities inferred",
      ),
      primaryKeys: comparison(
        "verified-difference",
        tables.flatMap((t) => t.constraints).filter((c) => c.kind === "p")
          .length,
        15,
        "Aggregate counts only",
      ),
      foreignKeys: comparison(
        "verified-difference",
        tables.flatMap((t) => t.constraints).filter((c) => c.kind === "f")
          .length,
        9,
        "Aggregate counts and nine source-column/target-table relationships supplied",
      ),
      indexes: comparison(
        "verified-difference",
        tables.flatMap((t) => t.indexes).length,
        22,
        "Aggregate only; no legacy index definitions supplied",
      ),
      policies: comparison(
        "verified-match",
        0,
        0,
        "Executed target and historical audit both have zero public policies",
      ),
      triggers: comparison(
        "verified-match",
        0,
        0,
        "User-defined public table triggers only",
      ),
    },
    tables: tables.map((t) => {
      const seen = observedTables.includes(t.name);
      const unknown = () =>
        comparison(
          seen ? "unknown" : "not-applicable",
          null,
          null,
          seen
            ? "No reliable legacy definitions supplied"
            : "Table absent from complete historical inventory",
        );
      return {
        table: t.name,
        expectedManifestPointer: `expected.tables[name=${t.name}]`,
        existence: comparison(
          seen ? "verified-match" : "verified-difference",
          true,
          seen,
          historical,
        ),
        columns: {
          ...unknown(),
          expected: t.columns,
          verifiedLegacyColumns: null,
          provablyMissingColumns: null,
          provablyAdditionalColumns: null,
        },
        primaryKeys: {
          ...unknown(),
          expected: t.constraints.filter((c) => c.kind === "p"),
          historical: seen ? { count: 1, definition: null } : null,
          presenceStatus: seen ? "verified-match" : "not-applicable",
        },
        foreignKeys: {
          ...unknown(),
          expected: t.constraints.filter((c) => c.kind === "f"),
          historical: seen
            ? observedForeignKeys
                .filter((f) => f[0] === t.name)
                .map(([, column, target]) => ({ column, target }))
            : null,
          relationshipStatus: seen ? "verified-match" : "not-applicable",
          evidence:
            "Only source column and target table match; target columns, actions, deferrability, validation and names remain unknown",
        },
        indexes: { ...unknown(), expected: t.indexes },
        uniquesAndChecks: {
          ...unknown(),
          expected: t.constraints.filter((c) => ["u", "c"].includes(c.kind)),
        },
        rls: comparison(
          seen ? "verified-match" : "not-applicable",
          true,
          seen ? true : null,
          "Enabled status only; legacy FORCE RLS unknown",
        ),
        policies: comparison(
          seen ? "verified-match" : "not-applicable",
          t.policies,
          seen ? [] : null,
          historical,
        ),
        triggers: comparison(
          seen ? "verified-match" : "not-applicable",
          t.triggers,
          seen ? [] : null,
          historical,
        ),
        functions: comparison(
          "unknown",
          [],
          null,
          "Source creates no functions; historical function inventory absent",
        ),
        extensions: comparison(
          "unknown",
          [],
          null,
          "No migration CREATE EXTENSION or explicit extension object dependency; legacy expression/type dependencies unknown",
        ),
        ownership: comparison(
          "inferred",
          t.owner,
          seen ? "postgres" : null,
          "Historical table owner verified; expected owner depends on executing migration role, fixture uses postgres",
        ),
        privileges: { ...unknown(), expectedEffectiveTableAcl: t.acl },
      };
    }),
    historicalExtensions: [
      ["plpgsql", "1.0"],
      ["pgcrypto", "1.3"],
      ["uuid-ossp", "1.1"],
      ["pg_stat_statements", "1.11"],
      ["supabase_vault", "0.3.1"],
    ],
    managedSchemas: {
      auth: { tables: 27, rlsEnabled: 16 },
      storage: {
        tables: 10,
        rlsEnabled: 10,
        buckets: 0,
        objects: 0,
        buckets_vectors: 0,
      },
      realtime: { tables: 3, rlsEnabled: 1 },
      vault: { tables: 1 },
      other: ["extensions", "graphql", "graphql_public", "pgbouncer"],
      status: "unknown",
      evidence:
        "Historical counts only; recovery excluded from public archive and requires provider-supported procedure",
    },
    migrationHistory: comparison(
      "unknown",
      "001–016 source target without ledger",
      "Empty Supabase listing; public.schema_migrations absent; managed histories separate",
      "No applied-version inference or adoption. Source target is not an existing migration history.",
    ),
  };
}
const catalogGroups = [
  ["columns", "missingColumns"],
  ["indexes", "missingIndexes"],
  ["constraints", "missingConstraints"],
];

export function reconcileCatalog(manifest, audit) {
  const { tables, functions } = manifest.expected;
  assert.equal(audit.formatVersion, 1);
  assert.equal(audit.schema, "public");
  const missingTables = new Set(audit.missingTables);
  assert.equal(missingTables.size, audit.missingTables.length);
  for (const name of missingTables)
    assert(
      tables.some((table) => table.name === name),
      `Unknown target table: ${name}`,
    );
  const shared = tables.filter((table) => !missingTables.has(table.name));
  assert.equal(shared.length, audit.counts.tables);
  for (const [group, field] of catalogGroups)
    for (const [name, missing] of Object.entries(audit[field])) {
      const table = shared.find((candidate) => candidate.name === name);
      assert(table, `Expected an existing target table: ${name}`);
      assert.equal(new Set(missing).size, missing.length);
      for (const object of missing)
        assert(
          table[group].some((entry) => entry.name === object),
          `Unknown target ${group} entry: ${name}.${object}`,
        );
    }

  const count = (values, group, filter = () => true) =>
    values.flatMap((table) => table[group]).filter(filter).length;
  const compare = (expected, historical) => ({
    status: expected === historical ? "verified-match" : "verified-difference",
    expected,
    historical,
  });
  const unknown = { status: "unknown" };
  const historical = reconcile(manifest);
  return {
    formatVersion: 1,
    evidence: {
      catalog: "STEP_3_2D10_CATALOG_EVIDENCE.json",
      observedOn: audit.observedOn,
      catalogFormatVersion: audit.formatVersion,
      target: "STEP_3_2D9_MIGRATION_MANIFEST.json",
      earlierSummary: "STEP_3_2D9_RECONCILIATION_MATRIX.json",
    },
    aggregate: {
      tables: compare(tables.length, audit.counts.tables),
      columns: compare(count(tables, "columns"), audit.counts.columns),
      primaryKeys: compare(
        count(tables, "constraints", (c) => c.kind === "p"),
        audit.counts.primaryKeys,
      ),
      foreignKeys: compare(
        count(tables, "constraints", (c) => c.kind === "f"),
        audit.counts.foreignKeys,
      ),
      indexes: compare(count(tables, "indexes"), audit.counts.indexes),
      constraints: compare(
        count(tables, "constraints"),
        audit.counts.constraints,
      ),
      existingColumnTypeOrNullabilityMismatches: compare(
        0,
        audit.existingColumnTypeOrNullabilityMismatchesReported,
      ),
    },
    security: {
      rlsEnabledSharedTables: compare(
        shared.filter((t) => t.rls).length,
        audit.security.rlsEnabledTables,
      ),
      forceRlsEnabledSharedTables: compare(
        shared.filter((t) => t.forceRls).length,
        audit.security.forceRlsEnabledTables,
      ),
      policies: compare(count(tables, "policies"), audit.security.policies),
      userDefinedSqlFunctions: compare(
        functions.length,
        audit.security.userDefinedSqlFunctions,
      ),
      sharedTableOwner: {
        ...compare(
          shared.every((t) => t.owner === audit.security.tableOwner)
            ? audit.security.tableOwner
            : null,
          audit.security.tableOwner,
        ),
        appliesTo:
          "Executed fixture ownership. Future ownership depends on the migration role.",
      },
      explicitTablePrivilegeRolesObserved:
        audit.security.explicitTablePrivilegeRoles,
      exactAclComparison: {
        ...unknown,
        reason:
          "Per-table ACL entries, grantors, grant options, memberships and default privileges unavailable. Fixture ACL is not a Supabase role baseline.",
      },
    },
    tables: tables.map((table) => {
      const older = historical.tables.find(
        (entry) => entry.table === table.name,
      );
      const absent = missingTables.has(table.name);
      return {
        table: table.name,
        targetManifestPointer: `expected.tables[name=${table.name}]`,
        existence: compare(true, !absent),
        ...Object.fromEntries(
          catalogGroups.map(([group, field]) => {
            if (absent) return [group, { status: "not-applicable" }];
            const missing = audit[field][table.name] ?? [];
            return [
              group,
              {
                observedMissing: table[group]
                  .filter((entry) => missing.includes(entry.name))
                  .map((target) => ({
                    status: "verified-difference",
                    target,
                    historical: "absent",
                  })),
                remainingTargetCandidates: {
                  status: "inferred",
                  names: table[group]
                    .filter((entry) => !missing.includes(entry.name))
                    .map((entry) => entry.name),
                  reason:
                    "Target complement only. The audit summary supplies no individual observed definitions or evidence of absence of additional objects.",
                },
                exactExistingDefinitions: unknown,
                additionalLegacyObjects: unknown,
              },
            ];
          }),
        ),
        primaryKeyDefinitions: absent
          ? { status: "not-applicable" }
          : {
              ...unknown,
              earlierPresence: older.primaryKeys.presenceStatus,
              target: older.primaryKeys.expected,
            },
        foreignKeyDefinitions: absent
          ? { status: "not-applicable" }
          : {
              ...unknown,
              earlierRelationships: older.foreignKeys.historical,
              target: older.foreignKeys.expected,
            },
      };
    }),
    migrationHistory: {
      ...unknown,
      earlierObservation: historical.migrationHistory.historical,
      reason:
        "The catalog summary contains no version or checksum history. Object presence cannot establish applied versions.",
    },
    currentRowCounts: unknown,
  };
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const read = (file) => JSON.parse(readFileSync(`docs/${file}.json`, "utf8"));
  const manifest = read("STEP_3_2D9_MIGRATION_MANIFEST");
  const previous = "STEP_3_2D9_RECONCILIATION_MATRIX";
  const current = "STEP_3_2D11_RECONCILIATION";
  const latest = () =>
    reconcileCatalog(manifest, read("STEP_3_2D10_CATALOG_EVIDENCE"));
  const write = (file, result) =>
    writeFileSync(`docs/${file}.json`, JSON.stringify(result, null, 2) + "\n");

  assert.equal(
    process.argv.length,
    3,
    "Use --check, --write or --write-catalog",
  );
  switch (process.argv[2]) {
    case "--check":
      assert.deepEqual(reconcile(manifest), read(previous));
      assert.deepEqual(latest(), read(current));
      break;
    case "--write":
      write(previous, reconcile(manifest));
      break;
    case "--write-catalog":
      write(current, latest());
      break;
    default:
      throw new Error("Use --check, --write or --write-catalog");
  }
}
