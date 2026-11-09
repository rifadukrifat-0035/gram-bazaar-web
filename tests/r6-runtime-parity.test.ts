import { test } from "node:test";
import assert from "node:assert/strict";
import { GET } from "../app/api/[...path]/route";
import { database } from "../lib/db";
import { resetRuntimeConfigCache } from "../lib/config";
const SYNTHETIC_STAGING_CA = "-----BEGIN CERTIFICATE-----\nMIIDMTCCAhmgAwIBAgIUJCn/PChqFkxAspz803FomqP7z8UwDQYJKoZIhvcNAQEL\nBQAwKDEmMCQGA1UEAwwdR3JhbSBCYXphYXIgU3ludGhldGljIFRlc3QgQ0EwHhcN\nMjYxMTA5MDg0ODM3WhcNMjYxMTExMDg0ODM3WjAoMSYwJAYDVQQDDB1HcmFtIEJh\nemFhciBTeW50aGV0aWMgVGVzdCBDQTCCASIwDQYJKoZIhvcNAQEBBQADggEPADCC\nAQoCggEBAN5c2d12sAi63fx5nCaHTYz25W5iHhzTHahJ30mIEnaj4Q5ywe6lcZEg\nmMrdD86g7N5Cg5vTVgm8fO5Ccm1uM8e/AIKu5bPbUuvoZGdjrZFuOVO3C8bQpjn8\n+RgYx1nkBQcNsvpVsq5el31aFDFWvdIdwnsfWI2WoOIxnRFx7rklgmABuBH93xC5\nnaErs1RqVfbS4sWBNKgQah1iG6XOVyJdJFrZI0iSAphJTHKdNaaHBuF7kFkto28k\nYVc9t4HKDbpBIzj7Lsq6tPjr/nug6DFxYvJSO5/eDwWKUt3hyyrqrK4snZ2R9Pww\n+8nGc7FgQPAHux1rsMcmCsElzp+5RN0CAwEAAaNTMFEwHQYDVR0OBBYEFJpNMWbZ\nPw6UtNEFuCvaB9O+deatMB8GA1UdIwQYMBaAFJpNMWbZPw6UtNEFuCvaB9O+deat\nMA8GA1UdEwEB/wQFMAMBAf8wDQYJKoZIhvcNAQELBQADggEBAKLrnxI7bXgH8HZA\n0kma7jeGVcegn/o2sE205iqUwgiS95rvvfUa/CSb46E67oYj6/u0FIyBEjYhS02/\nwAkzZmFNbkQtJ+BUTMDAMwlAKaJ3mC8We6JCDZ8jprE+3xHsp4CkMCKi7njoS9G7\nIs+ah8DeA46KX2W0DRBu1lkUdf6xoV63fovr2568enR5kEfCQeZr1x4mtssKYuyP\nCvU1mA/YBYLI7TGvPYF+67JBI/J9myXOVqJThuguA2oPZPfk8ZDuOvkvfjsjCA9y\nRYUmQtkLAkYMm+Sv+lgYQs8p76FwIT4tIFemDJk0u+N8fYBMGNu1k76alvZlzHFx\noXmvRqM=\n-----END CERTIFICATE-----";
const names = [
  "NODE_ENV",
  "SITE_URL",
  "DATABASE_URL",
  "ALLOWED_ORIGINS",
  "DATA_DIR",
  "ALLOW_LOCAL_DB",
  "E2E_ISOLATED",
  "MFA_ENCRYPTION_KEY",
  "MFA_PREVIOUS_ENCRYPTION_KEY",
  "MFA_ENROLLMENT_CODE",
  "OWNER_PREVIEW",
  "DATABASE_RUNTIME_MODE",
  "DATABASE_POOL_MAX",
  "DATABASE_CA_CERT",
  "MIGRATION_DATABASE_URL",
  "ADMIN_EMAIL",
  "ADMIN_PASSWORD",
];
const valid = {
  NODE_ENV: "production",
  SITE_URL: "https://shop.gram-bazaar.synthetic-domain.org",
  DATABASE_URL:
    "postgresql://commerce_app:PRIVATE-CANARY-q7R9v2N8@127.0.0.1:1/not_used?sslmode=verify-full",
  MFA_ENCRYPTION_KEY: Array.from({ length: 32 }, (_, i) =>
    i.toString(16).padStart(2, "0"),
  ).join(""),
  DATABASE_RUNTIME_MODE: "serverless",
  DATABASE_CA_CERT: SYNTHETIC_STAGING_CA,
};
async function withConfig(
  values: Record<string, string | undefined>,
  fn: () => Promise<void>,
) {
  const previous = Object.fromEntries(
    names.map((name) => [name, process.env[name]]),
  );
  try {
    for (const name of names)
      if (values[name] === undefined) Reflect.deleteProperty(process.env, name);
      else Reflect.set(process.env, name, values[name]);
    resetRuntimeConfigCache();
    await fn();
  } finally {
    for (const name of names)
      if (previous[name] === undefined)
        Reflect.deleteProperty(process.env, name);
      else Reflect.set(process.env, name, previous[name]);
    resetRuntimeConfigCache();
  }
}
test("R6 production API entry enforces full startup safety without a Next config-phase hook", async () => {
  for (const override of [
    { DATABASE_URL: valid.DATABASE_URL.replace("verify-full", "disable") },
    { DATABASE_URL: valid.DATABASE_URL.replace("commerce_app", "postgres") },
    { MFA_ENCRYPTION_KEY: undefined },
    { OWNER_PREVIEW: "true" },
  ])
    await withConfig({ ...valid, ...override }, async () => {
      const response = await GET(new Request(valid.SITE_URL + "/api/health"), {
        params: Promise.resolve({ path: ["health"] }),
      });
      assert.equal(response.status, 500);
      assert(!JSON.stringify(await response.json()).includes("PRIVATE-CANARY"));
    });
  await withConfig(valid, async () => {
    const response = await GET(new Request(valid.SITE_URL + "/api/health"), {
      params: Promise.resolve({ path: ["health"] }),
    });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { status: "ok" });
  });
});
test("R6 production direct DB access refuses unsafe config even with a warmed pool; no connection attempted", async () => {
  const global = globalThis as any,
    previous = global.gramDB;
  let queries = 0;
  const pool = {
    query: () => {
      queries++;
      throw new Error("must not query");
    },
  };
  global.gramDB = Promise.resolve(pool);
  try {
    await withConfig(
      {
        ...valid,
        DATABASE_URL: valid.DATABASE_URL.replace("verify-full", "disable"),
      },
      async () => {
        await assert.rejects(database(), /Production startup configuration/);
      },
    );
    assert.equal(queries, 0);
    await withConfig(valid, async () => {
      assert.equal(await database(), pool);
    });
  } finally {
    if (previous === undefined) delete global.gramDB;
    else global.gramDB = previous;
  }
});
