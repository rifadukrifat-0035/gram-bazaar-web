import { test } from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { readdir, readFile } from "node:fs/promises";
test("R7B additive migration preserves legacy orders and inventory without inventing approval", async () => {
  const db = new PGlite();
  try {
    for (const file of (await readdir("migrations"))
      .filter((f) => f.endsWith(".sql") && f < "013_")
      .sort())
      await db.exec(await readFile("migrations/" + file, "utf8"));
    for (const status of [
      "awaiting",
      "confirmed",
      "packing",
      "ready",
      "shipped",
      "delivered",
      "cancelled",
      "failed",
    ])
      await db.query(
        "INSERT INTO orders(id,token_hash,request_key,request_hash,customer,items,subtotal,shipping,total,cost,status,method) VALUES($1,'unused',$1,'unused','{}','[]',0,0,0,0,$1,'home')",
        [status],
      );
    const before = (
      await db.query(
        "SELECT id,status,items,history,shipment,total FROM orders ORDER BY id",
      )
    ).rows;
    const sql = await readFile("migrations/013_order_verification.sql", "utf8");
    await db.exec(sql);
    await db.exec(sql);
    assert.deepEqual(
      (
        await db.query(
          "SELECT id,status,items,history,shipment,total FROM orders ORDER BY id",
        )
      ).rows,
      before,
    );
    const rows = (
      await db.query(
        "SELECT status,review_status,review_revision,review_history FROM orders",
      )
    ).rows as any[];
    for (const row of rows) {
      assert.equal(
        row.review_status,
        ["awaiting", "confirmed", "packing", "ready"].includes(row.status)
          ? "pending"
          : "legacy",
      );
      assert.equal(row.review_revision, 0);
      assert.deepEqual(row.review_history, []);
    }
  } finally {
    await db.close();
  }
});
