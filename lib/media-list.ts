import { query } from "./db";
import { z } from "@/lib/zod-config";
import { decodeMediaCursor, encodeMediaCursor } from "./media-cursor";

export async function listMedia(url: URL) {
  const limit = z.coerce
    .number()
    .int()
    .min(1)
    .max(48)
    .parse(url.searchParams.get("limit") ?? 12);
  const token = url.searchParams.get("before");
  const before = token === null ? null : decodeMediaCursor(token);
  // Preserve PostgreSQL microseconds in cursor_time: JS Date truncates to milliseconds.
  // Expression/order matches migration 005, including legacy NULL dates at the end.
  // Decode byte counts in SQL for a bounded page; never transfer image blobs.
  const rows: {
    id: string;
    mime: string;
    created_at: Date | null;
    cursor_time: string | null;
    size_bytes: number;
  }[] = (
    await query(
      `
    SELECT id,mime,created_at,
      to_char(created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS cursor_time,
      (length(regexp_replace(split_part(data,'=',1),'[^A-Za-z0-9+/_-]','','g')) * 3 / 4) AS size_bytes
    FROM media
    ${before ? "WHERE (COALESCE(created_at,'-infinity'::timestamptz),id) < ($2::timestamptz,$3)" : ""}
    ORDER BY COALESCE(created_at,'-infinity'::timestamptz) DESC,id DESC LIMIT $1`,
      before ? [limit + 1, before.time ?? "-infinity", before.id] : [limit + 1],
    )
  ).rows;
  const items = rows
    .slice(0, limit)
    .map((row) => ({
      id: row.id,
      mime: row.mime,
      created_at: row.created_at,
      size_bytes: row.size_bytes,
      url: "/api/media/" + row.id,
    }));
  const last = rows[Math.min(rows.length, limit) - 1];
  return {
    items,
    nextCursor:
      rows.length > limit ? encodeMediaCursor(last.cursor_time, last.id) : null,
  };
}
