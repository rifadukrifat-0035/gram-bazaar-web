import { ShipmentConflictError } from "@/lib/shipments";
import { ShippingConflictError } from "@/lib/shipping-rules";
import { CartConflictError } from "@/lib/cart";
import { ContentConflictError } from "@/lib/content-images";
import { isAllowedMutationOrigin as configIsAllowedOrigin } from "@/lib/config";
import { NextResponse } from "next/server";
import { z } from "@/lib/zod-config";

export type ApiRequest = {
  path: string[];
  route: string;
  mut: boolean;
  body: any;
  url: URL;
};

export class ApiError extends Error {
  readonly status: number;
  readonly isSafe: boolean;
  readonly code?: string;

  constructor(message: string, status = 400, isSafe = true, code?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.isSafe = isSafe;
    this.code = code;
  }
}

export class PayloadTooLargeError extends ApiError {
  constructor(message = "Request too large") {
    super(message, 413, true, "PAYLOAD_TOO_LARGE");
    this.name = "PayloadTooLargeError";
  }
}

export class BadRequestError extends ApiError {
  constructor(message = "Bad request") {
    super(message, 400, true, "BAD_REQUEST");
    this.name = "BadRequestError";
  }
}

export class ForbiddenError extends ApiError {
  constructor(message = "Forbidden") {
    super(message, 403, true, "FORBIDDEN");
    this.name = "ForbiddenError";
  }
}

export class NotFoundError extends ApiError {
  constructor(message = "Not found") {
    super(message, 404, true, "NOT_FOUND");
    this.name = "NotFoundError";
  }
}

export class UnsupportedMediaTypeError extends ApiError {
  constructor(message = "Invalid content type") {
    super(message, 415, true, "UNSUPPORTED_MEDIA_TYPE");
    this.name = "UnsupportedMediaTypeError";
  }
}

export const json = (data: any, status = 200) =>
  NextResponse.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "same-origin",
      "X-Frame-Options": "DENY",
    },
  });

export function isAllowedMutationOrigin(
  origin: string,
  requestOrigin: string,
): boolean {
  return configIsAllowedOrigin(origin, requestOrigin, process.env);
}

/**
 * Streamed request body reader with strict chunk-by-chunk byte threshold accounting.
 * Aborts and cancels the stream immediately if total bytes exceed maxBytes, preventing
 * unbounded memory buffering and streaming denial of service.
 */
export async function readStreamedBody(
  req: Request,
  maxBytes: number,
): Promise<string> {
  if (!req.body) {
    return "";
  }

  // Pre-check Content-Length header if present
  const headerLength = req.headers.get("content-length");
  if (headerLength) {
    const declared = Number(headerLength);
    if (!Number.isNaN(declared) && declared > maxBytes) {
      throw new PayloadTooLargeError("Request too large");
    }
  }

  if (typeof req.body.getReader === "function") {
    const reader = req.body.getReader();
    const chunks: Uint8Array[] = [];
    let totalBytes = 0;

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          totalBytes += value.byteLength;
          if (totalBytes > maxBytes) {
            try {
              await reader.cancel("Payload too large");
            } catch {
              // Ignore reader cancellation failures
            }
            throw new PayloadTooLargeError("Request too large");
          }
          chunks.push(value);
        }
      }
    } catch (err) {
      if (err instanceof PayloadTooLargeError) throw err;
      throw err;
    }

    if (chunks.length === 0) return "";
    return Buffer.concat(chunks, totalBytes).toString("utf8");
  }

  // Fallback for mocked Request objects without standard ReadableStream reader
  const raw = await req.text();
  if (Buffer.byteLength(raw, "utf8") > maxBytes) {
    throw new PayloadTooLargeError("Request too large");
  }
  return raw;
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
    if (!origin || !isAllowedMutationOrigin(origin, url.origin)) {
      throw new ForbiddenError("Forbidden");
    }
    const contentType = req.headers.get("content-type");
    if (!contentType?.includes("application/json")) {
      throw new BadRequestError("Invalid content type");
    }
  }

  let body: any = {};
  if (mut) {
    const raw = await readStreamedBody(req, maxBody);
    if (raw.trim().length > 0) {
      try {
        body = JSON.parse(raw);
      } catch {
        throw new BadRequestError("Invalid JSON body");
      }
    }
  }

  return { path, route, mut, body, url };
}

function isDatabaseConflict(msg: string, code?: string): boolean {
  return code === "23505" || /duplicate key|conflict|violates unique constraint/i.test(msg);
}

function isInternalDatabaseError(msg: string, e?: any): boolean {
  if (e?.severity || (typeof e?.code === "string" && e.code.length === 5)) {
    return true;
  }
  return /relation |connect |ENOENT|syntax error|column |violates foreign key|violates not-null|deadlock detected/i.test(
    msg,
  );
}

function isRuntimeError(e: any): boolean {
  return (
    e instanceof TypeError ||
    e instanceof ReferenceError ||
    e instanceof RangeError ||
    e instanceof URIError ||
    e instanceof EvalError
  );
}

export function errorResponse(error: unknown) {
  const e = error as any;
  const msg = typeof e?.message === "string" ? e.message : "Request failed";

  // Conflict errors (HTTP 409)
  if (
    e instanceof ContentConflictError ||
    e instanceof CartConflictError ||
    e instanceof ShippingConflictError ||
    e instanceof ShipmentConflictError
  ) {
    return json({ error: msg }, 409);
  }

  // Explicit ApiError instances
  if (e instanceof ApiError) {
    return json({ error: e.isSafe ? e.message : "Internal server error" }, e.status);
  }

  // Zod validation errors (HTTP 400)
  if (e instanceof z.ZodError) {
    return json({ error: "Invalid fields / তথ্য সঠিকভাবে পূরণ করুন" }, 400);
  }

  // Database unique conflicts
  if (isDatabaseConflict(msg, e?.code)) {
    return json({ error: "Server configuration or data conflict" }, 409);
  }

  // Database internal / syntax / connection errors: do NOT leak schema or query details
  if (isInternalDatabaseError(msg, e)) {
    return json(
      { error: "Server configuration or data conflict" },
      500,
    );
  }

  // Unhandled runtime exceptions (TypeError, etc.): sanitize completely
  if (isRuntimeError(e)) {
    return json(
      { error: "Internal server error / সার্ভারে অভ্যন্তরীণ ত্রুটি হয়েছে" },
      500,
    );
  }

  // Known status codes from standard domain exceptions
  if (msg === "Forbidden") {
    return json({ error: "Forbidden" }, 403);
  }
  if (msg === "Too many requests") {
    return json({ error: "Too many requests" }, 429);
  }
  if (msg === "Request too large") {
    return json({ error: "Request too large" }, 413);
  }
  if (msg === "Invalid email or password") {
    return json({ error: "Invalid email or password" }, 401);
  }
  if (msg === "Order not found" || msg === "Product not found" || msg === "Not found") {
    return json({ error: msg }, 404);
  }

  // Explicit domain/business validation errors thrown by application code
  return json({ error: msg }, 400);
}
