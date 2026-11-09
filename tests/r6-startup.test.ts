import { test } from "node:test";
import assert from "node:assert/strict";
import { validateStartupConfig } from "../lib/startup-config";
import nextConfig from "../next.config";
import { PHASE_PRODUCTION_SERVER } from "next/constants";
const SYNTHETIC_STAGING_CA = "-----BEGIN CERTIFICATE-----\nMIIDMTCCAhmgAwIBAgIUJCn/PChqFkxAspz803FomqP7z8UwDQYJKoZIhvcNAQEL\nBQAwKDEmMCQGA1UEAwwdR3JhbSBCYXphYXIgU3ludGhldGljIFRlc3QgQ0EwHhcN\nMjYxMTA5MDg0ODM3WhcNMjYxMTExMDg0ODM3WjAoMSYwJAYDVQQDDB1HcmFtIEJh\nemFhciBTeW50aGV0aWMgVGVzdCBDQTCCASIwDQYJKoZIhvcNAQEBBQADggEPADCC\nAQoCggEBAN5c2d12sAi63fx5nCaHTYz25W5iHhzTHahJ30mIEnaj4Q5ywe6lcZEg\nmMrdD86g7N5Cg5vTVgm8fO5Ccm1uM8e/AIKu5bPbUuvoZGdjrZFuOVO3C8bQpjn8\n+RgYx1nkBQcNsvpVsq5el31aFDFWvdIdwnsfWI2WoOIxnRFx7rklgmABuBH93xC5\nnaErs1RqVfbS4sWBNKgQah1iG6XOVyJdJFrZI0iSAphJTHKdNaaHBuF7kFkto28k\nYVc9t4HKDbpBIzj7Lsq6tPjr/nug6DFxYvJSO5/eDwWKUt3hyyrqrK4snZ2R9Pww\n+8nGc7FgQPAHux1rsMcmCsElzp+5RN0CAwEAAaNTMFEwHQYDVR0OBBYEFJpNMWbZ\nPw6UtNEFuCvaB9O+deatMB8GA1UdIwQYMBaAFJpNMWbZPw6UtNEFuCvaB9O+deat\nMA8GA1UdEwEB/wQFMAMBAf8wDQYJKoZIhvcNAQELBQADggEBAKLrnxI7bXgH8HZA\n0kma7jeGVcegn/o2sE205iqUwgiS95rvvfUa/CSb46E67oYj6/u0FIyBEjYhS02/\nwAkzZmFNbkQtJ+BUTMDAMwlAKaJ3mC8We6JCDZ8jprE+3xHsp4CkMCKi7njoS9G7\nIs+ah8DeA46KX2W0DRBu1lkUdf6xoV63fovr2568enR5kEfCQeZr1x4mtssKYuyP\nCvU1mA/YBYLI7TGvPYF+67JBI/J9myXOVqJThuguA2oPZPfk8ZDuOvkvfjsjCA9y\nRYUmQtkLAkYMm+Sv+lgYQs8p76FwIT4tIFemDJk0u+N8fYBMGNu1k76alvZlzHFx\noXmvRqM=\n-----END CERTIFICATE-----";

// Synthetic, never contacted. These are not deployment credentials.
const valid = () => ({
  NODE_ENV: "production",
  SITE_URL: "https://shop.gram-bazaar.synthetic-domain.org",
  DATABASE_URL:
    "postgresql://commerce_app:synthetic-q7R9v2N8x6L4@db.synthetic-domain.org/store?sslmode=verify-full",
  MFA_ENCRYPTION_KEY: Array.from({ length: 32 }, (_, i) =>
    i.toString(16).padStart(2, "0"),
  ).join(""),
  DATABASE_RUNTIME_MODE: "serverless",
  DATABASE_CA_CERT: SYNTHETIC_STAGING_CA,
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
