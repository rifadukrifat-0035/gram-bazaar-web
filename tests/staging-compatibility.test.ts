import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { Client, Pool } from "pg";
import {
  assertLeastPrivilegeRuntimeIdentity,
  runtimeDatabasePoolConfig,
} from "../lib/db-connection";
import { validateStartupConfig } from "../lib/startup-config";
import { database, transaction } from "../lib/db";

const ca = readFileSync(new URL("./fixtures/backup-synthetic-ca.pem", import.meta.url), "utf8").trim();

const production = () => ({
  NODE_ENV: "production",
  SITE_URL: "https://staging.gram-bazaar.synthetic-domain.org",
  ALLOWED_ORIGINS: "https://staging.gram-bazaar.synthetic-domain.org",
  DATABASE_URL:
    "postgresql://commerce_runtime:synthetic-q7R9v2N8x6L4@pooler.synthetic-domain.org/store?sslmode=verify-full",
  DATABASE_RUNTIME_MODE: "serverless-transaction-pooler",
  DATABASE_POOL_MAX: "1",
  DATABASE_CA_CERT: ca,
  MFA_ENCRYPTION_KEY: Array.from({ length: 32 }, (_, i) =>
    i.toString(16).padStart(2, "0"),
  ).join(""),
});

test("staging pool is one warm-instance connection with bounded timeouts", () => {
  const config = runtimeDatabasePoolConfig(production());
  assert.equal(config.max, 1);
  assert.equal(config.connectionTimeoutMillis, 5000);
  assert.equal(config.query_timeout, 10000);
  assert.equal(config.idleTimeoutMillis, 10000);
});

test("staging TLS options reach the pg driver with CA verification and expected hostname", async () => {
  const config = runtimeDatabasePoolConfig(production());
  const expected = {
    ca: ca + "\n",
    rejectUnauthorized: true,
    servername: "pooler.synthetic-domain.org",
    minVersion: "TLSv1.2",
  };
  assert.deepEqual(config.ssl, expected);
  // sslmode is validated as verify-full on ingress, then removed solely from
  // the URL passed to pg; otherwise pg overwrites the explicit CA/TLS object.
  assert.equal(new URL(config.connectionString!).searchParams.has("sslmode"), false);
  assert.equal(new URL(config.connectionString!).hostname, expected.servername);
  const pool = new Pool(config);
  try {
    assert.deepEqual((pool as any).options.ssl, expected);
    const client = new Client(config);
    assert.deepEqual((client as any).connectionParameters.ssl, expected);
  } finally {
    await pool.end();
  }
});

test("TLS handoff refuses missing, weaker or duplicate sslmode without weakening startup", () => {
  const original = production();
  for (const url of [
    original.DATABASE_URL.replace("?sslmode=verify-full", ""),
    original.DATABASE_URL.replace("verify-full", "require"),
    original.DATABASE_URL + "&sslmode=verify-full",
    original.DATABASE_URL + "&sslmode=disable",
  ]) {
    assert.throws(() => runtimeDatabasePoolConfig({ ...original, DATABASE_URL: url }));
    assert.throws(() => validateStartupConfig({ ...original, DATABASE_URL: url }));
  }
});

test("TLS handoff preserves unrelated whitelisted connection parameters", () => {
  const env = production();
  const url = env.DATABASE_URL + "&application_name=gram-bazaar-test&connect_timeout=5";
  const config = runtimeDatabasePoolConfig({ ...env, DATABASE_URL: url });
  const driverUrl = new URL(config.connectionString!);
  assert.equal(driverUrl.searchParams.has("sslmode"), false);
  assert.equal(driverUrl.searchParams.get("application_name"), "gram-bazaar-test");
  assert.equal(driverUrl.searchParams.get("connect_timeout"), "5");
  assert.deepEqual((new Client(config) as any).connectionParameters.ssl, config.ssl);
});

test("serverless pool multiplication, missing CA and malformed CA fail closed", () => {
  assert.throws(() =>
    runtimeDatabasePoolConfig({ ...production(), DATABASE_POOL_MAX: "2" }),
  );
  assert.throws(() =>
    runtimeDatabasePoolConfig({ ...production(), DATABASE_CA_CERT: undefined }),
  );
  assert.throws(() =>
    runtimeDatabasePoolConfig({
      ...production(),
      DATABASE_CA_CERT: "not-a-certificate",
    }),
  );
});

test("runtime refuses operator migration and backup connections", () => {
  assert.throws(() =>
    validateStartupConfig({
      ...production(),
      MIGRATION_DATABASE_URL: "postgresql://operator:secret@db/db",
    }),
  );
  assert.throws(() =>
    validateStartupConfig({
      ...production(),
      BACKUP_DATABASE_URL: "postgresql://operator:secret@db/db",
    }),
  );
});

test("runtime URL cannot smuggle TLS material or pool overrides", () => {
  for (const suffix of [
    "&sslrootcert=/tmp/ca.pem",
    "&sslcert=/tmp/client.pem",
    "&sslkey=/tmp/client.key",
    "&query_timeout=0",
  ])
    assert.throws(() =>
      validateStartupConfig({
        ...production(),
        DATABASE_URL: production().DATABASE_URL + suffix,
      }),
    );
});

