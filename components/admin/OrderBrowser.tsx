"use client";
import { useEffect, useState } from "react";
import { api, money } from "../client";
import { transitions } from "@/lib/domain";
import type { Order } from "../admin-data";
export default function OrderBrowser({
  owner,
  onOpen,
  refresh,
}: {
  owner: boolean;
  onOpen: (id: string) => Promise<void>;
  refresh: number;
}) {
  const [filters, setFilters] = useState<Record<string, string>>({}),
    [draft, setDraft] = useState(""),
    [history, setHistory] = useState<(string | null)[]>([null]),
    [data, setData] = useState<any>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const cursor = history.at(-1),
    params = new URLSearchParams({ ...filters, versioned: "1", limit: "25" });
  if (cursor) params.set("before", cursor);
  const query = params.toString();
  useEffect(() => {
    let active = true;
    setData(null);
    setError("");
    api("admin/orders?" + query)
      .then((r) => {
        if (active) setData(r);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [query, refresh]);
  const change = (key: string, value: string) => {
    setFilters((f) => {
      const next = { ...f };
      if (value) next[key] = value;
      else delete next[key];
      return next;
    });
    setHistory([null]);
  };
  return (
    <section aria-label="Order management">
      <form
        className="filters"
        onSubmit={(e) => {
          e.preventDefault();
          change("search", draft);
        }}
      >
        <label>
          Search orders
          <input
            aria-label="Search orders"
            placeholder="Search reference, customer or phone"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
          />
        </label>
        <button className="button secondary">Search orders</button>
        <label>
          Verification queue
          <select
            aria-label="Filter orders by verification"
            value={filters.review ?? ""}
            onChange={(e) => change("review", e.target.value)}
          >
            <option value="">All verification states</option>
            {["pending", "hold", "approved", "rejected", "legacy"].map(
              (value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ),
            )}
          </select>
        </label>
        <button
          type="button"
          className="button secondary"
          onClick={() => {
            const parts = new Intl.DateTimeFormat("en-CA", {
              timeZone: "Asia/Dhaka",
              year: "numeric",
              month: "2-digit",
              day: "2-digit",
            }).formatToParts(new Date());
            const part = (key: string) =>
              parts.find((p) => p.type === key)!.value;
            const date = part("year") + "-" + part("month") + "-" + part("day");
            setFilters({ review: "pending", from: date, to: date });
            setDraft("");
            setHistory([null]);
          }}
        >
          Today&apos;s pending review
        </button>
        <label>
          Courier booking state
          <select
            aria-label="Filter orders by booking"
            value={filters.booking ?? ""}
            onChange={(e) => change("booking", e.target.value)}
          >
            <option value="">All booking states</option>
            {[
              "unresolved",
              "booking_requested",
              "processing",
              "outcome_unknown",
              "reconciliation_required",
              "confirmed",
              "manually_recorded",
              "known_rejected",
              "cancel_confirmed",
            ].map((state) => (
              <option key={state}>{state}</option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="button secondary"
          onClick={() => {
            setDraft("");
            setFilters({ booking: "unresolved" });
            setHistory([null]);
          }}
        >
          Unresolved courier bookings
        </button>
        <label>
          Status
          <select
            aria-label="Filter orders by status"
            value={filters.status ?? ""}
            onChange={(e) => change("status", e.target.value)}
          >
            <option value="">All statuses</option>
            {Object.keys(transitions).map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        {[
          ["payment", ["pending", "collected", "settled", "refunded"]],
          ["method", ["home", "hub"]],
        ].map(([key, values]) => (
          <label key={key as string}>
            {key as string}
            <select
              aria-label={"Filter orders by " + key}
              value={filters[key as string] ?? ""}
              onChange={(e) => change(key as string, e.target.value)}
            >
              <option value="">All {key as string}</option>
              {(values as string[]).map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
        ))}
        <label>
          Courier
          <input
            value={filters.courier ?? ""}
            onChange={(e) => change("courier", e.target.value)}
            maxLength={80}
          />
        </label>
        {["from", "to"].map((k) => (
          <label key={k}>
            {k === "from" ? "From date (Dhaka)" : "To date (Dhaka)"}
            <input
              type="date"
              value={filters[k] ?? ""}
              onChange={(e) => change(k, e.target.value)}
            />
          </label>
        ))}
        <button
          type="button"
          className="text-button"
          onClick={() => {
            setDraft("");
            setFilters({});
            setHistory([null]);
          }}
        >
          Reset order filters
        </button>
      </form>
      {owner && (
        <button
          className="button secondary"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setError("");
            try {
              const response = await fetch(
                "/api/admin/orders/export?" + new URLSearchParams(filters),
                { cache: "no-store" },
              );
              if (!response.ok) {
                const value = await response.json();
                throw new Error(value.error ?? "Export failed");
              }
              const href = URL.createObjectURL(await response.blob()),
                link = document.createElement("a");
              link.href = href;
              link.download = "gram-bazaar-orders.csv";
              link.click();
              setTimeout(() => URL.revokeObjectURL(href), 1000);
            } catch (e: any) {
              setError(e.message);
            } finally {
              setBusy(false);
            }
          }}
        >
          Export CSV
        </button>
      )}
      <p className="subtle">
        Dates use Asia/Dhaka. Export includes up to 1,000 filtered orders,
        financial amounts in poisha and no customer contact details.
      </p>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {!data && !error && <p role="status">Loading orders…</p>}
      {data && (
        <>
          <div
            className="panel table-wrap"
            role="region"
            aria-label="Filtered orders"
            tabIndex={0}
          >
            <table>
              <thead>
                <tr>
                  {[
                    "Order",
                    "Customer",
                    "Destination",
                    "Total",
                    "Payment",
                    "Status",
                    "",
                  ].map((s, i) => (
                    <th key={i}>{s}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.items.map((o: Order) => (
                  <tr key={o.id}>
                    <td>
                      {o.id}
                      <small>
                        {o.created_at
                          ? new Date(o.created_at).toLocaleDateString("en-BD", {
                              timeZone: "Asia/Dhaka",
                            })
                          : "Unknown legacy date"}
                      </small>
                    </td>
                    <td>
                      {o.customer.name}
                      <small>{o.customer.phone}</small>
                    </td>
                    <td>
                      {o.customer.district}
                      <small>{o.method}</small>
                    </td>
                    <td>{money(o.total)}</td>
                    <td>{o.payment}</td>
                    <td>
                      <span className="status">{o.status}</span>
                      <small>Verification: {o.review_status}</small>
                    </td>
                    <td>
                      <button
                        className="text-button"
                        disabled={busy}
                        onClick={async () => {
                          setBusy(true);
                          try {
                            await onOpen(o.id);
                          } catch (e: any) {
                            setError(e.message);
                          } finally {
                            setBusy(false);
                          }
                        }}
                      >
                        Manage ↗
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!data.items.length && (
              <p className="empty">No orders match this view.</p>
            )}
          </div>
          <nav className="pills" aria-label="Order pages">
            <button
              className="button secondary"
              disabled={history.length === 1}
              onClick={() => setHistory((h) => h.slice(0, -1))}
            >
              Previous orders
            </button>
            <span>Page {history.length}</span>
            <button
              className="button secondary"
              disabled={!data.nextCursor}
              onClick={() => setHistory((h) => [...h, data.nextCursor])}
            >
              Next orders
            </button>
          </nav>
        </>
      )}
    </section>
  );
}
