import { query } from "./db";
// Proposed review thresholds only. No deletion path, schedule or policy consent.
export async function retentionPreview() {
  const counts = (
    await query(`SELECT
    (SELECT count(*) FROM sessions WHERE expires_at<now())::text AS expired_sessions,
    (SELECT count(*) FROM rate_limits WHERE expires_at<now())::text AS expired_rate_limits,
    (SELECT count(*) FROM events WHERE created_at<now()-interval '90 days')::text AS analytics_older_than_90_days`)
  ).rows[0];
  return {
    executionEnabled: false,
    proposedAnalyticsDays: 90,
    counts,
    excluded: [
      "orders",
      "payments",
      "inventory",
      "audit",
      "media",
      "customer_records",
      "MFA_credentials",
    ],
    approvalRequired: true,
  };
}
