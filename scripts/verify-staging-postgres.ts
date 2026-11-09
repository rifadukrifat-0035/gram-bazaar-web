import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Pool } from "pg";
import { initialize, query, close } from "../lib/db";

if (
  process.env.NODE_ENV !== "test" ||
  process.env.STAGING_PG_DISPOSABLE !== "owned-network-none" ||
  process.env.DATABASE_URL !==
    "postgresql://postgres@localhost/postgres?host=/var/run/postgresql"
) {
  throw new Error("Staging role verification requires its owned disposable PostgreSQL");
}

const runtimeRole = "gram_bazaar_runtime";
const runtimeLogin = "staging_runtime_login";
const untrustedLogin = "staging_untrusted_login";

try {
  await initialize();

  const template = await readFile("scripts/staging-runtime-role.sql", "utf8");
  await query(template);

  await query(`
    DROP ROLE IF EXISTS ${runtimeLogin};
    DROP ROLE IF EXISTS ${untrustedLogin};
    CREATE ROLE ${runtimeLogin} LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
    GRANT ${runtimeRole} TO ${runtimeLogin};
    CREATE ROLE ${untrustedLogin} LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
    GRANT USAGE ON SCHEMA public TO ${untrustedLogin};
    GRANT SELECT ON categories TO ${untrustedLogin};
  `);

  await query(
    "INSERT INTO categories(id,en,bn) VALUES('staging-role-fixture','Fixture','ফিক্সচার') ON CONFLICT(id) DO NOTHING",
  );

  const role = (
    await query(
      "SELECT rolcanlogin,rolsuper,rolcreatedb,rolcreaterole,rolbypassrls FROM pg_roles WHERE rolname=$1",
      [runtimeRole],
    )
  ).rows[0];
  assert.deepEqual(role, {
    rolcanlogin: false,
    rolsuper: false,
    rolcreatedb: false,
    rolcreaterole: false,
    rolbypassrls: false,
  });

  const runtime = new Pool({
    connectionString:
      "postgresql://staging_runtime_login@localhost/postgres?host=/var/run/postgresql",
    max: 1,
  });
  const untrusted = new Pool({
    connectionString:
      "postgresql://staging_untrusted_login@localhost/postgres?host=/var/run/postgresql",
    max: 1,
  });

  try {
    const visible = await runtime.query(
      "SELECT id FROM categories WHERE id='staging-role-fixture'",
    );
    assert.equal(visible.rows.length, 1, "runtime capability policy must admit server-side DML");

    await runtime.query(
      "INSERT INTO categories(id,en,bn) VALUES('runtime-created-fixture','Runtime','রানটাইম')",
    );
    await runtime.query(
      "UPDATE categories SET en='Runtime Updated' WHERE id='runtime-created-fixture'",
    );
    assert.equal(
      (await runtime.query(
        "SELECT en FROM categories WHERE id='runtime-created-fixture'",
      )).rows[0].en,
      "Runtime Updated",
    );
    await runtime.query(
      "DELETE FROM categories WHERE id='runtime-created-fixture'",
    );

    await assert.rejects(
      runtime.query("CREATE TABLE runtime_ddl_must_fail(id int)"),
      (error: unknown) => (error as { code?: string }).code === "42501",
    );
    await assert.rejects(
      runtime.query("ALTER TABLE categories ADD COLUMN runtime_must_fail text"),
      (error: unknown) => (error as { code?: string }).code === "42501",
    );

    for (const sql of [
      "SELECT filename FROM schema_migrations LIMIT 1",
      "INSERT INTO schema_migrations(filename,checksum) VALUES('runtime-must-fail.sql','x')",
      "DELETE FROM schema_migrations",
    ]) {
      await assert.rejects(
        runtime.query(sql),
        (error: unknown) => (error as { code?: string }).code === "42501",
      );
    }

    const hidden = await untrusted.query(
      "SELECT id FROM categories WHERE id='staging-role-fixture'",
    );
    assert.equal(
      hidden.rows.length,
      0,
      "RLS must deny a role that has table SELECT but lacks the runtime capability policy",
    );

    const owner = (
      await query(
        "SELECT pg_get_userbyid(relowner) AS owner FROM pg_class WHERE relname='categories'",
      )
    ).rows[0].owner;
    assert.notEqual(owner, runtimeRole);
    assert.notEqual(owner, runtimeLogin);

    console.log(
      "PASS staging roles: NOBYPASSRLS runtime can business DML, cannot DDL/own or read/write migration ledger, unauthorized role remains RLS-filtered",
    );
  } finally {
    await runtime.end();
    await untrusted.end();
  }
} finally {
  try {
    await query("DROP ROLE IF EXISTS staging_runtime_login; DROP ROLE IF EXISTS staging_untrusted_login;");
  } catch {
    // Disposable container is destroyed regardless.
  }
  await close();
}
