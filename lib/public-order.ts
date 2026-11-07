// Explicit projections for legacy/imported JSON. Never spread persisted nested
// objects into customer APIs: unknown fields can contain staff/private metadata.
function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}
function strings(value: unknown, keys: readonly string[]) {
  const source = record(value),
    out: Record<string, string> = {};
  for (const key of keys)
    if (typeof source[key] === "string") out[key] = source[key] as string;
  return out;
}
export function publicOrderItems(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.map((raw) => {
    const source = record(raw),
      out: Record<string, string | number> = strings(raw, ["id", "en", "bn"]);
    for (const key of ["weight", "quantity", "price", "total"])
      if (typeof source[key] === "number" && Number.isFinite(source[key]))
        out[key] = source[key] as number;
    return out;
  });
}
export function publicCustomer(value: unknown) {
  return strings(value, [
    "name",
    "phone",
    "alternative",
    "area",
    "email",
    "division",
    "district",
    "upazila",
    "address",
    "hub",
    "notes",
  ]);
}
export function publicOrderHistory(value: unknown) {
  return Array.isArray(value)
    ? value.map((item) => strings(item, ["status", "at"]))
    : [];
}
export function publicAddresses(value: unknown): string[] {
  // Saved addresses use the legacy string-array contract. Project strings
  // without erasing unknown imported objects from their original storage.
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}
