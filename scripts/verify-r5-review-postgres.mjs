// Runs actual application services/pg.Pool only in its own network-disabled container.
// Mounts source/runtime read-only; does not mount .env files or production credentials.
import { execFileSync } from "node:child_process";
import path from "node:path";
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
const name = "gram-r5-review-pg-" + randomUUID();
let created = false;
try {
  const mounts = [];
  for (const f of [
    "backend/lib",
    "frontend/app/api",
    "backend/migrations",
    "node_modules",
    "package.json",
    "frontend/tsconfig.json",
    "scripts/verify-r5-review-postgres.ts",
  ])
    mounts.push(
      "--mount",
      `type=bind,src=${path.resolve(f)},dst=/app/${f},readonly`,
    );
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
  const mode = process.argv.includes("--baseline") ? "baseline" : "corrected";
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
      "R5_REVIEW_DISPOSABLE=owned-network-none",
      "-e",
      "R5_REVIEW_MODE=" + mode,
      name,
      "/runtime/node",
      "--import",
      "tsx",
      "scripts/verify-r5-review-postgres.ts",
    ],
    { timeout: 60000, stdio: "inherit" },
  );
  if (output) process.stdout.write(output);
} finally {
  if (created) docker(["rm", "--force", name], { stdio: "ignore" });
}
