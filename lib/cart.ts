import { query, transaction, type DB } from "./db";
import {
  cartSchema,
  mergeCarts,
  cartIssues,
  type ShoppingItem,
  type CartProduct,
} from "./cart-domain";
export class CartConflictError extends Error {
  constructor() {
    super(
      "Saved bag changed in another tab. Reload the saved bag before replacing it.",
    );
  }
}
async function projection(db: DB, items: ShoppingItem[]) {
  const ids = [...new Set(items.map((i) => i.id))];
  const products: CartProduct[] = ids.length
    ? (
        await db.query(
          "SELECT id,en,bn,status,weights,price,stock-reserved AS stock,min_quantity,max_quantity,quantity_step FROM products WHERE id=ANY($1::text[]) AND status NOT IN ('draft','discontinued')",
          [ids],
        )
      ).rows
    : [];
  return { items, issues: cartIssues(items, products), products };
}
export async function readCart(userId: string) {
  const row = (
    await query("SELECT items,revision FROM carts WHERE user_id=$1", [userId])
  ).rows[0];
  return {
    ...(await projection(
      { query },
      mergeCarts(cartSchema.parse(row?.items ?? [])),
    )),
    accountId: userId,
    revision: row?.revision ?? 0,
  };
}
export async function writeCart(
  userId: string,
  input: unknown,
  expectedRevision?: number,
) {
  const incoming = mergeCarts(cartSchema.parse(input));
  return transaction(async (db) => {
    // Lock the always-existing account first, including the first cart insert.
    await db.query("SELECT id FROM users WHERE id=$1 FOR UPDATE", [userId]);
    const old = (
      await db.query(
        "SELECT items,revision FROM carts WHERE user_id=$1 FOR UPDATE",
        [userId],
      )
    ).rows[0];
    if (
      expectedRevision !== undefined &&
      (old?.revision ?? 0) !== expectedRevision
    )
      throw new CartConflictError();
    // Legacy callers may add/max-merge, but cannot blindly discard newer items.
    const items =
      expectedRevision === undefined
        ? mergeCarts(old?.items ?? [], incoming)
        : incoming;
    const revision = (old?.revision ?? 0) + 1;
    await db.query(
      "INSERT INTO carts(user_id,items,revision) VALUES($1,$2,$3) ON CONFLICT(user_id) DO UPDATE SET items=$2,revision=$3,updated_at=now()",
      [userId, JSON.stringify(items), revision],
    );
    return { ok: true, ...(await projection(db, items)), revision };
  });
}
export async function reorderDraft(userId: string, orderId: string) {
  const order = (
    await query("SELECT items FROM orders WHERE id=$1 AND user_id=$2", [
      orderId,
      userId,
    ])
  ).rows[0];
  if (!order) throw new Error("Order not found");
  const historical = mergeCarts(
    cartSchema.parse(
      order.items.map((i: ShoppingItem) => ({
        id: i.id,
        weight: i.weight,
        quantity: i.quantity,
      })),
    ),
  );
  const projected = await projection({ query }, historical);
  const invalid = new Set(projected.issues.map((i) => i.id + ":" + i.weight));
  return {
    items: historical
      .filter((i) => !invalid.has(i.id + ":" + i.weight))
      .map((i) => ({
        ...i,
        seenPrice: projected.products.find((p) => p.id === i.id)!.price,
      })),
    issues: projected.issues,
  };
}
