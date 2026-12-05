import { money } from "../../shared/format";
export const notificationKinds = [
  "received",
  "confirmed",
  "cancelled",
  "packing_completed",
  "dispatched",
  "delivered",
  "delivery_failed",
  "return_recorded",
  "shipment_updated",
  "low_stock",
  "aging_review",
] as const;
export type NotificationKind = (typeof notificationKinds)[number];
export const notificationStatuses = [
  "recorded",
  "disabled",
  "pending",
  "processing",
  "retry",
  "confirmed",
  "failed",
  "unknown",
] as const;
export function notificationLabel(kind: string, lang: "bn" | "en" = "en") {
  const labels: Record<string, [string, string]> = {
    received: ["অর্ডার গ্রহণ", "Order received"],
    confirmed: ["অর্ডার নিশ্চিত", "Order confirmed"],
    cancelled: ["অর্ডার বাতিল", "Order cancelled"],
    packing_completed: ["প্যাকিং সম্পন্ন", "Packing completed"],
    dispatched: ["পাঠানো হয়েছে", "Dispatched"],
    delivered: ["পৌঁছেছে", "Delivery recorded"],
    delivery_failed: ["ডেলিভারি ব্যর্থ", "Delivery failed"],
    return_recorded: ["ফেরত নথিভুক্ত", "Return recorded"],
    shipment_updated: ["চালানের তথ্য বদলেছে", "Manual shipment updated"],
    low_stock: ["স্টক কম", "Low-stock review"],
    aging_review: ["অর্ডার পর্যালোচনা প্রয়োজন", "Awaiting-order review"],
  };
  return labels[kind]?.[lang === "bn" ? 0 : 1] ?? kind;
}
export function renderNotification(
  kind: NotificationKind,
  locale: "bn" | "en",
  data: { id?: string; total?: number; productId?: string },
) {
  const title = notificationLabel(kind, locale);
  if (kind === "low_stock")
    return locale === "bn"
      ? `${title}: ${data.productId ?? ""}। স্টক যাচাই করুন।`
      : `${title}: ${data.productId ?? ""}. Review the recorded inventory.`;
  const amount = data.total === undefined ? "" : ` · ${money(data.total)}`;
  return locale === "bn"
    ? `${title}। অর্ডার ${data.id ?? ""}${amount}। এটি সংরক্ষিত অর্ডারের তথ্য; ডেলিভারির সময়ের প্রতিশ্রুতি নয়।`
    : `${title}. Order ${data.id ?? ""}${amount}. This is recorded order information, without a delivery-time promise.`;
}
