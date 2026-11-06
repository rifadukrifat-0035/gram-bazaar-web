"use client";
import { useEffect, useState } from "react";
import { api } from "../client";
import { courierCapabilities } from "@/lib/couriers";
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
    [message, setMessage] = useState("");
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
  const dispatchValue = shipment.dispatched_at
    ? new Date(shipment.dispatched_at)
        .toLocaleString("sv-SE", { timeZone: "Asia/Dhaka" })
        .replace(" ", "T")
        .slice(0, 16)
    : "";
  return (
    <section
      className="shipment-editor"
      aria-label="Manual shipment management"
    >
      <h3>Manual courier details</h3>
      <p className="subtle">
        Record a booking made outside this application. Live booking, provider
        polling and webhooks are disabled. Order, shipment and COD payment
        states remain separate.
      </p>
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
            setDetails(
              await api("admin/order?id=" + encodeURIComponent(order.id)),
            );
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
            setDetails(
              await api("admin/order?id=" + encodeURIComponent(order.id)),
            );
            setLoaded(true);
            setFormVersion((v) => v + 1);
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
        {details.shipmentEvents?.length ? (
          details.shipmentEvents.map((event: any) => (
            <div className="shipment-event" key={event.id}>
              <p>
                {event.detail.courier} · {event.detail.reference} ·{" "}
                {event.detail.status ?? "recorded"}
              </p>
              <small>
                {new Date(event.created_at).toLocaleString("en-BD", {
                  timeZone: "Asia/Dhaka",
                })}{" "}
                · manually recorded
              </small>
              <p>{event.detail.notes}</p>
            </div>
          ))
        ) : (
          <p>No recorded shipment changes.</p>
        )}
      </details>
      <p className="subtle">
        Manual tracking references are supported for{" "}
        {Object.keys(courierCapabilities).join(", ")}. Automated capabilities
        are not active.
      </p>
    </section>
  );
}
