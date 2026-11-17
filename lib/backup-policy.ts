// Maintenance-only policy. This module opens no connections and loads no .env.
import { createHash, X509Certificate } from "node:crypto";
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
  mode?: "direct" | "session-pooler";
  project: string;
  host: string;
  database: string;
  user: string;
}>;

// Approval is an independent owner record, never inferred from the URL.
function validTarget(t: BackupTarget) {
  const mode = t.mode ?? "direct"; // Preserve legacy direct-only callers.
  if (!/^[a-z]{20}$/.test(t.project) || t.database !== "postgres") return false;
  if (mode === "direct")
    return (
      t.host === `db.${t.project}.supabase.co` &&
      /^[a-z_][a-z0-9_]{0,62}$/.test(t.user)
    );
  return (
    mode === "session-pooler" &&
    /^[a-z0-9]+(?:-[a-z0-9]+)*\.pooler\.supabase\.com$/.test(t.host) &&
    new RegExp(`^[a-z_][a-z0-9_]{0,62}\\.${t.project}$`).test(t.user)
  );
}
export function validateBackupTarget(
  uri: string | undefined,
  approved: BackupTarget,
): BackupTarget {
  try {
    if (
      !uri ||
      !validTarget(approved) ||
      /[\s\\]/.test(uri) ||
      /%(?![a-fA-F0-9]{2})/.test(uri)
    )
      return refuse();
    const u = new URL(uri);
    if (
      !["postgres:", "postgresql:"].includes(u.protocol) ||
      u.hostname !== approved.host ||
      u.pathname !== "/postgres" ||
      (u.port && u.port !== "5432") ||
      u.hash ||
      u.username !== approved.user ||
      !u.password ||
      /[\x00-\x20\x7f]/.test(decodeURIComponent(u.password)) ||
      [...u.searchParams].length !== 1 ||
      u.searchParams.get("sslmode") !== "verify-full"
    )
      return refuse();
    return Object.freeze({ ...approved });
  } catch {
    return refuse();
  }
}

export type ApprovedBackupCa = Readonly<{
  file: string;
  pem: string;
  sha256: string; // Independently approved digest, never learned from this input.
  host: string; // Approval must cover the endpoint for this connection mode.
}>;

// No password, URL, shell text, inherited environment or caller-supplied flags.
// Future executor must create private 0600 passfile/CA files in owned tmpfs.
export function dumpPlan(
  target: BackupTarget,
  ca: ApprovedBackupCa,
  passFile: string,
) {
  if (
    !validTarget(target) ||
    !ca ||
    ca.host !== target.host ||
    !/^[a-f0-9]{64}$/.test(ca.sha256) ||
    createHash("sha256").update(ca.pem).digest("hex") !== ca.sha256 ||
    ![ca.file, passFile].every((p) =>
      /^\/run\/gram-backup\/[a-z0-9-]+$/.test(p),
    ) ||
    ca.file === passFile
  )
    return refuse();
  try {
    const certificate = new X509Certificate(ca.pem);
    if (!certificate.ca) return refuse();
  } catch {
    return refuse();
  }
  return {
    executable: "/usr/bin/pg_dump",
    args: [
      "--format=custom",
      "--no-password",
      "--lock-wait-timeout=10s",
      "--schema=public",
    ],
    env: {
      PATH: "/usr/bin:/bin",
      HOME: "/run/gram-backup",
      PGHOST: target.host,
      PGPORT: "5432",
      PGDATABASE: target.database,
      PGUSER: target.user,
      PGPASSFILE: passFile,
      PGSSLMODE: "verify-full",
      PGSSLROOTCERT: ca.file,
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
