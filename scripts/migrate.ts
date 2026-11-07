// No .env loading, demo seed, owner provisioning or HTTP entry point.
import { Pool } from "pg";
import { initialize } from "../lib/db";
import {
  readMigrationFiles,
  migrationStatus,
  MigrationSafetyError,
} from "../lib/migration-plan";
let pool: Pool | undefined;
try {
  const args = process.argv.slice(2),
    modes = args.filter((a) => ["--plan", "--status", "--apply"].includes(a));
  if (
    modes.length > 1 ||
    args.some(
      (a) =>
        !["--plan", "--status", "--apply", "--adopt-legacy"].includes(a) &&
        !/^--approval-ref=[A-Za-z0-9._-]{8,80}$/.test(a),
    )
  )
    throw new MigrationSafetyError("Invalid migration command arguments");
  const mode = modes[0] ?? "--plan",
    files = await readMigrationFiles();
  if (mode === "--plan")
    console.log(
      JSON.stringify({
        mode: "plan",
        databaseConnected: false,
        files: files.map(({ filename, checksum }) => ({ filename, checksum })),
        approvalRequired: true,
      }),
    );
  else {
    if (
      mode === "--apply" &&
      !args.some((a) => a.startsWith("--approval-ref="))
    )
      throw new MigrationSafetyError(
        "An approved maintenance reference is required before apply",
      );
    const uri = process.env.MIGRATION_DATABASE_URL;
    if (!uri)
      throw new MigrationSafetyError(
        "MIGRATION_DATABASE_URL must be explicitly configured",
      );
    let valid = false;
    try {
      const u = new URL(uri);
      valid =
        ["postgres:", "postgresql:"].includes(u.protocol) &&
        !!u.hostname &&
        u.pathname.length > 1;
    } catch {}
    if (!valid)
      throw new MigrationSafetyError("Invalid maintenance database URL");
    pool = new Pool({
      connectionString: uri,
      max: 1,
      connectionTimeoutMillis: 5000,
      query_timeout: 300000,
    });
    const status = await migrationStatus(pool, files);
    if (mode === "--status")
      console.log(
        JSON.stringify({ mode: "status", ...status, approvalRequired: true }),
      );
    else {
      if (status.legacyDatabase && !args.includes("--adopt-legacy"))
        throw new MigrationSafetyError(
          "Untracked legacy schema requires reviewed adoption and a verified backup",
        );
      await initialize(pool);
      const after = await migrationStatus(pool, files);
      console.log(
        JSON.stringify({
          mode: "apply",
          applied: after.applied,
          pending: after.pending.length,
          ownerProvisioned: false,
          demoSeeded: false,
        }),
      );
    }
  }
} catch (error) {
  console.error(
    error instanceof MigrationSafetyError
      ? error.message
      : "Migration command failed; database details and SQL are not logged",
  );
  process.exitCode = 1;
} finally {
  await pool?.end().catch(() => {});
}
