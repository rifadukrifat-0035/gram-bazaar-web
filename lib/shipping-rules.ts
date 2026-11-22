import { z } from "@/lib/zod-config";
const district = z.string().trim().min(2).max(80);
export const rateSchema = z.object({
  enabled: z.boolean(),
  base: z.number().int().min(0).max(100000000),
  outsideBase: z.number().int().min(0).max(100000000).optional(),
  extra: z.number().int().min(0).max(100000000),
});
export const deliveryRulesSchema = z.object({
  districts: z.array(district).min(1).max(100).optional(),
  methods: z
    .array(z.enum(["home", "hub"]))
    .min(1)
    .max(2)
    .optional(),
  maxGrams: z.number().int().positive().max(100000000).optional(),
  couriers: z
    .array(z.enum(["manual", "steadfast", "pathao"]))
    .min(1)
    .max(3)
    .optional(),
  packaging_en: z.string().max(500).optional(),
  packaging_bn: z.string().max(500).optional(),
});
export const shippingSettingsSchema = z
  .object({
    home: rateSchema,
    hub: rateSchema,
    hubs: z.array(z.string().trim().min(1).max(100)).max(100),
    allowUnlisted: z.boolean().optional(),
    merchantApproved: z.literal(true).optional(),
    zones: z
      .array(
        z.object({
          id: z.string().regex(/^[a-z0-9-]{1,40}$/),
          name_en: z.string().min(2).max(100),
          name_bn: z.string().min(2).max(100),
          districts: z.array(district).min(1).max(100),
          enabled: z.boolean(),
          home: rateSchema.optional(),
          hub: rateSchema.optional(),
          maxGrams: z.number().int().positive().max(100000000).optional(),
        }),
      )
      .max(30)
      .optional(),
  })
  .superRefine((value, context) => {
    const seen = new Set<string>(),
      ids = new Set<string>();
    for (const zone of value.zones ?? []) {
      if (ids.has(zone.id))
        context.addIssue({
          code: "custom",
          message: "Zone IDs must be unique",
        });
      ids.add(zone.id);
      for (const name of new Set(zone.districts.map(normalizeDistrict))) {
        if (seen.has(name))
          context.addIssue({
            code: "custom",
            message: "A district alias must belong to one zone only",
          });
        seen.add(name);
      }
    }
  });
export type ShippingSettings = z.infer<typeof shippingSettingsSchema>;
export type DeliveryRules = z.infer<typeof deliveryRulesSchema>;
export class ShippingConflictError extends Error {
  constructor() {
    super("Delivery snapshot is missing or changed. Reload before saving.");
  }
}
export const normalizeDistrict = (value: string) =>
  value.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ");
export function shipmentGrams(
  product: { weights: number[]; shipping_weight_grams?: number | null },
  netGrams: number,
  quantity: number,
  requireMeasuredWeight: boolean,
) {
  const gross = product.shipping_weight_grams;
  if (product.weights.length === 1 && product.weights[0] === netGrams && gross != null &&
      Number.isSafeInteger(gross) && gross >= netGrams)
    return gross * quantity;
  if (requireMeasuredWeight)
    throw new Error("A product is missing a verified shipping weight");
  return netGrams * quantity;
}

export function deliveryQuote(
  settings: ShippingSettings,
  method: string,
  grams: number,
  destination = "",
  requireApproval = false,
) {
  if (requireApproval && settings?.merchantApproved !== true)
    throw new Error("Delivery rates are awaiting merchant approval");
  if (!Number.isSafeInteger(grams) || grams <= 0)
    throw new Error("Invalid shipping weight");
  if (
    !["home", "hub"].includes(method) ||
    !settings[method as "home" | "hub"]?.enabled
  )
    throw new Error("Delivery method unavailable");
  const district = normalizeDistrict(destination),
    zone = settings.zones?.find((z) =>
      z.districts.some((d) => normalizeDistrict(d) === district),
    );
  if ((requireApproval && district.length < 2) || (zone && !zone.enabled) ||
      (!zone && (requireApproval ? settings.allowUnlisted !== true : settings.allowUnlisted === false)))
    throw new Error(
      "Destination is not supported by the configured delivery zones",
    );
  if (zone?.maxGrams && grams > zone.maxGrams)
    throw new Error("Package exceeds the delivery zone weight limit");
  const rate =
    zone?.[method as "home" | "hub"] ?? settings[method as "home" | "hub"];
  if (!rate.enabled) throw new Error("Delivery method unavailable");
  const local = ["rajshahi", "রাজশাহী"].includes(district),
    base = zone?.[method as "home" | "hub"]
      ? rate.base
      : local
        ? rate.base
        : (rate.outsideBase ?? rate.base);
  const amount = base + Math.max(0, Math.ceil(grams / 1000) - 1) * rate.extra;
  if (!Number.isSafeInteger(amount) || amount < 0 || amount > 2000000000)
    throw new Error("Delivery quote exceeds supported money limits");
  return {
    amount,
    zone: zone?.id ?? (local ? "local" : "outside"),
    zoneName: zone ? { en: zone.name_en, bn: zone.name_bn } : undefined,
  };
}
export function assertProductDelivery(
  lines: { id: string; grams: number; delivery_rules?: DeliveryRules }[],
  method: string,
  destination: string,
) {
  const district = normalizeDistrict(destination);
  for (const line of lines) {
    const rules = line.delivery_rules ?? {};
    if (rules.methods && !rules.methods.includes(method as "home" | "hub"))
      throw new Error("A product does not support this delivery method");
    if (
      rules.districts &&
      !rules.districts.some((d) => normalizeDistrict(d) === district)
    )
      throw new Error("A product does not support this destination");
    if (rules.maxGrams && line.grams > rules.maxGrams)
      throw new Error("A product exceeds its delivery weight limit");
  }
}
