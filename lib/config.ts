import path from "node:path";
import os from "node:os";
import fs from "node:fs/promises";
import fsSync from "node:fs";
import { z } from "./zod-config";

export interface AppConfig {
  nodeEnv: string;
  isProduction: boolean;
  isTest: boolean;
  isDevelopment: boolean;
  siteUrl: string | undefined;
  allowedOrigins: Set<string>;
  databaseUrl: string | undefined;
  allowLocalDb: boolean;
  isE2EIsolated: boolean;
  dataDir: string | undefined;
}

export type EnvLike = Record<string, string | undefined>;

export class ConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConfigurationError";
  }
}

// Only the server-bound, disposable test harness may issue HTTP mutations.
// Real production origins remain HTTPS-only, including production localhost.
const E2E_LOOPBACK_ORIGIN = "http://127.0.0.1:4173";

export function isVerifiedIsolatedE2EEnv(env: EnvLike = process.env): boolean {
  if (env.NODE_ENV !== "production" ||
      env.E2E_ISOLATED !== "true" ||
      env.DATABASE_URL !== "e2e-isolation-disabled" ||
      env.ALLOWED_ORIGINS !== E2E_LOOPBACK_ORIGIN ||
      env.SITE_URL ||
      env.ALLOW_LOCAL_DB === "true" ||
      !env.DATA_DIR) return false;
  try {
    const dir = path.resolve(env.DATA_DIR);
    const root = fsSync.realpathSync(os.tmpdir());
    const resolvedDir = fsSync.realpathSync(dir);
    const relative = path.relative(root, resolvedDir);
    if (dir !== resolvedDir ||
        !relative || relative.startsWith("..") || path.isAbsolute(relative) ||
        !path.basename(dir).startsWith("gram-bazaar-e2e-") ||
        !fsSync.lstatSync(dir).isDirectory()) return false;
    const marker = path.join(dir, ".owned-by-e2e-server");
    if (!fsSync.lstatSync(marker).isFile() ||
        fsSync.readFileSync(marker, "utf8") !== "gram-bazaar-e2e\n") return false;
    return true;
  } catch {
    return false;
  }
}

let runtimeValidated = false;

export function resetRuntimeConfigCache(): void {
  runtimeValidated = false;
}

