import { encodeMediaCursor, decodeMediaCursor } from "../lib/media-cursor";
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { initialize, query, close } from "../lib/db";
import { hash } from "../lib/auth";
import { GET, POST } from "../app/api/[...path]/route";
import sharp from "sharp";

const png =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
let dir: string;
before(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), "gram-media-test-"));
  process.env.DATA_DIR = dir;
  delete process.env.DATABASE_URL;
  await initialize();
  for (const role of ["owner", "admin", "inventory", "orders", "customer"]) {
    await query(
      "INSERT INTO users(id,email,name,password,role) VALUES($1,$2,$1,'not-used',$1)",
      [role, role + "@example.test"],
    );
    await query(
      "INSERT INTO sessions(token,user_id,expires_at) VALUES($1,$2,now()+interval '1 day')",
      [hash(role), role],
    );
  }
});
after(async () => {
  await close();
  await rm(dir, { recursive: true, force: true });
});
function request(route = "admin/media", role?: string, body?: unknown) {
  const req = new Request("http://localhost/api/" + route, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      origin: "http://localhost",
      "content-type": "application/json",
      ...(role ? { cookie: "gram_session=" + role } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  return (body === undefined ? GET : POST)(req, {
    params: Promise.resolve({ path: route.split("?")[0].split("/") }),
  });
}

test("media list denies anonymous, customer, inventory and orders staff", async () => {
  for (const role of [undefined, "customer", "inventory", "orders"])
    assert.equal((await request("admin/media", role)).status, 403);
  for (const role of ["owner", "admin"]) {
    const response = await request("admin/media", role);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { items: [], nextCursor: null });
    assert.equal(response.headers.get("cache-control"), "no-store");
  }
});
test("upload/list/serve round-trip exposes metadata and never base64", async () => {
  const response = await request("admin/media", "owner", { data: png });
  assert.equal(response.status, 200);
  const { url } = await response.json();
  const page = await (await request("admin/media", "admin")).json();
  assert.equal(page.items.length, 1);
  const item = page.items[0];
  assert.deepEqual(
    Object.keys(item).sort(),
    ["id", "mime", "created_at", "size_bytes", "url"].sort(),
  );
  assert.equal(item.url, url);
  assert.equal(item.mime, "image/png");
  assert.ok(Number.isFinite(Date.parse(item.created_at)));
  assert.ok(!JSON.stringify(page).includes(png));
  const served = await request(url.replace("/api/", ""));
  assert.equal(served.status, 200);
  const bytes = Buffer.from(await served.arrayBuffer());
  assert.equal(
    item.size_bytes,
    bytes.length,
    "library size describes the actual normalized asset",
  );
  assert.deepEqual(
    await sharp(bytes).raw().toBuffer(),
    await sharp(Buffer.from(png, "base64")).raw().toBuffer(),
  );
  const stored = (await query("SELECT data FROM media WHERE id=$1", [item.id]))
    .rows[0].data;
  assert.deepEqual(
    Buffer.from(stored, "base64"),
    bytes,
    "list and HTTP preserve the canonical stored asset",
  );
});
test("media pagination is bounded, stable, has no overlap and uses a keyset", async () => {
  for (let i = 0; i < 52; i++)
    await query("INSERT INTO media(id,mime,data) VALUES($1,'image/png',$2)", [
      "page-" + String(i).padStart(3, "0"),
      png,
    ]);
  let cursor: string | null = null;
  const ids: string[] = [];
  do {
    const page: { items: { id: string }[]; nextCursor: string | null } = await (
      await request(
        "admin/media?limit=7" + (cursor ? "&before=" + cursor : ""),
        "owner",
      )
    ).json();
    assert.ok(page.items.length <= 7);
    ids.push(...page.items.map((m) => m.id));
    cursor = page.nextCursor;
  } while (cursor);
  assert.equal(ids.length, 53);
  assert.equal(new Set(ids).size, 53);
  assert.deepEqual(
    ids,
    (
      await query(
        "SELECT id FROM media ORDER BY COALESCE(created_at,'-infinity'::timestamptz) DESC,id DESC",
      )
    ).rows.map((row: { id: string }) => row.id),
  );
  assert.equal(
    (await (await request("admin/media?limit=48", "owner")).json()).items
      .length,
    48,
  );
  assert.equal(
    (await (await request("admin/media", "owner")).json()).items.length,
    12,
  );
  assert.deepEqual(
    await (
      await request(
        "admin/media?before=" +
          encodeMediaCursor("1970-01-01T00:00:00.000000Z", "zero"),
        "owner",
      )
    ).json(),
    { items: [], nextCursor: null },
  );
});
test("media list rejects malformed or excessive pagination inputs", async () => {
  for (const query of [
    "limit=0",
    "limit=49",
    "limit=-1",
    "limit=1.5",
    "limit=no",
    "limit=",
    "before='OR1=1",
    "before=" + "a".repeat(81),
  ])
    assert.equal((await request("admin/media?" + query, "owner")).status, 400);
});
test("metadata byte counts match tolerated legacy base64 whitespace and padding", async () => {
  const data =
    " \n" + png.slice(0, 12) + "\n" + png.slice(12) + "ignored-after-padding";
  await query(
    "INSERT INTO media(id,mime,data) VALUES('zz-legacy','image/png',$1)",
    [data],
  );
  const page = await (await request("admin/media?limit=1", "owner")).json();
  assert.equal(page.items[0].id, "zz-legacy");
  assert.equal(page.items[0].size_bytes, Buffer.from(data, "base64").length);
});

test("chronological cursors preserve microseconds, timestamp ties and null legacy dates", async () => {
  await query("DELETE FROM media");
  for (const [id, time] of [
    ["z-old", "2026-01-01T00:00:00.000001Z"],
    ["a-new", "2026-01-01T00:00:00.000003Z"],
    ["b-tie", "2026-01-01T00:00:00.000002Z"],
    ["c-tie", "2026-01-01T00:00:00.000002Z"],
    ["z-null", null],
    ["a-null", null],
  ])
    await query(
      "INSERT INTO media(id,mime,data,created_at) VALUES($1,'image/png',$2,$3)",
      [id, png, time],
    );
  const ids: string[] = [];
  let cursor: string | null = null;
  do {
    const result = await (
      await request(
        "admin/media?limit=1" + (cursor ? "&before=" + cursor : ""),
        "owner",
      )
    ).json();
    ids.push(...result.items.map((m: { id: string }) => m.id));
    cursor = result.nextCursor;
    if (ids.length === 1) {
      assert.equal(
        decodeMediaCursor(cursor!).time,
        "2026-01-01T00:00:00.000003Z",
      );
    }
  } while (cursor);
  assert.deepEqual(ids, [
    "a-new",
    "c-tie",
    "b-tie",
    "z-old",
    "z-null",
    "a-null",
  ]);
  assert.equal(new Set(ids).size, 6);
  await initialize();
  assert.equal(
    (
      await query(
        "SELECT indexname FROM pg_indexes WHERE tablename='media' AND indexname='media_created_id_idx'",
      )
    ).rows.length,
    1,
  );
});
test("cursor round-trip is versioned, strict and rejects malformed or injected input", async () => {
  const token = encodeMediaCursor("2026-01-01T00:00:00.123456Z", "some-id");
  assert.deepEqual(decodeMediaCursor(token), {
    v: 1,
    time: "2026-01-01T00:00:00.123456Z",
    id: "some-id",
  });
  assert.equal(
    decodeMediaCursor(encodeMediaCursor(null, "null-id")).time,
    null,
  );
  for (const bad of [
    "",
    "0",
    "%%",
    token + "=",
    "a".repeat(513),
    Buffer.from(JSON.stringify({ v: 2, time: null, id: "id" })).toString(
      "base64url",
    ),
    Buffer.from(
      JSON.stringify({ v: 1, time: "2026-02-30T00:00:00.123456Z", id: "id" }),
    ).toString("base64url"),
    Buffer.from(JSON.stringify({ v: 1, time: null, id: "' OR 1=1" })).toString(
      "base64url",
    ),
  ]) {
    assert.throws(() => decodeMediaCursor(bad));
    assert.equal(
      (await request("admin/media?before=" + encodeURIComponent(bad), "owner"))
        .status,
      400,
    );
  }
});
test("chronological page seeks can use the additive composite expression index", async () => {
  await query("SET enable_seqscan=off");
  try {
    const plan = await query(
      "EXPLAIN SELECT id FROM media WHERE (COALESCE(created_at,'-infinity'::timestamptz),id)<($1::timestamptz,$2) ORDER BY COALESCE(created_at,'-infinity'::timestamptz) DESC,id DESC LIMIT 12",
      ["2026-01-01T00:00:00.000002Z", "c-tie"],
    );
    assert.match(JSON.stringify(plan.rows), /media_created_id_idx/);
  } finally {
    await query("RESET enable_seqscan");
  }
});
