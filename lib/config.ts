import path from "node:path";
import os from "node:os";
import fs from "node:fs/promises";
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

function normalizeOrigin(value: string): string {
  const trimmed = value.trim();
  try {
    const url = new URL(trimmed);
    return url.origin;
  } catch {
    return trimmed.replace(/\/+$/, "");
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
      try {
        const u = new URL(part);
        origins.add(u.origin);
      } catch {
        origins.add(part.replace(/\/+$/, ""));
      }
    }
  }

  return origins;
}

export function validateProductionConfig(env: EnvLike = process.env): void {
  if (env.NODE_ENV !== "production") return;

  // Site URL validation
  if (env.SITE_URL) {
    try {
      const url = new URL(env.SITE_URL);
      if (url.protocol !== "https:") {
        throw new ConfigurationError(
          `SITE_URL must use HTTPS in production: received ${env.SITE_URL}`,
        );
      }
      if (url.origin !== env.SITE_URL.replace(/\/+$/, "")) {
        throw new ConfigurationError(
          `SITE_URL must be a bare origin without path or trailing query: received ${env.SITE_URL}`,
        );
      }
    } catch (e) {
      if (e instanceof ConfigurationError) throw e;
      throw new ConfigurationError(`Invalid SITE_URL: ${env.SITE_URL}`);
    }
  }

  // Allowed origins validation
  if (env.ALLOWED_ORIGINS) {
    const parts = env.ALLOWED_ORIGINS.split(",").map((s) => s.trim()).filter(Boolean);
    for (const part of parts) {
      if (part === "*") {
        throw new ConfigurationError("Wildcard origin is strictly prohibited in production");
      }
      try {
        const url = new URL(part);
        // Only allow http if it's explicitly localhost for local test environments
        if (url.protocol !== "https:" && !isLocalOrigin(part)) {
          throw new ConfigurationError(
            `Insecure HTTP origin not allowed in production: ${part}`,
          );
        }
      } catch (e) {
        if (e instanceof ConfigurationError) throw e;
        throw new ConfigurationError(`Invalid origin in ALLOWED_ORIGINS: ${part}`);
      }
    }
  }

  // Database URL validation in production
  if (env.ALLOW_LOCAL_DB !== "true") {
    if (!env.DATABASE_URL) {
      throw new ConfigurationError(
        "DATABASE_URL is required in production (or set ALLOW_LOCAL_DB=true only for isolated preview/build verification)",
      );
    }
    try {
      const url = new URL(env.DATABASE_URL);
      if (!["postgresql:", "postgres:"].includes(url.protocol)) {
        throw new ConfigurationError(
          `DATABASE_URL must be a PostgreSQL connection URL: received protocol ${url.protocol}`,
        );
      }
      if (!url.hostname) {
        throw new ConfigurationError("DATABASE_URL must specify a database host");
      }
    } catch (e) {
      if (e instanceof ConfigurationError) throw e;
      throw new ConfigurationError(`Invalid DATABASE_URL connection string`);
    }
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
  const allowed = getConfiguredOrigins(env);
  const normalized = normalizeOrigin(origin);

  if (allowed.has(normalized) || allowed.has(origin)) {
    return true;
  }

  if (
    env.NODE_ENV !== "production" &&
    isLocalOrigin(origin) &&
    isLocalOrigin(requestOrigin)
  ) {
    return true;
  }

  return false;
}
