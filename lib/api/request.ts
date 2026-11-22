import { CourierVisibilityError } from "@/lib/courier-safety";
import { OrderReviewConflictError, OrderReviewError } from "@/lib/order-review";
import { ShipmentConflictError } from "@/lib/shipments";
import { ShippingConflictError } from "@/lib/shipping-rules";
import { CartConflictError } from "@/lib/cart";
import { ContentConflictError } from "@/lib/content-images";
import {
  CourierBookingConflictError,
  CourierDispatchError,
} from "@/lib/courier-dispatch";
import { CourierProviderError } from "@/lib/courier-adapter";
import {
  isAllowedMutationOrigin as configIsAllowedOrigin,
  ConfigurationError,
} from "@/lib/config";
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

export class SafeDomainError extends ApiError {
  constructor(message: string, status = 400) {
    super(message, status, true, "SAFE_DOMAIN_ERROR");
    this.name = "SafeDomainError";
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
      "Referrer-Policy": "no-referrer",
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
    if (!/^\d+$/.test(headerLength)) throw new BadRequestError("Invalid Content-Length");
    if (declared > maxBytes) {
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
    } finally {
      reader.releaseLock();
    }

    if (chunks.length === 0) return "";
    try {
      return new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks, totalBytes));
    } catch { throw new BadRequestError("Invalid UTF-8 body"); }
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
  if (!["GET", "POST"].includes(req.method))
    throw new ApiError("Method not allowed", 405);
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
    if (contentType?.split(";", 1)[0]?.trim().toLowerCase() !== "application/json") {
      throw new UnsupportedMediaTypeError("Invalid content type");
    }
  }

  let body: any = {};
  if (mut) {
    const raw = await readStreamedBody(req, maxBody);
    try { body = JSON.parse(raw); }
    catch { throw new BadRequestError("Invalid JSON body"); }
    if (body === null || typeof body !== "object" || Array.isArray(body))
      throw new BadRequestError("JSON body must be an object");
  }

  return { path, route, mut, body, url };
}

export const KNOWN_SAFE_CLIENT_MESSAGES = new Set([
  // Auth
  "Forbidden",
  "Too many requests",
  "Invalid email or password",
  "Unable to register with these details",
  // Cart
  "Order not found",
  "A bag can contain at most 30 packages",
  // Orders & Checkout
  "Submission key already used",
  "Unsupported pickup hub",
  "Insufficient stock or product unavailable",
  "Invalid weight",
  "Order exceeds supported money limits",
  "Price changed; refresh the order summary",
  "Invalid order transition",
  "Submit an explicit approval or rejection review action",
  "Invalid payment transition",
  "Submit one order action at a time",
  "Unsupported price precision",
  // Shipping & Delivery
  "Delivery method unavailable",
  "Delivery rates are awaiting merchant approval",
  "A product is missing a verified shipping weight",
  "Invalid shipping weight",
  "Destination is not supported by the configured delivery zones",
  "Package exceeds the delivery zone weight limit",
  "Delivery quote exceeds supported money limits",
  "A product does not support this delivery method",
  "A product does not support this destination",
  "A product exceeds its delivery weight limit",
  // Shipments & Couriers
  "Courier is incompatible with an ordered product",
  "Record the matching order transition before the shipment status",
  "Dispatch time cannot be in the future",
  "Courier tracking provider is not configured.",
  "Online payments are disabled. COD is available.",
  // Inventory
  "Product not found",
  "Adjustment key already used",
  "Returned stock requires an order reference",
  "The order must be returned before quarantining received stock",
  "Returned quantity exceeds the order snapshot",
  "Adjustment would consume reserved stock or exceed the inventory balance",
  "Stock cannot be below reserved quantity",
  "Explain the stock change with a reason of at least eight characters",
  // Gallery & Media
  "Request too large",
  "Maximum upload size is 2 MB",
  "Upload PNG, JPEG or WebP only",
  "Invalid media cursor",
  "Invalid page cursor or changed filters",
  "Gallery must not repeat the primary image",
  "Changed image fields require a valid public path or HTTPS URL",
  "At most 6 gallery images are supported",
  "Duplicate image in gallery",
  "Bengali caption must be at most 120 characters",
  "English caption must be at most 120 characters",
  "Image must be a valid public path or HTTPS URL",
  // Reporting & Notifications
  "Start date must be on or before end date",
  "Report exceeds supported exact numeric range",
  "Export exceeds 1000 orders; narrow the date or status filters",
  "External notification delivery is disabled; nothing was queued.",
  // Request & Input Validation
  "Invalid content type",
  "Invalid JSON body",
  "Not found",
]);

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
    e instanceof OrderReviewConflictError ||
    e instanceof ContentConflictError ||
    e instanceof CartConflictError ||
    e instanceof ShippingConflictError ||
    e instanceof ShipmentConflictError ||
    e instanceof CourierBookingConflictError
  ) {
    return json({ error: msg }, 409);
  }

  if (
    e instanceof OrderReviewError ||
    e instanceof CourierDispatchError ||
    e instanceof CourierProviderError
  )
    return json({ error: msg }, 400);

  if(e instanceof CourierVisibilityError)return json({error:msg},503);

  // Explicit ApiError instances
  if (e instanceof ApiError) {
    const response = json({ error: e.isSafe ? e.message : "Internal server error" }, e.status);
    if (e.status === 405) response.headers.set("Allow", "GET, POST");
    return response;
  }

  // Zod validation errors (HTTP 400)
  if (e instanceof z.ZodError) {
    return json({ error: "Invalid fields / তথ্য সঠিকভাবে পূরণ করুন" }, 400);
  }

  // Configuration errors (HTTP 500 without leaking details)
  if (e instanceof ConfigurationError) {
    return json({ error: "Server configuration or data conflict" }, 500);
  }

  // Database unique conflicts (HTTP 409)
  if (isDatabaseConflict(msg, e?.code)) {
    return json({ error: "Server configuration or data conflict" }, 409);
  }

  // Database internal / syntax / connection errors: do NOT leak schema or query details (HTTP 500)
  if (isInternalDatabaseError(msg, e)) {
    return json({ error: "Server configuration or data conflict" }, 500);
  }

  // Unhandled runtime exceptions (TypeError, etc.): sanitize completely (HTTP 500)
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
  if (msg === "Invalid verification code") {
    return json({ error: "Invalid verification code" }, 401);
  }
  if (msg === "Order not found" || msg === "Product not found" || msg === "Not found") {
    return json({ error: msg }, 404);
  }

  // Explicit domain/business validation errors from the safe allowlist (HTTP 400)
  if (KNOWN_SAFE_CLIENT_MESSAGES.has(msg)) {
    return json({ error: msg }, 400);
  }

  // All other unrecognized exceptions: FAIL CLOSED with sanitized 500. NEVER leak msg.
  return json(
    { error: "Internal server error / সার্ভারে অভ্যন্তরীণ ত্রুটি হয়েছে" },
    500,
  );
}
