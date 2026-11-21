// Deliberately finite anonymous analytics dimensions. Never persist a visitor's
// full URL, dynamic route identifier, referrer hostname, query or fragment.
export type AnalyticsPathGroup =
  | "/" | "/products" | "/products/detail" | "/cart" | "/checkout"
  | "/account" | "/orders" | "/tracking" | "/other";
export type AnalyticsSourceGroup = "direct" | "internal" | "search" | "social" | "referral";

export function analyticsPathGroup(value: string): AnalyticsPathGroup {
  // No URL decoding: encoded segments and unexpected paths fall back to /other.
  if (!value.startsWith("/") || /[?#\\\u0000-\u001f]/.test(value))
    return "/other";
  const segments = value.replace(/\/$/, "").split("/").slice(1);
  if (segments[0] === "bn" || segments[0] === "en") segments.shift();
  if (!segments.length || (segments.length === 1 && segments[0] === ""))
    return "/";
  const [first, ...rest] = segments;
  if (!first || rest.some((segment) => !segment || segment.length > 120))
    return "/other";
  switch (first) {
    case "products":
      return rest.length ? "/products/detail" : "/products";
    case "cart":
      return rest.length ? "/other" : "/cart";
    case "checkout":
      return rest.length ? "/other" : "/checkout";
    case "account":
    case "login":
    case "register":
      return "/account";
    case "orders":
      return "/orders";
    case "track":
    case "tracking":
      return "/tracking";
    default:
      return "/other";
  }
}

export function analyticsSourceGroup(value: string): AnalyticsSourceGroup {
  const source = value.trim().toLowerCase();
  if (source === "direct" || source === "internal" || source === "search" || source === "social" || source === "referral") return source;
  // Accept only bare hostname shapes from the browser, never arbitrary URLs.
  if (!/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(source)) return "referral";
  const domain = (candidate: string) =>
    source === candidate || source.endsWith("." + candidate);
  if (
    domain("google.com") || /^google\.[a-z.]+$/.test(source) ||
    domain("bing.com") || domain("duckduckgo.com") ||
    domain("yahoo.com") || domain("baidu.com")
  ) return "search";
  if (
    domain("facebook.com") || domain("fb.com") ||
    domain("instagram.com") || domain("whatsapp.com") ||
    domain("youtube.com") || domain("tiktok.com") ||
    domain("linkedin.com") || domain("x.com") || domain("twitter.com") ||
    domain("t.co")
  ) return "social";
  return "referral";
}
