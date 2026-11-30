import { X509Certificate } from "node:crypto";
import type { PoolConfig } from "pg";
import {
  supabaseRoot2021Ca,
  supabaseRoot2021Fingerprint256,
} from "./supabase-root-ca.js";

export type DatabaseRuntimeMode =
  | "serverless-transaction-pooler"
  | "long-lived";

export type DatabaseEnv = Record<string, string | undefined>;

function positiveInt(
  value: string | undefined,
  fallback: number,
  name: string,
): number {
  if (value === undefined || value === "") return fallback;
  if (!/^\d+$/.test(value)) throw new Error(`${name} must be a positive integer`);
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1)
    throw new Error(`${name} must be a positive integer`);
  return parsed;
}

function certificateFromEnv(env: DatabaseEnv, hostname: string): string | undefined {
  // Explicit opt-in avoids Netlify's fragile multiline environment-value
  // delivery for the known staging Supavisor endpoint. It does NOT bypass
  // trust or hostname verification: use a fingerprint-checked public root.
  if (env.DATABASE_CA_SOURCE === "bundled-supabase-root-2021") {
    if (hostname !== "aws-0-ap-northeast-1.pooler.supabase.com")
      throw new Error("DATABASE_CA_CERT bundled certificate is restricted to the verified pooler host");
    const pinned = new X509Certificate(supabaseRoot2021Ca);
    if (!pinned.ca || pinned.fingerprint256 !== supabaseRoot2021Fingerprint256)
      throw new Error("DATABASE_CA_CERT bundled certificate integrity check failed");
    return pinned.toString();
  }
  if (env.DATABASE_CA_SOURCE)
    throw new Error("DATABASE_CA_CERT unknown certificate source");
  const value = env.DATABASE_CA_CERT?.replace(/\\n/g, "\n").trim();
  if (!value) return undefined;
  // OpenSSL can accept an SSL context even when its CA input adds no usable
  // trust anchor. Parse exactly one certificate before allowing a connection.
  if (!/^-----BEGIN CERTIFICATE-----\r?\n(?:[A-Za-z0-9+/=]+\r?\n)+-----END CERTIFICATE-----$/.test(value))
    throw new Error("DATABASE_CA_CERT must contain one PEM CA certificate");

  let certificate: X509Certificate;
  try {
    certificate = new X509Certificate(value);
  } catch {
    throw new Error("DATABASE_CA_CERT must contain a valid X.509 certificate");
  }
  if (!certificate.ca)
    throw new Error("DATABASE_CA_CERT must contain a CA certificate");

  return certificate.toString();
}

export function runtimeDatabasePoolConfig(
  env: DatabaseEnv = process.env,
): PoolConfig {
  if (!env.DATABASE_URL) throw new Error("DATABASE_URL is required");
  const url = new URL(env.DATABASE_URL);
  const production = env.NODE_ENV === "production";
  const mode = env.DATABASE_RUNTIME_MODE as DatabaseRuntimeMode | undefined;

  if (
    production &&
    mode !== "serverless-transaction-pooler" &&
    mode !== "long-lived"
  )
    throw new Error("DATABASE_RUNTIME_MODE must be explicit in production");

  const serverless = mode === "serverless-transaction-pooler";
  const max = positiveInt(
    env.DATABASE_POOL_MAX,
    serverless ? 1 : 5,
    "DATABASE_POOL_MAX",
  );
  if (serverless && max !== 1)
    throw new Error("Serverless transaction-pooler runtime requires DATABASE_POOL_MAX=1");
  if (production && mode === "long-lived" && max > 10)
    throw new Error("Long-lived production pool exceeds the approved bound");

  const connectionTimeoutMillis = positiveInt(
    env.DATABASE_CONNECT_TIMEOUT_MS,
    5000,
    "DATABASE_CONNECT_TIMEOUT_MS",
  );
  const queryTimeout = positiveInt(
    env.DATABASE_QUERY_TIMEOUT_MS,
    10000,
    "DATABASE_QUERY_TIMEOUT_MS",
  );
  const idleTimeoutMillis = positiveInt(
    env.DATABASE_IDLE_TIMEOUT_MS,
    serverless ? 10000 : 30000,
    "DATABASE_IDLE_TIMEOUT_MS",
  );
  if (production && connectionTimeoutMillis > 10000)
    throw new Error("Production database connect timeout exceeds the approved bound");
  if (production && queryTimeout > 30000)
    throw new Error("Production query timeout exceeds the approved bound");
  if (production && idleTimeoutMillis > 60000)
    throw new Error("Production idle timeout exceeds the approved bound");

  const ca = certificateFromEnv(env, url.hostname);
  if (production && !ca)
    throw new Error("DATABASE_CA_CERT is required in production");

  // node-postgres parses sslmode from connectionString *after* receiving the
  // explicit SSL object and can replace it, dropping our approved CA and TLS
  // minimum. Require verify-full at the external config boundary, then remove
  // only this driver-conflicting parameter before handing the URL to pg.
  // Hostname verification remains enforced by the explicit SSL settings below.
  let connectionString = env.DATABASE_URL;
  if (production) {
    if (
      url.searchParams.getAll("sslmode").length !== 1 ||
      url.searchParams.get("sslmode") !== "verify-full"
    )
      throw new Error("Production DATABASE_URL requires sslmode=verify-full");
    url.searchParams.delete("sslmode");
    connectionString = url.toString();
  }

  return {
    connectionString,
    max,
    connectionTimeoutMillis,
    query_timeout: queryTimeout,
    idleTimeoutMillis,
    ...(ca
      ? {
          ssl: {
            ca,
            rejectUnauthorized: true,
            servername: url.hostname,
            minVersion: "TLSv1.2",
          },
        }
      : {}),
  };
}

