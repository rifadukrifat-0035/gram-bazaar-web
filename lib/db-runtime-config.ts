import { X509Certificate } from "node:crypto";
import type { EnvLike } from "./config";

export type RuntimeDbMode = "serverless" | "persistent";

export type RuntimePoolSettings = {
  connectionString: string;
  max: number;
  connectionTimeoutMillis: number;
  query_timeout: number;
  idleTimeoutMillis: number;
  allowExitOnIdle: boolean;
  ssl?: {
    ca: string;
    rejectUnauthorized: true;
    servername: string;
  };
};

function fail(): never {
  throw new Error("Runtime database configuration is incomplete or unsafe");
}

function positiveInteger(value: string | undefined, fallback: number, max: number) {
  if (value === undefined || value === "") return fallback;
  if (!/^\d+$/.test(value)) fail();
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > max) fail();
  return parsed;
}

function certificate(value: string | undefined) {
  if (!value || value.length > 32768 || /PRIVATE KEY/.test(value)) fail();
  try {
    const parsed = new X509Certificate(value);
    if (!parsed.ca) fail();
    return value;
  } catch {
    fail();
  }
}

export function runtimeDbMode(env: EnvLike = process.env): RuntimeDbMode {
  const configured = env.DATABASE_RUNTIME_MODE;
  if (configured === "serverless" || configured === "persistent") return configured;
  if (env.NODE_ENV === "production") fail();
  return "persistent";
}

export function buildRuntimePoolConfig(
  env: EnvLike = process.env,
): RuntimePoolSettings {
  if (!env.DATABASE_URL) fail();
  let original: URL;
  try {
    original = new URL(env.DATABASE_URL);
  } catch {
    fail();
  }
  if (!["postgres:", "postgresql:"].includes(original.protocol)) fail();

  const mode = runtimeDbMode(env);
  const requestedMax = positiveInteger(
    env.DATABASE_POOL_MAX,
    mode === "serverless" ? 1 : 5,
    mode === "serverless" ? 1 : 20,
  );

  const connectionTimeoutMillis = positiveInteger(
    env.DATABASE_CONNECT_TIMEOUT_MS,
    5000,
    30000,
  );
  const queryTimeout = positiveInteger(
    env.DATABASE_QUERY_TIMEOUT_MS,
    10000,
    60000,
  );
  const idleTimeoutMillis = positiveInteger(
    env.DATABASE_IDLE_TIMEOUT_MS,
    mode === "serverless" ? 5000 : 30000,
    60000,
  );

  if (env.NODE_ENV !== "production") {
    return {
      connectionString: env.DATABASE_URL,
      max: requestedMax,
      connectionTimeoutMillis,
      query_timeout: queryTimeout,
      idleTimeoutMillis,
      allowExitOnIdle: mode === "serverless",
    };
  }

  if (original.searchParams.getAll("sslmode").length !== 1) fail();
  if (original.searchParams.get("sslmode") !== "verify-full") fail();
  for (const forbidden of ["sslrootcert", "sslcert", "sslkey"]) {
    if (original.searchParams.has(forbidden)) fail();
  }

  const ca = certificate(env.DATABASE_CA_CERT);
  const servername = original.hostname;
  if (!servername) fail();

  // node-postgres replaces an explicit ssl object when sslmode/sslrootcert/etc
  // remain in connectionString. Remove only sslmode after validating it so the
  // verified CA object is the sole TLS source handed to pg.
  original.searchParams.delete("sslmode");

  return {
    connectionString: original.toString(),
    max: requestedMax,
    connectionTimeoutMillis,
    query_timeout: queryTimeout,
    idleTimeoutMillis,
    allowExitOnIdle: mode === "serverless",
    ssl: {
      ca,
      rejectUnauthorized: true,
      servername,
    },
  };
}

export function validateOperatorConnectionSeparation(
  env: EnvLike = process.env,
) {
  if (env.MIGRATION_DATABASE_URL && env.DATABASE_URL &&
      env.MIGRATION_DATABASE_URL === env.DATABASE_URL) fail();
  if (env.NODE_ENV === "production" && env.MIGRATION_DATABASE_URL) {
    // Application workers must never receive the operator connection.
    fail();
  }
}
