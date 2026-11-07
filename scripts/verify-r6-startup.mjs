// Built-server refusal test. No database/service connection or production key.
import { spawn } from "node:child_process";
import assert from "node:assert/strict";

for (const fixture of [
  { SITE_URL: "https://ci-preview.example.invalid" },
  { SITE_URL: "https://shop.gram-bazaar.synthetic-domain.org" },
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
  "PASS built Next server refuses placeholder origin and missing MFA key without connecting or leaking secrets",
);
