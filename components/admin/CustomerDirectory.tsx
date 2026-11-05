"use client";
import { useState } from "react";
import { api, money } from "../client";
export default function CustomerDirectory({
  onOpen,
}: {
  onOpen: (id: string) => Promise<void>;
}) {
  const [search, setSearch] = useState(""),
    [data, setData] = useState<any>(null),
    [history, setHistory] = useState<(string | null)[]>([null]),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false),
    [note, setNote] = useState("");
  async function load(contact: string, cursors: (string | null)[] = [null]) {
    if (data && note !== data.note) {
      setError("Save or discard the private note before changing records.");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const q = new URLSearchParams({ phone: contact, limit: "25" });
      if (cursors.at(-1)) q.set("before", cursors.at(-1)!);
      const r = await api("admin/customers?" + q);
      setData(r);
      setNote(r.note);
      setHistory(cursors);
    } catch (e: any) {
      setError(e.message);
      setData(null);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel">
      <h2>Customers and order history</h2>
      <p className="subtle">
        Look up an exact normalized Bangladesh contact number. Summary covers
        all recorded orders for that number; history is paginated. Matching a
        number is an operational grouping, not proof of personal identity.
      </p>
      <form
        className="filters"
        onSubmit={(e) => {
          e.preventDefault();
          void load(search);
        }}
      >
        <label>
          Customer phone
          <input
            type="tel"
            value={search}
            maxLength={30}
            required
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <button className="button" disabled={busy}>
          Find customer
        </button>
      </form>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="success">
          {message}
        </p>
      )}
      {busy && <p role="status">Loading customer record…</p>}
      {data && !busy && (
        <>
          <h3>{data.phone}</h3>
          <p>
            {data.summary.orders} orders · {data.summary.delivered} delivered ·{" "}
            {data.summary.returned} returned · Delivered order value{" "}
            {money(data.summary.delivered_value)}
          </p>
          {data.items.map((o: any) => (
            <div className="total" key={o.id}>
              <button
                className="text-button"
                onClick={async () => {
                  try {
                    await onOpen(o.id);
                  } catch (e: any) {
                    setError(e.message);
                  }
                }}
              >
                {o.id} · {o.status}
              </button>
              <b>{money(o.total)}</b>
            </div>
          ))}
          {!data.items.length && <p>No orders recorded for this number.</p>}
          <nav className="pills" aria-label="Customer order pages">
            <button
              className="button secondary"
              disabled={history.length === 1}
              onClick={() => load(data.phone, history.slice(0, -1))}
            >
              Previous history
            </button>
            <span>Page {history.length}</span>
            <button
              className="button secondary"
              disabled={!data.nextCursor}
              onClick={() => load(data.phone, [...history, data.nextCursor])}
            >
              Next history
            </button>
          </nav>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              setError("");
              try {
                await api("admin/customers", { phone: data.phone, note });
                setData((old: any) => ({ ...old, note }));
                setMessage("Private staff note saved");
              } catch (e: any) {
                setError(e.message);
              } finally {
                setBusy(false);
              }
            }}
          >
            <label>
              Private staff note
              <textarea
                aria-label="Private staff note"
                value={note}
                maxLength={1500}
                onChange={(e) => setNote(e.target.value)}
              />
            </label>
            <button className="button" disabled={busy}>
              Save note
            </button>
            <button
              type="button"
              className="text-button"
              disabled={busy || note === data.note}
              onClick={() => {
                setNote(data.note);
                setError("");
              }}
            >
              Discard note changes
            </button>
          </form>
        </>
      )}
    </section>
  );
}
