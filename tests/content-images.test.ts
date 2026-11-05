import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { invalidChangedContentImage } from "../lib/content-images";
import { initialize, query, close } from "../lib/db";
import { hash } from "../lib/auth";
import { GET, POST } from "../app/api/[...path]/route";

let dir: string;
const initial = {
  hero_image: "/patali-demo.webp",
  mango_image: "/mango-demo.webp",
  story_image: "/liquid.svg",
  announcement_bn: "অপরিবর্তিত ঘোষণা",
  hero_en: "Existing headline",
  footer_extra: "Preserve unknown keys",
  contact: "example.test",
};
before(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), "gram-cms-test-"));
  process.env.DATA_DIR = dir;
  delete process.env.DATABASE_URL;
  await initialize();
  await query("INSERT INTO settings(key,value) VALUES('content',$1)", [
    JSON.stringify(initial),
  ]);
  for (const role of ["owner", "admin", "customer", "inventory", "orders"]) {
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
function request(value?: Record<string, string>, role?: string) {
  const route = value ? "admin/settings" : "catalog";
  const req = new Request("http://localhost/api/" + route, {
    method: value ? "POST" : "GET",
    headers: {
      origin: "http://localhost",
      "content-type": "application/json",
      ...(role ? { cookie: "gram_session=" + role } : {}),
    },
    ...(value ? { body: JSON.stringify({ key: "content", value }) } : {}),
  });
  return (value ? POST : GET)(req, {
    params: Promise.resolve({ path: route.split("/") }),
  });
}
const content = async () => (await (await request()).json()).content;

test("CMS image validation preserves legacy references and unrelated content", () => {
  const legacy = {
    hero_image: "old invalid reference",
    arbitrary: "javascript:text-only",
  };
  assert.equal(
    invalidChangedContentImage(
      { ...legacy, arbitrary: "Updated text" },
      legacy,
    ),
    undefined,
  );
  assert.equal(
    invalidChangedContentImage(
      { story_image: "https://example.test/image" },
      {},
    ),
    undefined,
  );
  for (const value of [
    "javascript:alert(1)",
    "//example.test/image",
    "http://example.test/image",
    "https://user:secret@example.test/image",
    "",
  ])
    assert.equal(
      invalidChangedContentImage({ hero_image: value }, initial),
      "hero_image",
    );
});
test("owner/admin CMS image saves round-trip without dropping other JSON keys", async () => {
  assert.deepEqual(await content(), initial);
  for (const role of ["owner", "admin"]) {
    const next = {
      ...initial,
      hero_image: "/api/media/example",
      mango_image: "https://example.test/mango.webp",
      story_image: "/liquid.svg",
    };
    assert.equal((await request(next, role)).status, 200);
    assert.deepEqual(await content(), next);
  }
});
test("CMS mutations reject unauthorized roles without changing content", async () => {
  const previous = await content();
  for (const role of [undefined, "customer", "inventory", "orders"])
    assert.equal(
      (await request({ ...initial, story_image: "/other.png" }, role)).status,
      403,
    );
  assert.deepEqual(await content(), previous);
});
test("unsafe newly changed CMS image references are rejected atomically", async () => {
  const previous = await content();
  for (const value of [
    "javascript:alert(1)",
    "//example.test/image",
    "https://user:password@example.test/image",
    "data:image/png;base64,abc",
    "",
  ])
    assert.equal(
      (await request({ ...previous, story_image: value }, "owner")).status,
      400,
    );
  assert.deepEqual(await content(), previous);
});
