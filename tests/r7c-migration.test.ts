import { test } from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { readdir, readFile } from "node:fs/promises";

test("R7C additive migration 014 creates durable courier_bookings without altering existing orders", async () => {
  const db = new PGlite();
  try {
    // Apply migrations 001 to 013 first
    for (const file of (await readdir("migrations"))
      .filter((f) => f.endsWith(".sql") && f < "014_")
      .sort()) {
      await db.exec(await readFile("migrations/" + file, "utf8"));
    }

    // Insert legacy orders across different statuses
    for (const status of [
      "awaiting",
      "confirmed",
      "packing",
      "ready",
      "shipped",
      "delivered",
      "cancelled",
      "failed",
    ]) {
      await db.query(
        "INSERT INTO orders(id,token_hash,request_key,request_hash,customer,items,subtotal,shipping,total,cost,status,method,shipment) VALUES($1,'unused',$1,'unused','{}','[]',0,0,0,0,$1,'home',$2)",
        [status, JSON.stringify({ courier: "Legacy Courier", reference: "LEG-" + status, status: "recorded" })],
      );
    }

    const before = (
      await db.query(
        "SELECT id,status,items,history,shipment,total,review_status,review_revision FROM orders ORDER BY id",
      )
    ).rows;

    // Apply migration 014
    const sql = await readFile("migrations/014_courier_dispatch.sql", "utf8");
    await db.exec(sql);
    // Test idempotency: re-applying must not fail or drop data
    await db.exec(sql);

    // Verify existing orders table was untouched
    const after = (
      await db.query(
        "SELECT id,status,items,history,shipment,total,review_status,review_revision FROM orders ORDER BY id",
      )
    ).rows;
    assert.deepEqual(after, before);

    // Verify courier_bookings table exists and enforces constraints
    const tableInfo = (
      await db.query(
        "SELECT relname,relrowsecurity FROM pg_class WHERE relname='courier_bookings'",
      )
    ).rows[0] as any;
    assert(tableInfo, "courier_bookings table must exist");
    assert.equal(tableInfo.relrowsecurity, true, "RLS must be enabled");

    // Insert valid booking
    await db.query(
      `INSERT INTO courier_bookings(
        id, order_id, provider, booking_state, idempotency_key, request_hash,
        courier_reference, tracking_code, consignment_id, cod_amount, actor
      ) VALUES($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [
        "CB-TEST-1",
        "ready",
        "steadfast",
        "confirmed",
        "idem-key-1",
        "req-hash-1",
        "REF-12345",
        "TRK-98765",
        "CID-4859231",
        15000,
        "test-staff",
      ],
    );

    const inserted = (
      await db.query("SELECT * FROM courier_bookings WHERE id='CB-TEST-1'")
    ).rows[0] as any;
    assert.equal(inserted.order_id, "ready");
    assert.equal(inserted.provider, "steadfast");
    assert.equal(inserted.booking_state, "confirmed");
    assert.equal(inserted.idempotency_key, "idem-key-1");
    assert.equal(inserted.tracking_code, "TRK-98765");
    assert.equal(inserted.cod_amount, 15000);

    // Reject duplicate idempotency_key
    await assert.rejects(
      () =>
        db.query(
          `INSERT INTO courier_bookings(
            id, order_id, provider, booking_state, idempotency_key, actor
          ) VALUES('CB-TEST-2', 'ready', 'steadfast', 'booking_requested', 'idem-key-1', 'test-staff')`,
        ),
      /unique/i,
    );

    // Reject invalid booking_state
    await assert.rejects(
      () =>
        db.query(
          `INSERT INTO courier_bookings(
            id, order_id, provider, booking_state, idempotency_key, actor
          ) VALUES('CB-TEST-3', 'ready', 'steadfast', 'bogus_state', 'idem-key-3', 'test-staff')`,
        ),
      /check/i,
    );

    // Reject invalid provider
    await assert.rejects(
      () =>
        db.query(
          `INSERT INTO courier_bookings(
            id, order_id, provider, booking_state, idempotency_key, actor
          ) VALUES('CB-TEST-4', 'ready', 'fedex', 'confirmed', 'idem-key-4', 'test-staff')`,
        ),
      /check/i,
    );

    // Reject negative cod_amount
    await assert.rejects(
      () =>
        db.query(
          `INSERT INTO courier_bookings(
            id, order_id, provider, booking_state, idempotency_key, cod_amount, actor
          ) VALUES('CB-TEST-5', 'ready', 'steadfast', 'confirmed', 'idem-key-5', -100, 'test-staff')`,
        ),
      /check/i,
    );

    // Foreign key to orders must be enforced
    await assert.rejects(
      () =>
        db.query(
          `INSERT INTO courier_bookings(
            id, order_id, provider, booking_state, idempotency_key, actor
          ) VALUES('CB-TEST-6', 'non-existent-order', 'steadfast', 'confirmed', 'idem-key-6', 'test-staff')`,
        ),
      /foreign key/i,
    );
  } finally {
    await db.close();
  }
});
