import {
  randomBytes,
  scryptSync,
  scrypt,
  timingSafeEqual,
  createHash,
} from "node:crypto";
import { promisify } from "node:util";
import { query, type DB } from "./db";
import { setRuntimeScope, withinRuntimeScope } from "./runtime-scope";
import { publicAddresses } from "./public-order";
import { PRIVILEGED_ROLES, staffNeedsMfa, mfaKeyring, decryptMfaSecretWithKeyring } from "./mfa";
const scryptAsync = promisify(scrypt);
export const hash = (s: string) => createHash("sha256").update(s).digest("hex");
export function passwordHash(password: string) {
  const salt = randomBytes(16).toString("hex");
  return salt + ":" + scryptSync(password, salt, 64).toString("hex");
}
export function passwordMatches(password: string, stored: string) {
  const [salt, key] = stored.split(":");
  const a = scryptSync(password, salt, 64),
    b = Buffer.from(key, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}
// Async worker-pool variants for request paths; keep legacy sync helpers for seed scripts.
export async function passwordHashAsync(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const key = (await scryptAsync(password, salt, 64)) as Buffer;
  return salt + ":" + key.toString("hex");
}
export async function passwordMatchesAsync(password: string, stored: string): Promise<boolean> {
  const [salt, encodedKey, extra] = stored.split(":");
  if (extra !== undefined || !/^[a-f0-9]{32}$/i.test(salt ?? "") ||
      !/^[a-f0-9]{128}$/i.test(encodedKey ?? "")) return false;
  const supplied = (await scryptAsync(password, salt, 64)) as Buffer;
  const expected = Buffer.from(encodedKey, "hex");
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}
async function hasPasswordProjection(db: DB) {
  const { rows: [projection] } = await db.query(
    "SELECT pg_catalog.to_regclass('gram_runtime_private.password_accounts') IS NOT NULL AS installed",
  );
  return projection?.installed === true;
}

export async function readPasswordAccount(email: string) {
  const sql = (await hasPasswordProjection({ query }))
    ? "SELECT id,email,name,password,role FROM gram_runtime_private.password_accounts WHERE email=$1"
    : "SELECT id,email,name,password,role FROM users WHERE email=$1";
  return (await query(sql, [email])).rows[0];
}

export async function lockPasswordAccount(db: DB, id: string) {
  if (!(await hasPasswordProjection(db)))
    return (await db.query("SELECT password,role FROM users WHERE id=$1 FOR NO KEY UPDATE", [id])).rows[0];
  // Keep the account lock that orders password/session changes before reading
  // the credential projection. The general users ACL cannot read the hash.
  const locked = (await db.query("SELECT id FROM users WHERE id=$1 FOR NO KEY UPDATE", [id])).rows[0];
  if (!locked) return null;
  return (await db.query(
    "SELECT password,role FROM gram_runtime_private.password_accounts WHERE id=$1", [id],
  )).rows[0];
}

export async function userFor(request: Request) {
  const token = request.headers
    .get("cookie")
    ?.match(/(?:^|; )gram_session=([^;]+)/)?.[1];
  if (!token) return null;
  // Re-evaluate current database role and MFA enrollment every request.
  // Historical password-only cookies cannot become privileged after rollout.
  const row = (await withinRuntimeScope(
    { operation: "session", session: hash(token), account: null, role: null },
    () => query(
    "SELECT u.id,u.email,u.name,u.role,u.addresses,s.mfa_verified_at,m.enabled AS mfa_enabled,m.updated_at AS mfa_updated_at,m.secret_ciphertext AS mfa_ciphertext FROM sessions s JOIN users u ON u.id=s.user_id LEFT JOIN staff_mfa m ON m.user_id=u.id WHERE s.token=$1 AND s.expires_at>now()",
    [hash(token)],
  ))).rows[0];
  if (!row) return null;
  if (PRIVILEGED_ROLES.has(row.role) && staffNeedsMfa()) {
    if (!row.mfa_enabled || !row.mfa_verified_at || !row.mfa_updated_at ||
        !row.mfa_ciphertext ||
        new Date(row.mfa_verified_at).getTime() < new Date(row.mfa_updated_at).getTime())
      return null;
    // A correctly formatted but wrong key must not preserve earlier privileged
    // sessions. Revalidate the active factor's AES-GCM authentication tag on
    // each staff request without exposing any recovered secret to the client.
    try {
      decryptMfaSecretWithKeyring(row.id, row.mfa_ciphertext, mfaKeyring());
    } catch { return null; }
  }
  setRuntimeScope({ account: row.id, role: row.role });
  return { id: row.id, email: row.email, name: row.name, role: row.role, addresses: publicAddresses(row.addresses) };
}
export async function requireRole(request: Request, roles: string[]) {
  const u = await userFor(request);
  if (!u || !roles.includes(u.role)) throw new Error("Forbidden");
  return u;
}
export async function rateLimit(key: string, max: number, seconds = 900) {
  const r = await withinRuntimeScope({ operation: "rate-limit", resource: hash(key) }, () => query(
    `INSERT INTO rate_limits(key,count,expires_at) VALUES($1,1,now()+($2 * interval '1 second')) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN rate_limits.expires_at<now() THEN 1 ELSE rate_limits.count+1 END, expires_at=CASE WHEN rate_limits.expires_at<now() THEN now()+($2 * interval '1 second') ELSE rate_limits.expires_at END RETURNING count`,
    [hash(key), seconds],
  ));
  if (r.rows[0].count > max) throw new Error("Too many requests");
}
