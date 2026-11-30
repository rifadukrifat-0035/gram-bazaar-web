import { readFileSync } from "node:fs";
import { X509Certificate } from "node:crypto";
import { runtimeDatabasePoolConfig } from "../lib/db-connection";
import { supabaseRoot2021Fingerprint256 } from "../lib/supabase-root-ca.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  StartupConfigurationError,
  startupConfigDiagnostic,
  validateStartupConfig,
} from "../lib/startup-config";
import nextConfig from "../next.config";
import { PHASE_PRODUCTION_SERVER } from "next/constants";

// Synthetic, never contacted. These are not deployment credentials.
const valid = () => ({
  NODE_ENV: "production",
  SITE_URL: "https://shop.gram-bazaar.synthetic-domain.org",
  DATABASE_URL:
    "postgresql://commerce_app:synthetic-q7R9v2N8x6L4@db.synthetic-domain.org/store?sslmode=verify-full",
  DATABASE_RUNTIME_MODE: "serverless-transaction-pooler",
  DATABASE_POOL_MAX: "1",
  DATABASE_CA_CERT:
    readFileSync(new URL("./fixtures/backup-synthetic-ca.pem", import.meta.url), "utf8").trim(),
  MFA_ENCRYPTION_KEY: Array.from({ length: 32 }, (_, i) =>
    i.toString(16).padStart(2, "0"),
  ).join(""),
});
test("R6G startup accepts complete server configuration without connecting or requiring an enrollment bypass", () => {
  assert.doesNotThrow(() => validateStartupConfig(valid()));
  assert.throws(
    () => validateStartupConfig({ NODE_ENV: "development" }),
    /Production startup configuration/,
  );
});
test("Netlify-like startup diagnostics classify synthetic failures without values or connections", () => {
  const cases = [
    [{ NODE_ENV: "staging" }, "runtime.mode"],
    [{ OWNER_PREVIEW: "true" }, "runtime.override"],
    [{ SITE_URL: "https://staging.example.invalid" }, "origin.site"],
    [
      { ALLOWED_ORIGINS: "http://preview.synthetic-domain.org" },
      "origin.allowlist",
    ],
    [
      { DATABASE_URL: valid().DATABASE_URL.replace("verify-full", "require") },
      "database.url",
    ],
    [{ DATABASE_POOL_MAX: "2" }, "database.pool"],
    [{ DATABASE_CA_CERT: "" }, "database.ca"],
    [{ NEXT_PUBLIC_SUPABASE_TOKEN: "PRIVATE-CANARY" }, "public.secret"],
    [{ MFA_ENCRYPTION_KEY: "" }, "mfa.keyring"],
    [{ MFA_ENROLLMENT_CODE: "short" }, "mfa.enrollment"],
  ] as const;
  for (const [patch, category] of cases) {
    let thrown: unknown;
    try {
      validateStartupConfig({
        ...valid(),
        URL: "https://staging.synthetic-domain.org",
        DEPLOY_URL: "https://synthetic-deploy.netlify.app",
        CONTEXT: "production",
        ...patch,
      });
    } catch (error) {
      thrown = error;
    }
    assert(thrown instanceof StartupConfigurationError);
    assert.deepEqual(startupConfigDiagnostic(thrown), {
      event: "startup.config_rejected",
      category,
    });
    const serialized = JSON.stringify(startupConfigDiagnostic(thrown));
    assert(!serialized.includes("PRIVATE-CANARY"));
    assert(!serialized.includes("postgresql://"));
    assert(!serialized.includes("CERTIFICATE"));
  }
});
test("R6G startup refuses placeholders, TLS/role downgrade, public secrets, setup overrides and weak keys without echo", () => {
  const cases = [
    { SITE_URL: "https://ci-preview.example.invalid" },
    { ALLOWED_ORIGINS: "https://example.com" },
    { DATABASE_URL: valid().DATABASE_URL.replace("verify-full", "require") },
    { DATABASE_URL: valid().DATABASE_URL + "&sslmode=disable" },
    { DATABASE_URL: valid().DATABASE_URL + "&uselibpqcompat=true" },
    { DATABASE_URL: valid().DATABASE_URL + "&user=postgres" },
    { DATABASE_URL: valid().DATABASE_URL + "&host=attacker.invalid" },
    { DATABASE_URL: valid().DATABASE_URL + "&query_timeout=0" },
    { DATABASE_URL: valid().DATABASE_URL + "&sslrootcert=/tmp/ca.pem" },
    { DATABASE_RUNTIME_MODE: "serverless-transaction-pooler", DATABASE_POOL_MAX: "2" },
    { DATABASE_CA_CERT: "" },
    { MIGRATION_DATABASE_URL: "postgresql://operator:PRIVATE-CANARY@db.invalid/db" },
    { BACKUP_DATABASE_URL: "postgresql://operator:PRIVATE-CANARY@db.invalid/db" },
    { NODE_TLS_REJECT_UNAUTHORIZED: "0" },
    {
      DATABASE_URL: valid().DATABASE_URL.replace(
        "commerce_app",
        "postgres.project",
      ),
    },
    {
      DATABASE_URL: valid().DATABASE_URL.replace(
        "synthetic-q7R9v2N8x6L4",
        "password-PRIVATE-CANARY",
      ),
    },
    { NEXT_PUBLIC_MFA_KEY: "PRIVATE-CANARY" },
    { ADMIN_PASSWORD: "PRIVATE-CANARY" },
    { DATA_DIR: "/tmp/not-a-production-database" },
    { E2E_ISOLATED: "true" },
    { OWNER_PREVIEW: "true" },
    { MFA_ENCRYPTION_KEY: "11".repeat(32) },
    { MFA_ENCRYPTION_KEY: "" },
    { MFA_PREVIOUS_ENCRYPTION_KEY: valid().MFA_ENCRYPTION_KEY },
    { MFA_ENROLLMENT_CODE: "short-PRIVATE-CANARY" },
  ];
  for (const value of cases)
    assert.throws(
      () => validateStartupConfig({ ...valid(), ...value }),
      (e) =>
        e instanceof Error &&
        e.message ===
          "Production startup configuration is incomplete or unsafe",
    );
});
test("R6A production server phase refuses development, test or unknown NODE_ENV instead of skipping guards", () => {
  const previous = process.env.NODE_ENV;
  try {
    for (const mode of ["development", "test", "staging", undefined]) {
      if (mode === undefined) Reflect.deleteProperty(process.env, "NODE_ENV");
      else Reflect.set(process.env, "NODE_ENV", mode);
      assert.throws(
        () => nextConfig(PHASE_PRODUCTION_SERVER),
        /Production startup configuration/,
      );
    }
  } finally {
    if (previous === undefined) Reflect.deleteProperty(process.env, "NODE_ENV");
    else Reflect.set(process.env, "NODE_ENV", previous);
  }
});


