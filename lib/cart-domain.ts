import { z } from "@/lib/zod-config";
export const cartItemSchema = z.object({
  id: z.string().min(1).max(80),
  weight: z.number().int().positive().max(50000),
  quantity: z.number().int().min(1).max(50),
  seenPrice: z.number().int().min(0).max(10000000).optional(),
});
export const cartSchema = z.array(cartItemSchema).max(30);
export type ShoppingItem = z.infer<typeof cartItemSchema>;
export type CartProduct = {
  id: string;
  status: string;
  stock: number;
  weights: number[];
  price: number;
  en?: string;
  bn?: string;
  min_quantity?: number;
  max_quantity?: number;
  quantity_step?: number;
};
export type CartIssue = {
  id: string;
  weight: number;
  code: "missing" | "unavailable" | "weight" | "stock" | "price" | "quantity";
};
export function mergeCarts(...carts: ShoppingItem[][]): ShoppingItem[] {
  const result = new Map<string, ShoppingItem>();
  for (const items of carts)
    for (const item of items) {
      const key = item.id + ":" + item.weight,
        old = result.get(key);
      result.set(key, {
        ...item,
        quantity: Math.min(50, Math.max(item.quantity, old?.quantity ?? 0)),
        seenPrice: item.seenPrice ?? old?.seenPrice,
      });
    }
  if (result.size > 30)
    throw new Error("A bag can contain at most 30 packages");
  return [...result.values()].map(({ seenPrice, ...item }) =>
    seenPrice === undefined ? item : { ...item, seenPrice },
  );
}
export function cartIssues(
  items: ShoppingItem[],
  products: CartProduct[],
): CartIssue[] {
  const wanted = new Map<string, number>();
  for (const i of items)
    wanted.set(i.id, (wanted.get(i.id) ?? 0) + i.weight * i.quantity);
  return items.flatMap((i) => {
    const p = products.find((p) => p.id === i.id),
      codes: CartIssue["code"][] = [];
    if (!p) codes.push("missing");
    else {
      if (p.status !== "active") codes.push("unavailable");
      if (!p.weights.includes(i.weight)) codes.push("weight");
      if (p.stock < (wanted.get(i.id) ?? 0)) codes.push("stock");
      const min = p.min_quantity ?? 1,
        max = p.max_quantity ?? 50,
        step = p.quantity_step ?? 1;
      if (
        i.quantity < min ||
        i.quantity > max ||
        (i.quantity - min) % step !== 0
      )
        codes.push("quantity");
      if (i.seenPrice !== undefined && i.seenPrice !== p.price)
        codes.push("price");
    }
    return codes.map((code) => ({ id: i.id, weight: i.weight, code }));
  });
}
export function cartIssueText(code: CartIssue["code"], lang: "bn" | "en") {
  const text = {
    missing: [
      "পণ্যটি আর সংগ্রহে নেই। ব্যাগ থেকে সরান।",
      "This item is no longer in the catalogue. Remove it from your bag.",
    ],
    unavailable: [
      "পণ্যটি এখন অর্ডার করা যাবে না।",
      "This product is currently unavailable.",
    ],
    weight: [
      "এই প্যাকেটের ওজন আর পাওয়া যাচ্ছে না। অন্য ওজন বেছে নিন।",
      "This package weight is no longer offered. Choose another weight.",
    ],
    stock: [
      "এই পরিমাণের জন্য যথেষ্ট স্টক নেই। পরিমাণ কমান।",
      "There is insufficient stock for these packages. Reduce the quantity.",
    ],
    price: [
      "দাম বদলেছে। বর্তমান দাম দেখে সম্মতি দিন।",
      "The price changed. Review and accept the current price.",
    ],
    quantity: [
      "অনুমোদিত পরিমাণ ও ধাপ অনুযায়ী ব্যাগ সংশোধন করুন।",
      "Adjust the quantity to the product's allowed range and step.",
    ],
  };
  return text[code][lang === "bn" ? 0 : 1];
}
