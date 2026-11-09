export type CourierId = "manual" | "steadfast" | "pathao";

export type CourierCapabilities = {
  manualBooking: boolean;
  authenticatedBooking: boolean;
  statusPolling: boolean;
  trackingReference: boolean;
  webhooks: boolean;
  cancellation: boolean;
  automaticCodReconciliation: boolean;
};

/** UI capabilities only; live provider activation remains disabled by policy. */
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
