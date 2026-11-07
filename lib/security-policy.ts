export function contentSecurityPolicy(
  nonce: string | null,
  development = false,
  approvedHttps = false,
) {
  if (nonce !== null && !/^[A-Za-z0-9+/=_-]{16,}$/.test(nonce))
    throw new Error("Invalid CSP nonce");
  return [
    "default-src 'self'",
    nonce === null
      ? "script-src 'none'"
      : `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${development ? " 'unsafe-eval'" : ""}`,
    nonce === null ? "style-src 'self'" : `style-src 'self' 'nonce-${nonce}'`,
    "style-src-attr 'unsafe-inline'",
    "img-src 'self' https: data: blob:",
    "font-src 'self'",
    `connect-src 'self'${development ? " ws: wss:" : ""}`,
    "media-src 'self' data: blob:",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "block-all-mixed-content",
    ...(approvedHttps ? ["upgrade-insecure-requests"] : []),
  ].join("; ");
}

// Do not send HSTS for unknown domains, HTTP previews or marker-owned E2E.
export function isHstsEnabled(
  env: Record<string, string | undefined> = process.env,
) {
  if (
    env.NODE_ENV !== "production" ||
    env.E2E_ISOLATED === "true" ||
    !env.SITE_URL
  )
    return false;
  try {
    const url = new URL(env.SITE_URL);
    return (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      url.pathname === "/" &&
      !url.search &&
      !url.hash &&
      !/(^localhost$|^127\.|^0\.|^\[::1\]$|(^|\.)example($|\.)|\.(invalid|test)$)/i.test(
        url.hostname,
      )
    );
  } catch {
    return false;
  }
}
