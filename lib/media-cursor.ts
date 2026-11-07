import { z } from "@/lib/zod-config";
const cursorSchema = z
  .object({
    v: z.literal(1),
    time: z.union([z.iso.datetime({ precision: 6 }), z.null()]),
    id: z.string().regex(/^[A-Za-z0-9-]{1,80}$/),
  })
  .strict();
export function encodeMediaCursor(time: string | null, id: string) {
  return Buffer.from(
    JSON.stringify(cursorSchema.parse({ v: 1, time, id })),
  ).toString("base64url");
}
export function decodeMediaCursor(token: string) {
  try {
    if (!/^[A-Za-z0-9_-]{1,512}$/.test(token)) throw new Error();
    const bytes = Buffer.from(token, "base64url");
    if (bytes.toString("base64url") !== token) throw new Error();
    return cursorSchema.parse(JSON.parse(bytes.toString("utf8")));
  } catch {
    throw new Error("Invalid media cursor");
  }
}
