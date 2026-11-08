import type { CourierAdapter } from "./integrations";
export type CourierId = "manual" | "steadfast" | "pathao";
export * from "./courier-adapter";
export * from "./courier-dispatch";
export type CourierCapabilities = {
  manualBooking: boolean;
  authenticatedBooking: boolean;
  statusPolling: boolean;
  trackingReference: boolean;
  webhooks: boolean;
  cancellation: boolean;
  automaticCodReconciliation: boolean;
};
/** Application capabilities only; not an assertion about unverified provider APIs. */
export const courierCapabilities: Record<CourierId, CourierCapabilities> =
  Object.fromEntries(
    ["manual", "steadfast", "pathao"].map((id) => [
      id,
      {
        manualBooking: true,
        authenticatedBooking: false,
        statusPolling: false,
        trackingReference: true,
        webhooks: false,
        cancellation: false,
        automaticCodReconciliation: false,
      },
    ]),
  ) as Record<CourierId, CourierCapabilities>;
export function courierAdapter(provider: CourierId): CourierAdapter {
  return {
    async book() {
      throw new Error(
        `${provider} automated booking is disabled. Verified documentation, merchant approval and activation are required.`,
      );
    },
    async track() {
      throw new Error(
        `${provider} live status is disabled. Use recorded manual shipment information.`,
      );
    },
  };
}
