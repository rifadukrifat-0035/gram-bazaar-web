import { test } from "node:test";
import assert from "node:assert/strict";
import { Pool } from "pg";
import {
  assertLeastPrivilegeRuntimeIdentity,
  runtimeDatabasePoolConfig,
} from "../lib/db-connection";
import { validateStartupConfig } from "../lib/startup-config";
import { transaction } from "../lib/db";

const ca = `-----BEGIN CERTIFICATE-----
U1lOVEhFVElDLUNBLUZPUi1DT05GSUctU0hBUEUtVEVTVC1PTkxZ
-----END CERTIFICATE-----`;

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
  const pool = new Pool(config);
  try {
    assert.deepEqual((pool as any).options.ssl, expected);
  } finally {
    await pool.end();
  }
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
      DATABASE_CA_CERT: "-----BEGIN PRIVATE KEY-----\nnope\n-----END PRIVATE KEY-----",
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
  assert.deepEqual(calls, ["BEGIN", "ROLLBACK"]);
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


test("runtime identity rejects superuser, role-admin and database/schema ownership", async () => {
  const safe = {
    rolsuper: false,
    rolcreatedb: false,
    rolcreaterole: false,
    rolreplication: false,
    owns_database: false,
    owns_public_schema: false,
  };
  await assert.doesNotReject(
    assertLeastPrivilegeRuntimeIdentity({
      async query() { return { rows: [safe] }; },
    }),
  );
  for (const flag of [
    "rolsuper",
    "rolcreatedb",
    "rolcreaterole",
    "rolreplication",
    "owns_database",
    "owns_public_schema",
  ]) {
    await assert.rejects(
      assertLeastPrivilegeRuntimeIdentity({
        async query() { return { rows: [{ ...safe, [flag]: true }] }; },
      }),
      /privileged/,
    );
  }
});
