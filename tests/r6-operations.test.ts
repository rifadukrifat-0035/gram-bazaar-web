import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { initialize, close, query } from "../lib/db";
import { serviceReady } from "../lib/readiness";
import { requestEvent } from "../lib/request-events";
import { PGlite } from "@electric-sql/pglite";
import { GET } from "../app/api/[...path]/route";

let dir: string;
before(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), "gram-r6-ops-"));
  process.env.DATA_DIR = dir;
  delete process.env.DATABASE_URL;
  await initialize();
});
after(async () => {
  await close();
  await rm(dir, { recursive: true, force: true });
  delete process.env.DATA_DIR;
});
async function route(name: string) {
  return GET(new Request("http://localhost/api/" + name), {
    params: Promise.resolve({ path: [name] }),
  });
}
test("R6G liveness and database readiness reveal no configuration or customer data", async () => {
  const health = await route("health");
  assert.equal(health.status, 200);
  assert.deepEqual(await health.json(), { status: "ok" });
  assert.equal(health.headers.get("cache-control"), "no-store");
  const ready = await route("ready");
  assert.equal(ready.status, 503); // schema alone, required settings absent
  assert.deepEqual(await ready.json(), { ready: false });
  await query(
    "INSERT INTO settings(key,value) VALUES('shipping',$1),('content',$2)",
    [
      {
        home: { enabled: false, base: 0, extra: 0 },
        hub: { enabled: false, base: 0, extra: 0 },
        hubs: [],
      },
      { title_en: "Synthetic fixture", title_bn: "পরীক্ষা" },
    ],
  );
  const configured = await route("ready");
  assert.equal(configured.status, 200);
  assert.deepEqual(await configured.json(), { ready: true });
  const payload = JSON.stringify(await (await route("ready")).json());
  for (const forbidden of [
    "DATABASE_URL",
    "postgresql:",
    "users",
    "password",
    "host",
    "SELECT",
    "stack",
  ])
    assert(!payload.includes(forbidden), forbidden);
});
test("R6G readiness refuses empty schema, altered/unknown history and missing required columns without repairing", async () => {
  const empty = new PGlite();
  try {
    assert.equal(await serviceReady(empty), false);
    assert.equal(
      (
        await empty.query<{ t: string | null }>(
          "SELECT to_regclass('schema_migrations') AS t",
        )
      ).rows[0].t,
      null,
    );
  } finally {
    await empty.close();
  }
  const checksum = (
    await query(
      "SELECT checksum FROM schema_migrations WHERE filename='001_initial.sql'",
    )
  ).rows[0].checksum;
  try {
    await query(
      "UPDATE schema_migrations SET checksum='tampered' WHERE filename='001_initial.sql'",
    );
    assert.equal((await route("ready")).status, 503);
  } finally {
    await query(
      "UPDATE schema_migrations SET checksum=$1 WHERE filename='001_initial.sql'",
      [checksum],
    );
  }
  await query(
    "INSERT INTO schema_migrations(filename,checksum) VALUES('999_future.sql','synthetic')",
  );
  try {
    assert.equal(await serviceReady(), false);
  } finally {
    await query(
      "DELETE FROM schema_migrations WHERE filename='999_future.sql'",
    );
  }
  await query(
    "ALTER TABLE notification_outbox RENAME COLUMN status TO fixture_missing_status",
  );
  try {
    assert.equal(await serviceReady(), false);
  } finally {
    await query(
      "ALTER TABLE notification_outbox RENAME COLUMN fixture_missing_status TO status",
    );
  }
  assert.equal(await serviceReady(), true);
  await query("ALTER TABLE users RENAME TO fixture_missing_users");
  try {
    assert.equal(await serviceReady(), false);
  } finally {
    await query("ALTER TABLE fixture_missing_users RENAME TO users");
  }
  assert.equal(await serviceReady(), true);
});
test("R6G request IDs are generated locally and diagnostics omit private inputs and identifiers", async () => {
  const supplied = "PRIVATE-CANARY";
  const response = await GET(
    new Request("http://localhost/api/health?token=" + supplied, {
      headers: { "X-Request-ID": supplied, cookie: "gram_session=" + supplied },
    }),
    { params: Promise.resolve({ path: ["health"] }) },
  );
  const id = response.headers.get("X-Request-ID")!;
  assert.match(id, /^[a-f0-9-]{36}$/);
  assert.notEqual((await route("health")).headers.get("X-Request-ID"), id);
  const event = requestEvent("orders/" + supplied, 403, 2.9, id);
  assert.deepEqual(Object.keys(event), [
    "event",
    "requestId",
    "group",
    "status",
    "durationMs",
  ]);
  assert.equal(event.group, "orders");
  assert(!JSON.stringify(event).includes(supplied));
  const hostile = requestEvent(supplied, Infinity, NaN, supplied);
  assert.equal(hostile.group, "other");
  assert.equal(hostile.status, 500);
  assert(!JSON.stringify(hostile).includes(supplied));
  const previous = process.env.APP_LOG_EVENTS,
    original = console.info,
    lines: string[] = [];
  process.env.APP_LOG_EVENTS = "true";
  console.info = (line) => {
    lines.push(String(line));
  };
  try {
    const failure = await GET(
      new Request(
        "http://localhost/api/private-" + supplied + "?password=" + supplied,
      ),
      { params: Promise.resolve({ path: ["private-" + supplied] }) },
    );
    assert.equal(failure.status, 404);
    assert.match(failure.headers.get("X-Request-ID")!, /^[a-f0-9-]{36}$/);
    assert.equal(lines.length, 1);
    assert.equal(JSON.parse(lines[0]).group, "other");
    assert(!lines[0].includes(supplied));
  } finally {
    console.info = original;
    if (previous === undefined) delete process.env.APP_LOG_EVENTS;
    else process.env.APP_LOG_EVENTS = previous;
  }
});
