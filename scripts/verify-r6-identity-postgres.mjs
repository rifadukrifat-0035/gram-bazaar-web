// Runs actual application services/pg.Pool only in its own network-disabled container.
// Mounts source/runtime read-only; does not mount .env files or production credentials.
import { execFileSync } from "node:child_process";
import path from "node:path";
import os from "node:os";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { randomUUID } from "node:crypto";
const env = { ...process.env };
for (const key of [
  "DOCKER_HOST",
  "DOCKER_CONTEXT",
  "DOCKER_TLS",
  "DOCKER_TLS_VERIFY",
  "DOCKER_CERT_PATH",
])
  delete env[key];
const prefix = ["--host=unix:///var/run/docker.sock"];
const docker = (args, opts = {}) =>
  execFileSync("docker", [...prefix, ...args], {
    env,
    encoding: "utf8",
    ...opts,
  });
const name = "gram-r6-identity-pg-" + randomUUID();
const baseline = process.argv.includes("--baseline");
const scratch = baseline
  ? await mkdtemp(path.join(os.tmpdir(), "gram-r6-baseline-"))
  : null;
let created = false;
try {
  const mounts = [];
  for (const f of [
    "lib",
    "app/api",
    "migrations",
    "node_modules",
    "package.json",
    "tsconfig.json",
    "scripts/verify-r6-identity-postgres.ts",
  ])
    mounts.push(
      "--mount",
      `type=bind,src=${path.resolve(f)},dst=/app/${f},readonly`,
    );
  if (scratch) {
    const source = execFileSync(
      "git",
      ["show", "6a96a3fdd656a1e9d5736de3dc2c9e0378fde8d6:lib/api/handlers.ts"],
      { encoding: "utf8" },
    );
    const filename = path.join(scratch, "handlers.ts");
    await writeFile(filename, source);
    mounts.push(
      "--mount",
      `type=bind,src=${filename},dst=/app/lib/api/handlers.ts,readonly`,
    );
  }
  docker([
    "run",
    "--detach",
    "--name",
    name,
    "--network",
    "none",
    "--tmpfs",
    "/var/lib/postgresql/data",
    "-e",
    "POSTGRES_HOST_AUTH_METHOD=trust",
    ...mounts,
    "--mount",
    `type=bind,src=${process.execPath},dst=/runtime/node,readonly`,
    "postgres:17-bookworm",
    "postgres",
    "-c",
    "statement_timeout=10000",
  ]);
  created = true;
  let ready = false;
  for (let i = 0; i < 100; i++) {
    try {
      docker(
        [
          "exec",
          name,
          "sh",
          "-c",
          'test "$(cat /proc/1/comm)" = postgres && pg_isready -U postgres',
        ],
        { stdio: "ignore" },
      );
      ready = true;
      break;
    } catch {
      await new Promise((r) => setTimeout(r, 200));
    }
  }
  if (!ready) throw new Error("Disposable PostgreSQL startup failed");
  const output = docker(
    [
      "exec",
      "--workdir",
      "/app",
      "-e",
      "NODE_ENV=test",
      "-e",
      "DATABASE_URL=postgresql://postgres@localhost/postgres?host=/var/run/postgresql",
      "-e",
      "R6_IDENTITY_DISPOSABLE=owned-network-none",
      "-e",
      "R6_IDENTITY_BASELINE=" + baseline,
      name,
      "/runtime/node",
      "--import",
      "tsx",
      "scripts/verify-r6-identity-postgres.ts",
    ],
    { timeout: 60000, stdio: "inherit" },
  );
  if (output) process.stdout.write(output);
} finally {
  if (created) docker(["rm", "--force", name], { stdio: "ignore" });
  if (scratch) await rm(scratch, { recursive: true, force: true });
}
