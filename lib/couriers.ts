import type { CourierAdapter } from "./integrations";
import type { CourierId } from "./courier-capabilities";
export {
  courierCapabilities,
  type CourierCapabilities,
  type CourierId,
} from "./courier-capabilities";
export * from "./courier-adapter";
export * from "./courier-dispatch";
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
