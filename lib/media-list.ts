import { query } from "./db";
import { z } from "zod";

export async function listMedia(url: URL) {
  const limit = z.coerce
    .number()
    .int()
    .min(1)
    .max(48)
    .parse(url.searchParams.get("limit") ?? 12);
  const before = z
    .string()
    .regex(/^[A-Za-z0-9-]{1,80}$/)
    .optional()
    .parse(url.searchParams.get("before") ?? undefined);
  // Primary-key keyset pagination: bounded results without OFFSET, COUNT or blob transfer.
  // Buffer's base64 decoder ignores non-alphabet characters and stops at the first '='.
  // Derive decoded bytes in SQL for only this bounded page, including legacy whitespace.
  const rows: {
    id: string;
    mime: string;
    created_at: Date | null;
    size_bytes: number;
  }[] = (
    await query(
      `SELECT id,mime,created_at,
    (length(regexp_replace(split_part(data,'=',1),'[^A-Za-z0-9+/_-]','','g')) * 3 / 4) AS size_bytes
    FROM media ${before ? "WHERE id < $2" : ""} ORDER BY id DESC LIMIT $1`,
      before ? [limit + 1, before] : [limit + 1],
    )
  ).rows;
  const items = rows
    .slice(0, limit)
    .map((row) => ({ ...row, url: "/api/media/" + row.id }));
  return { items, nextCursor: rows.length > limit ? items.at(-1)!.id : null };
}
