import { z } from "@/lib/zod-config";
import { createHash } from "node:crypto";
const schema = z
  .object({
    v: z.literal(1),
    scope: z.string().regex(/^[a-f0-9]{32}$/),
    time: z.union([z.iso.datetime({ precision: 6 }), z.null()]),
    id: z.string().regex(/^[A-Za-z0-9-]{1,100}$/),
  })
  .strict();
export const cursorScope = (resource: string, filters: unknown) =>
  createHash("sha256")
    .update(resource + JSON.stringify(filters))
    .digest("hex")
    .slice(0, 32);
export function encodeCursor(scope: string, time: string | null, id: string) {
  return Buffer.from(
    JSON.stringify(schema.parse({ v: 1, scope, time, id })),
  ).toString("base64url");
}
export function decodeCursor(value: string, scope: string) {
  try {
    if (!/^[A-Za-z0-9_-]{1,600}$/.test(value)) throw new Error();
    const raw = Buffer.from(value, "base64url");
    if (raw.toString("base64url") !== value) throw new Error();
    const parsed = schema.parse(JSON.parse(raw.toString("utf8")));
    if (parsed.scope !== scope) throw new Error();
    return parsed;
  } catch {
    throw new Error("Invalid page cursor or changed filters");
  }
}
export const cursorTimeSql = (column: string) =>
  `CASE WHEN ${column} IS NULL THEN NULL ELSE to_char(${column} AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') END`;
