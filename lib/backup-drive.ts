// Source-only Google Drive contract. No SDK, OAuth, network or configured adapter.
import { createHash, createDecipheriv } from "node:crypto";
import { BackupPolicyError } from "./backup-policy";
const refuse = (): never => {
  throw new BackupPolicyError();
};
const digest = (b: Uint8Array) => createHash("sha256").update(b).digest("hex");
export type CiphertextProof = Readonly<{ sha256: string }>;
const verified = new WeakMap<CiphertextProof, Buffer>();
// Bounded in-memory synthetic contract prototype, not a production archive reader.
export function authenticateDriveCandidate(
  input: Buffer,
  key: Buffer,
  sha256: string,
): CiphertextProof {
  try {
    if (!Buffer.isBuffer(input) || input.length > 1024 * 1024) return refuse();
    const bytes = Buffer.from(input);
    if (
      bytes.length < 36 ||
      bytes.length > 1024 * 1024 ||
      key.length !== 32 ||
      !/^[a-f0-9]{64}$/.test(sha256) ||
      digest(bytes) !== sha256 ||
      bytes.subarray(0, 8).toString() !== "GBBKv001"
    )
      return refuse();
    const decipher = createDecipheriv(
      "aes-256-gcm",
      key,
      bytes.subarray(8, 20),
    );
    decipher.setAAD(bytes.subarray(0, 20));
    decipher.setAuthTag(bytes.subarray(-16));
    const plaintext = decipher.update(bytes.subarray(20, -16));
    try {
      decipher.final().fill(0);
    } finally {
      plaintext.fill(0);
    }
    const proof = Object.freeze({ sha256 });
    verified.set(proof, bytes);
    return proof;
  } catch {
    return refuse();
  }
}
export type DrivePolicy = Readonly<{
  folderId: string;
  ownerId: string;
  retentionDays: number;
  deletionProtection: "separate-owner-controlled-copy";
}>;
export type DriveFolder = Readonly<{
  id: string;
  name: string;
  trashed: boolean;
  permissionInspectionComplete: boolean;
  // Includes inherited/effective permissions; pagination must be exhausted.
  permissions: readonly { type: string; role: string; principalId: string }[];
}>;
export interface GoogleDriveBackupAdapter {
  inspectEffectiveFolder(folderId: string): Promise<DriveFolder>;
  // Future adapter must enforce unique reservation atomically: Drive names alone are not unique.
  createExclusive(
    folderId: string,
    name: string,
    ciphertext: Buffer,
  ): Promise<{
    objectId: string;
    folderId: string;
    name: string;
    complete: boolean;
    bytes: number;
  }>;
  readBack(objectId: string): Promise<Buffer>;
  persistReceipt(receipt: DriveReceipt): Promise<void>;
}
export type DriveReceipt = Readonly<{
  provider: "google-drive";
  backupId: string;
  objectId: string;
  sha256: string;
  bytes: number;
  retentionDays: number;
  recoveryVerified: false;
}>;
function checkFolder(p: DrivePolicy, f: DriveFolder) {
  if (
    f.id !== p.folderId ||
    f.name !== "GramBazaar-Encrypted-Backups" ||
    f.trashed !== false ||
    f.permissionInspectionComplete !== true ||
    f.permissions.length !== 1 ||
    f.permissions[0].type !== "user" ||
    f.permissions[0].role !== "owner" ||
    f.permissions[0].principalId !== p.ownerId
  )
    refuse();
}
// Only dependency-injected fakes are supplied by this milestone. Never called by CLI.
export async function rehearseDriveHandoff(
  adapter: GoogleDriveBackupAdapter,
  policy: DrivePolicy,
  backupId: string,
  proof: CiphertextProof,
): Promise<DriveReceipt> {
  try {
    if (
      !/^[A-Za-z0-9_-]{8,100}$/.test(policy.folderId) ||
      !/^[A-Za-z0-9_-]{8,100}$/.test(policy.ownerId) ||
      !/^[a-z0-9-]{8,80}$/.test(backupId) ||
      !Number.isInteger(policy.retentionDays) ||
      policy.retentionDays < 1 ||
      policy.retentionDays > 365 ||
      policy.deletionProtection !== "separate-owner-controlled-copy"
    )
      return refuse();
    const bytes = verified.get(proof);
    if (!bytes || digest(bytes) !== proof.sha256) return refuse();
    checkFolder(policy, await adapter.inspectEffectiveFolder(policy.folderId));
    const name = backupId + ".gbbk";
    const result = await adapter.createExclusive(
      policy.folderId,
      name,
      Buffer.from(bytes),
    );
    if (
      !/^[A-Za-z0-9_-]{8,100}$/.test(result.objectId) ||
      result.complete !== true ||
      result.folderId !== policy.folderId ||
      result.name !== name ||
      result.bytes !== bytes.length ||
      digest(await adapter.readBack(result.objectId)) !== proof.sha256
    )
      return refuse();
    checkFolder(policy, await adapter.inspectEffectiveFolder(policy.folderId));
    const receipt: DriveReceipt = Object.freeze({
      provider: "google-drive",
      backupId,
      objectId: result.objectId,
      sha256: proof.sha256,
      bytes: bytes.length,
      retentionDays: policy.retentionDays,
      recoveryVerified: false,
    });
    await adapter.persistReceipt(receipt);
    return receipt;
  } catch {
    return refuse();
  }
}
