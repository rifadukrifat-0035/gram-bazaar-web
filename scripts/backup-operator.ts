// Source preparation only: no child process, database client or .env loading.
import { BackupPolicyError, configuredStorage } from "../lib/backup-policy";
import { reportBackupScope } from "../lib/backup-scope";
try {
  const args = process.argv.slice(2);
  if (args.length === 1 && args[0] === "--plan") {
    console.log(
      JSON.stringify({
        mode: "source-plan",
        ...reportBackupScope(),
        databaseConnected: false,
        liveExportEnabled: false,
        storageConfigured: false,
        format: "pg_dump custom",
        encryption: "AES-256-GCM",
        ownerApprovalRequired: true,
      }),
    );
  } else if (args.length === 1 && args[0] === "--backup") {
    configuredStorage(); // Always refuses, even with syntactically valid inputs.
  } else throw new BackupPolicyError();
} catch {
  // Never print caught errors, argv, URLs, environment values or child output.
  console.error(
    "Backup refused: source-only milestone; private storage and owner authorization required",
  );
  process.exitCode = 1;
}
