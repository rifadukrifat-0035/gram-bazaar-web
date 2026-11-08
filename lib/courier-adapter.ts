import { z } from "./zod-config";

export type CourierId = "manual" | "steadfast" | "pathao";

export type CourierBookingState =
  | "not_booked"
  | "booking_requested"
  | "processing"
  | "confirmed"
  | "known_rejected"
  | "outcome_unknown"
  | "reconciliation_required"
  | "manually_recorded"
  | "cancel_requested"
  | "cancel_confirmed"
  | "cancel_failed"
  | "cancel_unknown";

export type CourierErrorType =
  | "VALIDATION_ERROR"
  | "DUPLICATE_INVOICE"
  | "AUTHENTICATION_ERROR"
  | "NETWORK_TIMEOUT"
  | "NETWORK_ERROR"
  | "PROVIDER_ERROR"
  | "INTEGRATION_DISABLED"
  | "UNKNOWN";

export class CourierProviderError extends Error {
  constructor(
    message: string,
    public readonly errorType: CourierErrorType,
    public readonly statusCode?: number,
    public readonly rawError?: unknown,
  ) {
    super(message);
    this.name = "CourierProviderError";
  }
}

export interface CourierBookingRequest {
  orderId: string;
  invoice: string;
  recipient: {
    name: string;
    phone: string;
    address: string;
    district: string;
    division: string;
  };
  weightGrams: number;
  codAmount: number; // in BDT
  deliveryType: "home" | "hub";
  note?: string;
  idempotencyKey: string;
}

export interface CourierBookingResult {
  success: boolean;
  consignmentId?: string;
  trackingCode?: string;
  courierReference?: string;
  status: string;
  rawResponse?: Record<string, unknown>;
}

export interface CourierStatusResult {
  found: boolean;
  consignmentId?: string;
  trackingCode?: string;
  deliveryStatus?: string;
  rawResponse?: Record<string, unknown>;
}

export interface CourierCancelResult {
  cancelled: boolean;
  message?: string;
}

export interface ICourierAdapter {
  book(request: CourierBookingRequest, timeoutMs?: number): Promise<CourierBookingResult>;
  checkStatus(invoice: string, consignmentId?: string, timeoutMs?: number): Promise<CourierStatusResult>;
  cancel?(consignmentId: string, timeoutMs?: number): Promise<CourierCancelResult>;
}

/** Redacts sensitive customer data and credentials before logging */
export function redactCourierPayload(data: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(data)) {
    if (/key|secret|token|password|auth/i.test(key)) {
      result[key] = "[REDACTED_CREDENTIAL]";
    } else if (/phone|mobile/i.test(key) && typeof value === "string") {
      result[key] = value.length >= 7 ? value.slice(0, 3) + "****" + value.slice(-4) : "****";
    } else if (/address/i.test(key) && typeof value === "string") {
      result[key] = "[REDACTED_ADDRESS]";
    } else if (typeof value === "object" && value !== null && !Array.isArray(value)) {
      result[key] = redactCourierPayload(value as Record<string, unknown>);
    } else {
      result[key] = value;
    }
  }
  return result;
}

// Validation schemas for Steadfast responses
const steadfastCreateOrderResponseSchema = z.object({
  status: z.number(),
  message: z.string().optional(),
  consignment: z
    .object({
      consignment_id: z.union([z.number(), z.string()]),
      invoice: z.string(),
      tracking_code: z.string(),
      status: z.string().optional(),
    })
    .optional(),
  errors: z.record(z.string(), z.array(z.string())).optional(),
});

const steadfastStatusResponseSchema = z.object({
  status: z.number(),
  delivery_status: z.string().optional(),
});

/**
 * Steadfast Courier Bangladesh Adapter
 * Respects official v1 contract: POST /create_order, GET /status_by_invoice/{invoice}
 * Guarded by COURIER_AUTOMATION_ENABLED environment variable.
 */
export class SteadfastCourierAdapter implements ICourierAdapter {
  private readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly secretKey: string;
  private readonly enabled: boolean;

