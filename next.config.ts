import type { NextConfig } from "next";
import { contentSecurityPolicy, isHstsEnabled } from "./lib/security-policy";
import { PHASE_PRODUCTION_SERVER } from "next/constants";
import { validateStartupConfig } from "./lib/startup-config";

const config: NextConfig = {
  poweredByHeader: false,
  serverExternalPackages: ["@electric-sql/pglite", "pg", "sharp"],
  outputFileTracingIncludes: {
    // Readiness reads the migration directory at runtime to verify the ledger.
    "/api/\\[\\.\\.\\.path\\]": ["./migrations/*.sql"],
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          {
            key: "Content-Security-Policy",
            value: contentSecurityPolicy(null, false, isHstsEnabled()),
          },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Frame-Options", value: "DENY" },
          {
            key: "Permissions-Policy",
            value:
              "camera=(), microphone=(), geolocation=(), payment=(), usb=(), screen-wake-lock=(), accelerometer=(), gyroscope=(), magnetometer=()",
          },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
          { key: "X-Permitted-Cross-Domain-Policies", value: "none" },
          ...(isHstsEnabled()
            ? [
                {
                  key: "Strict-Transport-Security",
                  // Do not impose HTTPS on unverified subdomains or request preload
                  // until the merchant approves a final domain and subdomain inventory.
                  value: "max-age=31536000",
                },
              ]
            : []),
        ],
      },
    ];
  },
};

export default function nextConfig(phase: string): NextConfig {
  if (phase === PHASE_PRODUCTION_SERVER) validateStartupConfig();
  return config;
}
