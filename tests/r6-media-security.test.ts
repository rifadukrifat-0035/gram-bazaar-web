import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import { prepareUploadedImage, ImageUploadError } from "../lib/media-image";
import { initialize, query, close } from "../lib/db";
import { seedDemo } from "../lib/seed";
import { hash } from "../lib/auth";
import { GET, POST } from "../app/api/[...path]/route";
let dir: string;
before(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), "gram-media-security-"));
  process.env.DATA_DIR = dir;
  delete process.env.DATABASE_URL;
  await initialize();
  await seedDemo({ query });
  for (const role of ["owner", "customer", "inventory"]) {
    await query(
      "INSERT INTO users(id,email,name,password,role) VALUES($1,$2,$1,'unusable',$3)",
      [role, role + "@example.test", role],
    );
    await query(
      "INSERT INTO sessions(token,user_id,expires_at) VALUES($1,$2,now()+interval '1 day')",
      [hash("media-" + role), role],
    );
  }
});
after(async () => {
  await close();
  await rm(dir, { recursive: true, force: true });
  delete process.env.DATA_DIR;
});
async function upload(data: Buffer, role = "owner") {
  return POST(
    new Request("http://localhost/api/admin/media", {
      method: "POST",
      headers: {
        Origin: "http://localhost",
        "Content-Type": "application/json",
        Cookie: "gram_session=media-" + role,
      },
      body: JSON.stringify({ data: data.toString("base64") }),
    }),
    { params: Promise.resolve({ path: ["admin", "media"] }) },
  );
}
async function count() {
  return Number((await query("SELECT count(*) AS n FROM media")).rows[0].n);
}
test("R6 media forged PNG/JPEG/WebP headers are rejected without stored rows, audit or saved-image mutation", async () => {
  const prior = await count(),
    image = (await query("SELECT image FROM products WHERE id='patali'"))
      .rows[0].image;
  for (const bytes of [
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    Buffer.from([255, 216, 255]),
    Buffer.from("RIFF0000WEBPnot-an-image"),
  ])
    assert.equal((await upload(bytes)).status, 400);
  assert.equal(await count(), prior);
  assert.equal(
    (await query("SELECT image FROM products WHERE id='patali'")).rows[0].image,
    image,
  );
  assert.equal(
    (
      await query(
        "SELECT count(*)::int AS n FROM audit WHERE action='media.uploaded'",
      )
    ).rows[0].n,
    0,
  );
});
test("R6 media actual supported decodes retain image content, apply orientation and strip attached private metadata", async () => {
  const create = {
    width: 3,
    height: 2,
    channels: 3 as const,
    background: { r: 240, g: 10, b: 10 },
  };
  const png = await sharp({ create }).png().toBuffer();
  const jpeg = await sharp({ create })
    .jpeg()
    .withExif({ IFD0: { ImageDescription: "PRIVATE-MEDIA-CANARY" } })
    .withMetadata({ orientation: 6 })
    .withXmp(
      '<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description xmlns:dc="http://purl.org/dc/elements/1.1/" dc:description="PRIVATE-XMP-CANARY"/></rdf:RDF></x:xmpmeta>',
    )
    .toBuffer();
  const privateMetadata = await sharp(jpeg).metadata();
  assert(privateMetadata.exif);
  assert(privateMetadata.icc);
  assert(privateMetadata.xmp);
  const webp = await sharp({ create }).webp().toBuffer();
  for (const [format, input, width, height] of [
    ["png", png, 3, 2],
    ["jpeg", jpeg, 2, 3],
    ["webp", webp, 3, 2],
  ] as const) {
    const response = await upload(input);
    assert.equal(response.status, 200);
    const { url } = await response.json();
    assert.match(url, /^\/api\/media\//);
    const served = await GET(new Request("http://localhost" + url), {
      params: Promise.resolve({ path: url.split("/").slice(2) }),
    });
    assert.equal(served.status, 200);
    assert.equal(served.headers.get("content-type"), "image/" + format);
    const bytes = Buffer.from(await served.arrayBuffer()),
      meta = await sharp(bytes).metadata();
    assert.equal(meta.exif, undefined);
    assert.equal(meta.icc, undefined);
    assert.equal(meta.xmp, undefined);
    assert.equal(meta.iptc, undefined);
    assert.equal(meta.orientation, undefined);
    assert.equal(meta.width, width);
    assert.equal(meta.height, height);
    assert(!bytes.includes(Buffer.from("PRIVATE-MEDIA-CANARY")));
    assert(!bytes.includes(Buffer.from("PRIVATE-XMP-CANARY")));
    const { data } = await sharp(bytes)
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    assert(
      data[0] > 200 && data[1] < 40 && data[2] < 40,
      "red product pixels must survive decoding",
    );
    const stored = (
      await query("SELECT data FROM media WHERE id=$1", [url.split("/").at(-1)])
    ).rows[0].data;
    assert.deepEqual(
      Buffer.from(stored, "base64"),
      bytes,
      "served bytes must match canonical stored bytes exactly",
    );
  }
  assert.equal(
    (await query("SELECT image FROM products WHERE id='patali'")).rows[0].image,
    "/patali-demo.webp",
    "upload alone must not save the reference",
  );
});
test("R6 media pixel budget accepts its boundary and rejects larger compressed inputs before persistence", async () => {
  const bytes = await sharp({
    create: { width: 4001, height: 4000, channels: 3, background: "red" },
  })
    .png()
    .toBuffer();
  assert(
    bytes.length < 2000000,
    "fixture proves pixel-bound denial, not byte-bound denial",
  );
  const prior = await count();
  assert.equal((await upload(bytes)).status, 400);
  assert.equal(await count(), prior);
  const boundary = await sharp({
    create: { width: 4000, height: 4000, channels: 3, background: "red" },
  })
    .png()
    .toBuffer();
  assert.equal((await upload(boundary)).status, 200);
  assert.equal(await count(), prior + 1);
});
test("R6 media 2 MB limit and owner/admin authorization remain enforced before persistence", async () => {
  const prior = await count(),
    oversized = Buffer.alloc(2000001);
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]).copy(oversized);
  assert.equal((await upload(oversized)).status, 400);
  for (const role of ["customer", "inventory"])
    assert.equal((await upload(oversized, role)).status, 403);
  assert.equal(await count(), prior);
});
test("R6 media native admission is bounded and recovers after completed processing", async () => {
  const bytes = await sharp({
    create: { width: 3, height: 2, channels: 3, background: "red" },
  })
    .png()
    .toBuffer();
  const results = await Promise.allSettled([
    prepareUploadedImage(bytes),
    prepareUploadedImage(bytes),
    prepareUploadedImage(bytes),
  ]);
  assert.equal(results[0].status, "fulfilled");
  assert.equal(results[1].status, "fulfilled");
  assert.equal(results[2].status, "rejected");
  if (results[2].status === "rejected") {
    assert(results[2].reason instanceof ImageUploadError);
    assert.equal(results[2].reason.status, 429);
  }
  assert.equal((await prepareUploadedImage(bytes)).mime, "image/png");
});
test("R6 media animation is refused for new uploads while existing media bytes are retained", async () => {
  const raw = Buffer.alloc(24);
  for (let i = 0; i < 12; i += 3) raw[i] = 255;
  for (let i = 12; i < 24; i += 3) raw[i + 2] = 255;
  const animated = await sharp(raw, {
    raw: { width: 2, height: 4, channels: 3, pageHeight: 2 },
  })
    .webp({ delay: [100, 100], loop: 0 })
    .toBuffer();
  assert.equal((await sharp(animated).metadata()).pages, 2);
  await query(
    "INSERT INTO media(id,mime,data) VALUES('legacy-animated-fixture','image/webp',$1)",
    [animated.toString("base64")],
  );
  const prior = await count();
  assert.equal((await upload(animated)).status, 400);
  assert.equal(await count(), prior);
  const response = await GET(
    new Request("http://localhost/api/media/legacy-animated-fixture"),
    { params: Promise.resolve({ path: ["media", "legacy-animated-fixture"] }) },
  );
  assert.equal(response.status, 200);
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), animated);
});
test("R6 media normalizes large supported images to a bounded display edge", async () => {
  const source = await sharp({
    create: { width: 3000, height: 30, channels: 3, background: "red" },
  })
    .png()
    .toBuffer();
  const uploaded = await upload(source);
  assert.equal(uploaded.status, 200);
  const { url } = await uploaded.json();
  const response = await GET(new Request("http://localhost" + url), {
    params: Promise.resolve({ path: url.split("/").slice(2) }),
  });
  const metadata = await sharp(
    Buffer.from(await response.arrayBuffer()),
  ).metadata();
  assert.equal(metadata.width, 2400);
  assert.equal(metadata.height, 24);
});
