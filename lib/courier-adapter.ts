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
  book(
    request: CourierBookingRequest,
    timeoutMs?: number,
  ): Promise<CourierBookingResult>;
  checkStatus(
    invoice: string,
    consignmentId?: string,
    timeoutMs?: number,
  ): Promise<CourierStatusResult>;
  cancel?(
    consignmentId: string,
    timeoutMs?: number,
  ): Promise<CourierCancelResult>;
}

/** Bounded recursive redaction; raw responses and free-form personal data are never log evidence. */
export function redactCourierPayload(
  data: Record<string, unknown>,
): Record<string, unknown> {
  function visit(value: unknown, key: string, depth: number): unknown {
    if (/key|secret|token|password|auth/i.test(key))
      return "[REDACTED_CREDENTIAL]";
    if (/address/i.test(key)) return "[REDACTED_ADDRESS]";
    if (/name|email|note|raw|body|response|message/i.test(key))
      return "[REDACTED_PERSONAL_DATA]";
    if (/phone|mobile/i.test(key) && typeof value === "string")
      return value.length >= 7
        ? value.slice(0, 3) + "****" + value.slice(-4)
        : "****";
    if (depth > 8) return "[REDACTED_DEPTH]";
    if (Array.isArray(value))
      return value.slice(0, 20).map((item) => visit(item, "", depth + 1));
    if (value && typeof value === "object")
      return Object.fromEntries(
        Object.entries(value)
          .slice(0, 50)
          .map(([k, v]) => [k, visit(v, k, depth + 1)]),
      );
    return value;
  }
  return visit(data, "", 0) as Record<string, unknown>;
}

/** Live transport deliberately unavailable. No environment/constructor flag authorizes activation. */
export class SteadfastCourierAdapter implements ICourierAdapter {
  constructor(_options?: {
    baseUrl?: string;
    apiKey?: string;
    secretKey?: string;
    enabled?: boolean;
  }) {}
  async book(
    _request: CourierBookingRequest,
    _timeoutMs?: number,
  ): Promise<CourierBookingResult> {
    throw new CourierProviderError(
      "Steadfast automated booking is disabled. Verified official contracts, merchant authorization and separate implementation approval are required.",
      "INTEGRATION_DISABLED",
    );
  }
  async checkStatus(
    _invoice: string,
    _consignmentId?: string,
    _timeoutMs?: number,
  ): Promise<CourierStatusResult> {
    throw new CourierProviderError(
      "Steadfast status polling is disabled pending separate verified provider authorization.",
      "INTEGRATION_DISABLED",
    );
  }
}

/** Mock adapter for testing and safe dry-runs without live network */
export class MockCourierAdapter implements ICourierAdapter {
  constructor(
    private readonly behavior: {
      mode?:
        | "success"
        | "duplicate"
        | "validation_error"
        | "timeout"
        | "server_error"
        | "network_error"
        | "disabled";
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
        throw new CourierProviderError(
          "Automated booking disabled",
          "INTEGRATION_DISABLED",
        );
      case "duplicate":
        throw new CourierProviderError(
          "The invoice has already been taken.",
          "DUPLICATE_INVOICE",
          422,
        );
      case "validation_error":
        throw new CourierProviderError(
          "Invalid phone number or address",
          "VALIDATION_ERROR",
          422,
        );
      case "timeout":
        throw new CourierProviderError(
          "Mock request timed out after 10000ms",
          "NETWORK_TIMEOUT",
        );
      case "network_error":
        throw new CourierProviderError(
          "Mock network connection refused",
          "NETWORK_ERROR",
        );
      case "server_error":
        throw new CourierProviderError(
          "Steadfast server 500 error",
          "PROVIDER_ERROR",
          500,
        );
      case "success":
      default:
        const cid =
          this.behavior.consignmentId ??
          "CID-" + Math.floor(1000000 + Math.random() * 9000000);
        const trk =
          this.behavior.trackingCode ??
          "STF" + Math.floor(10000000 + Math.random() * 90000000);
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
    if (mode === "timeout")
      throw new CourierProviderError("Status check timeout", "NETWORK_TIMEOUT");
    if (mode === "network_error")
      throw new CourierProviderError(
        "Status check network error",
        "NETWORK_ERROR",
      );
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
