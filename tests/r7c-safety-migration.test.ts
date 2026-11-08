import { test } from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { readdir, readFile } from "node:fs/promises";
async function baseline(db: PGlite) {
  for (const f of (await readdir("migrations"))
    .filter((f) => f.endsWith(".sql") && f < "015_")
    .sort())
    await db.exec(await readFile("migrations/" + f, "utf8"));
  for (const id of ["legacy", "other"])
    await db.query(
      "INSERT INTO orders(id,token_hash,request_key,request_hash,customer,items,subtotal,shipping,total,cost,status,method,shipment) VALUES($1,'unused',$1,'unused','{}','[]',100,0,100,0,'ready','home',$2)",
      [
        id,
        JSON.stringify({
          provider: "unverified-legacy",
          reference: "SYNTHETIC-LEGACY",
          private_note: "fixture history",
        }),
      ],
    );
}
test("R7C migration015 preserves014/legacy records and enforces one active intent, receipt order identity and RLS", async () => {
  const db = new PGlite();
  try {
    await baseline(db);
    const before = (await db.query("SELECT * FROM orders ORDER BY id")).rows;
    const sql = await readFile(
      "migrations/015_courier_dispatch_safety.sql",
      "utf8",
    );
    await db.exec(sql);
    await db.exec(sql);
    assert.deepEqual(
      (await db.query("SELECT * FROM orders ORDER BY id")).rows,
      before,
    );
    assert.equal(
      (
        await db.query<{ n: number }>(
          "SELECT count(*)::int AS n FROM courier_bookings",
        )
      ).rows[0].n,
      0,
    );
    await db.exec(
      "INSERT INTO courier_bookings(id,order_id,booking_state,idempotency_key,actor) VALUES('one','legacy','processing','one','fixture')",
    );
    await assert.rejects(
      () =>
        db.exec(
          "INSERT INTO courier_bookings(id,order_id,booking_state,idempotency_key,actor) VALUES('two','legacy','confirmed','two','fixture')",
        ),
      /unique/i,
    );
    await assert.rejects(
      () =>
        db.exec(
          "INSERT INTO courier_booking_commands(key,order_id,booking_id,actor,request_hash) VALUES('00000000-0000-4000-8000-000000000001','other','one','fixture','hash')",
        ),
      /foreign key/i,
    );
    const r = (
      await db.query<{ relrowsecurity: boolean }>(
        "SELECT relrowsecurity FROM pg_class WHERE relname IN ('courier_bookings','courier_booking_commands')",
      )
    ).rows;
    assert.equal(r.length, 2);
    assert(r.every((v) => v.relrowsecurity));
  } finally {
    await db.close();
  }
});
test("R7C migration015 refuses conflicting inherited active records atomically instead of erasing evidence", async () => {
  const db = new PGlite();
  try {
    await baseline(db);
    await db.exec(
      "INSERT INTO courier_bookings(id,order_id,booking_state,idempotency_key,actor) VALUES('one','legacy','confirmed','one','fixture'),('two','legacy','processing','two','fixture')",
    );
    const before = (
      await db.query("SELECT * FROM courier_bookings ORDER BY id")
    ).rows;
    const sql = await readFile(
      "migrations/015_courier_dispatch_safety.sql",
      "utf8",
    );
    await assert.rejects(
      () => db.transaction((tx) => tx.exec(sql)),
      /explicit reconciliation/i,
    );
    assert.deepEqual(
      (await db.query("SELECT * FROM courier_bookings ORDER BY id")).rows,
      before,
    );
    assert.equal(
      (
        await db.query<{ n: number }>(
          "SELECT count(*)::int AS n FROM information_schema.columns WHERE table_name='courier_bookings' AND column_name='revision'",
        )
      ).rows[0].n,
      0,
    );
  } finally {
    await db.close();
  }
});
