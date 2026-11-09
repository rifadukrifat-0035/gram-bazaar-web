// Built-server refusal test. No database/service connection or production key.
import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
const SYNTHETIC_CA = "-----BEGIN CERTIFICATE-----\nMIIDMTCCAhmgAwIBAgIUJCn/PChqFkxAspz803FomqP7z8UwDQYJKoZIhvcNAQEL\nBQAwKDEmMCQGA1UEAwwdR3JhbSBCYXphYXIgU3ludGhldGljIFRlc3QgQ0EwHhcN\nMjYxMTA5MDg0ODM3WhcNMjYxMTExMDg0ODM3WjAoMSYwJAYDVQQDDB1HcmFtIEJh\nemFhciBTeW50aGV0aWMgVGVzdCBDQTCCASIwDQYJKoZIhvcNAQEBBQADggEPADCC\nAQoCggEBAN5c2d12sAi63fx5nCaHTYz25W5iHhzTHahJ30mIEnaj4Q5ywe6lcZEg\nmMrdD86g7N5Cg5vTVgm8fO5Ccm1uM8e/AIKu5bPbUuvoZGdjrZFuOVO3C8bQpjn8\n+RgYx1nkBQcNsvpVsq5el31aFDFWvdIdwnsfWI2WoOIxnRFx7rklgmABuBH93xC5\nnaErs1RqVfbS4sWBNKgQah1iG6XOVyJdJFrZI0iSAphJTHKdNaaHBuF7kFkto28k\nYVc9t4HKDbpBIzj7Lsq6tPjr/nug6DFxYvJSO5/eDwWKUt3hyyrqrK4snZ2R9Pww\n+8nGc7FgQPAHux1rsMcmCsElzp+5RN0CAwEAAaNTMFEwHQYDVR0OBBYEFJpNMWbZ\nPw6UtNEFuCvaB9O+deatMB8GA1UdIwQYMBaAFJpNMWbZPw6UtNEFuCvaB9O+deat\nMA8GA1UdEwEB/wQFMAMBAf8wDQYJKoZIhvcNAQELBQADggEBAKLrnxI7bXgH8HZA\n0kma7jeGVcegn/o2sE205iqUwgiS95rvvfUa/CSb46E67oYj6/u0FIyBEjYhS02/\nwAkzZmFNbkQtJ+BUTMDAMwlAKaJ3mC8We6JCDZ8jprE+3xHsp4CkMCKi7njoS9G7\nIs+ah8DeA46KX2W0DRBu1lkUdf6xoV63fovr2568enR5kEfCQeZr1x4mtssKYuyP\nCvU1mA/YBYLI7TGvPYF+67JBI/J9myXOVqJThuguA2oPZPfk8ZDuOvkvfjsjCA9y\nRYUmQtkLAkYMm+Sv+lgYQs8p76FwIT4tIFemDJk0u+N8fYBMGNu1k76alvZlzHFx\noXmvRqM=\n-----END CERTIFICATE-----";

