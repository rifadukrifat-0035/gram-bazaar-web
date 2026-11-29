import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validateStartupConfig } from "../lib/startup-config";
import { runtimeDatabasePoolConfig } from "../lib/db-connection";

const source = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const ca = readFileSync(new URL("./fixtures/backup-synthetic-ca.pem", import.meta.url), "utf8").trim();
const env = () => ({
  NODE_ENV: "production",
  SITE_URL: "https://preview.gram-bazaar.synthetic-domain.org",
  ALLOWED_ORIGINS: "https://preview.gram-bazaar.synthetic-domain.org",
  DATABASE_URL: "postgresql://commerce_runtime:synthetic-q7R9v2N8x6L4@pooler.synthetic-domain.org/store?sslmode=verify-full",
  DATABASE_RUNTIME_MODE: "serverless-transaction-pooler",
  DATABASE_POOL_MAX: "1",
  DATABASE_CA_CERT: ca,
  MFA_ENCRYPTION_KEY: Array.from({ length: 32 }, (_, i) => i.toString(16).padStart(2, "0")).join(""),
});

test("hosting: dynamic commerce API must retain Node.js rather than Edge runtime", () => {
  const route = source("app/api/[...path]/route.ts");
  assert.match(route, /export const runtime\s*=\s*["']nodejs["']/);
  assert.match(route, /export const dynamic\s*=\s*["']force-dynamic["']/);
  assert.match(route, /validateStartupConfig\(\)/);
});

test("hosting: unapproved storefront remains disallowed to search engines", () => {
  const robots = source("app/robots.ts");
  assert.match(robots, /userAgent:\s*["']\*["']/);
  assert.match(robots, /disallow:\s*["']\/["']/);
});

test("hosting: runtime cannot inherit operator credentials, disable TLS or expand pool", () => {
  const valid = env();
  assert.doesNotThrow(() => validateStartupConfig(valid));
  assert.equal(runtimeDatabasePoolConfig(valid).max, 1);
  for (const patch of [
    { MIGRATION_DATABASE_URL: "postgresql://operator:synthetic@operator.invalid/db" },
    { BACKUP_DATABASE_URL: "postgresql://operator:synthetic@operator.invalid/db" },
    { NODE_TLS_REJECT_UNAUTHORIZED: "0" },
    { DATABASE_POOL_MAX: "2" },
    { DATABASE_CA_CERT: "" },
    { DATABASE_URL: valid.DATABASE_URL.replace("verify-full", "require") },
    { SITE_URL: "http://preview.gram-bazaar.synthetic-domain.org" },
  ]) {
    assert.throws(() => validateStartupConfig({ ...valid, ...patch }), "unsafe production config accepted");
  }
});

test("hosting: production configuration is validated in the Next server phase", () => {
  const config = source("next.config.ts");
  assert.match(config, /PHASE_PRODUCTION_SERVER/);
  assert.match(config, /validateStartupConfig\(\)/);
});
