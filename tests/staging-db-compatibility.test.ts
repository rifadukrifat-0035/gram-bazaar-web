import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildRuntimePoolConfig,
  runtimeDbMode,
  validateOperatorConnectionSeparation,
} from "../lib/db-runtime-config";
import { validateStartupConfig } from "../lib/startup-config";
import { transaction } from "../lib/db";
import { Pool } from "pg";

const TEST_CA = "-----BEGIN CERTIFICATE-----\nMIIDMTCCAhmgAwIBAgIUJCn/PChqFkxAspz803FomqP7z8UwDQYJKoZIhvcNAQEL\nBQAwKDEmMCQGA1UEAwwdR3JhbSBCYXphYXIgU3ludGhldGljIFRlc3QgQ0EwHhcN\nMjYxMTA5MDg0ODM3WhcNMjYxMTExMDg0ODM3WjAoMSYwJAYDVQQDDB1HcmFtIEJh\nemFhciBTeW50aGV0aWMgVGVzdCBDQTCCASIwDQYJKoZIhvcNAQEBBQADggEPADCC\nAQoCggEBAN5c2d12sAi63fx5nCaHTYz25W5iHhzTHahJ30mIEnaj4Q5ywe6lcZEg\nmMrdD86g7N5Cg5vTVgm8fO5Ccm1uM8e/AIKu5bPbUuvoZGdjrZFuOVO3C8bQpjn8\n+RgYx1nkBQcNsvpVsq5el31aFDFWvdIdwnsfWI2WoOIxnRFx7rklgmABuBH93xC5\nnaErs1RqVfbS4sWBNKgQah1iG6XOVyJdJFrZI0iSAphJTHKdNaaHBuF7kFkto28k\nYVc9t4HKDbpBIzj7Lsq6tPjr/nug6DFxYvJSO5/eDwWKUt3hyyrqrK4snZ2R9Pww\n+8nGc7FgQPAHux1rsMcmCsElzp+5RN0CAwEAAaNTMFEwHQYDVR0OBBYEFJpNMWbZ\nPw6UtNEFuCvaB9O+deatMB8GA1UdIwQYMBaAFJpNMWbZPw6UtNEFuCvaB9O+deat\nMA8GA1UdEwEB/wQFMAMBAf8wDQYJKoZIhvcNAQELBQADggEBAKLrnxI7bXgH8HZA\n0kma7jeGVcegn/o2sE205iqUwgiS95rvvfUa/CSb46E67oYj6/u0FIyBEjYhS02/\nwAkzZmFNbkQtJ+BUTMDAMwlAKaJ3mC8We6JCDZ8jprE+3xHsp4CkMCKi7njoS9G7\nIs+ah8DeA46KX2W0DRBu1lkUdf6xoV63fovr2568enR5kEfCQeZr1x4mtssKYuyP\nCvU1mA/YBYLI7TGvPYF+67JBI/J9myXOVqJThuguA2oPZPfk8ZDuOvkvfjsjCA9y\nRYUmQtkLAkYMm+Sv+lgYQs8p76FwIT4tIFemDJk0u+N8fYBMGNu1k76alvZlzHFx\noXmvRqM=\n-----END CERTIFICATE-----";
const MFA_KEY = Array.from({ length: 32 }, (_, i) =>
  i.toString(16).padStart(2, "0"),
).join("");

function production(overrides: Record<string, string | undefined> = {}) {
  return {
    NODE_ENV: "production",
    SITE_URL: "https://staging.gram-bazaar.synthetic-domain.org",
    ALLOWED_ORIGINS: "https://staging.gram-bazaar.synthetic-domain.org",
    DATABASE_URL:
      "postgresql://commerce_runtime:Strong-Runtime-Canary-2026@aws-0-region.pooler.synthetic-domain.org:6543/postgres?sslmode=verify-full&application_name=gram-bazaar-staging",
    DATABASE_RUNTIME_MODE: "serverless",
    DATABASE_CA_CERT: TEST_CA,
    MFA_ENCRYPTION_KEY: MFA_KEY,
    ...overrides,
  };
}

test("serverless runtime pool is one warm-instance connection and explicit verified TLS", () => {
  const config = buildRuntimePoolConfig(production());
  assert.equal(config.max, 1);
  assert.equal(config.allowExitOnIdle, true);
  assert.equal(config.ssl?.rejectUnauthorized, true);
  assert.equal(
    config.ssl?.servername,
    "aws-0-region.pooler.synthetic-domain.org",
  );
  assert.equal(config.ssl?.ca, TEST_CA);
  assert.doesNotMatch(config.connectionString, /sslmode=/);
  assert.match(config.connectionString, /application_name=gram-bazaar-staging/);
});

test("serverless pool refuses multiplication above one per warm instance", () => {
  assert.throws(
    () => buildRuntimePoolConfig(production({ DATABASE_POOL_MAX: "2" })),
    /Runtime database configuration is incomplete or unsafe/,
  );
  assert.throws(
    () => buildRuntimePoolConfig(production({ DATABASE_POOL_MAX: "999" })),
    /Runtime database configuration is incomplete or unsafe/,
  );
});

