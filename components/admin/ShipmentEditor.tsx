"use client";
import { useEffect, useState } from "react";
import { api } from "../client";
import { courierCapabilities } from "@/lib/courier-capabilities";

export default function ShipmentEditor({
  order,
  onSaved,
}: {
  order: any;
  onSaved: () => Promise<void>;
}) {
  const [details, setDetails] = useState(order),
    [busy, setBusy] = useState(false),
    [loaded, setLoaded] = useState(false),
    [formVersion, setFormVersion] = useState(0),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [selectedProvider, setSelectedProvider] = useState<string>("steadfast"),
    [dispatchNote, setDispatchNote] = useState<string>(""),
    [reconcileRef, setReconcileRef] = useState<string>(""),
    [reconcileReason, setReconcileReason] = useState<string>("");

  const refreshDetails = async () => {
    const fresh = await api("admin/order?id=" + encodeURIComponent(order.id));
    setDetails(fresh);
    setLoaded(true);
    setFormVersion((v) => v + 1);
  };

  useEffect(() => {
    let active = true;
    api("admin/order?id=" + encodeURIComponent(order.id))
      .then((data) => {
        if (active) {
          setDetails(data);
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

  const shipment = details.shipment ?? {};
  const courierBooking = details.courierBooking;
  const bookingState =
    courierBooking?.booking_state ||
    (shipment.reference ? "manually_recorded" : "not_booked");

  const dispatchValue = shipment.dispatched_at
    ? new Date(shipment.dispatched_at)
        .toLocaleString("sv-SE", { timeZone: "Asia/Dhaka" })
        .replace(" ", "T")
        .slice(0, 16)
    : "";

  const isAmbiguous =
    bookingState === "outcome_unknown" ||
    bookingState === "reconciliation_required";

  const handleBookCourier = async () => {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const res = await api("admin/dispatch/book", {
        orderId: details.id,
        provider: selectedProvider,
        expectedRevision: details.review_revision,
        note: dispatchNote || undefined,
      });
      await refreshDetails();
      setMessage(
        `Courier booking ${res.bookingState}: Reference ${res.reference || "recorded"}.`,
      );
      await onSaved();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const handleReconcile = async (
    action: "confirm" | "mark_failed" | "check_provider",
  ) => {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const res = await api("admin/dispatch/reconcile", {
        orderId: details.id,
        expectedRevision: details.review_revision,
        action,
        reference: action === "confirm" ? reconcileRef : undefined,
        reason: action === "mark_failed" ? reconcileReason : undefined,
      });
      await refreshDetails();
      setMessage(`Booking reconciled: State updated to ${res.bookingState}.`);
      setReconcileRef("");
      setReconcileReason("");
      await onSaved();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      className="shipment-editor"
      aria-label="Courier dispatch and shipment management"
    >
      <h3>Courier dispatch & booking</h3>
      <div className="booking-summary" role="status">
        <p>
          <b>Booking state:</b>{" "}
          <span className={`badge badge-${bookingState}`}>
            {bookingState.replace(/_/g, " ")}
          </span>
          {courierBooking?.tracking_code && (
            <span> · Tracking: {courierBooking.tracking_code}</span>
          )}
          {courierBooking?.consignment_id && (
            <span> · Consignment: {courierBooking.consignment_id}</span>
          )}
        </p>
        <p className="subtle">
          Automated booking is supported for Steadfast Courier (Bangladesh).
          Live automated calls remain disabled by default until authorized.
          Dispatch booking requires order verification and ready fulfillment
          status.
        </p>
      </div>

      {isAmbiguous && (
        <div className="warning-panel" role="alert">
          <h4>⚠️ Ambiguous Courier Booking Outcome</h4>
          <p>
            The response from the courier was lost, timed out, or interrupted.
            To prevent duplicate parcel creation at the courier, you must
            reconcile this booking before initiating another dispatch.
          </p>
          {courierBooking?.reconciliation_reason && (
            <p className="error">{courierBooking.reconciliation_reason}</p>
          )}
          <fieldset disabled={busy} className="form-grid">
            <button
              type="button"
              className="button"
              onClick={() => handleReconcile("check_provider")}
            >
              Verify with provider API
            </button>
            <div className="span2 reconcile-row">
              <input
                placeholder="Consignment ID / Tracking code"
                value={reconcileRef}
                onChange={(e) => setReconcileRef(e.target.value)}
              />
              <button
                type="button"
                disabled={!reconcileRef.trim()}
                onClick={() => handleReconcile("confirm")}
              >
                Confirm verified reference
              </button>
            </div>
            <div className="span2 reconcile-row">
              <input
                placeholder="Reason no parcel exists (min 8 chars)"
                value={reconcileReason}
                onChange={(e) => setReconcileReason(e.target.value)}
              />
              <button
                type="button"
                disabled={reconcileReason.trim().length < 8}
                onClick={() => handleReconcile("mark_failed")}
              >
                Mark failed (allow retry)
              </button>
            </div>
          </fieldset>
        </div>
      )}

      {details.dispatchEligible && !isAmbiguous && (
        <div className="dispatch-controls form-grid">
          <h4>Initiate Courier Booking</h4>
          <label>
            Provider
            <select
              value={selectedProvider}
              onChange={(e) => setSelectedProvider(e.target.value)}
              disabled={busy}
            >
              <option value="steadfast">Steadfast Courier Bangladesh</option>
              <option value="pathao">Pathao (future capability)</option>
              <option value="manual">Manual / outside booking</option>
            </select>
          </label>
          <label>
            Dispatch note (optional)
            <input
              placeholder="Instructions for courier rider"
              value={dispatchNote}
              onChange={(e) => setDispatchNote(e.target.value)}
              maxLength={500}
              disabled={busy}
            />
          </label>
          <button
            type="button"
            className="button"
            disabled={busy}
            onClick={handleBookCourier}
          >
            {busy ? "Booking…" : "Book courier dispatch"}
          </button>
        </div>
      )}

      <details open>
        <summary>Manual courier details & cost recording</summary>
        <form
          key={formVersion + JSON.stringify(shipment)}
          className="form-grid"
          aria-label="Manual shipment details"
          onSubmit={async (e) => {
            e.preventDefault();
            const f = Object.fromEntries(new FormData(e.currentTarget));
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
              await refreshDetails();
              setMessage(
                "Manual shipment recorded. Nothing was booked automatically and COD payment was unchanged.",
              );
              await onSaved();
            } catch (e: any) {
              setError(e.message);
            } finally {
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
                defaultValue={shipment.provider ?? "manual"}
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
              <select name="status" defaultValue={shipment.status ?? "recorded"}>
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
            await refreshDetails();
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
        <summary>Recorded courier & shipment history</summary>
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
          !details.courierBookings?.length && <p>No recorded shipment changes.</p>
        )}
      </details>

      <p className="subtle">
        Manual tracking references are supported for{" "}
        {Object.keys(courierCapabilities).join(", ")}. Automated capabilities
        are gated by merchant activation.
      </p>
    </section>
  );
}