for (const fixture of [
  { SITE_URL: "https://ci-preview.example.invalid" },
  { SITE_URL: "https://shop.gram-bazaar.synthetic-domain.org" },
  {
    NODE_ENV: "development",
    SITE_URL: "https://shop.gram-bazaar.synthetic-domain.org",
  },
]) {
  const child = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "start",
      "--hostname",
      "127.0.0.1",
      "--port",
      "4181",
    ],
    {
      env: {
        PATH: process.env.PATH,
        HOME: process.env.HOME,
        NODE_ENV: "production",
        NEXT_TELEMETRY_DISABLED: "1",
        DATABASE_URL:
          "postgresql://commerce_app:PRIVATE-CANARY-q7R9v2N8@127.0.0.1:1/not_used?sslmode=verify-full",
        ...fixture,
      },
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  let output = "";
  let probe;
  child.stdout.on("data", (b) => {
    output += b;
    // Installed Next prints its banner before loading config. Test actual
    // HTTP readiness rather than treating that optimistic banner as evidence.
    if (!probe && output.includes("Ready in"))
      probe = fetch("http://127.0.0.1:4181/api/health", {
        signal: AbortSignal.timeout(3000),
      })
        .then((r) => r.status)
        .catch(() => null);
  });
  child.stderr.on("data", (b) => {
    output += b;
  });
  const timer = setTimeout(() => child.kill("SIGKILL"), 15000);
  try {
    const code = await new Promise((resolve, reject) => {
      child.once("error", reject);
      child.once("exit", resolve);
    });
    assert.equal(
      code,
      1,
      "Unsafe built server must exit before readiness; diagnostic flags=" +
        JSON.stringify({
          ready: /Ready in/.test(output),
          starting: /Starting/.test(output),
          guard: /Production startup configuration/.test(output),
          hook: /instrumentation/.test(output),
        }),
    );
    assert.match(
      output,
      /Production startup configuration is incomplete or unsafe/,
    );
    assert(
      !output.includes("PRIVATE-CANARY"),
      "No DSN/password in startup failure",
    );
    assert.notEqual(
      await probe,
      200,
      "Unsafe server must never serve a healthy response",
    );
  } finally {
    clearTimeout(timer);
    if (child.exitCode === null) child.kill("SIGKILL");
  }
}
console.log(
  "PASS built Next server refuses placeholder origin, missing MFA key and production NODE_ENV mismatch without connecting or leaking secrets",
);

// Positive control: valid server-only shape may serve liveness without a DB
// connection. The DSN is unreachable loopback; no persistent target exists.
const valid = spawn(
  process.execPath,
  [
    "node_modules/next/dist/bin/next",
    "start",
    "--hostname",
    "127.0.0.1",
    "--port",
    "4181",
  ],
  {
    env: {
      PATH: process.env.PATH,
      HOME: process.env.HOME,
      NODE_ENV: "production",
      NEXT_TELEMETRY_DISABLED: "1",
      SITE_URL: "https://shop.gram-bazaar.synthetic-domain.org",
      DATABASE_URL:
        "postgresql://commerce_app:PRIVATE-CANARY-q7R9v2N8@127.0.0.1:1/not_used?sslmode=verify-full",
      MFA_ENCRYPTION_KEY: randomBytes(32).toString("hex"),
      DATABASE_RUNTIME_MODE: "serverless",
      DATABASE_CA_CERT: SYNTHETIC_CA,
    },
    stdio: ["ignore", "pipe", "pipe"],
  },
);
const exited = new Promise((resolve, reject) => {
  valid.once("exit", resolve);
  valid.once("error", reject);
});
let positiveOutput = "";
valid.stdout.on("data", (b) => {
  positiveOutput += b;
});
valid.stderr.on("data", (b) => {
  positiveOutput += b;
});
const stop = setTimeout(() => valid.kill("SIGKILL"), 15000);
try {
  let response;
  for (let attempt = 0; attempt < 50; attempt++) {
    response = await fetch("http://127.0.0.1:4181/api/health", {
      signal: AbortSignal.timeout(1000),
    }).catch(() => null);
    if (response?.status === 200) break;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  assert.equal(
    response?.status,
    200,
    "Valid production configuration must serve no-DB liveness",
  );
  assert.deepEqual(await response.json(), { status: "ok" });
  assert.match(response.headers.get("X-Request-ID"), /^[a-f0-9-]{36}$/);
  const notReady = await fetch("http://127.0.0.1:4181/api/ready", {
    signal: AbortSignal.timeout(7000),
  });
  assert.equal(
    notReady.status,
    503,
    "Unreachable loopback database cannot be ready",
  );
  assert.equal(notReady.headers.get("cache-control"), "no-store");
  assert.deepEqual(await notReady.json(), { ready: false });
  assert(!positiveOutput.includes("PRIVATE-CANARY"));
} finally {
  if (valid.exitCode === null) valid.kill("SIGTERM");
  await exited;
  clearTimeout(stop);
}
console.log(
  "PASS valid synthetic production configuration serves liveness and refuses DB readiness without initializing a database",
);