test("persistent mode is bounded separately and local/test defaults remain compatible", () => {
  assert.equal(
    runtimeDbMode({ NODE_ENV: "test" }),
    "persistent",
  );
  const local = buildRuntimePoolConfig({
    NODE_ENV: "test",
    DATABASE_URL: "postgresql://local@localhost/test",
  });
  assert.equal(local.max, 5);
  assert.equal(local.ssl, undefined);
  const persistent = buildRuntimePoolConfig(
    production({
      DATABASE_RUNTIME_MODE: "persistent",
      DATABASE_POOL_MAX: "6",
    }),
  );
  assert.equal(persistent.max, 6);
  assert.equal(persistent.allowExitOnIdle, false);
  assert.throws(
    () =>
      buildRuntimePoolConfig(
        production({
          DATABASE_RUNTIME_MODE: "persistent",
          DATABASE_POOL_MAX: "21",
        }),
      ),
    /Runtime database configuration is incomplete or unsafe/,
  );
});

test("production TLS fails closed for missing, malformed or private-key material", () => {
  for (const DATABASE_CA_CERT of [
    undefined,
    "not a certificate",
    "-----BEGIN " + "PRIVATE KEY-----\nsynthetic\n-----END PRIVATE KEY-----",
  ]) {
    assert.throws(
      () => buildRuntimePoolConfig(production({ DATABASE_CA_CERT })),
      /Runtime database configuration is incomplete or unsafe/,
    );
  }
});

test("TLS URL cannot override the explicit CA-backed pg ssl object", () => {
  for (const parameter of ["sslrootcert=/tmp/root.crt", "sslcert=/tmp/client.crt", "sslkey=/tmp/client.key"]) {
    assert.throws(
      () =>
        buildRuntimePoolConfig(
          production({
            DATABASE_URL:
              "postgresql://commerce_runtime:Strong-Runtime-Canary-2026@db.synthetic-domain.org:5432/postgres?sslmode=verify-full&" +
              parameter,
          }),
        ),
      /Runtime database configuration is incomplete or unsafe/,
    );
  }
  assert.throws(
    () =>
      buildRuntimePoolConfig(
        production({
          DATABASE_URL:
            "postgresql://commerce_runtime:Strong-Runtime-Canary-2026@db.synthetic-domain.org:5432/postgres?sslmode=require",
        }),
      ),
    /Runtime database configuration is incomplete or unsafe/,
  );
});

test("runtime and migration/recovery connection paths cannot collapse together", () => {
  const same = production({
    MIGRATION_DATABASE_URL:
      "postgresql://commerce_runtime:Strong-Runtime-Canary-2026@aws-0-region.pooler.synthetic-domain.org:6543/postgres?sslmode=verify-full&application_name=gram-bazaar-staging",
  });
  assert.throws(
    () => validateOperatorConnectionSeparation(same),
    /Runtime database configuration is incomplete or unsafe/,
  );
  assert.throws(
    () =>
      validateOperatorConnectionSeparation(
        production({
          MIGRATION_DATABASE_URL:
            "postgresql://migration_operator:Strong-Operator-Canary-2026@direct.synthetic-domain.org:5432/postgres?sslmode=verify-full",
        }),
      ),
    /Runtime database configuration is incomplete or unsafe/,
  );
  assert.doesNotThrow(() =>
    validateOperatorConnectionSeparation({
      NODE_ENV: "test",
      DATABASE_URL: "postgresql://runtime@localhost/test",
      MIGRATION_DATABASE_URL: "postgresql://operator@localhost/test",
    }),
  );
});

test("production startup accepts complete serverless staging shape and rejects privileged runtime identity", () => {
  assert.doesNotThrow(() => validateStartupConfig(production()));
  for (const user of ["postgres", "postgres.projectref", "supabase_admin", "service_role", "anon", "authenticated"]) {
    const url = new URL(production().DATABASE_URL!);
    url.username = user;
    assert.throws(
      () => validateStartupConfig(production({ DATABASE_URL: url.toString() })),
      /Production startup configuration is incomplete or unsafe/,
    );
  }
});

test("transaction always rolls back failed work and releases checked-out client", async () => {
  const calls: string[] = [];
  const client = {
    query: async (sql: string) => {
      calls.push(sql);
      return { rows: [] };
    },
    release: () => calls.push("RELEASE"),
  };
  const pool = { connect: async () => client };
  await assert.rejects(
    () =>
      transaction(async (tx) => {
        await tx.query("SELECT 1");
        throw new Error("synthetic transaction failure");
      }, pool),
    /synthetic transaction failure/,
  );
  assert.deepEqual(calls, ["BEGIN", "SELECT 1", "ROLLBACK", "RELEASE"]);
});


test("refused runtime connection fails within the configured bounded timeout", async () => {
  const config = buildRuntimePoolConfig({
    NODE_ENV: "test",
    DATABASE_URL: "postgresql://nobody@127.0.0.1:1/not_used",
    DATABASE_RUNTIME_MODE: "serverless",
    DATABASE_CONNECT_TIMEOUT_MS: "100",
    DATABASE_QUERY_TIMEOUT_MS: "100",
    DATABASE_IDLE_TIMEOUT_MS: "100",
  });
  const pool = new Pool(config);
  try {
    await assert.rejects(pool.query("SELECT 1"));
  } finally {
    await pool.end();
  }
});
