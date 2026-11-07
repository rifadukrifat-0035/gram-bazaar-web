import { randomUUID } from "node:crypto";

const groups = new Set([
  "auth",
  "admin",
  "account",
  "orders",
  "catalog",
  "media",
  "health",
  "ready",
]);
// Only these fields may reach optional application event logs. Never add URL,
// query, user/record ID, IP, body, headers, cookies, SQL or exception messages.
export function requestEvent(
  route: string,
  status: number,
  elapsedMs: number,
  requestId: string,
) {
  const first = route.split("/", 1)[0];
  return {
    event: "api_request",
    requestId: /^[a-f0-9-]{36}$/.test(requestId) ? requestId : randomUUID(),
    group: groups.has(first) ? first : "other",
    status:
      Number.isInteger(status) && status >= 100 && status <= 599 ? status : 500,
    durationMs: Number.isFinite(elapsedMs)
      ? Math.max(0, Math.min(3600000, Math.round(elapsedMs)))
      : 0,
  };
}
