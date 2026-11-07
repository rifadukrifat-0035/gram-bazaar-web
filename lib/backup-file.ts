// Maintenance-only file primitives. Never stream unauthenticated plaintext to
// pg_restore: await decryptBackupFile before any database restore operation.
import fs, { type FileHandle } from "node:fs/promises";
import { Readable, Writable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { randomBytes, createCipheriv, createDecipheriv } from "node:crypto";
const magic = Buffer.from("GBBKv001"),
  headerSize = 20,
  tagSize = 16;
// SP 800-38D per-message bound; larger archives need reviewed chunked encryption.
const maxPlaintext = 2 ** 36 - 32;
export class BackupIntegrityError extends Error {
  constructor() {
    super(
      "Backup authentication failed or private scratch destination unavailable",
    );
    this.name = "BackupIntegrityError";
  }
}
function validateKey(key: Buffer) {
  if (!Buffer.isBuffer(key) || key.length !== 32)
    throw new BackupIntegrityError();
}
async function writeAll(file: FileHandle, buffer: Buffer) {
  let offset = 0;
  while (offset < buffer.length) {
    const { bytesWritten } = await file.write(buffer.subarray(offset));
    if (!bytesWritten) throw new Error("Backup write incomplete");
    offset += bytesWritten;
  }
}
async function readAt(file: FileHandle, length: number, position: number) {
  const buffer = Buffer.alloc(length);
  let offset = 0;
  while (offset < length) {
    const { bytesRead } = await file.read(
      buffer,
      offset,
      length - offset,
      position + offset,
    );
    if (!bytesRead) throw new BackupIntegrityError();
    offset += bytesRead;
  }
  return buffer;
}
async function* chunks(file: FileHandle, start: number, length: number) {
  let offset = 0;
  while (offset < length) {
    const part = await readAt(
      file,
      Math.min(65536, length - offset),
      start + offset,
    );
    offset += part.length;
    yield part;
  }
}
function sink(file: FileHandle) {
  return new Writable({
    write(chunk: Buffer, _encoding, done) {
      writeAll(file, chunk).then(() => done(), done);
    },
  });
}
export async function encryptBackupFile(
  source: string,
  destination: string,
  key: Buffer,
) {
  validateKey(key);
  let input: FileHandle | undefined,
    output: FileHandle | undefined,
    complete = false;
  try {
    input = await fs.open(source, "r");
    const { size } = await input.stat();
    if (!Number.isSafeInteger(size) || size < 0 || size > maxPlaintext)
      throw new BackupIntegrityError();
    output = await fs.open(destination, "wx", 0o600);
    const nonce = randomBytes(12),
      header = Buffer.concat([magic, nonce]),
      cipher = createCipheriv("aes-256-gcm", key, nonce);
    cipher.setAAD(header);
    await writeAll(output, header);
    await pipeline(Readable.from(chunks(input, 0, size)), cipher, sink(output));
    await writeAll(output, cipher.getAuthTag());
    await output.sync();
    complete = true;
  } finally {
    await input?.close().catch(() => {});
    await output?.close().catch(() => {});
    if (output && !complete) await fs.rm(destination, { force: true });
  }
}
export async function decryptBackupFile(
  source: string,
  destination: string,
  key: Buffer,
) {
  validateKey(key);
  let input: FileHandle | undefined,
    output: FileHandle | undefined,
    complete = false;
  try {
    input = await fs.open(source, "r");
    const { size } = await input.stat();
    if (
      !Number.isSafeInteger(size) ||
      size < headerSize + tagSize ||
      size - headerSize - tagSize > maxPlaintext
    )
      throw new BackupIntegrityError();
    const header = await readAt(input, headerSize, 0);
    if (!header.subarray(0, 8).equals(magic)) throw new BackupIntegrityError();
    const decipher = createDecipheriv("aes-256-gcm", key, header.subarray(8));
    decipher.setAAD(header);
    decipher.setAuthTag(await readAt(input, tagSize, size - tagSize));
    // Destination must be new and in an owner-controlled private scratch folder.
    output = await fs.open(destination, "wx", 0o600);
    await pipeline(
      Readable.from(chunks(input, headerSize, size - headerSize - tagSize)),
      decipher,
      sink(output),
    );
    await output.sync();
    complete = true;
  } catch {
    throw new BackupIntegrityError();
  } finally {
    await input?.close().catch(() => {});
    await output?.close().catch(() => {});
    if (output && !complete) await fs.rm(destination, { force: true });
  }
}
