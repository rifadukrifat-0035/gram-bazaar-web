// Maintenance-only policy. This module opens no connections and loads no .env.
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { decryptBackupFile, encryptBackupFile } from "./backup-file";

export class BackupPolicyError extends Error {
  constructor() {
    super(
      "Backup refused: invalid configuration or unconfigured private storage",
    );
    this.name = "BackupPolicyError";
  }
}
const refuse = (): never => {
  throw new BackupPolicyError();
};
export type BackupTarget = Readonly<{
  project: string;
  host: string;
  database: string;
  user: string;
}>;

// Direct connections only; no pooler, URL query parameters or libpq conninfo.
// The approval record must independently bind project/host/database/user.
export function validateBackupTarget(
  uri: string | undefined,
  approved: BackupTarget,
): BackupTarget {
  try {
    if (
      !uri ||
      !/^[a-z]{20}$/.test(approved.project) ||
      approved.host !== `db.${approved.project}.supabase.co` ||
      approved.database !== "postgres" ||
      !/^[a-z_][a-z0-9_]{0,62}$/.test(approved.user)
    )
      return refuse();
    const u = new URL(uri);
    if (
      !["postgres:", "postgresql:"].includes(u.protocol) ||
      u.hostname !== approved.host ||
      u.pathname !== "/postgres" ||
      (u.port && u.port !== "5432") ||
      u.hash ||
      decodeURIComponent(u.username) !== approved.user ||
      !u.password ||
      /[\r\n\0]/.test(decodeURIComponent(u.password)) ||
      [...u.searchParams].length !== 1 ||
      u.searchParams.get("sslmode") !== "verify-full"
    )
      return refuse();
    return Object.freeze({ ...approved });
  } catch {
    return refuse();
  }
}

// No password, URL, shell text, inherited environment or caller-supplied flags.
// Future executor must create private 0600 passfile/CA files in owned tmpfs.
export function dumpPlan(
  target: BackupTarget,
  caFile: string,
  passFile: string,
) {
  if (
    target.host !== `db.${target.project}.supabase.co` ||
    !/^[a-z]{20}$/.test(target.project) ||
    target.database !== "postgres" ||
    !/^[a-z_][a-z0-9_]{0,62}$/.test(target.user) ||
    ![caFile, passFile].every((p) =>
      /^\/run\/gram-backup\/[a-z0-9-]+$/.test(p),
    ) ||
    caFile === passFile
  )
    return refuse();
  return {
    executable: "/usr/bin/pg_dump",
    args: ["--format=custom", "--no-password", "--lock-wait-timeout=10s"],
    env: {
      PATH: "/usr/bin:/bin",
      HOME: "/run/gram-backup",
      PGHOST: target.host,
      PGPORT: "5432",
      PGDATABASE: target.database,
      PGUSER: target.user,
      PGPASSFILE: passFile,
      PGSSLMODE: "verify-full",
      PGSSLROOTCERT: caFile,
      PGSSLMINPROTOCOLVERSION: "TLSv1.2",
      PGGSSENCMODE: "disable",
      PGCONNECT_TIMEOUT: "10",
      PGAPPNAME: "gram-manual-backup",
      PGOPTIONS:
        "-c default_transaction_read_only=on -c statement_timeout=300000",
    },
  } as const;
}

export type PrivateStoragePolicy = Readonly<{
  ownerApproval: string;
  destination: string;
  publicAccess: false;
  encryptedAtRest: true;
  retentionDays: number;
  keyCustody: "separate";
  access: "backup-writer-recovery-reader";
  offSite: true;
}>;
export function validateStorage(policy: PrivateStoragePolicy) {
  if (
    !policy ||
    !/^[A-Za-z0-9._-]{8,80}$/.test(policy.ownerApproval) ||
    !/^private-backup:\/\/[a-z0-9-]{3,63}$/.test(policy.destination) ||
    policy.publicAccess !== false ||
    policy.encryptedAtRest !== true ||
    policy.offSite !== true ||
    policy.keyCustody !== "separate" ||
    policy.access !== "backup-writer-recovery-reader" ||
    !Number.isInteger(policy.retentionDays) ||
    policy.retentionDays < 1 ||
    policy.retentionDays > 365
  )
    return refuse();
}
// A policy declaration is NOT proof of provider ACLs. No provider is installed.
// A future adapter must independently inspect ACL/encryption/retention and
// implement immutable upload + durable read-back verification before success.
export interface PrivateBackupStorage {
  attest(policy: PrivateStoragePolicy): Promise<void>;
  putEncrypted(file: string, sha256: string): Promise<{ receipt: string }>;
  verifyReadBack(receipt: string, sha256: string): Promise<void>;
}
export function configuredStorage(): PrivateBackupStorage {
  return refuse();
}

export async function archiveSha256(file: string) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest("hex");
}
export async function sealArchive(source: string, sealed: string, key: Buffer) {
  await encryptBackupFile(source, sealed, key);
  return archiveSha256(sealed);
}
export async function authenticateArchive(
  sealed: string,
  scratch: string,
  key: Buffer,
  expectedSha256: string,
) {
  if (
    !/^[a-f0-9]{64}$/.test(expectedSha256) ||
    (await archiveSha256(sealed)) !== expectedSha256
  )
    return refuse();
  // GCM, rather than the unkeyed checksum, is the authenticity boundary.
  await decryptBackupFile(sealed, scratch, key);
}
export function assertSeparateRestore(
  source: BackupTarget,
  destination: BackupTarget,
) {
  // Reject the entire source host/project despite a different user/database.
  // Endpoint alias attestation requires a future persistent restore review.
  if (
    source.host.toLowerCase() === destination.host.toLowerCase() ||
    source.project === destination.project
  )
    return refuse();
}
