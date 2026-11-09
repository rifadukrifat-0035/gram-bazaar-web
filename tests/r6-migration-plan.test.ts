import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { PGlite } from "@electric-sql/pglite";
import {
  readMigrationFiles,
  migrationStatus,
  validateMigrationFiles,
} from "../lib/migration-plan";
test("R6C migration plan does not connect, seed or adopt inherited runtime database settings", () => {
  const r = spawnSync(
    process.execPath,
    ["--import", "tsx", "scripts/migrate.ts", "--plan"],
    {
      env: {
        ...process.env,
        DATABASE_URL:
          "postgresql://not-real:PRIVATE-CANARY@127.0.0.1:1/not_used",
        MIGRATION_DATABASE_URL:
          "postgresql://not-real:PRIVATE-CANARY@127.0.0.1:1/not_used",
      },
      encoding: "utf8",
      timeout: 15000,
    },
  );
  assert.equal(r.status, 0);
  const result = JSON.parse(r.stdout);
  assert.equal(result.mode, "plan");
  assert.equal(result.databaseConnected, false);
  assert.equal(result.files.length, 16);
  assert(!r.stdout.includes("PRIVATE-CANARY"));
  const denied = spawnSync(
    process.execPath,
    ["--import", "tsx", "scripts/migrate.ts", "--apply"],
    {
      env: {
        ...process.env,
        MIGRATION_DATABASE_URL:
          "postgresql://not-real:PRIVATE-CANARY@127.0.0.1:1/not_used",
      },
      encoding: "utf8",
      timeout: 15000,
    },
  );
  assert.equal(denied.status, 1);
  assert.match(denied.stderr, /approved maintenance reference/);
  assert(!denied.stderr.includes("PRIVATE-CANARY"));
});
test("R6C read-only status does not create a ledger and refuses unknown or altered history", async () => {
  const db = new PGlite(),
    files = await readMigrationFiles();
  try {
    assert.equal((await migrationStatus(db, files)).applied, 0);
    assert.equal(
      (
        await db.query<{ t: string | null }>(
          "SELECT to_regclass('schema_migrations') AS t",
        )
      ).rows[0]?.t,
      null,
    );
    await db.exec(
      "CREATE TABLE users(id text); CREATE TABLE schema_migrations(filename text,checksum text)",
    );
    await db.query("INSERT INTO schema_migrations VALUES($1,$2)", [
      files[0].filename,
      "tampered",
    ]);
    await assert.rejects(migrationStatus(db, files), /checksum mismatch/);
    await db.exec(
      "DELETE FROM schema_migrations; INSERT INTO schema_migrations VALUES('999_future.sql','private-canary')",
    );
    await assert.rejects(
      migrationStatus(db, files),
      (e) =>
        e instanceof Error &&
        e.message.includes("unknown or newer") &&
        !e.message.includes("private-canary"),
    );
  } finally {
    await db.close();
  }
});
test("R6C unsupported nontransactional migrations and duplicate versions fail before any application", () => {
  assert.throws(
    () =>
      validateMigrationFiles([
        {
          filename: "001_test.sql",
          sql: "CREATE INDEX CONCURRENTLY x ON users(id)",
        },
      ]),
    /Non-transactional migration/,
  );
  assert.throws(
    () =>
      validateMigrationFiles([
        { filename: "001_test.sql", sql: "SELECT 1" },
        { filename: "001_duplicate.sql", sql: "SELECT 1" },
      ]),
    /duplicate migration version/,
  );
});

test("R6C a non-prefix migration journal is refused before any automatic repair or DDL", async () => {
  const db = new PGlite(),
    files = await readMigrationFiles();
  try {
    await db.exec(
      "CREATE TABLE schema_migrations(filename text PRIMARY KEY,checksum text NOT NULL)",
    );
    await db.query("INSERT INTO schema_migrations VALUES($1,$2)", [
      files[1].filename,
      files[1].checksum,
    ]);
    await assert.rejects(migrationStatus(db, files), /contiguous prefix/);
    assert.equal(
      (
        await db.query<{ n: number }>(
          "SELECT count(*)::int AS n FROM schema_migrations",
        )
      ).rows[0].n,
      1,
    );
    assert.equal(
      (await db.query<{ t: string | null }>("SELECT to_regclass('users') AS t"))
        .rows[0].t,
      null,
    );
  } finally {
    await db.close();
  }
});
