import fs from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import type { DB } from "./db";
export class MigrationSafetyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MigrationSafetyError";
  }
}
export type MigrationFile = { filename: string; checksum: string; sql: string };
export async function runtimeMigrationReady(db: DB, files: MigrationFile[]) {
  // This matches the operator-owned view's serialization. Validated source
  // filenames and hex checksums are ASCII and cannot contain either delimiter.
  const expected = createHash("sha256")
    .update(
      files
        .map(({ filename, checksum }) => `${filename}:${checksum}`)
        .sort()
        .join("\n"),
    )
    .digest("hex");
  const { rows } = await db.query(`
    SELECT e.applied, e.digest
    FROM public.runtime_migration_evidence e
    JOIN pg_catalog.pg_class c ON c.oid = 'public.runtime_migration_evidence'::regclass
    WHERE c.relkind = 'v' AND 'security_barrier=true' = ANY(c.reloptions)
      AND EXISTS (
        SELECT 1 FROM pg_catalog.pg_rewrite r
        JOIN pg_catalog.pg_depend d
          ON d.classid = 'pg_catalog.pg_rewrite'::regclass AND d.objid = r.oid
        WHERE r.ev_class = c.oid AND d.refclassid = 'pg_catalog.pg_class'::regclass
          AND d.refobjid = 'public.schema_migrations'::regclass
      )
  `);
  return (
    rows.length === 1 &&
    rows[0].applied === files.length &&
    rows[0].digest === expected
  );
}
export function validateMigrationFiles(
  entries: { filename: string; sql: string }[],
): MigrationFile[] {
  const versions = new Set<string>(),
    files: MigrationFile[] = [];
  for (const { filename, sql } of [...entries].sort((a, b) =>
    a.filename.localeCompare(b.filename),
  )) {
    if (
      !/^\d{3}_[a-z0-9_]+\.sql$/.test(filename) ||
      versions.has(filename.slice(0, 3))
    )
      throw new MigrationSafetyError("Invalid or duplicate migration version");
    versions.add(filename.slice(0, 3));
    const statements = sql.replace(/--[^\n]*|\/\*[\s\S]*?\*\//g, " ");
    if (
      /\bCONCURRENTLY\b|\bVACUUM\b|\bCREATE\s+(DATABASE|TABLESPACE)\b|\bALTER\s+SYSTEM\b/i.test(
        statements,
      )
    )
      throw new MigrationSafetyError(
        "Non-transactional migration requires separate review: " + filename,
      );
    files.push({
      filename,
      sql,
      checksum: createHash("sha256").update(sql).digest("hex"),
    });
  }
  if (!files.length) throw new MigrationSafetyError("No migration files found");
  return files;
}
export async function readMigrationFiles(): Promise<MigrationFile[]> {
  // Statically scope filesystem tracing to migrations; never trace a caller's
  // arbitrary directory or let a migration symlink read unrelated files.
  const names = (
    await fs.readdir(path.join(process.cwd(), "migrations"))
  ).filter((n) => n.endsWith(".sql"));
  const entries: { filename: string; sql: string }[] = [];
  for (const filename of names) {
    const stat = await fs.lstat(
      path.join(process.cwd(), "migrations", filename),
    );
    if (!stat.isFile() || stat.isSymbolicLink())
      throw new MigrationSafetyError("Migration sources must be regular files");
    entries.push({
      filename,
      sql: await fs.readFile(
        path.join(process.cwd(), "migrations", filename),
        "utf8",
      ),
    });
  }
  return validateMigrationFiles(entries);
}
export async function migrationStatus(db: DB, files: MigrationFile[]) {
  const present = (
    await db.query(
      "SELECT to_regclass('public.schema_migrations') AS ledger,to_regclass('public.users') AS users",
    )
  ).rows[0];
  const history = present?.ledger
    ? (
        await db.query(
          "SELECT filename,checksum FROM public.schema_migrations ORDER BY filename",
        )
      ).rows
    : [];
  const sources = new Map(files.map((file) => [file.filename, file.checksum]));
  for (const row of history) {
    if (!sources.has(row.filename))
      throw new MigrationSafetyError(
        "Migration history contains an unknown or newer file",
      );
    if (row.checksum !== sources.get(row.filename))
      throw new MigrationSafetyError(
        "Migration checksum mismatch: " + row.filename,
      );
  }
  const applied = new Set(history.map((row) => row.filename));
  let gap = false;
  for (const file of files) {
    if (!applied.has(file.filename)) gap = true;
    else if (gap)
      throw new MigrationSafetyError(
        "Migration journal must be a contiguous prefix of the reviewed sources",
      );
  }
  return {
    legacyDatabase: !!present?.users && !present?.ledger,
    applied: history.length,
    pending: files
      .filter((file) => !applied.has(file.filename))
      .map(({ filename, checksum }) => ({ filename, checksum })),
  };
}
