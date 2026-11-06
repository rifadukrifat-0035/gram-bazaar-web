import {
  randomBytes, createCipheriv, createDecipheriv, createHmac,
  timingSafeEqual,
} from "node:crypto";
import { isVerifiedIsolatedE2EEnv } from "./config";

export const PRIVILEGED_ROLES = new Set(["owner", "admin", "orders", "inventory"]);
export const staffNeedsMfa = (env: NodeJS.ProcessEnv = process.env) =>
  env.R6_FORCE_STAFF_MFA === "true" ||
  (env.NODE_ENV === "production" && !isVerifiedIsolatedE2EEnv(env));

export function mfaKey(env: NodeJS.ProcessEnv = process.env): Buffer {
  const hex = env.MFA_ENCRYPTION_KEY;
  if (!hex || !/^[a-f0-9]{64}$/i.test(hex))
    throw new Error("MFA security configuration is unavailable");
  return Buffer.from(hex, "hex");
}

function base32(data: Buffer): string {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let buffer = 0, bits = 0, out = "";
  for (const byte of data) {
    buffer = buffer * 256 + byte;
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      out += alphabet[Math.floor(buffer / (2 ** bits)) & 31];
      buffer %= 2 ** bits;
    }
  }
  if (bits) out += alphabet[(buffer << (5 - bits)) & 31];
  return out;
}

function fromBase32(input: string): Buffer {
  if (!/^[A-Z2-7]{16,}$/i.test(input)) throw new Error("Invalid MFA secret");
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let buffer = 0, bits = 0;
  const bytes: number[] = [];
  for (const char of input.toUpperCase()) {
    const n = alphabet.indexOf(char);
    if (n < 0) throw new Error("Invalid MFA secret");
    buffer = buffer * 32 + n;
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      bytes.push(Math.floor(buffer / 2 ** bits));
      buffer %= 2 ** bits;
    }
  }
  return Buffer.from(bytes);
}

export const newTotpSecret = () => base32(randomBytes(20));
export function encryptMfaSecret(userId: string, secret: string, key: Buffer): string {
  if (key.length !== 32) throw new Error("Invalid MFA encryption key");
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, nonce);
  cipher.setAAD(Buffer.from(userId, "utf8"));
  const ciphertext = Buffer.concat([cipher.update(secret, "utf8"), cipher.final()]);
  return ["v1", nonce.toString("hex"), cipher.getAuthTag().toString("hex"), ciphertext.toString("hex")].join(":");
}
export function decryptMfaSecret(userId: string, encrypted: string, key: Buffer): string {
  if (key.length !== 32) throw new Error("Invalid MFA encryption key");
  const [version, nonce, tag, value, extra] = encrypted.split(":");
  if (extra !== undefined || version !== "v1" ||
      !/^[0-9a-f]{24}$/i.test(nonce ?? "") ||
      !/^[0-9a-f]{32}$/i.test(tag ?? "") ||
      !/^(?:[0-9a-f]{2})+$/i.test(value ?? "")) throw new Error("Invalid MFA encrypted secret");
  const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(nonce, "hex"));
  decipher.setAAD(Buffer.from(userId, "utf8"));
  decipher.setAuthTag(Buffer.from(tag, "hex"));
  return Buffer.concat([decipher.update(Buffer.from(value, "hex")), decipher.final()]).toString("utf8");
}

export function totpCode(secret: string, step = Math.floor(Date.now() / 30000)): string {
  if (!Number.isSafeInteger(step) || step < 0) throw new Error("Invalid TOTP step");
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(step));
  const digest = createHmac("sha1", fromBase32(secret)).update(msg).digest();
  const offset = digest[digest.length - 1] & 15;
  const n = (digest.readUInt32BE(offset) & 0x7fffffff) % 1000000;
  return String(n).padStart(6, "0");
}
export function verifiedTotpStep(
  secret: string, input: string, lastStep: number,
  now = Date.now(),
): number | null {
  if (!/^[0-9]{6}$/.test(input)) return null;
  const current = Math.floor(now / 30000);
  let accepted: number | null = null;
  const provided = Buffer.from(input);
  for (const step of [current - 1, current, current + 1]) {
    if (step < 0) continue;
    const expected = Buffer.from(totpCode(secret, step));
    const same = timingSafeEqual(provided, expected);
    if (same && step > lastStep) accepted = step;
  }
  return accepted;
}

export function provisioningUri(email: string, secret: string): string {
  const label = encodeURIComponent("Gram Bazaar:" + email);
  return "otpauth://totp/" + label +
    "?secret=" + encodeURIComponent(secret) +
    "&issuer=" + encodeURIComponent("Gram Bazaar") +
    "&algorithm=SHA1&digits=6&period=30";
}

export function generateRecoveryCodes(count = 10): string[] {
  if (count < 1 || count > 20) throw new Error("Invalid recovery count");
  return Array.from({ length: count }, () => {
    const raw = base32(randomBytes(20));
    return raw.match(/.{1,8}/g)!.join("-");
  });
}
export function recoveryCodeHash(userId: string, code: string, key: Buffer): string {
  if (key.length !== 32) throw new Error("Invalid MFA key");
  return createHmac("sha256", key)
    .update("gram-bazaar-mfa-recovery-v1\u0000" + userId + "\u0000" + code.replace(/-/g, "").toUpperCase())
    .digest("hex");
}

export function validMfaEnrollmentInvite(
  supplied: string,
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  const expected = env.MFA_ENROLLMENT_CODE;
  // ASCII-only avoids Unicode-length ambiguities in timingSafeEqual and
  // enforces a copyable, high-entropy owner-issued invite format.
  const pattern = /^[A-Za-z0-9._~-]{32,256}$/;
  if (!expected || !pattern.test(expected) || !pattern.test(supplied) ||
      supplied.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(supplied), Buffer.from(expected));
}
