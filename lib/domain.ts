import { deliveryQuote, deliveryRulesSchema } from "./shipping-rules";
import { gallerySchema } from "./gallery";
import { z } from "./zod-config";
export const phone = z
  .string()
  .transform((s) => s.replace(/[\s-]/g, "").replace(/^\+?88/, ""))
  .pipe(z.string().regex(/^01[3-9]\d{8}$/));
export const checkoutSchema = z
  .object({
    key: z.string().uuid(),
    token: z.string().min(40).max(100),
    items: z
      .array(
        z.object({
          id: z.string().max(80),
          weight: z.number().int().positive().max(50000),
          quantity: z.number().int().min(1).max(50),
        }),
      )
      .min(1)
      .max(30),
    customer: z.object({
      name: z.string().trim().min(2).max(100),
      phone,
      alternative: z.union([z.literal(""), phone]).optional(),
      area: z.string().max(120).optional(),
      email: z.union([z.email(), z.literal("")]).optional(),
      division: z.string().min(2).max(60),
      district: z.string().min(2).max(60),
      upazila: z.string().max(80).optional(),
      address: z.string().max(500),
      hub: z.string().max(100).optional(),
      notes: z.string().max(500).optional(),
    }),
    method: z.enum(["home", "hub"]),
    accepted: z.literal(true),
    expectedTotal: z.number().int().min(0).optional(),
    analyticsSession: z.string().uuid().optional(),
    locale: z.enum(["bn","en"]).optional(),
  })
  .superRefine((v, c) => {
    if (v.method === "home" && v.customer.address.length < 8)
      c.addIssue({
        code: "custom",
        path: ["customer", "address"],
        message: "Enter delivery address",
      });
    if (v.method === "hub" && !v.customer.hub)
      c.addIssue({
        code: "custom",
        path: ["customer", "hub"],
        message: "Select a hub",
      });
  });
export const transitions: Record<string, string[]> = {
  awaiting: ["confirmed", "cancelled"],
  confirmed: ["packing", "cancelled"],
  packing: ["ready", "cancelled"],
  ready: ["shipped", "cancelled"],
  shipped: ["delivered", "failed", "returned"],
  failed: ["shipped", "returned"],
  delivered: ["returned"],
  returned: ["refunded"],
  cancelled: [],
  refunded: [],
};
export function lineTotal(price: number, grams: number, quantity: number) {
  const n = price * grams * quantity;
  if (!Number.isSafeInteger(n) || n % 1000)
    throw new Error("Unsupported price precision");
  return n / 1000;
}
export function shippingFee(
  settings: any,
  method: string,
  grams: number,
  district = "",
  requireApproval = false,
) {
  return deliveryQuote(settings, method, grams, district, requireApproval).amount;
}
export function canTransition(from: string, to: string) {
  return transitions[from]?.includes(to) || false;
}
export const productSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]{1,80}$/),
  sku: z.string().min(1).max(80),
  en: z.string().min(2).max(150),
  bn: z.string().min(2).max(150),
  description_en: z.string().max(3000),
  description_bn: z.string().max(3000),
  category: z.string().min(1),
  price: z.number().int().min(0).max(10000000),
  cost: z.number().int().min(0).max(10000000),
  stock: z.number().int().min(0).max(100000000),
  threshold: z.number().int().min(0),
  status: z.enum(["active", "coming", "seasonal", "draft", "discontinued"]),
  weights: z.array(z.number().int().min(100).max(50000)).min(1).max(10),
  package_value: z.number().int().positive().max(100000).nullable().optional(),
  package_unit: z.enum(["kg", "g", "l", "ml", "piece"]).optional(),
  shipping_weight_grams: z.number().int().positive().max(100000000).nullable().optional(),
  image: z
    .string()
    .regex(/^(\/[^\/]|https:\/\/)/)
    .max(1000),
  featured: z.boolean(),
  gallery: gallerySchema.optional(),
  min_quantity: z.number().int().min(1).max(50).optional(),
  max_quantity: z.number().int().min(1).max(50).optional(),
  quantity_step: z.number().int().min(1).max(50).optional(),
  stock_reason: z.string().trim().max(500).optional(),
  delivery_rules: deliveryRulesSchema.optional(),
});
