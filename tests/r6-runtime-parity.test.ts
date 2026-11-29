import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { GET } from "../app/api/[...path]/route";
import { database } from "../lib/db";
import { resetRuntimeConfigCache } from "../lib/config";
const names = [
  "NODE_ENV",
  "SITE_URL",
  "DATABASE_URL",
  "DATABASE_RUNTIME_MODE",
  "DATABASE_POOL_MAX",
  "DATABASE_CA_CERT",
  "DATABASE_CONNECT_TIMEOUT_MS",
  "DATABASE_QUERY_TIMEOUT_MS",
  "DATABASE_IDLE_TIMEOUT_MS",
  "MIGRATION_DATABASE_URL",
  "BACKUP_DATABASE_URL",
  "ALLOWED_ORIGINS",
  "DATA_DIR",
  "ALLOW_LOCAL_DB",
  "E2E_ISOLATED",
  "MFA_ENCRYPTION_KEY",
  "MFA_PREVIOUS_ENCRYPTION_KEY",
  "MFA_ENROLLMENT_CODE",
  "OWNER_PREVIEW",
  "ADMIN_EMAIL",
  "ADMIN_PASSWORD",
];
const valid = {
  NODE_ENV: "production",
  SITE_URL: "https://shop.gram-bazaar.synthetic-domain.org",
  DATABASE_URL:
    "postgresql://commerce_app:PRIVATE-CANARY-q7R9v2N8@127.0.0.1:1/not_used?sslmode=verify-full",
  DATABASE_RUNTIME_MODE: "serverless-transaction-pooler",
  DATABASE_POOL_MAX: "1",
  DATABASE_CA_CERT:
    readFileSync(new URL("./fixtures/backup-synthetic-ca.pem", import.meta.url), "utf8").trim(),
  MFA_ENCRYPTION_KEY: Array.from({ length: 32 }, (_, i) =>
    i.toString(16).padStart(2, "0"),
  ).join(""),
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
