import { PGlite } from "@electric-sql/pglite";
import { Pool } from "pg";
import fs from "node:fs/promises";
import path from "node:path";
import { readMigrationFiles, migrationStatus } from "./migration-plan";
import { validateStartupConfig } from "./startup-config";
import { assertRuntimeBusinessAccess } from "./runtime-access";
import { runtimeScopeValue, withinRuntimeScope, type RuntimeScope } from "./runtime-scope";
import {
  assertLeastPrivilegeRuntimeIdentity,
  runtimeDatabasePoolConfig,
} from "./db-connection";
import {
  validateDatabaseUrl,
  validateE2EIsolation,
  validateProductionConfig,
} from "./config";
export type DB = {
  query: (sql: string, args?: any[]) => Promise<{ rows: any[] }>;
};
const g = globalThis as any;
export async function database(): Promise<any> {
  // Protect direct DB callers, not just the HTTP request entry point.
  // In production, fail closed even when the pool is already cached.
  validateProductionConfig(process.env);
  if (process.env.NODE_ENV === "production") validateStartupConfig();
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
        const pool = new Pool(runtimeDatabasePoolConfig(process.env));
        // pg discards failed idle clients and emits a pool error outside any
        // request. Consume that event so the next request can reconnect.
        pool.on("error", () => {
          if (process.env.APP_LOG_EVENTS === "true")
            console.warn(JSON.stringify({ event: "database.idle_connection_lost" }));
        });
        if (process.env.NODE_ENV === "production") {
          try {
            await assertLeastPrivilegeRuntimeIdentity(pool);
          } catch (error) {
            await pool.end().catch(() => undefined);
            throw error;
          }
        }
        return pool;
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
  // A rejected first connection must not poison this warm worker forever.
  // Concurrent callers share the in-flight attempt; clear only that same
  // attempt, so a later healthy replacement is never removed by an old waiter.
  const attempt = g.gramDB;
  try {
    return await attempt;
  } catch (error) {
    if (g.gramDB === attempt) delete g.gramDB;
    throw error;
  }
}
export async function query(sql: string, args: any[] = []) {
  const db = await database();
  if (
    db instanceof PGlite ||
    (process.env.NODE_ENV !== "production" && runtimeScopeValue() === undefined)
  )
    return db.query(sql, args);
  return transaction((client) => client.query(sql, args), db);
}
export async function transaction<T>(
  fn: (db: DB) => Promise<T>,
  provided?: any,
): Promise<T> {
  const db = provided ?? (await database());
  if (db instanceof PGlite) return db.transaction(fn);
  const c = await db.connect();
  let releaseError: Error | undefined;
  try {
    await c.query("BEGIN");
    // Keep implicit pg_catalog first and explicitly put temporary relations last.
    await c.query("SET LOCAL search_path = public, pg_temp");
    let appliedScope: string | undefined;
    let grantsChecked = false;
    const scoped = {
      async query(sql: string, args?: any[]) {
        const desired = runtimeScopeValue();
        // Isolation level and read-only mode must precede the first query.
        if (desired !== undefined && !/^SET TRANSACTION\b/i.test(sql.trim())) {
          if (!grantsChecked) {
            await assertRuntimeBusinessAccess(c, process.env.NODE_ENV === "production");
            grantsChecked = true;
          }
          if (desired !== appliedScope) {
            await c.query("SELECT pg_catalog.set_config('gram_bazaar.runtime_scope', $1, true)", [desired]);
            appliedScope = desired;
          }
        }
        return c.query(sql, args);
      },
    };
    const result = await fn(scoped);
    await c.query("COMMIT");
    return result;
  } catch (error) {
    try {
      await c.query("ROLLBACK");
    } catch (rollbackError) {
      releaseError = rollbackError instanceof Error ? rollbackError : new Error("Rollback failed");
    }
    throw error;
  } finally {
    c.release(releaseError);
  }
}
export function scopedTransaction<T>(scope: RuntimeScope, fn: (db: DB) => Promise<T>) {
  return withinRuntimeScope(scope, () => transaction(fn));
}

// Shared transaction-scoped advisory lock coordinates concurrent PostgreSQL
// migrators; never use this SQL on embedded PGlite test transactions.
const MIGRATION_LOCK_ID = "73429160502026";
export async function initialize(provided?: any) {
  const db = provided ?? (await database());
  const isPostgres = !(db instanceof PGlite);
  const files = await readMigrationFiles();
  // Validate ALL history before any DDL, not just as files are applied.
  await migrationStatus(db, files);
  await transaction(async (tx) => {
    if (isPostgres)
      await tx.query("SELECT pg_advisory_xact_lock($1::bigint)", [
        MIGRATION_LOCK_ID,
      ]);
    await tx.query(
      "CREATE TABLE IF NOT EXISTS schema_migrations (filename text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())",
    );
  }, db);
  for (const { filename, sql, checksum } of files) {
    await transaction(async (tx) => {
      if (isPostgres)
        await tx.query("SELECT pg_advisory_xact_lock($1::bigint)", [
          MIGRATION_LOCK_ID,
        ]);
      const previous = (
        await tx.query(
          "SELECT checksum FROM schema_migrations WHERE filename=$1",
          [filename],
        )
      ).rows[0];
      if (previous) {
        if (previous.checksum !== checksum)
          throw new Error("Migration checksum mismatch: " + filename);
        return;
      }
      if (typeof (tx as any).exec === "function") await (tx as any).exec(sql);
      else await tx.query(sql);
      await tx.query(
        "INSERT INTO schema_migrations(filename,checksum) VALUES($1,$2)",
        [filename, checksum],
      );
    }, db);
  }
}
export async function close() {
  const db = await database();
  await (db.end ? db.end() : db.close());
  delete g.gramDB;
}
