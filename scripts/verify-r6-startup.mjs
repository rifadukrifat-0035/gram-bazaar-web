// Built-server refusal test. No database/service connection or production key.
import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";

const { files: tracedFiles } = JSON.parse(
  readFileSync(".next/server/app/api/[...path]/route.js.nft.json", "utf8"),
);
const migrations = readdirSync("migrations").filter((name) => name.endsWith(".sql")).sort();
assert.deepEqual(
  tracedFiles
    .filter((file) => file.includes("/migrations/") && file.endsWith(".sql"))
    .map((file) => file.split("/").at(-1))
    .sort(),
  migrations,
  "The serverless API trace must include the complete migration ledger sources",
);
assert(tracedFiles.some((file) => file.endsWith("/node_modules/pg/package.json")));
assert(tracedFiles.some((file) => /\/sharp-[^/]+\.node$/.test(file)));
console.log("PASS built API trace includes migration SQL, pg and native sharp");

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
      DATABASE_RUNTIME_MODE: "serverless-transaction-pooler",
      DATABASE_POOL_MAX: "1",
      DATABASE_CA_CERT:
        readFileSync(new URL("../tests/fixtures/backup-synthetic-ca.pem", import.meta.url), "utf8"),
      MFA_ENCRYPTION_KEY: randomBytes(32).toString("hex"),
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
