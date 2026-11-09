// Owned, network-disabled PostgreSQL staging-compatibility verifier.
// It never reads .env and cannot reach a remote database.
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import path from "node:path";

const dockerEnv = { ...process.env };
for (const key of [
  "DOCKER_HOST",
  "DOCKER_CONTEXT",
  "DOCKER_TLS",
  "DOCKER_TLS_VERIFY",
  "DOCKER_CERT_PATH",
]) delete dockerEnv[key];

const docker = (args, options = {}) =>
  execFileSync("docker", ["--host=unix:///var/run/docker.sock", ...args], {
    encoding: "utf8",
    env: dockerEnv,
    ...options,
  });

const name = "gram-staging-pg-" + randomUUID();
let created = false;

function waitReady() {
  for (let attempt = 0; attempt < 100; attempt++) {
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
      return;
    } catch {
      execFileSync("sleep", ["0.2"]);
    }
  }
  throw new Error("Owned staging PostgreSQL failed to become ready");
}

try {
  const mounts = [
    "lib",
    "migrations",
    "node_modules",
    "package.json",
    "tsconfig.json",
    "scripts/staging-runtime-role.sql",
    "scripts/verify-staging-postgres.ts",
    "scripts/verify-staging-tls.ts",
  ];
  const mountArgs = mounts.flatMap((file) => [
    "--mount",
    "type=bind,src=" + path.resolve(file) + ",dst=/app/" + file + ",readonly",
  ]);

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
    ...mountArgs,
    "--mount",
    "type=bind,src=" + process.execPath + ",dst=/runtime/node,readonly",
    "postgres:17-bookworm",
  ]);
  created = true;
  waitReady();

  docker(
    [
      "exec",
      "--workdir",
      "/app",
      "-e",
      "NODE_ENV=test",
      "-e",
      "STAGING_PG_DISPOSABLE=owned-network-none",
      "-e",
      "DATABASE_URL=postgresql://postgres@localhost/postgres?host=/var/run/postgresql",
      name,
      "/runtime/node",
      "--import",
      "tsx",
      "scripts/verify-staging-postgres.ts",
    ],
    { timeout: 90000, stdio: "inherit" },
  );

  docker([
    "exec",
    "--user",
    "postgres",
    name,
    "openssl",
    "req",
    "-x509",
    "-newkey",
    "rsa:2048",
    "-nodes",
    "-keyout",
    "/var/lib/postgresql/data/server.key",
    "-out",
    "/var/lib/postgresql/data/server.crt",
    "-days",
    "1",
    "-subj",
    "/CN=localhost",
    "-addext",
    "basicConstraints=critical,CA:TRUE",
    "-addext",
    "subjectAltName=DNS:localhost",
  ], { stdio: "ignore" });
  docker([
    "exec",
    "--user",
    "postgres",
    name,
    "chmod",
    "600",
    "/var/lib/postgresql/data/server.key",
  ]);
  docker([
    "exec",
    "--user",
    "postgres",
    name,
    "openssl",
    "req",
    "-x509",
    "-newkey",
    "rsa:2048",
    "-nodes",
    "-keyout",
    "/var/lib/postgresql/data/untrusted.key",
    "-out",
    "/var/lib/postgresql/data/untrusted.crt",
    "-days",
    "1",
    "-subj",
    "/CN=Untrusted Synthetic CA",
    "-addext",
    "basicConstraints=critical,CA:TRUE",
  ], { stdio: "ignore" });

  docker(
    [
      "exec",
      "-i",
      name,
      "psql",
      "-X",
      "-v",
      "ON_ERROR_STOP=1",
      "-U",
      "postgres",
      "-d",
      "postgres",
    ],
    {
      input:
        "ALTER SYSTEM SET ssl='on';\n" +
        "ALTER SYSTEM SET ssl_cert_file='server.crt';\n" +
        "ALTER SYSTEM SET ssl_key_file='server.key';\n" +
        "SELECT pg_reload_conf();\n",
      stdio: ["pipe", "ignore", "inherit"],
    },
  );

  // SSL settings are SIGHUP-reloadable. Do not restart the Docker container:
  // PGDATA is tmpfs by design, and a container restart would discard the
  // owned database and generated certificate material.
  waitReady();

  const ca = docker([
    "exec",
    name,
    "cat",
    "/var/lib/postgresql/data/server.crt",
  ]);
  const untrusted = docker([
    "exec",
    name,
    "cat",
    "/var/lib/postgresql/data/untrusted.crt",
  ]);

  docker(
    [
      "exec",
      "--workdir",
      "/app",
      "-e",
      "NODE_ENV=test",
      "-e",
      "STAGING_TLS_DISPOSABLE=owned-network-none",
      "-e",
      "STAGING_TLS_CA=" + ca,
      "-e",
      "STAGING_TLS_UNTRUSTED_CA=" + untrusted,
      name,
      "/runtime/node",
      "--import",
      "tsx",
      "scripts/verify-staging-tls.ts",
    ],
    { timeout: 30000, stdio: "inherit" },
  );

  console.log(
    "PASS owned staging PostgreSQL: least-privilege/RLS and certificate-backed TLS verification",
  );
} finally {
  if (created) docker(["rm", "--force", name], { stdio: "ignore" });
}