test("failed transactions roll back and always release the client", async () => {
  const calls: string[] = [];
  let releases = 0;
  const client = {
    async query(sql: string) {
      calls.push(sql);
      return { rows: [] };
    },
    release() {
      releases++;
    },
  };
  const pool = { async connect() { return client; } };
  await assert.rejects(
    transaction(async () => {
      throw new Error("synthetic failure");
    }, pool),
    /synthetic failure/,
  );
  assert.deepEqual(calls, [
    "BEGIN",
    "SET LOCAL search_path = public, pg_temp",
    "ROLLBACK",
  ]);
  assert.equal(releases, 1);
});

test("connection refusal surfaces instead of leaking a pool client", async () => {
  const pool = new Pool({
    connectionString: "postgresql://nobody:nothing@127.0.0.1:1/unreachable",
    max: 1,
    connectionTimeoutMillis: 200,
  });
  try {
    await assert.rejects(pool.query("SELECT 1"));
  } finally {
    await pool.end();
  }
});

const safeRuntimeIdentity = {
  rolsuper: false,
  rolcreatedb: false,
  rolcreaterole: false,
  rolreplication: false,
  rolbypassrls: false,
  switched_identity: false,
  member_of_privileged_role: false,
  owns_database: false,
  owns_public_schema: false,
  owns_public_object: false,
  can_create_in_database: false,
  can_create_in_public: false,
};

test("runtime identity rejects any prohibited privilege flag", async () => {
  await assert.doesNotReject(
    assertLeastPrivilegeRuntimeIdentity({
      async query() { return { rows: [safeRuntimeIdentity] }; },
    }),
  );
  for (const flag of Object.keys(safeRuntimeIdentity)) {
    await assert.rejects(
      assertLeastPrivilegeRuntimeIdentity({
        async query() {
          return { rows: [{ ...safeRuntimeIdentity, [flag]: true }] };
        },
      }),
      /privileged/,
      flag,
    );
  }
});

test("runtime role probe fails closed on missing or incomplete catalog evidence", async () => {
  for (const rows of [
    [],
    [{ rolsuper: false }],
    [{ ...safeRuntimeIdentity, rolbypassrls: null }],
    [{ ...safeRuntimeIdentity, switched_identity: "false" }],
  ]) {
    await assert.rejects(
      assertLeastPrivilegeRuntimeIdentity({ async query() { return { rows }; } }),
      /privileged/,
    );
  }
});

test("failed warm-worker initialization clears only the rejected cached attempt", async () => {
  const state = globalThis as typeof globalThis & { gramDB?: Promise<unknown> };
  const previous = state.gramDB;
  try {
    const rejected = Promise.reject(new Error("synthetic connection refusal"));
    state.gramDB = rejected;
    const results = await Promise.allSettled([database(), database()]);
    assert.equal(results.length, 2);
    for (const result of results) {
      assert.equal(result.status, "rejected");
      if (result.status === "rejected")
        assert.match(String(result.reason), /synthetic connection refusal/);
    }
    assert.equal(state.gramDB, undefined, "a failed first attempt must permit retry");

    const healthy = { query: async () => ({ rows: [{ ok: true }] }) };
    state.gramDB = Promise.resolve(healthy);
    assert.equal(await database(), healthy, "a later attempt must be usable");

    const old = Promise.reject(new Error("stale failure"));
    state.gramDB = old;
    const staleWaiter = database();
    const newer = Promise.resolve(healthy);
    state.gramDB = newer;
    await assert.rejects(staleWaiter, /stale failure/);
    assert.equal(state.gramDB, newer, "a stale waiter must not clear a newer attempt");
  } finally {
    if (previous === undefined) delete state.gramDB;
    else state.gramDB = previous;
  }
});

test("startup rejects invalid, combined and non-CA PEM before connecting", () => {
  const leaf = readFileSync(
    new URL("./fixtures/backup-synthetic-pooler.pem", import.meta.url), "utf8",
  ).trim();
  for (const value of [
    "-----BEGIN CERTIFICATE-----\nYWJj\n-----END CERTIFICATE-----",
    JSON.stringify(ca),
    ca + "\n" + ca,
    leaf,
  ]) {
    const env = { ...production(), DATABASE_CA_CERT: value };
    assert.throws(() => runtimeDatabasePoolConfig(env), /DATABASE_CA_CERT/);
    assert.throws(() => validateStartupConfig(env), { category: "database.ca" });
  }
});

test("pg receives the same CA for multiline, CRLF and escaped-newline settings", () => {
  for (const value of [ca, ca.replaceAll("\n", "\r\n"), ca.replaceAll("\n", "\\n")]) {
    const config = runtimeDatabasePoolConfig({ ...production(), DATABASE_CA_CERT: value });
    assert.deepEqual((new Client(config) as any).connectionParameters.ssl, {
      ca: ca + "\n",
      rejectUnauthorized: true,
      servername: "pooler.synthetic-domain.org",
      minVersion: "TLSv1.2",
    });
  }
});
