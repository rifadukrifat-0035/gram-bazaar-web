import { PGlite } from "@electric-sql/pglite";
import { Pool } from "pg";
import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
export type DB = {
  query: (sql: string, args?: any[]) => Promise<{ rows: any[] }>;
};
const g = globalThis as any;
export async function database(): Promise<any> {
  if (!g.gramDB)
    g.gramDB = (async () => {
      if (process.env.E2E_ISOLATED === "true") {
        const configured = process.env.DATA_DIR;
        const dir = configured ? path.resolve(configured) : "";
        const tempRoot = path.resolve(os.tmpdir());
        const relative = dir ? path.relative(tempRoot, dir) : "..";
        const ownerMarker = dir
          ? path.join(dir, ".owned-by-e2e-server")
          : "";
        if (
          process.env.DATABASE_URL !== "e2e-isolation-disabled" ||
          !dir ||
          !relative ||
          relative.startsWith("..") ||
          path.isAbsolute(relative) ||
          !path.basename(dir).startsWith("gram-bazaar-e2e-") ||
          (await fs.readFile(ownerMarker, "utf8").catch(() => "")) !==
            "gram-bazaar-e2e\n"
        )
          throw new Error("E2E isolation is not configured safely");
        await fs.mkdir(dir, { recursive: true });
        return new PGlite(dir);
      }
      if (process.env.DATABASE_URL)
        return new Pool({ connectionString: process.env.DATABASE_URL });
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
  await (await database()).exec?.("SELECT 1");
  const db=await database();
  const directory = path.join(process.cwd(), "backend", "migrations");
  for (const filename of (await fs.readdir(directory)).filter((f) => f.endsWith(".sql")).sort()) {
    const sql = await fs.readFile(path.join(directory, filename), "utf8");
    if(db.exec)await db.exec(sql);else await db.query(sql);
  }
}
export async function close() {
  const db = await database();
  await (db.end ? db.end() : db.close());
  delete g.gramDB;
}
