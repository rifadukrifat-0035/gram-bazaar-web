import { test } from "node:test";
import assert from "node:assert/strict";
import { validateStartupConfig } from "../lib/startup-config";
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
    "-----BEGIN CERTIFICATE-----\\nU1lOVEhFVElDLUNPTkZJRy1PTkxZ\\n-----END CERTIFICATE-----",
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