test("pinned Supabase CA mode survives malformed Netlify PEM without TLS downgrade", () => {
  const host = "aws-0-ap-northeast-1.pooler.supabase.com";
  const env = {
    ...valid(),
    DATABASE_URL: valid().DATABASE_URL.replace("db.synthetic-domain.org", host),
    DATABASE_CA_SOURCE: "bundled-supabase-root-2021",
    DATABASE_CA_CERT: "malformed-from-netlify",
  };
  assert.doesNotThrow(() => validateStartupConfig(env));
  const config = runtimeDatabasePoolConfig(env);
  assert.equal(config.ssl && typeof config.ssl === "object" && config.ssl.rejectUnauthorized, true);
  assert.equal(config.ssl && typeof config.ssl === "object" && config.ssl.servername, host);
  const certificate = new X509Certificate((config.ssl as { ca: string }).ca);
  assert.equal(certificate.ca, true);
  assert.equal(certificate.fingerprint256, supabaseRoot2021Fingerprint256);
  assert.throws(
    () => validateStartupConfig({
      ...env,
      DATABASE_URL: valid().DATABASE_URL,
    }),
    (error) => error instanceof StartupConfigurationError &&
      error.category === "database.ca",
  );
  assert.throws(
    () => validateStartupConfig({ ...env, DATABASE_CA_SOURCE: "unknown" }),
    (error) => error instanceof StartupConfigurationError &&
      error.category === "database.ca",
  );
  assert.throws(
    () => validateStartupConfig({ ...env, DATABASE_CA_SOURCE: undefined }),
    (error) => error instanceof StartupConfigurationError &&
      error.category === "database.ca",
  );
});
