import {
  randomBytes,
  scryptSync,
  timingSafeEqual,
  createHash,
} from "node:crypto";
import { query } from "./db";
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
export async function userFor(request: Request) {
  const token = request.headers
    .get("cookie")
    ?.match(/(?:^|; )gram_session=([^;]+)/)?.[1];
  if (!token) return null;
  return (
    (
      await query(
        "SELECT u.id,u.email,u.name,u.role,u.addresses FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token=$1 AND s.expires_at>now()",
        [hash(token)],
      )
    ).rows[0] || null
  );
}
export async function requireRole(request: Request, roles: string[]) {
  const u = await userFor(request);
  if (!u || !roles.includes(u.role)) throw new Error("Forbidden");
  return u;
}
export async function rateLimit(key: string, max: number, seconds = 900) {
  const r = await query(
    `INSERT INTO rate_limits(key,count,expires_at) VALUES($1,1,now()+($2 * interval '1 second')) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN rate_limits.expires_at<now() THEN 1 ELSE rate_limits.count+1 END, expires_at=CASE WHEN rate_limits.expires_at<now() THEN now()+($2 * interval '1 second') ELSE rate_limits.expires_at END RETURNING count`,
    [hash(key), seconds],
  );
  if (r.rows[0].count > max) throw new Error("Too many requests");
}
