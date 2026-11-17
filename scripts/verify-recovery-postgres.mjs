// Fixed local Docker socket, network-none, tmpfs; no caller target or credentials.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
const write = process.argv.slice(2).join(" ") === "--write-manifest";
if (process.argv.length > 2 && !write) throw new Error("Unsupported argument");
const name = "gram-recovery-owned-" + randomUUID();
const docker = (args, options = {}) =>
  execFileSync("docker", ["--host=unix:///var/run/docker.sock", ...args], {
    env: { PATH: "/usr/local/bin:/usr/bin:/bin" },
    encoding: "utf8",
    stdio: ["pipe", "pipe", "pipe"],
    timeout: 120000,
    maxBuffer: 8 * 1024 * 1024,
    ...options,
  });
let created = false;
try {
  docker([
    "run",
    "--detach",
    "--pull=never",
    "--name",
    name,
    "--network",
    "none",
    "--tmpfs",
    "/var/lib/postgresql/data",
    "--tmpfs",
    "/tmp:rw,noexec,nosuid,nodev,mode=1777",
    "-e",
    "POSTGRES_HOST_AUTH_METHOD=trust",
    ...[
      "lib",
      "migrations",
      "tests/fixtures/recovery",
      "node_modules",
      "package.json",
      "docs/STEP_3_2D10_CATALOG_EVIDENCE.json",
      "scripts/verify-recovery-postgres.ts",
    ].flatMap((f) => [
      "--mount",
      `type=bind,src=${path.resolve(f)},dst=/app/${f},readonly`,
    ]),
    "--mount",
    `type=bind,src=${process.execPath},dst=/runtime/node,readonly`,
    "postgres:17-bookworm",
  ]);
  created = true;
  const config = JSON.parse(docker(["inspect", name]))[0];
  assert.equal(config.HostConfig.NetworkMode, "none");
  assert.deepEqual(config.HostConfig.PortBindings ?? {}, {});
  let ready = false;
  for (let i = 0; i < 100; i++) {
    try {
      docker([
        "exec",
        name,
        "sh",
        "-c",
        'test "$(cat /proc/1/comm)" = postgres && pg_isready -U postgres >/dev/null',
      ]);
      ready = true;
      break;
    } catch {
      await new Promise((r) => setTimeout(r, 200));
    }
  }
  if (!ready) throw new Error("Disposable PostgreSQL unavailable");
  const result = JSON.parse(
    docker([
      "exec",
      "--workdir",
      "/app",
      name,
      "/runtime/node",
      "--import",
      "tsx",
      "scripts/verify-recovery-postgres.ts",
    ]),
  );
  const file = "docs/STEP_3_2D9_MIGRATION_MANIFEST.json";
  if (write)
    writeFileSync(file, JSON.stringify(result.manifest, null, 2) + "\n");
  else
    assert.deepEqual(result.manifest, JSON.parse(readFileSync(file, "utf8")));
  console.log(
    JSON.stringify({
      passed: result.passed,
      failed: 0,
      skipped: 0,
      manifest: write ? "written" : "matched",
    }),
  );
} finally {
  if (created) docker(["rm", "--force", name]);
}