export async function assertLeastPrivilegeRuntimeIdentity(
  db: { query: (sql: string) => Promise<{ rows: any[] }> },
): Promise<void> {
  // The runtime needs no predefined PostgreSQL capabilities. Inspect the full
  // membership graph so a NOINHERIT grant cannot conceal a SET ROLE path.
  const result = await db.query(`
    SELECT
      r.rolsuper,
      r.rolcreatedb,
      r.rolcreaterole,
      r.rolreplication,
      r.rolbypassrls,
      session_user <> current_user AS switched_identity,
      EXISTS (
        SELECT 1 FROM pg_catalog.pg_roles inherited
        WHERE pg_has_role(current_user, inherited.oid, 'MEMBER')
          AND (inherited.rolsuper OR inherited.rolcreatedb
            OR inherited.rolcreaterole OR inherited.rolreplication
            OR inherited.rolbypassrls
            OR left(inherited.rolname, 3) = 'pg_')
      ) AS member_of_privileged_role,
      EXISTS (
        SELECT 1 FROM pg_catalog.pg_database d
        WHERE d.datname = current_database()
          AND pg_has_role(current_user, d.datdba, 'MEMBER')
      ) AS owns_database,
      EXISTS (
        SELECT 1 FROM pg_catalog.pg_namespace n
        WHERE n.nspname = 'public'
          AND pg_has_role(current_user, n.nspowner, 'MEMBER')
      ) AS owns_public_schema,
      EXISTS (
        SELECT 1 FROM pg_catalog.pg_class c
        JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public'
          AND c.relkind IN ('r', 'p', 'v', 'm', 'S', 'f')
          AND pg_has_role(current_user, c.relowner, 'MEMBER')
      ) AS owns_public_object,
      EXISTS (
        SELECT 1 FROM pg_catalog.pg_roles candidate
        WHERE pg_has_role(current_user, candidate.oid, 'MEMBER')
          AND has_database_privilege(candidate.oid, current_database(), 'CREATE')
      ) AS can_create_in_database,
      EXISTS (
        SELECT 1 FROM pg_catalog.pg_roles candidate
        WHERE pg_has_role(current_user, candidate.oid, 'MEMBER')
          AND has_schema_privilege(candidate.oid, 'public', 'CREATE')
      ) AS can_create_in_public
    FROM pg_catalog.pg_roles r
    WHERE r.rolname = current_user
  `);
  const row = result.rows[0];
  // A missing/partial catalog result is not evidence of least privilege.
  // PostgreSQL returns actual booleans; only explicit false is acceptable.
  const safetyFlags = [
    "rolsuper",
    "rolcreatedb",
    "rolcreaterole",
    "rolreplication",
    "rolbypassrls",
    "switched_identity",
    "member_of_privileged_role",
    "owns_database",
    "owns_public_schema",
    "owns_public_object",
    "can_create_in_database",
    "can_create_in_public",
  ] as const;
  if (!row || safetyFlags.some((flag) => row[flag] !== false))
    throw new Error("Runtime database identity is privileged or owns protected database objects");
}
