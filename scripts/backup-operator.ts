// Source preparation only: no child process, database client or .env loading.
import {
  BackupPolicyError,
  configuredStorage,
  validateBackupTarget,
} from "../lib/backup-policy";
try {
  const args = process.argv.slice(2);
  if (args.length === 1 && args[0] === "--plan") {
    console.log(
      JSON.stringify({
        mode: "source-plan",
        databaseConnected: false,
        liveExportEnabled: false,
        storageConfigured: false,
        format: "pg_dump custom",
        encryption: "AES-256-GCM",
        ownerApprovalRequired: true,
      }),
    );
  } else if (args.length === 1 && args[0] === "--backup") {
    validateBackupTarget(process.env.BACKUP_DATABASE_URL, {
      project: process.env.BACKUP_APPROVED_PROJECT ?? "",
      host: process.env.BACKUP_APPROVED_HOST ?? "",
      database: process.env.BACKUP_APPROVED_DATABASE ?? "",
      user: process.env.BACKUP_APPROVED_USER ?? "",
    });
    configuredStorage(); // Always refuses, even with syntactically valid inputs.
  } else throw new BackupPolicyError();
} catch {
  // Never print caught errors, argv, URLs, environment values or child output.
  console.error(
    "Backup refused: source-only milestone; private storage and owner authorization required",
  );
  process.exitCode = 1;
}
