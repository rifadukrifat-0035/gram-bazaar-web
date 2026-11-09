"use client";
import { useEffect, useState, useRef } from "react";
import { api } from "../client";
import { courierCapabilities } from "@/lib/courier-capabilities";
export default function ShipmentEditor({
  order,
  onSaved,
  supervisor = false,
}: {
  order: any;
  onSaved: () => Promise<void>;
  supervisor?: boolean;
}) {
  const [details, setDetails] = useState(order),
    [formShipment, setFormShipment] = useState(order.shipment ?? {}),
    [busy, setBusy] = useState(false),
    [loaded, setLoaded] = useState(false),
    [formVersion, setFormVersion] = useState(0),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [selectedProvider, setSelectedProvider] = useState("steadfast"),
    [reconcileRef, setReconcileRef] = useState(""),
    [reconcileReason, setReconcileReason] = useState(""),
    [verified, setVerified] = useState(false);
  const admitted = useRef(false),
    receipt = useRef<{ payload: string; key: string } | null>(null);
  async function refreshDetails(reset = false) {
    const fresh = await api("admin/order?id=" + encodeURIComponent(order.id));
    setDetails(fresh);
    setLoaded(true);
    if (reset) {
      setFormShipment(fresh.shipment ?? {});
      setFormVersion((v) => v + 1);
    }
  }
  useEffect(() => {
    let active = true;
    api("admin/order?id=" + encodeURIComponent(order.id))
      .then((data) => {
        if (active) {
          setDetails(data);
          setFormShipment(data.shipment ?? {});
          setLoaded(true);
        }
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [order.id]);
  const shipment = formShipment,
    courierBooking = details.courierBooking,
    bookingState =
      courierBooking?.booking_state ??
      (shipment.reference ? "legacy_reference" : "not_booked"),
    safety = details.bookingSafety;
  const unresolved = [
    "booking_requested",
    "processing",
    "outcome_unknown",
    "reconciliation_required",
    "cancel_requested",
    "cancel_failed",
    "cancel_unknown",
  ].includes(bookingState);
  const cancelling = [
    "cancel_requested",
    "cancel_unknown",
    "cancel_failed",
  ].includes(bookingState);
  const eligible =
    loaded &&
    order.review_status === "approved" &&
    ["ready", "failed"].includes(order.status) &&
    !safety?.active &&
    !safety?.legacyReference;
  const dispatchValue = shipment.dispatched_at
    ? new Date(shipment.dispatched_at)
        .toLocaleString("sv-SE", { timeZone: "Asia/Dhaka" })
        .replace(" ", "T")
        .slice(0, 16)
    : "";
  async function command(action: string) {
    if (admitted.current) return;
    admitted.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    const body =
      action === "book"
        ? {
            orderId: order.id,
            provider: selectedProvider,
            mode: "manual",
            expectedRevision: order.review_revision,
          }
        : {
            orderId: order.id,
            expectedRevision: order.review_revision,
            action,
            bookingId: courierBooking?.id,
            expectedShipment: details.shipment ?? {},
            reference: action === "confirm" ? reconcileRef : undefined,
            reason: reconcileReason.trim() || undefined,
            ...([
              "confirm",
              "mark_failed",
              "cancel_verified",
              "cancel_resume",
              "legacy_cancel_verified",
            ].includes(action)
              ? { outcomeVerified: verified }
              : {}),
          };
    const payload = JSON.stringify(body);
    if (receipt.current?.payload !== payload)
      receipt.current = { payload, key: crypto.randomUUID() };
    try {
      const result = await api(
        action === "book" ? "admin/dispatch/book" : "admin/dispatch/reconcile",
        { ...body, idempotencyKey: receipt.current.key },
      );
      await refreshDetails();
      await onSaved();
      setVerified(false);
      setReconcileReason("");
      setReconcileRef("");
      setMessage(
        "Booking evidence saved: " +
          result.bookingState +
          ". No provider was called; order and COD payment were unchanged. Reload shipment explicitly to edit its current reference; your manual draft is retained.",
      );
    } catch (e: any) {
      setError(
        e.message +
          " Local drafts are retained. Reload explicitly to review conflicts.",
      );
      try {
        await refreshDetails();
        await onSaved();
      } catch {
        /* Preserve original error and local draft when refresh is also unavailable. */
      }
    } finally {
      admitted.current = false;
      setBusy(false);
    }
  }
  return (
    <section
      className="shipment-editor"
      aria-label="Courier dispatch and shipment management"
    >
      <h3>Courier dispatch &amp; booking</h3>
      <div role="status">
        <p>
          <b>Booking state:</b> {bookingState.replace(/_/g, " ")}. Live
          automation disabled.
        </p>
        <p>
          Booking eligible: {eligible ? "Yes" : "No"}. Physical dispatch
          eligible: {order.dispatchEligible ? "Yes" : "No"}.
        </p>
      </div>
      <p className="subtle">
        Record one manual attempt before booking externally. No courier, lookup,
        cancellation or COD service is called here. A tracking reference does
        not mean pickup or payment. Resolve uncertainty before rebooking, Hold
        or Reject.
      </p>
      {safety?.dispatchBlocked && !unresolved && (
        <p className="subtle">
          The current reference was cancelled. Clear it or verify a new booking
          before physical dispatch; history is retained.
        </p>
      )}
      <fieldset disabled={busy || !loaded} className="form-grid">
        {!safety?.active && !safety?.legacyReference && (
          <>
            <label>
              Carrier for external manual booking
              <select
                value={selectedProvider}
                onChange={(e) => setSelectedProvider(e.target.value)}
              >
                <option value="steadfast">
                  Steadfast — external manual booking
                </option>
                <option value="pathao">Pathao — external manual booking</option>
                <option value="manual">Other / manual</option>
              </select>
            </label>
            <button
              type="button"
              disabled={!eligible}
              onClick={() => command("book")}
            >
              Start manual booking attempt
            </button>
          </>
        )}
        {(safety?.active || safety?.legacyReference) && (
          <>
            <label className="span2">
              Private booking evidence / reason
              <textarea
                maxLength={500}
                value={reconcileReason}
                onChange={(e) => setReconcileReason(e.target.value)}
              />
            </label>
            {bookingState === "booking_requested" &&
              courierBooking?.mode === "manual" && (
                <button
                  type="button"
                  disabled={reconcileReason.trim().length < 8}
                  onClick={() => command("mark_unknown")}
                >
                  Mark booking outcome unknown
                </button>
              )}
            {((unresolved && !cancelling) || supervisor) && (
              <label className="check span2">
                <input
                  type="checkbox"
                  checked={verified}
                  onChange={(e) => setVerified(e.target.checked)}
                />
                I independently verified the external booking outcome
              </label>
            )}
            {unresolved && !cancelling && (
              <>
                <p className="span2" role="status">
                  Do not book again while this outcome is unresolved. An empty
                  provider lookup is not proof of absence.
                </p>
                <label>
                  Verified tracking reference
                  <input
                    maxLength={150}
                    value={reconcileRef}
                    onChange={(e) => setReconcileRef(e.target.value)}
                  />
                </label>
                <button
                  type="button"
                  disabled={!verified || !reconcileRef.trim()}
                  onClick={() => command("confirm")}
                >
                  Confirm verified reference
                </button>
                {supervisor && (
                  <button
                    type="button"
                    disabled={!verified || reconcileReason.trim().length < 8}
                    onClick={() => command("mark_failed")}
                  >
                    Verify no booking exists
                  </button>
                )}
              </>
            )}
            {supervisor &&
              (safety?.legacyReference ||
                ["confirmed", "manually_recorded"].includes(bookingState)) && (
                <button
                  type="button"
                  disabled={reconcileReason.trim().length < 8}
                  onClick={() =>
                    command(
                      safety?.legacyReference
                        ? "legacy_cancel_prepare"
                        : "cancel_prepare",
                    )
                  }
                >
                  Pause dispatch for external cancellation
                </button>
              )}
            {cancelling && (
              <p className="span2" role="status">
                Dispatch paused for cancellation review. Only a supervisor can
                verify cancellation or verify the existing booking remains
                active.
              </p>
            )}
            {supervisor && cancelling && (
              <>
                <button
                  type="button"
                  disabled={!verified || reconcileReason.trim().length < 8}
                  onClick={() => command("cancel_verified")}
                >
                  Record verified external cancellation
                </button>
                <button
                  type="button"
                  disabled={!verified || reconcileReason.trim().length < 8}
                  onClick={() => command("cancel_resume")}
                >
                  Verify booking remains active
                </button>
              </>
            )}
          </>
        )}
      </fieldset>
      {busy && <p role="status">Saving courier or shipment evidence…</p>}
      <details open>
        <summary>Manual courier details & cost recording</summary>
        <form
          key={formVersion + JSON.stringify(shipment)}
          className="form-grid"
          aria-label="Manual shipment details"
          onSubmit={async (e) => {
            e.preventDefault();
            const f = Object.fromEntries(new FormData(e.currentTarget));
            if (admitted.current) return;
            admitted.current = true;
            setBusy(true);
            setError("");
            setMessage("");
            try {
              await api("admin/order", {
                id: order.id,
                expectedShipment: shipment,
                shipment: {
                  provider: f.provider,
                  courier: f.courier,
                  reference: f.reference,
                  cost: Math.round(Number(f.cost) * 100),
                  costRecorded: f.costRecorded === "on",
                  status: f.status,
                  notes: f.notes,
                  dispatched_at: f.dispatched
                    ? new Date(String(f.dispatched) + ":00+06:00").toISOString()
                    : "",
                },
              });
              await refreshDetails(true);
              setMessage(
                "Manual shipment recorded. Nothing was booked automatically and COD payment was unchanged.",
              );
              await onSaved();
            } catch (e: any) {
              setError(e.message);
            } finally {
              admitted.current = false;
              setBusy(false);
            }
          }}
        >
          <fieldset
            disabled={busy || !loaded}
            className="form-grid span2 shipping-controls"
          >
            <label>
              Courier provider
              <select
                name="provider"
                defaultValue={
                  ["manual", "steadfast", "pathao"].includes(shipment.provider)
                    ? shipment.provider
                    : "manual"
                }
              >
                <option value="manual">Other / manual</option>
                <option value="steadfast">Steadfast — manually booked</option>
                <option value="pathao">Pathao — manually booked</option>
              </select>
            </label>
            <label>
              Courier name
              <input
                name="courier"
                maxLength={100}
                required
                defaultValue={shipment.courier ?? ""}
              />
            </label>
            <label>
              Tracking reference
              <input
                name="reference"
                maxLength={150}
                defaultValue={shipment.reference ?? ""}
              />
            </label>
            <label>
              Shipment status
              <select
                name="status"
                defaultValue={shipment.status ?? "recorded"}
              >
                {[
                  "recorded",
                  "dispatched",
                  "delivered",
                  "failed",
                  "returned",
                ].map((status) => (
                  <option key={status}>{status}</option>
                ))}
              </select>
            </label>
            <label>
              Dispatch time (Asia/Dhaka)
              <input
                name="dispatched"
                type="datetime-local"
                defaultValue={dispatchValue}
              />
            </label>
            <label>
              Actual courier cost (BDT)
              <input
                name="cost"
                type="number"
                min="0"
                max="1000000"
                step="0.01"
                defaultValue={(shipment.cost ?? 0) / 100}
              />
            </label>
            <label className="check span2">
              <input
                type="checkbox"
                name="costRecorded"
                defaultChecked={shipment.costRecorded === true}
              />
              Actual cost has been verified and recorded
            </label>
            <label className="span2">
              Private delivery notes
              <textarea
                name="notes"
                maxLength={500}
                defaultValue={shipment.notes ?? ""}
              />
            </label>
            <button className="button" disabled={busy}>
              {busy ? "Saving…" : "Save shipment"}
            </button>
          </fieldset>
        </form>
      </details>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {message && (
        <p className="success" role="status">
          {message}
        </p>
      )}

      <button
        type="button"
        className="text-button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            await refreshDetails(true);
            setError("");
            setMessage("Current shipment loaded; local draft discarded.");
          } catch (e: any) {
            setError(e.message);
          } finally {
            setBusy(false);
          }
        }}
      >
        Reload shipment (discard draft)
      </button>

      <details>
        <summary>Recorded shipment history</summary>
        {details.courierBookings?.length ? (
          <div className="courier-booking-history">
            <h4>Courier booking attempts</h4>
            {details.courierBookings.map((b: any) => (
              <div className="shipment-event" key={b.id}>
                <p>
                  <b>{b.provider}</b> · {b.booking_state} ·{" "}
                  {b.tracking_code || b.courier_reference || "No tracking code"}
                </p>
                <small>
                  {new Date(b.created_at).toLocaleString("en-BD", {
                    timeZone: "Asia/Dhaka",
                  })}{" "}
                  · Actor: {b.actor}
                </small>
                {b.history?.length > 0 && (
                  <ol>
                    {b.history.map((event: any, i: number) => (
                      <li key={i}>
                        {event.action} · {event.actor}
                        <p>{event.reason}</p>
                      </li>
                    ))}
                  </ol>
                )}
                {b.error_message && <p className="error">{b.error_message}</p>}
                {b.reconciliation_reason && (
                  <p className="subtle">Reason: {b.reconciliation_reason}</p>
                )}
              </div>
            ))}
          </div>
        ) : null}

        {details.shipmentEvents?.length ? (
          <div>
            <h4>Recorded shipment events</h4>
            {details.shipmentEvents.map((event: any) => (
              <div className="shipment-event" key={event.id}>
                <p>
                  {event.detail.courier} · {event.detail.reference} ·{" "}
                  {event.detail.status ?? "recorded"}
                </p>
                <small>
                  {new Date(event.created_at).toLocaleString("en-BD", {
                    timeZone: "Asia/Dhaka",
                  })}{" "}
                  · {event.detail.source ?? "manually recorded"}
                </small>
                <p>{event.detail.notes}</p>
              </div>
            ))}
          </div>
        ) : (
          !details.courierBookings?.length && (
            <p>No recorded shipment changes.</p>
          )
        )}
      </details>

      <p className="subtle">
        Manual tracking references are supported for{" "}
        {Object.keys(courierCapabilities).join(", ")}. Automated capabilities
        remain unavailable pending verified provider contracts and separate
        approval.
      </p>
    </section>
  );
}