export function normalizeOrigin(value: string): string | null {
  if (!value || typeof value !== "string") return null;
  const trimmed = value.trim();
  // Reject origins with control characters, spaces, or dangerous characters
  if (/[\s\u0000-\u001f\u007f\\<>"'`]/.test(trimmed)) {
    return null;
  }
  try {
    const url = new URL(trimmed);
    if (!["http:", "https:"].includes(url.protocol)) {
      return null;
    }
    // Origin must not contain username, password, path, or query
    if (url.username || url.password || url.search || url.hash || (url.pathname !== "/" && url.pathname !== "")) {
      return null;
    }
    return url.origin;
  } catch {
    return null;
  }
}

export function isLocalOrigin(origin: string): boolean {
  try {
    const url = new URL(origin);
    return (
      url.protocol === "http:" &&
      ["localhost", "127.0.0.1", "0.0.0.0", "[::1]"].includes(url.hostname)
    );
  } catch {
    return false;
  }
}

export function getConfiguredOrigins(env: EnvLike = process.env): Set<string> {
  const sources = [env.SITE_URL, env.ALLOWED_ORIGINS].filter(Boolean);
  const origins = new Set<string>();

  for (const src of sources) {
    if (!src) continue;
    const parts = src.split(",").map((s) => s.trim()).filter(Boolean);
    for (const part of parts) {
      if (part === "*") {
        if (env.NODE_ENV === "production") {
          throw new ConfigurationError("Wildcard '*' origin is prohibited in production");
        }
        continue;
      }
      const norm = normalizeOrigin(part);
      if (norm) {
        origins.add(norm);
      } else {
        if (env.NODE_ENV === "production") {
          throw new ConfigurationError(`Invalid origin configured: ${part}`);
        }
      }
    }
  }

  return origins;
}

export function validateProductionConfig(env: EnvLike = process.env): void {
  if (env.NODE_ENV !== "production") return;

  // Fail closed unless this is the *verified* disposable loopback harness.
  // The flag alone never bypasses HTTPS or PostgreSQL requirements.
  if (env.E2E_ISOLATED === "true") {
    if (!isVerifiedIsolatedE2EEnv(env))
      throw new ConfigurationError("E2E isolation is not configured safely");
    return;
  }

  // A local preview override must never make a production server silently use
  // an on-disk database or skip origin/database checks.
  if (env.ALLOW_LOCAL_DB === "true") {
    throw new ConfigurationError("ALLOW_LOCAL_DB is prohibited in production");
  }

  // Production always requires a configured HTTPS site origin.
  if (!env.SITE_URL) {
    throw new ConfigurationError("SITE_URL is required in production");
  }

  if (env.SITE_URL) {
    const norm = normalizeOrigin(env.SITE_URL);
    if (!norm) {
      throw new ConfigurationError(`Invalid SITE_URL: ${env.SITE_URL}`);
    }
    if (!norm.startsWith("https://")) {
      throw new ConfigurationError(
        `SITE_URL must use HTTPS in production: received ${env.SITE_URL}`,
      );
    }
    if (norm !== env.SITE_URL.replace(/\/+$/, "")) {
      throw new ConfigurationError(
        `SITE_URL must be a bare origin without path or trailing query: received ${env.SITE_URL}`,
      );
    }
  }

  // Allowed origins validation in production
  if (env.ALLOWED_ORIGINS) {
    const parts = env.ALLOWED_ORIGINS.split(",").map((s) => s.trim()).filter(Boolean);
    for (const part of parts) {
      if (part === "*") {
        throw new ConfigurationError("Wildcard origin is strictly prohibited in production");
      }
      const norm = normalizeOrigin(part);
      if (!norm) {
        throw new ConfigurationError(`Invalid origin in ALLOWED_ORIGINS: ${part}`);
      }
      // Localhost HTTP is not safe in a deployed production allowlist.
      if (!norm.startsWith("https:")) {
        throw new ConfigurationError(
          `Insecure HTTP origin not allowed in production: ${part}`,
        );
      }
    }
  }

  // Production is always backed by a validated PostgreSQL connection.
  if (!env.DATABASE_URL) {
    throw new ConfigurationError("DATABASE_URL is required in production");
  }
  validateDatabaseUrl(env.DATABASE_URL);
}

export function ensureRuntimeConfig(env: EnvLike = process.env): void {
  if (runtimeValidated && env === process.env) return;
  validateProductionConfig(env);
  if (env === process.env) {
    runtimeValidated = true;
  }
}

export function validateDatabaseUrl(databaseUrl: string): void {
  try {
    const parsed = new URL(databaseUrl);
    if (!["postgresql:", "postgres:"].includes(parsed.protocol)) {
      throw new ConfigurationError(
        `Invalid database protocol: ${parsed.protocol}. Only PostgreSQL connections are permitted.`,
      );
    }
    if (!parsed.hostname) {
      throw new ConfigurationError("Database URL must include a host name");
    }
  } catch (err) {
    if (err instanceof ConfigurationError) throw err;
    throw new ConfigurationError("Malformed DATABASE_URL connection string");
  }
}

export async function validateE2EIsolation(env: EnvLike = process.env): Promise<void> {
  if (env.E2E_ISOLATED !== "true") return;

  const configured = env.DATA_DIR;
  const dir = configured ? path.resolve(configured) : "";
  const tempRoot = path.resolve(os.tmpdir());
  const relative = dir ? path.relative(tempRoot, dir) : "..";
  const ownerMarker = dir ? path.join(dir, ".owned-by-e2e-server") : "";

  if (
    env.DATABASE_URL !== "e2e-isolation-disabled" ||
    !dir ||
    !relative ||
    relative.startsWith("..") ||
    path.isAbsolute(relative) ||
    !path.basename(dir).startsWith("gram-bazaar-e2e-") ||
    (await fs.readFile(ownerMarker, "utf8").catch(() => "")) !== "gram-bazaar-e2e\n"
  ) {
    throw new Error("E2E isolation is not configured safely");
  }
}

export function isAllowedMutationOrigin(
  origin: string,
  requestOrigin: string,
  env: EnvLike = process.env,
): boolean {
  const normOrigin = normalizeOrigin(origin);
  if (!normOrigin) return false;
  if (env.NODE_ENV === "production" && !normOrigin.startsWith("https:")) {
    const validHarness = isVerifiedIsolatedE2EEnv(env);
    const accepted = origin === E2E_LOOPBACK_ORIGIN &&
      requestOrigin === E2E_LOOPBACK_ORIGIN &&
      validHarness;
    if (env.R6_E2E_DIAGNOSTICS === "true" && !accepted) {
      console.error("[R6 isolated-origin diagnostic]", JSON.stringify({
        origin,
        requestOrigin,
        exactOrigin: origin === E2E_LOOPBACK_ORIGIN,
        exactRequest: requestOrigin === E2E_LOOPBACK_ORIGIN,
        verifiedHarness: validHarness,
        prod: env.NODE_ENV === "production",
        isolatedFlag: env.E2E_ISOLATED === "true",
        sentinel: env.DATABASE_URL === "e2e-isolation-disabled",
        allowlistMatch: env.ALLOWED_ORIGINS === E2E_LOOPBACK_ORIGIN,
        siteUrlConfigured: Boolean(env.SITE_URL),
        dataDirPresent: Boolean(env.DATA_DIR),
      }));
    }
    return accepted;
  }

  const allowed = getConfiguredOrigins(env);
  if (allowed.has(normOrigin)) {
    return true;
  }

  // Local development / non-production: allow localhost origin only if requestOrigin is also local
  if (
    env.NODE_ENV !== "production" &&
    isLocalOrigin(normOrigin) &&
    isLocalOrigin(requestOrigin)
  ) {
    return true;
  }

  return false;
}
