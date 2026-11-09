import assert from "node:assert/strict";
import { Pool } from "pg";
import { buildRuntimePoolConfig } from "../lib/db-runtime-config";

if (
  process.env.NODE_ENV !== "test" ||
  process.env.STAGING_TLS_DISPOSABLE !== "owned-network-none" ||
  !process.env.STAGING_TLS_CA ||
  !process.env.STAGING_TLS_UNTRUSTED_CA
) {
  throw new Error("TLS verification requires its owned disposable PostgreSQL");
}

function env(host: string, ca: string) {
  return {
    NODE_ENV: "production",
    DATABASE_URL:
      `postgresql://postgres:Synthetic-TLS-Canary-2026!@${host}:5432/postgres?sslmode=verify-full`,
    DATABASE_RUNTIME_MODE: "serverless",
    DATABASE_CA_CERT: ca,
    DATABASE_CONNECT_TIMEOUT_MS: "2000",
    DATABASE_QUERY_TIMEOUT_MS: "3000",
    DATABASE_IDLE_TIMEOUT_MS: "1000",
  };
}

async function probe(host: string, ca: string) {
  const config = buildRuntimePoolConfig(env(host, ca));
  assert.equal(config.max, 1);
  assert.equal(config.ssl?.rejectUnauthorized, true);
  assert.equal(config.ssl?.servername, host);
  assert.doesNotMatch(config.connectionString, /sslmode=/);
  const pool = new Pool(config);
  try {
    return await pool.query("SELECT 1 AS ok");
  } finally {
    await pool.end();
  }
}

const valid = await probe("localhost", process.env.STAGING_TLS_CA);
assert.equal(valid.rows[0].ok, 1);

await assert.rejects(
  probe("127.0.0.1", process.env.STAGING_TLS_CA),
  (error: unknown) => {
    const e = error as { code?: string; message?: string };
    return (
      e.code === "ERR_TLS_CERT_ALTNAME_INVALID" ||
      /IP address|subject alt|hostname|not in the cert/i.test(e.message ?? "")
    );
  },
);

await assert.rejects(
  probe("localhost", process.env.STAGING_TLS_UNTRUSTED_CA),
  (error: unknown) => {
    const e = error as { code?: string; message?: string };
    return (
      /SELF_SIGNED|CERT|certificate|issuer|unable to verify/i.test(
        `${e.code ?? ""} ${e.message ?? ""}`,
      )
    );
  },
);

console.log(
  "PASS staging TLS: trusted CA + matching hostname succeeds; hostname mismatch and untrusted CA are rejected",
);
