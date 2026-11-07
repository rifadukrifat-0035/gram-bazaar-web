import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile, readFile, stat } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { randomBytes } from "node:crypto";
import {
  encryptBackupFile,
  decryptBackupFile,
  BackupIntegrityError,
} from "../lib/backup-file";
test("R6C encrypted backup files round-trip binary data privately without deterministic nonce reuse", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "gram-backup-")),
    key = randomBytes(32),
    data = randomBytes(180000);
  try {
    const source = path.join(dir, "source"),
      a = path.join(dir, "a"),
      b = path.join(dir, "b"),
      restored = path.join(dir, "restored");
    await writeFile(source, data);
    await encryptBackupFile(source, a, key);
    await encryptBackupFile(source, b, key);
    assert.notDeepEqual(await readFile(a), await readFile(b));
    assert.equal((await stat(a)).mode & 0o777, 0o600);
    await decryptBackupFile(a, restored, key);
    assert.deepEqual(await readFile(restored), data);
    assert.equal((await stat(restored)).mode & 0o777, 0o600);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
test("R6C wrong keys, corrupt headers/ciphertext/tags and truncation leave no restorable scratch file", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "gram-backup-")),
    key = randomBytes(32);
  try {
    const source = path.join(dir, "source"),
      sealed = path.join(dir, "sealed");
    await writeFile(source, "synthetic database archive");
    await encryptBackupFile(source, sealed, key);
    const original = await readFile(sealed);
    const bad = [
      original.subarray(0, 30),
      ...[0, 22, original.length - 1].map((index) => {
        const copy = Buffer.from(original);
        copy[index] ^= 1;
        return copy;
      }),
    ];
    for (let i = 0; i < bad.length; i++) {
      const candidate = path.join(dir, "bad-" + i),
        target = path.join(dir, "out-" + i);
      await writeFile(candidate, bad[i]);
      await assert.rejects(
        decryptBackupFile(candidate, target, key),
        BackupIntegrityError,
      );
      await assert.rejects(stat(target), { code: "ENOENT" });
    }
    const target = path.join(dir, "wrong-key");
    await assert.rejects(
      decryptBackupFile(sealed, target, randomBytes(32)),
      BackupIntegrityError,
    );
    await assert.rejects(stat(target), { code: "ENOENT" });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
test("R6C backup helpers never overwrite existing source/destination files", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "gram-backup-")),
    key = randomBytes(32);
  try {
    const source = path.join(dir, "source"),
      sealed = path.join(dir, "sealed"),
      existing = path.join(dir, "existing");
    await writeFile(source, "fixture");
    await writeFile(existing, "must survive");
    await assert.rejects(encryptBackupFile(source, existing, key));
    assert.equal(await readFile(existing, "utf8"), "must survive");
    await encryptBackupFile(source, sealed, key);
    await assert.rejects(decryptBackupFile(sealed, existing, key));
    assert.equal(await readFile(existing, "utf8"), "must survive");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
