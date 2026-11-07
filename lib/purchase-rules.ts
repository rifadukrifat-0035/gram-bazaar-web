import { z } from "@/lib/zod-config";
export const purchaseRulesSchema = z
  .object({
    min_quantity: z.number().int().min(1).max(50),
    max_quantity: z.number().int().min(1).max(50),
    quantity_step: z.number().int().min(1).max(50),
  })
  .refine(
    (v) =>
      v.min_quantity <= v.max_quantity &&
      (v.max_quantity - v.min_quantity) % v.quantity_step === 0,
    "Minimum, maximum and step must form a valid package range",
  );
export type PurchaseRules = {
  min_quantity?: number;
  max_quantity?: number;
  quantity_step?: number;
};
export function purchaseRules(product: PurchaseRules) {
  return {
    min_quantity: product.min_quantity ?? 1,
    max_quantity: product.max_quantity ?? 50,
    quantity_step: product.quantity_step ?? 1,
  };
}
export function quantityAllowed(product: PurchaseRules, quantity: number) {
  const r = purchaseRules(product);
  return (
    Number.isInteger(quantity) &&
    quantity >= r.min_quantity &&
    quantity <= r.max_quantity &&
    (quantity - r.min_quantity) % r.quantity_step === 0
  );
}
export function nextQuantity(
  product: PurchaseRules,
  current: number,
  direction: number,
) {
  const r = purchaseRules(product),
    index = (current - r.min_quantity) / r.quantity_step;
  const next = direction > 0 ? Math.floor(index) + 1 : Math.ceil(index) - 1;
  return Math.max(
    r.min_quantity,
    Math.min(r.max_quantity, r.min_quantity + next * r.quantity_step),
  );
}
export function availability(
  product: {
    status: string;
    stock: number;
    weights: number[];
    threshold?: number;
  } & PurchaseRules,
) {
  if (product.status !== "active") return product.status;
  if (
    !product.weights.some(
      (w) => w * purchaseRules(product).min_quantity <= product.stock,
    )
  )
    return "out";
  return product.stock <= (product.threshold ?? 0) ? "low" : "available";
}
export function availabilityLabel(value: string, lang: "bn" | "en") {
  const labels: Record<string, [string, string]> = {
    available: ["এখন পাওয়া যাচ্ছে", "Available now"],
    low: ["স্টক কম", "Low stock"],
    out: ["স্টক শেষ", "Out of stock"],
    coming: ["শীঘ্রই আসছে", "Coming soon"],
    seasonal: ["মৌসুমের অপেক্ষায়", "Seasonal unavailable"],
    draft: ["খসড়া / লুকানো", "Draft / hidden"],
    discontinued: ["বিক্রি বন্ধ", "Discontinued"],
  };
  return labels[value]?.[lang === "bn" ? 0 : 1] ?? value;
}
