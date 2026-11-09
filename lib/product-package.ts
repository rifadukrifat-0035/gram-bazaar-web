export type PackageUnit = "kg" | "g" | "l" | "ml" | "piece";

const CURRENT_WEIGHT_PRICING_UNITS = new Set<PackageUnit>(["kg", "g"]);

export function supportsCurrentWeightPricing(
  unit: PackageUnit | string | null | undefined,
) {
  return unit == null || CURRENT_WEIGHT_PRICING_UNITS.has(unit as PackageUnit);
}

export function assertCurrentWeightPricingSupported(
  unit: PackageUnit | string | null | undefined,
) {
  if (!supportsCurrentWeightPricing(unit))
    throw new Error(
      "Non-mass package pricing is not supported for sale yet",
    );
}
