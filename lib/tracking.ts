// Customer-safe event vocabulary. No persisted free text is rendered as a label.
export const trackingLabels = {
  received: ["Order received", "অর্ডার পাওয়া গেছে"],
  pending: ["Awaiting verification", "যাচাইয়ের অপেক্ষায়"],
  hold: ["Verification on hold", "যাচাই স্থগিত"],
  approved: ["Admin approved", "অ্যাডমিন অনুমোদিত"],
  confirmed: ["Order confirmed", "অর্ডার নিশ্চিত"],
  packing: ["Preparing products", "পণ্য প্রস্তুত হচ্ছে"],
  ready: ["Ready for dispatch", "পাঠানোর জন্য প্রস্তুত"],
  booking_requested: [
    "Courier booking requested",
    "কুরিয়ার বুকিং অনুরোধ করা হয়েছে",
  ],
  processing: ["Booking being checked", "বুকিং যাচাই চলছে"],
  confirmed_booking: ["Booking confirmed", "বুকিং নিশ্চিত"],
  manually_recorded: ["Booking manually recorded", "বুকিং হাতে নথিভুক্ত"],
  outcome_unknown: ["Booking outcome unknown", "বুকিংয়ের ফল জানা যায়নি"],
  reconciliation_required: [
    "Booking reconciliation required",
    "বুকিংয়ের তথ্য মিলিয়ে দেখা প্রয়োজন",
  ],
  known_rejected: ["Booking not accepted", "বুকিং গ্রহণ করা হয়নি"],
  cancel_requested: [
    "Booking cancellation under review",
    "বুকিং বাতিল যাচাই চলছে",
  ],
  cancel_unknown: [
    "Booking cancellation outcome unknown",
    "বুকিং বাতিলের ফল জানা যায়নি",
  ],
  cancel_failed: [
    "Booking cancellation requires review",
    "বুকিং বাতিলের তথ্য যাচাই প্রয়োজন",
  ],
  cancel_confirmed: ["Booking cancellation recorded", "বুকিং বাতিল নথিভুক্ত"],
  shipped: ["Handed to courier", "কুরিয়ারে দেওয়া হয়েছে"],
  in_transit: ["In transit", "পথে আছে"],
  out_for_delivery: ["Out for delivery", "ডেলিভারির জন্য বের হয়েছে"],
  delivered: ["Delivered", "পৌঁছেছে"],
  rejected: ["Order rejected", "অর্ডার প্রত্যাখ্যাত"],
  cancelled: ["Order cancelled", "অর্ডার বাতিল"],
  failed: ["Delivery failed", "ডেলিভারি ব্যর্থ"],
  returned: ["Returned", "ফেরত এসেছে"],
  refunded: ["Refund recorded", "অর্থ ফেরত নথিভুক্ত"],
  recorded: ["Shipment manually recorded", "চালান হাতে নথিভুক্ত"],
} as const;
export type TrackingStage = keyof typeof trackingLabels;
export type TrackingEvent = {
  stage: TrackingStage;
  at: string;
  source: "internal" | "manual";
};
export type Tracking = {
  events: TrackingEvent[];
  updatedAt: string | null;
  live: false;
};
export function trackingLabel(stage: TrackingStage, lang: string) {
  return trackingLabels[stage]?.[lang === "bn" ? 1 : 0] ?? "";
}
const object = (v: unknown): Record<string, any> =>
  v && typeof v === "object" && !Array.isArray(v) ? v : {};
const list = (v: unknown): any[] => (Array.isArray(v) ? v : []);
const orderStages: Record<string, TrackingStage> = {
  awaiting: "received",
  confirmed: "confirmed",
  packing: "packing",
  ready: "ready",
  shipped: "shipped",
  delivered: "delivered",
  failed: "failed",
  returned: "returned",
  refunded: "refunded",
  cancelled: "cancelled",
};
const reviewStages: Record<string, TrackingStage> = {
  pending: "pending",
  hold: "hold",
  approved: "approved",
  rejected: "rejected",
};
const bookingStages: Record<string, TrackingStage> = Object.fromEntries(
  [
    "booking_requested",
    "processing",
    "manually_recorded",
    "outcome_unknown",
    "reconciliation_required",
    "known_rejected",
    "cancel_requested",
    "cancel_unknown",
    "cancel_failed",
    "cancel_confirmed",
  ].map((s) => [s, s as TrackingStage]),
);
bookingStages.confirmed = "confirmed_booking";
// Only recorded, allowlisted events. No guessed transitions, GPS, ETA, actor,
// reference, private reason, recipient, provider response or audit metadata.
export function publicTracking(raw: unknown): Tracking {
  const o = object(raw),
    events: TrackingEvent[] = [];
  const add = (
    stage: TrackingStage | undefined,
    at: unknown,
    source: TrackingEvent["source"],
  ) => {
    if (
      typeof stage !== "string" ||
      !Object.hasOwn(trackingLabels, stage) ||
      !(typeof at === "string" || at instanceof Date)
    )
      return;
    const time = new Date(at).getTime();
    if (!Number.isFinite(time) || time > Date.now() + 60000) return;
    events.push({ stage, at: new Date(time).toISOString(), source });
  };
  const history = list(o.history);
  for (const h of history)
    add(orderStages[object(h).status], object(h).at, "internal");
  if (!events.some((e) => e.stage === "received"))
    add("received", o.created_at, "internal");
  // The current review banner may say pending, but the original verification
  // timestamp is not recorded on legacy orders. Never backdate that state.
  const reviews = list(o.review_history);
  for (const h of reviews)
    add(reviewStages[object(h).status], object(h).at, "internal");
  for (const b of list(o.tracking_bookings)) {
    const row = object(b),
      hs = list(row.history);
    for (const h of hs)
      add(
        bookingStages[object(h).state],
        object(h).at,
        row.mode === "manual" ? "manual" : "internal",
      );
    // A durable current-state timestamp is evidence even for legacy empty history.
    if (!hs.length)
      add(
        bookingStages[row.booking_state],
        row.updated_at,
        row.mode === "manual" ? "manual" : "internal",
      );
  }
  for (const h of list(o.tracking_shipments)) {
    const row = object(h);
    add(
      (
        {
          recorded: "recorded",
          dispatched: "shipped",
          delivered: "delivered",
          failed: "failed",
          returned: "returned",
        } as Record<string, TrackingStage>
      )[row.status],
      row.at,
      "manual",
    );
  }
  const seen = new Set<string>();
  const ordered = events
    .sort((a, b) => a.at.localeCompare(b.at))
    .filter((e) => {
      const key = `${e.at}:${e.stage}:${e.source}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  return {
    events: ordered,
    updatedAt: ordered.at(-1)?.at ?? null,
    live: false,
  };
}
