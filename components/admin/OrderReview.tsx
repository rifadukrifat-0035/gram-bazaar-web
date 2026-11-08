"use client";
import { useRef, useState } from "react";
import { api } from "../client";
import { transitions } from "@/lib/domain";
import type { Order } from "../admin-data";
export default function OrderReview({
  order,
  onChanged,
}: {
  order: Order;
  onChanged: () => Promise<void>;
}) {
  const [reason, setReason] = useState(""),
    [contact, setContact] = useState(false),
    [ready, setReady] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const admitted = useRef(false);
  const pre = ["awaiting", "confirmed", "packing", "ready"].includes(
      order.status,
    ),
    pending = order.review_status === "pending",
    held = order.review_status === "hold";
  const send = async (body: object) => {
    if (admitted.current) return;
    admitted.current = true;
    setBusy(true);
    setError("");
    try {
      await api("admin/order", { id: order.id, ...body });
      await onChanged();
    } catch (e: any) {
      setError(e.message);
    } finally {
      admitted.current = false;
      setBusy(false);
    }
  };
  const action = (value: string) =>
    send({
      review: {
        action: value,
        expectedRevision: order.review_revision,
        ...(["hold", "reject"].includes(value) ? { reason } : {}),
        ...(value === "approve"
          ? { checks: { contactVerified: contact, productsReady: ready } }
          : {}),
      },
    });
  const canApprove =
    (pre && pending) ||
    (order.status === "failed" && order.review_status === "legacy");
  return (
    <section aria-label="Order verification" className="shipment-editor">
      <h3>Admin verification</h3>
      <p role="status">
        Verification: {order.review_status}. Dispatch eligible:{" "}
        {order.dispatchEligible ? "Yes" : "No"}.
      </p>
      <p className="subtle">
        Review customer details and product availability before approval.
        Approval never books a courier. Packing must be complete before
        dispatch. Hold retains reserved stock; Resume requires fresh approval.
        Reject releases the reservation without changing COD payment. Any
        external courier booking must be cancelled separately.
      </p>
      {order.bookingSafety?.blockedReview && (
        <p className="subtle">
          Resolve or verify external cancellation of the courier booking before
          Hold or Reject.
        </p>
      )}
      <fieldset disabled={busy} className="form-grid">
        {canApprove && (
          <>
            <label className="check span2">
              <input
                type="checkbox"
                checked={contact}
                onChange={(e) => setContact(e.target.checked)}
              />
              Customer and delivery details verified
            </label>
            <label className="check span2">
              <input
                type="checkbox"
                checked={ready}
                onChange={(e) => setReady(e.target.checked)}
              />
              Product availability and preparation readiness verified
            </label>
          </>
        )}
        {pre && (
          <label className="span2">
            Private review reason (required for Hold or Reject)
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={500}
            />
          </label>
        )}
        <div className="pills span2">
          {canApprove && (
            <button
              type="button"
              disabled={!contact || !ready}
              onClick={() => action("approve")}
            >
              Approve order
            </button>
          )}
          {pre && !held && (
            <button
              type="button"
              disabled={
                reason.trim().length < 8 || order.bookingSafety?.blockedReview
              }
              onClick={() => action("hold")}
            >
              Hold order
            </button>
          )}
          {pre && held && (
            <button type="button" onClick={() => action("resume")}>
              Resume verification
            </button>
          )}
          {pre && (
            <button
              type="button"
              disabled={
                reason.trim().length < 8 || order.bookingSafety?.blockedReview
              }
              onClick={() => action("reject")}
            >
              Reject order
            </button>
          )}
          {(order.review_status === "approved" ||
            (order.review_status === "legacy" &&
              ["shipped", "delivered", "returned"].includes(order.status))) &&
            (transitions[order.status] ?? [])
              .filter((s) => !["confirmed", "cancelled"].includes(s))
              .map((status) => (
                <button
                  key={status}
                  disabled={
                    status === "shipped" && order.bookingSafety?.dispatchBlocked
                  }
                  type="button"
                  onClick={() =>
                    send({ status, expectedRevision: order.review_revision })
                  }
                >
                  Move to {status}
                </button>
              ))}
        </div>
      </fieldset>
      {busy && <p role="status">Saving order action…</p>}
      {error && (
        <p className="error" role="alert">
          {error} Reload to review the latest order before retrying.
        </p>
      )}
      <button
        type="button"
        className="text-button"
        disabled={busy}
        onClick={() => sendReload()}
      >
        Reload order (discard review draft)
      </button>
      <details>
        <summary>Private verification history</summary>
        {order.review_history?.length ? (
          <ol>
            {order.review_history.map((event: any) => (
              <li key={event.revision}>
                <b>{event.action}</b> · {event.actor} ·{" "}
                {new Date(event.at).toLocaleString("en-BD", {
                  timeZone: "Asia/Dhaka",
                })}
                <p>{event.reason}</p>
                {event.checks && (
                  <p>Customer and product readiness attested.</p>
                )}
              </li>
            ))}
          </ol>
        ) : (
          <p>
            No verification decision recorded. Legacy dispatches are not
            automatically approved.
          </p>
        )}
      </details>
    </section>
  );
  async function sendReload() {
    if (admitted.current) return;
    admitted.current = true;
    setBusy(true);
    try {
      await onChanged();
      setReason("");
      setContact(false);
      setReady(false);
      setError("");
    } catch (e: any) {
      setError(e.message);
    } finally {
      admitted.current = false;
      setBusy(false);
    }
  }
}
