import { PGlite } from "@electric-sql/pglite";
import { Pool } from "pg";
import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { createHash } from "node:crypto";
import { validateDatabaseUrl, validateE2EIsolation, validateProductionConfig } from "./config";
export type DB = {
  query: (sql: string, args?: any[]) => Promise<{ rows: any[] }>;
};
const g = globalThis as any;
export async function database(): Promise<any> {
  // Protect direct DB callers, not just the HTTP request entry point.
  // In production, fail closed even when the pool is already cached.
  validateProductionConfig(process.env);
  if (!g.gramDB)
    g.gramDB = (async () => {
      if (process.env.E2E_ISOLATED === "true") {
        await validateE2EIsolation(process.env);
        const dir = path.resolve(process.env.DATA_DIR!);
        await fs.mkdir(dir, { recursive: true });
        return new PGlite(dir);
      }
      if (process.env.DATABASE_URL) {
        validateDatabaseUrl(process.env.DATABASE_URL);
        return new Pool({ connectionString: process.env.DATABASE_URL });
      }
      if (
        process.env.NODE_ENV === "production" &&
        process.env.ALLOW_LOCAL_DB !== "true"
      )
        throw new Error("Configure DATABASE_URL for production");
      const dir = process.env.DATA_DIR || path.join(process.cwd(), ".data");
      await fs.mkdir(dir, { recursive: true });
      return new PGlite(dir);
    })();
  return g.gramDB;
}
export async function query(sql: string, args: any[] = []) {
  return (await database()).query(sql, args);
}
export async function transaction<T>(fn: (db: DB) => Promise<T>): Promise<T> {
  const db = await database();
  if (db instanceof PGlite) return db.transaction(fn);
  const c = await db.connect();
  try {
    await c.query("BEGIN");
    const result = await fn(c);
    await c.query("COMMIT");
    return result;
  } catch (e) {
    await c.query("ROLLBACK");
    throw e;
  } finally {
    c.release();
  }
}
export async function initialize() {
  const db = await database();
  // Ledger creation is additive. Existing installations are safely backfilled
  // through the repository's historically repeatable SQL migrations.
  await db.query(
    "CREATE TABLE IF NOT EXISTS schema_migrations (filename text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())",
  );
  const directory = path.join(process.cwd(), "migrations");
  const filenames = (await fs.readdir(directory))
    .filter((name) => name.endsWith(".sql"))
    .sort();
  for (const filename of filenames) {
    const sql = await fs.readFile(path.join(directory, filename), "utf8");
    const checksum = createHash("sha256").update(sql).digest("hex");
    await transaction(async (tx) => {
      const previous = (
        await tx.query("SELECT checksum FROM schema_migrations WHERE filename=$1", [filename])
      ).rows[0];
      if (previous) {
        if (previous.checksum !== checksum) {
          throw new Error("Migration checksum mismatch: " + filename);
        }
        return;
      }
      if (typeof (tx as any).exec === "function") await (tx as any).exec(sql);
      else await tx.query(sql);
      await tx.query(
        "INSERT INTO schema_migrations(filename,checksum) VALUES($1,$2)",
        [filename, checksum],
      );
    });
  }
}
export async function close() {
  const db = await database();
  await (db.end ? db.end() : db.close());
  delete g.gramDB;
}
