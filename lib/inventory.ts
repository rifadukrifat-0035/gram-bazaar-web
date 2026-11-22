import { lowStockEvent } from "./outbox";
import { z } from "@/lib/zod-config";
import { randomUUID } from "node:crypto";
import { query, scopedTransaction, type DB } from "./db";
import { audit } from "./orders";
import { hash } from "./auth";
const adjustmentSchema = z.object({
  key: z.string().uuid(),
  productId: z.string().min(1).max(80),
  kind: z.enum([
    "damage_quarantine",
    "return_quarantine",
    "spoiled",
    "correction_add",
    "correction_remove",
    "resale",
  ]),
  grams: z.number().int().positive().max(100000000),
  reason: z.string().trim().min(8).max(500),
  orderId: z.string().max(80).optional(),
});
export async function recordProductStockEdit(
  db: DB,
  actor: string,
  id: string,
  previous: number,
  next: number,
  quarantined: number,
  reason?: string,
) {
  if (previous === next) return;
  const explanation = z.string().trim().min(8).max(500).parse(reason);
  await db.query(
    "INSERT INTO inventory(id,product_id,delta,kind,actor,reason,balance_stock,balance_quarantined) VALUES($1,$2,$3,'correction',$4,$5,$6,$7)",
    [randomUUID(), id, next - previous, actor, explanation, next, quarantined],
  );
}
export async function adjustInventory(
  input: unknown,
  actor: { id: string; role: string },
) {
  const v = adjustmentSchema.parse(input);
  if (
    !["owner", "admin", "inventory"].includes(actor.role) ||
    (v.kind === "resale" && !["owner", "admin"].includes(actor.role))
  )
    throw new Error("Forbidden");
  const fingerprint = hash(JSON.stringify({ ...v, actor: actor.id }));
  return scopedTransaction({ operation: "admin/inventory/adjust", account: actor.id,
    role: actor.role, order: v.orderId, resource: v.productId, requestKey: v.key }, async (db) => {
    let order: any;
    if (v.kind === "return_quarantine") {
      if (!v.orderId)
        throw new Error("Returned stock requires an order reference");
      order = (
        await db.query(
          "SELECT status,items FROM orders WHERE id=$1 FOR UPDATE",
          [v.orderId],
        )
      ).rows[0];
      if (!order || !["returned", "refunded"].includes(order.status))
        throw new Error(
          "The order must be returned before quarantining received stock",
        );
    }
    const p = (
      await db.query(
        "SELECT id,stock,reserved,quarantined FROM products WHERE id=$1 FOR UPDATE",
        [v.productId],
      )
    ).rows[0];
    if (!p) throw new Error("Product not found");
    const prior = (
      await db.query(
        "SELECT request_hash,balance_stock,balance_quarantined FROM inventory WHERE id=$1",
        [v.key],
      )
    ).rows[0];
    if (prior) {
      if (prior.request_hash !== fingerprint)
        throw new Error("Adjustment key already used");
      return {
        ok: true,
        stock: prior.balance_stock,
        quarantined: prior.balance_quarantined,
      };
    }
    let delta = 0,
      quarantineDelta = 0;
    if (v.kind === "damage_quarantine") {
      delta = -v.grams;
      quarantineDelta = v.grams;
    }
    if (v.kind === "spoiled" || v.kind === "correction_remove")
      delta = -v.grams;
    if (v.kind === "correction_add") delta = v.grams;
    if (v.kind === "resale") {
      delta = v.grams;
      quarantineDelta = -v.grams;
    }
    if (v.kind === "return_quarantine") {
      const returned = order.items
        .filter((i: any) => i.id === v.productId)
        .reduce((sum: number, i: any) => sum + i.weight * i.quantity, 0);
      const priorReturns = Number(
        (
          await db.query(
            "SELECT COALESCE(sum(quarantine_delta),0)::int AS grams FROM inventory WHERE order_id=$1 AND product_id=$2 AND kind='return_quarantine'",
            [v.orderId, v.productId],
          )
        ).rows[0].grams,
      );
      if (!returned || priorReturns + v.grams > returned)
        throw new Error("Returned quantity exceeds the order snapshot");
      quarantineDelta = v.grams;
    }
    const stock = p.stock + delta,
      quarantined = p.quarantined + quarantineDelta;
    if (
      stock < p.reserved ||
      stock > 100000000 ||
      quarantined < 0 ||
      quarantined > 100000000
    )
      throw new Error(
        "Adjustment would consume reserved stock or exceed the inventory balance",
      );
    await db.query("UPDATE products SET stock=$1,quarantined=$2 WHERE id=$3", [
      stock,
      quarantined,
      v.productId,
    ]);
    await db.query(
      "INSERT INTO inventory(id,product_id,order_id,delta,kind,actor,reason,quarantine_delta,balance_stock,balance_quarantined,request_hash) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)",
      [
        v.key,
        p.id,
        v.orderId ?? null,
        delta,
        v.kind,
        actor.id,
        v.reason,
        quarantineDelta,
        stock,
        quarantined,
        fingerprint,
      ],
    );
    const threshold = (
      await db.query("SELECT threshold FROM products WHERE id=$1", [p.id])
    ).rows[0].threshold;
    await lowStockEvent(db, {
      key: `adjustment:${v.key}`,
      productId: p.id,
      before: p.stock - p.reserved,
      after: stock - p.reserved,
      threshold,
    });
    await audit(db, actor.id, "inventory.adjusted", {
      productId: p.id,
      kind: v.kind,
      grams: v.grams,
      orderId: v.orderId ?? null,
    });
    return { ok: true, stock, quarantined };
  });
}
export async function inventoryOverview(days: number, productId?: string) {
  const products = (
    await query(
      "SELECT id,en,bn,stock,reserved,quarantined,threshold,status,weights,min_quantity,max_quantity,quantity_step FROM products ORDER BY (stock-reserved<=threshold) DESC,id LIMIT 200",
    )
  ).rows;
  const movements = (
    await query(
      "SELECT id,product_id,order_id,delta,kind,reason,quarantine_delta,balance_stock,balance_quarantined,actor,created_at FROM inventory WHERE ($1::text IS NULL OR product_id=$1) ORDER BY created_at DESC NULLS LAST,id DESC LIMIT 50",
      [productId ?? null],
    )
  ).rows;
  const aging = (
    await query(
      "SELECT id,created_at,status FROM orders WHERE status='awaiting' AND created_at<now()-($1 * interval '1 day') ORDER BY created_at,id LIMIT 50",
      [days],
    )
  ).rows;
  return {
    products,
    movements,
    aging,
    automaticExpiry: false,
    preorders: false,
    limits: { products: 200, movements: 50, aging: 50 },
  };
}
