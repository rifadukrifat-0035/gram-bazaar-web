"use client";
import { useEffect, useRef, useState } from "react";
import { api } from "../client";
import {
  notificationKinds,
  notificationStatuses,
  notificationLabel,
} from "@/lib/notification-domain";
export default function NotificationCenter({
  role,
  onOpenOrder,
}: {
  role: string;
  onOpenOrder: (id: string) => Promise<void>;
}) {
  const [data, setData] = useState<any>(null),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [preview, setPreview] = useState(""),
    [locale, setLocale] = useState("en"),
    [status, setStatus] = useState(""),
    [channel, setChannel] = useState(""),
    [kind, setKind] = useState(""),
    [history, setHistory] = useState<(string | null)[]>([null]),
    [refresh, setRefresh] = useState(0),
    [busy, setBusy] = useState(false);
  const previewGeneration = useRef(0);
  const owner = ["owner", "admin"].includes(role),
    cursor = history.at(-1);
  useEffect(() => {
    let active = true;
    setData(null);
    setError("");
    const params = new URLSearchParams({ limit: "25" });
    if (cursor) params.set("before", cursor);
    if (status) params.set("status", status);
    if (channel) params.set("channel", channel);
    if (kind) params.set("kind", kind);
    api("admin/notifications?" + params)
      .then((result) => {
        if (active) setData(result);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [cursor, status, channel, kind, refresh]);
  const action = async (path: string, body: unknown) => {
    setBusy(true);
    setError("");
    try {
      const result = await api(path, body);
      setRefresh((n) => n + 1);
      return result;
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="notification-center">
      <div className="panel">
        <h2>Recorded business events</h2>
        <p className="subtle">
          Internal events are recorded in this database. Email/SMS providers are
          disabled. Acknowledging an event does not confirm delivery or send a
          message.
        </p>
        <div className="filters">
          <label>
            Status
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setHistory([null]);
              }}
            >
              <option value="">All states</option>
              {notificationStatuses.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
          <label>
            Channel
            <select
              value={channel}
              onChange={(e) => {
                setChannel(e.target.value);
                setHistory([null]);
              }}
            >
              <option value="">All channels</option>
              {["internal", "email", "sms"].map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
          <label>
            Event
            <select
              value={kind}
              onChange={(e) => {
                setKind(e.target.value);
                setHistory([null]);
              }}
            >
              <option value="">All events</option>
              {notificationKinds
                .filter(
                  (value) => role !== "inventory" || value === "low_stock",
                )
                .map((value) => (
                  <option key={value} value={value}>
                    {notificationLabel(value)}
                  </option>
                ))}
            </select>
          </label>
        </div>
        {owner && (
          <div className="pills">
            <button
              className="button secondary"
              disabled={busy}
              onClick={async () => {
                const result = await action("admin/notifications/sweep", {});
                if (result)
                  setMessage(
                    `Reviewed ${result.reviewedOrders} awaiting orders and ${result.reviewedProducts} low-stock products. No order expired and no message was sent.`,
                  );
              }}
            >
              Review aging and low stock
            </button>
            <button
              className="button secondary"
              disabled={busy}
              onClick={async () => {
                const result = await action("admin/notifications/process", {});
                if (result)
                  setMessage(
                    `Internal-only worker: ${result.processed} eligible records examined; ${result.disabled} disabled. External delivery remains OFF.`,
                  );
              }}
            >
              Run internal-only worker
            </button>
          </div>
        )}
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
        {!data ? (
          <p role="status">Loading recorded events…</p>
        ) : !data.items.length ? (
          <p className="empty">No recorded events match these filters.</p>
        ) : (
          <div
            className="table-wrap"
            role="region"
            aria-label="Notification events"
            tabIndex={0}
          >
            <table>
              <thead>
                <tr>
                  <th>Event / record</th>
                  <th>Channel / state</th>
                  <th>Processing</th>
                  <th>Recorded (Dhaka)</th>
                  <th>Review</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((event: any) => (
                  <tr key={event.id}>
                    <td>
                      {notificationLabel(event.kind)}
                      <small>{event.order_id ?? event.product_id}</small>
                    </td>
                    <td>
                      {event.channel}
                      <small>
                        {event.status === "recorded"
                          ? "Internal event recorded"
                          : event.status === "confirmed"
                            ? "Provider delivery confirmed"
                            : event.status}
                      </small>
                    </td>
                    <td>
                      {event.attempts} attempts
                      <small>{event.failure_category}</small>
                      {event.external_id && (
                        <small>Provider ID: {event.external_id}</small>
                      )}
                    </td>
                    <td>
                      {new Date(event.created_at).toLocaleString("en-BD", {
                        timeZone: "Asia/Dhaka",
                      })}
                    </td>
                    <td>
                      <button
                        className="text-button"
                        disabled={busy || !!event.acknowledged_at}
                        onClick={() =>
                          action("admin/notifications/acknowledge", {
                            id: event.id,
                          })
                        }
                      >
                        {event.acknowledged_at ? "Acknowledged" : "Acknowledge"}
                      </button>
                      <button
                        className="text-button"
                        onClick={async () => {
                          try {
                            const generation = ++previewGeneration.current;
                            const result = await api(
                              "admin/notifications/preview?id=" +
                                encodeURIComponent(event.id) +
                                "&locale=" +
                                locale,
                            );
                            if (generation === previewGeneration.current)
                              setPreview(result.message);
                          } catch (e: any) {
                            setError(e.message);
                          }
                        }}
                      >
                        Preview template
                      </button>
                      {event.order_id && role !== "inventory" && (
                        <button
                          className="text-button"
                          onClick={() => onOpenOrder(event.order_id)}
                        >
                          Open order
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <nav className="pills" aria-label="Notification pages">
          <button
            className="button secondary"
            disabled={history.length === 1 || !data}
            onClick={() => setHistory((h) => h.slice(0, -1))}
          >
            Previous events
          </button>
          <span>Page {history.length}</span>
          <button
            className="button secondary"
            disabled={!data?.nextCursor}
            onClick={() => setHistory((h) => [...h, data.nextCursor])}
          >
            Next events
          </button>
        </nav>
        <label>
          Template language
          <select
            value={locale}
            onChange={(e) => {
              previewGeneration.current++;
              setLocale(e.target.value);
              setPreview("");
            }}
          >
            <option value="en">English</option>
            <option value="bn">বাংলা</option>
          </select>
        </label>
        {preview && (
          <div className="panel" lang={locale} role="status">
            <p>{preview}</p>
            <small>
              Preview only — not sent. No private tracking code, address or
              contact details are included.
            </small>
          </div>
        )}
      </div>
    </div>
  );
}