  constructor(options?: {
    baseUrl?: string;
    apiKey?: string;
    secretKey?: string;
    enabled?: boolean;
  }) {
    this.baseUrl = options?.baseUrl ?? process.env.STEADFAST_BASE_URL ?? "https://portal.packzy.com/api/v1";
    this.apiKey = options?.apiKey ?? process.env.STEADFAST_API_KEY ?? "";
    this.secretKey = options?.secretKey ?? process.env.STEADFAST_SECRET_KEY ?? "";
    this.enabled = options?.enabled ?? (process.env.COURIER_AUTOMATION_ENABLED === "true" && process.env.STEADFAST_ENABLED === "true");
  }

  async book(request: CourierBookingRequest, timeoutMs = 10000): Promise<CourierBookingResult> {
    if (!this.enabled) {
      throw new CourierProviderError(
        "Steadfast automated booking is disabled. Production integrations require merchant authorization and explicit activation gate.",
        "INTEGRATION_DISABLED",
      );
    }

    if (!this.apiKey || !this.secretKey) {
      throw new CourierProviderError(
        "Steadfast credentials missing from server environment",
        "AUTHENTICATION_ERROR",
      );
    }

    const payload = {
      invoice: request.invoice,
      recipient_name: request.recipient.name.slice(0, 100),
      recipient_phone: request.recipient.phone,
      recipient_address: request.recipient.address.slice(0, 250),
      cod_amount: request.codAmount,
      note: request.note ? request.note.slice(0, 500) : undefined,
      delivery_type: request.deliveryType === "hub" ? 1 : 0,
    };

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    let res: Response;
    try {
      res = await fetch(`${this.baseUrl}/create_order`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          "Api-Key": this.apiKey,
          "Secret-Key": this.secretKey,
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
    } catch (err: any) {
      if (err.name === "AbortError" || controller.signal.aborted) {
        throw new CourierProviderError(
          `Steadfast request timed out after ${timeoutMs}ms`,
          "NETWORK_TIMEOUT",
          undefined,
          err,
        );
      }
      throw new CourierProviderError(
        `Steadfast network error: ${err.message}`,
        "NETWORK_ERROR",
        undefined,
        err,
      );
    } finally {
      clearTimeout(timer);
    }

    let data: any;
    try {
      data = await res.json();
    } catch (err) {
      throw new CourierProviderError(
        `Failed to parse Steadfast response (HTTP ${res.status})`,
        res.status >= 500 ? "PROVIDER_ERROR" : "UNKNOWN",
        res.status,
      );
    }

    if (res.status === 422) {
      const errorMsg = data?.errors?.invoice?.[0] || JSON.stringify(data?.errors || data?.message || "Validation failed");
      const isDuplicate = /invoice.*already.*taken/i.test(errorMsg);
      throw new CourierProviderError(
        `Steadfast rejected: ${errorMsg}`,
        isDuplicate ? "DUPLICATE_INVOICE" : "VALIDATION_ERROR",
        res.status,
        data,
      );
    }

    if (res.status === 401 || res.status === 403) {
      throw new CourierProviderError(
        "Steadfast authentication failed: invalid API or Secret Key",
        "AUTHENTICATION_ERROR",
        res.status,
      );
    }

    if (res.status >= 500) {
      throw new CourierProviderError(
        `Steadfast server error (HTTP ${res.status}): ${data?.message || "Unknown error"}`,
        "PROVIDER_ERROR",
        res.status,
        data,
      );
    }

    const parsed = steadfastCreateOrderResponseSchema.safeParse(data);
    if (!parsed.success || parsed.data.status !== 200 || !parsed.data.consignment) {
      throw new CourierProviderError(
        `Unexpected response from Steadfast: ${data?.message || "Missing consignment details"}`,
        "PROVIDER_ERROR",
        res.status,
        data,
      );
    }

    const consignment = parsed.data.consignment;
    return {
      success: true,
      consignmentId: String(consignment.consignment_id),
      trackingCode: consignment.tracking_code,
      courierReference: consignment.tracking_code,
      status: consignment.status || "in_review",
      rawResponse: {
        status: parsed.data.status,
        message: parsed.data.message,
        consignment_id: consignment.consignment_id,
        tracking_code: consignment.tracking_code,
      },
    };
  }

  async checkStatus(invoice: string, _consignmentId?: string, timeoutMs = 10000): Promise<CourierStatusResult> {
    if (!this.enabled) {
      throw new CourierProviderError(
        "Steadfast status polling is disabled in production without merchant activation.",
        "INTEGRATION_DISABLED",
      );
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    let res: Response;
    try {
      res = await fetch(`${this.baseUrl}/status_by_invoice/${encodeURIComponent(invoice)}`, {
        method: "GET",
        headers: {
          Accept: "application/json",
          "Api-Key": this.apiKey,
          "Secret-Key": this.secretKey,
        },
        signal: controller.signal,
      });
    } catch (err: any) {
      if (err.name === "AbortError" || controller.signal.aborted) {
        throw new CourierProviderError("Steadfast status check timed out", "NETWORK_TIMEOUT", undefined, err);
      }
      throw new CourierProviderError(`Steadfast network error: ${err.message}`, "NETWORK_ERROR", undefined, err);
    } finally {
      clearTimeout(timer);
    }

    if (res.status === 404) {
      return { found: false };
    }

    let data: any;
    try {
      data = await res.json();
    } catch {
      throw new CourierProviderError(`Failed to parse Steadfast status response (HTTP ${res.status})`, "PROVIDER_ERROR", res.status);
    }

    const parsed = steadfastStatusResponseSchema.safeParse(data);
    if (parsed.success && parsed.data.status === 200 && parsed.data.delivery_status) {
      return {
        found: true,
        deliveryStatus: parsed.data.delivery_status,
        rawResponse: { status: parsed.data.status, delivery_status: parsed.data.delivery_status },
      };
    }

    return { found: false, rawResponse: data };
  }
}

/** Mock adapter for testing and safe dry-runs without live network */
export class MockCourierAdapter implements ICourierAdapter {
  constructor(
    private readonly behavior: {
      mode?: "success" | "duplicate" | "validation_error" | "timeout" | "server_error" | "network_error" | "disabled";
      consignmentId?: string;
      trackingCode?: string;
      deliveryStatus?: string;
      delayMs?: number;
    } = {},
  ) {}

  async book(request: CourierBookingRequest): Promise<CourierBookingResult> {
    if (this.behavior.delayMs) {
      await new Promise((r) => setTimeout(r, this.behavior.delayMs));
    }

    const mode = this.behavior.mode ?? "success";
    switch (mode) {
      case "disabled":
        throw new CourierProviderError("Automated booking disabled", "INTEGRATION_DISABLED");
      case "duplicate":
        throw new CourierProviderError("The invoice has already been taken.", "DUPLICATE_INVOICE", 422);
      case "validation_error":
        throw new CourierProviderError("Invalid phone number or address", "VALIDATION_ERROR", 422);
      case "timeout":
        throw new CourierProviderError("Mock request timed out after 10000ms", "NETWORK_TIMEOUT");
      case "network_error":
        throw new CourierProviderError("Mock network connection refused", "NETWORK_ERROR");
      case "server_error":
        throw new CourierProviderError("Steadfast server 500 error", "PROVIDER_ERROR", 500);
      case "success":
      default:
        const cid = this.behavior.consignmentId ?? "CID-" + Math.floor(1000000 + Math.random() * 9000000);
        const trk = this.behavior.trackingCode ?? "STF" + Math.floor(10000000 + Math.random() * 90000000);
        return {
          success: true,
          consignmentId: cid,
          trackingCode: trk,
          courierReference: trk,
          status: "in_review",
          rawResponse: {
            consignment_id: cid,
            tracking_code: trk,
            invoice: request.invoice,
            status: "in_review",
          },
        };
    }
  }

  async checkStatus(invoice: string): Promise<CourierStatusResult> {
    if (this.behavior.delayMs) {
      await new Promise((r) => setTimeout(r, this.behavior.delayMs));
    }
    const mode = this.behavior.mode ?? "success";
    if (mode === "timeout") throw new CourierProviderError("Status check timeout", "NETWORK_TIMEOUT");
    if (mode === "network_error") throw new CourierProviderError("Status check network error", "NETWORK_ERROR");
    if (mode === "duplicate" || mode === "success") {
      return {
        found: true,
        consignmentId: this.behavior.consignmentId ?? "CID-MOCK-1",
        trackingCode: this.behavior.trackingCode ?? "STF-MOCK-1",
        deliveryStatus: this.behavior.deliveryStatus ?? "in_review",
      };
    }
    return { found: false };
  }
}
