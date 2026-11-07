import { NextResponse, type NextRequest } from "next/server";
import { contentSecurityPolicy, isHstsEnabled } from "./lib/security-policy";
export function proxy(request: NextRequest) {
  const nonce = Buffer.from(
    crypto.getRandomValues(new Uint8Array(24)),
  ).toString("base64");
  const approvedHttps = isHstsEnabled();
  const policy = contentSecurityPolicy(
    nonce,
    process.env.NODE_ENV === "development",
    approvedHttps,
  );
  const headers = new Headers(request.headers);
  headers.set("x-nonce", nonce);
  headers.set("Content-Security-Policy", policy);
  headers.set(
    "x-gram-locale",
    ["en", "admin"].includes(request.nextUrl.pathname.split("/")[1])
      ? "en"
      : "bn",
  );
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", policy);
  response.headers.set("Cache-Control", "private, no-store");
  if (approvedHttps)
    response.headers.set("Strict-Transport-Security", "max-age=31536000");
  return response;
}
export const config = {
  matcher: ["/((?!api(?:/|$)|_next/static|_next/image|fonts/).*)"],
};
