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
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const result = reconcile(
    JSON.parse(readFileSync("docs/STEP_3_2D9_MIGRATION_MANIFEST.json", "utf8")),
  );
  const file = "docs/STEP_3_2D9_RECONCILIATION_MATRIX.json";
  if (process.argv[2] === "--write" && process.argv.length === 3)
    writeFileSync(file, JSON.stringify(result, null, 2) + "\n");
  else if (process.argv[2] === "--check" && process.argv.length === 3)
    assert.deepEqual(result, JSON.parse(readFileSync(file, "utf8")));
  else throw new Error("Use --write or --check");
}
