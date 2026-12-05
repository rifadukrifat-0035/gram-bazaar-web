"use client";
import { useEffect, useState } from "react";
import { api, money } from "../client";
export default function Reports() {
  const [filters, setFilters] = useState<Record<string, string>>({}),
    [data, setData] = useState<any>(null),
    [error, setError] = useState("");
  const query = new URLSearchParams(filters).toString();
  useEffect(() => {
    let active = true;
    setData(null);
    setError("");
    api("admin/reports?" + query)
      .then((r) => {
        if (active) setData(r);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [query]);
  return (
    <section aria-label="Financial reports">
      <div className="panel">
        <h2>Financial reporting</h2>
        <div className="filters">
          {["from", "to"].map((k) => (
            <label key={k}>
              {k === "from" ? "Report from (Dhaka)" : "Report to (Dhaka)"}
              <input
                type="date"
                value={filters[k] ?? ""}
                onChange={(e) =>
                  setFilters((f) => {
                    const next = { ...f };
                    if (e.target.value) next[k] = e.target.value;
                    else delete next[k];
                    return next;
                  })
                }
              />
            </label>
          ))}
        </div>
        <p className="subtle">
          Date range selects order creation dates in Asia/Dhaka; figures reflect
          current recorded states, not historical cash-flow dates. Gross product
          sales exclude cancelled, returned and refunded orders. Delivered
          revenue and cost include only delivered orders whose payment is not
          marked refunded. Collected and settled COD are separate balances.
          Estimated product margin excludes courier costs, tax and overhead; it
          is not audited profit.
        </p>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        {!data && !error && <p role="status">Loading financial report…</p>}
        {data && (
          <>
            <div className="metric-grid">
              {Object.entries(data.totals).map(([key, value]) => (
                <div className="metric" key={key}>
                  <span>{key.replaceAll("_", " ")}</span>
                  <strong>
                    {/orders|unknown/.test(key)
                      ? String(value)
                      : money(Number(value))}
                  </strong>
                </div>
              ))}
              <div className="metric">
                <span>Estimated delivered product margin</span>
                <strong>
                  {money(
                    data.totals.delivered_product_revenue -
                      data.totals.delivered_product_cost,
                  )}
                </strong>
              </div>
            </div>
            <p>
              Cash refunds and overhead expenses: not recorded in an approved
              accounting ledger; no amount is inferred from a status. Shipping
              cost includes only explicitly recorded costs, across the selected
              orders. Unknown costs are counted separately.
            </p>
            <div
              className="table-wrap"
              role="region"
              aria-label="Sales by date"
              tabIndex={0}
            >
              <table>
                <caption>Sales by order date — most recent 90 dates</caption>
                <thead>
                  <tr>
                    <th>Dhaka date</th>
                    <th>Orders</th>
                    <th>Delivered product revenue</th>
                  </tr>
                </thead>
                <tbody>
                  {data.daily.map((d: any) => (
                    <tr key={d.day ?? "unknown"}>
                      <td>{d.day ?? "Unknown legacy date"}</td>
                      <td>{d.orders}</td>
                      <td>{money(d.delivered_product_revenue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div
              className="table-wrap"
              role="region"
              aria-label="Sales by product"
              tabIndex={0}
            >
              <table>
                <caption>
                  Delivered product/category snapshots — top 100 combinations;
                  older orders without breakdown are excluded
                </caption>
                <thead>
                  <tr>
                    <th>Product / category</th>
                    <th>Weight (kg)</th>
                    <th>Revenue</th>
                    <th>Product cost</th>
                  </tr>
                </thead>
                <tbody>
                  {data.products.map((p: any, i: number) => (
                    <tr key={i}>
                      <td>
                        {p.name}
                        <small>
                          {p.product_id} · {p.category}
                        </small>
                      </td>
                      <td>{p.grams / 1000}</td>
                      <td>{money(p.delivered_product_revenue)}</td>
                      <td>{money(p.snapshotted_product_cost)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!data.products.length && (
                <p>No delivered product breakdown in this range.</p>
              )}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
