import { ShipmentConflictError } from "@/lib/shipments";
import { ShippingConflictError } from "@/lib/shipping-rules";
import { CartConflictError } from "@/lib/cart";
import { ContentConflictError } from "@/lib/content-images";
import { NextResponse } from "next/server";
import { z } from "zod";

export type ApiRequest = {
  path: string[];
  route: string;
  mut: boolean;
  body: any;
  url: URL;
};

export const json = (data: any, status = 200) =>
  NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });

function configuredOrigins(): Set<string> {
  return new Set(
    [process.env.SITE_URL, process.env.ALLOWED_ORIGINS]
      .filter(Boolean)
      .flatMap((value) => value!.split(","))
      .map((value) => value.trim().replace(/\/$/, ""))
      .filter(Boolean),
  );
}

function isLocalOrigin(origin: string): boolean {
  try {
    const url = new URL(origin);
    return (
      url.protocol === "http:" &&
      ["localhost", "127.0.0.1", "0.0.0.0", "[::1]"].includes(url.hostname)
    );
  } catch {
    return false;
  }
}

export function isAllowedMutationOrigin(origin: string, requestOrigin: string) {
  const allowed = configuredOrigins();
  return (
    allowed.has(origin) ||
    (process.env.NODE_ENV !== "production" &&
      isLocalOrigin(origin) &&
      isLocalOrigin(requestOrigin))
  );
}

export async function parseApiRequest(
  req: Request,
  params: Promise<{ path: string[] }>,
): Promise<ApiRequest> {
  const path = (await params).path;
  const route = path.join("/");
  const url = new URL(req.url);
  const mut = req.method !== "GET";
  const maxBody = route === "admin/media" ? 3000000 : 100000;

  if (mut) {
    const origin = req.headers.get("origin");
    if (!origin || !isAllowedMutationOrigin(origin, url.origin))
      throw new Error("Forbidden");
    if (!req.headers.get("content-type")?.includes("application/json"))
      throw new Error("Invalid content type");
    if (Number(req.headers.get("content-length") || 0) > maxBody)
      throw new Error("Request too large");
  }

  let body: any = {};
  if (mut) {
    const raw = await req.text();
    if (raw.length > maxBody) throw new Error("Request too large");
    body = JSON.parse(raw);
  }
  return { path, route, mut, body, url };
}

export function errorResponse(error: unknown) {
  const e = error as any;
  const msg = e?.message || "Request failed";
  const status =
    e instanceof ContentConflictError ||
    e instanceof CartConflictError ||
    e instanceof ShippingConflictError ||
    e instanceof ShipmentConflictError
      ? 409
      : msg === "Forbidden"
        ? 403
        : msg === "Too many requests"
          ? 429
          : e instanceof z.ZodError
            ? 400
            : 400;
  return json(
    {
      error:
        e instanceof z.ZodError
          ? "Invalid fields / তথ্য সঠিকভাবে পূরণ করুন"
          : /duplicate key|relation |connect |ENOENT|syntax error/i.test(msg)
            ? "Server configuration or data conflict"
            : msg,
    },
    status,
  );
}
