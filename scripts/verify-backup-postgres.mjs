// Always creates its own network-none PostgreSQL 17; never reads DB URLs/.env.
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import path from "node:path";
const name = "gram-backup-owned-" + randomUUID();
const env = { ...process.env };
for (const key of [
  "DOCKER_HOST",
  "DOCKER_CONTEXT",
  "DOCKER_TLS",
  "DOCKER_TLS_VERIFY",
  "DOCKER_CERT_PATH",
])
  delete env[key];
const docker = (args, options = {}) =>
  execFileSync("docker", ["--host=unix:///var/run/docker.sock", ...args], {
    env,
    encoding: "utf8",
    stdio: ["pipe", "pipe", "pipe"],
    ...options,
  });
let created = false;
try {
  const mounts = [
    "lib",
    "tests/fixtures/backup-synthetic-ca.pem",
    "node_modules",
    "package.json",
    "scripts/verify-backup-postgres.ts",
  ];
  docker([
    "run",
    "--detach",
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
    ...mounts.flatMap((f) => [
      "--mount",
      `type=bind,src=${path.resolve(f)},dst=/app/${f},readonly`,
    ]),
    "--mount",
    `type=bind,src=${process.execPath},dst=/runtime/node,readonly`,
    "postgres:17-bookworm",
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
          'test "$(cat /proc/1/comm)" = postgres && pg_isready -U postgres >/dev/null',
        ],
        { stdio: "ignore" },
      );
      ready = true;
      break;
    } catch {
      await new Promise((r) => setTimeout(r, 200));
    }
  }
  if (!ready) throw new Error("Disposable backup PostgreSQL unavailable");
  docker(
    [
      "exec",
      "--workdir",
      "/app",
      "-e",
      "GRAM_BACKUP_FIXTURE=owned-network-none",
      name,
      "/runtime/node",
      "--import",
      "tsx",
      "scripts/verify-backup-postgres.ts",
    ],
    { timeout: 90000, stdio: "inherit" },
  );
} finally {
  // Cleanup failure must fail the run. Never remove any pre-existing container.
  if (created) docker(["rm", "--force", name], { stdio: "ignore" });
}
