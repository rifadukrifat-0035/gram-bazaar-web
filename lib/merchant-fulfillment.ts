import { isVerifiedIsolatedE2EEnv } from "./config";

export function requiresMerchantFulfillmentEvidence() {
  return process.env.NODE_ENV === "production" && !isVerifiedIsolatedE2EEnv();
}
