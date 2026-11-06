"use client";
import { useEffect, useState } from "react";
import { api } from "../client";
import { randomId } from "@/lib/browser-id";
import { availability, availabilityLabel } from "@/lib/purchase-rules";
export default function InventoryConsole({
  role,
  onChanged,
}: {
  role: string;
  onChanged: () => Promise<void>;
}) {
  const [data, setData] = useState<any>(null),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [days, setDays] = useState("7"),
    [product, setProduct] = useState(""),
    [key, setKey] = useState(randomId),
    [busy, setBusy] = useState(false);
  const refresh = async () =>
    setData(
      await api(
        "admin/inventory?days=" +
          days +
          (product ? "&product=" + encodeURIComponent(product) : ""),
      ),
    );
  useEffect(() => {
    let active = true;
    api(
      "admin/inventory?days=" +
        days +
        (product ? "&product=" + encodeURIComponent(product) : ""),
    )
      .then((d) => {
        if (active) setData(d);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [days, product]);
  return (
    <div className="inventory-workspace">
      <div className="panel">
        <h2>Sellable stock and quarantine</h2>
        <p className="subtle">
          Bulk stock is shared across package weights. Reserved stock cannot be
          removed. Quarantine is outside sellable stock. Preorders and automatic
          COD expiry are OFF.
        </p>
        <div
          className="table-wrap"
          tabIndex={0}
          role="region"
          aria-label="Inventory balances"
        >
          <table>
            <thead>
              <tr>
                <th>Product</th>
                <th>Sellable on hand</th>
                <th>Reserved</th>
                <th>Available</th>
                <th>Quarantine</th>
                <th>Availability</th>
              </tr>
            </thead>
            <tbody>
              {data?.products.map((p: any) => (
                <tr key={p.id}>
                  <td>
                    {p.en}
                    <small>{p.bn}</small>
                  </td>
                  <td>{p.stock / 1000} kg</td>
                  <td>{p.reserved / 1000} kg</td>
                  <td>{(p.stock - p.reserved) / 1000} kg</td>
                  <td>{p.quarantined / 1000} kg</td>
                  <td>
                    {availabilityLabel(
                      availability({ ...p, stock: p.stock - p.reserved }),
                      "en",
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="subtle">
          Up to 200 products; recent 50 movements below. No historical balance
          is invented for legacy records.
        </p>
      </div>
      <form
        className="panel"
        aria-label="Record inventory adjustment"
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const f = Object.fromEntries(new FormData(form));
          setBusy(true);
          setError("");
          setMessage("");
          try {
            await api("admin/inventory/adjust", {
              key,
              productId: f.product,
              kind: f.kind,
              grams: Math.round(Number(f.kg) * 1000),
              reason: f.reason,
              ...(f.order ? { orderId: f.order } : {}),
            });
            setKey(randomId());
            setMessage(
              "Inventory movement recorded. No external service was contacted.",
            );
            form.reset();
            await refresh();
            await onChanged();
          } catch (e: any) {
            setError(e.message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <h2>Record an inventory movement</h2>
        <div className="form-grid">
          <label>
            Product
            <select name="product" required>
              {data?.products.map((p: any) => (
                <option key={p.id} value={p.id}>
                  {p.en}
                </option>
              ))}
            </select>
          </label>
          <label>
            Movement reason
            <select name="kind">
              <option value="damage_quarantine">
                Damaged — move to quarantine
              </option>
              <option value="return_quarantine">
                Received return — quarantine only
              </option>
              <option value="spoiled">Spoiled — remove sellable stock</option>
              <option value="correction_add">
                Correction — add sellable stock
              </option>
              <option value="correction_remove">
                Correction — remove sellable stock
              </option>
              {["owner", "admin"].includes(role) && (
                <option value="resale">
                  Inspected and approved for resale
                </option>
              )}
            </select>
          </label>
          <label>
            Weight (kg)
            <input
              name="kg"
              type="number"
              min="0.001"
              max="100000"
              step="0.001"
              required
            />
          </label>
          <label>
            Returned order reference (required for a received return)
            <input name="order" maxLength={80} />
          </label>
          <label className="span2">
            Explanation
            <textarea name="reason" minLength={8} maxLength={500} required />
          </label>
        </div>
        <button className="button" disabled={busy}>
          {busy ? "Recording…" : "Record movement"}
        </button>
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
      <div className="panel">
        <h2>Recent stock movements</h2>
        <label>
          Filter movements by product
          <select value={product} onChange={(e) => setProduct(e.target.value)}>
            <option value="">All products</option>
            {data?.products.map((p: any) => (
              <option key={p.id} value={p.id}>
                {p.en}
              </option>
            ))}
          </select>
        </label>
        {!data ? (
          <p role="status">Loading inventory…</p>
        ) : !data.movements.length ? (
          <p>No recorded movements.</p>
        ) : (
          <div
            className="table-wrap"
            tabIndex={0}
            role="region"
            aria-label="Stock movement history"
          >
            <table>
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Kind</th>
                  <th>Sellable delta</th>
                  <th>Quarantine delta</th>
                  <th>Reason</th>
                  <th>Time (Dhaka)</th>
                </tr>
              </thead>
              <tbody>
                {data.movements.map((m: any) => (
                  <tr key={m.id}>
                    <td>
                      {m.product_id}
                      <small>{m.order_id}</small>
                    </td>
                    <td>{m.kind}</td>
                    <td>{m.delta / 1000} kg</td>
                    <td>{m.quarantine_delta / 1000} kg</td>
                    <td>{m.reason || "No reason recorded (legacy)"}</td>
                    <td>
                      {new Date(m.created_at).toLocaleString("en-BD", {
                        timeZone: "Asia/Dhaka",
                      })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <div className="panel">
        <h2>Awaiting-confirmation review queue</h2>
        <label>
          Older than (days)
          <input
            type="number"
            min="1"
            max="365"
            value={days}
            onChange={(e) => setDays(e.target.value)}
          />
        </label>
        <p className="subtle">
          Review up to 50 oldest awaiting orders. Confirmation keeps
          reservations; cancellation releases them and dispatch consumes them.
          No order is cancelled or expired automatically.
        </p>
        {data?.aging.length ? (
          data.aging.map((o: any) => (
            <p key={o.id}>
              {o.id} ·{" "}
              {new Date(o.created_at).toLocaleString("en-BD", {
                timeZone: "Asia/Dhaka",
              })}
            </p>
          ))
        ) : (
          <p>No awaiting orders in this age range.</p>
        )}
      </div>
    </div>
  );
}
