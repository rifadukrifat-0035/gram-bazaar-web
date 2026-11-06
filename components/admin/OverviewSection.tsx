import { money } from "../client";
import type { Overview, Product, Order } from "../admin-data";
export function OverviewSection({
  products,
  overview,
  orders,
  onViewOrders,
}: {
  products: Product[];
  overview: Overview | null;
  orders: Order[];
  onViewOrders: () => void;
}) {
  const t = overview?.report?.totals;
  return (
    <>
      <div className="metric-grid">
        {[
          ["Orders", t?.orders ?? 0],
          ["Delivered sales", money(t?.delivered_product_revenue ?? 0)],
          ["Pending COD", money(t?.pending_cod ?? 0)],
          ["Settled COD", money(t?.settled_cod ?? 0)],
        ].map(([label, value]) => (
          <div className="metric" key={label}>
            <span>{label}</span>
            <strong>{value}</strong>
            <small>Selected reporting period · Dhaka dates</small>
          </div>
        ))}
      </div>
      <div className="dashboard-grid">
        <div className="panel">
          <h2>Fulfilment and inventory</h2>
          {overview?.report?.byStatus?.map((r: any) => (
            <div className="total" key={r.status}>
              <span>{r.status}</span>
              <b>{r.count}</b>
            </div>
          ))}
          <div className="total">
            <span>Available products</span>
            <b>
              {
                products.filter(
                  (p) => p.status === "active" && p.stock > p.reserved,
                ).length
              }
            </b>
          </div>
          <div className="total">
            <span>Today’s visitor sessions</span>
            <b>{overview?.traffic?.today ?? 0}</b>
          </div>
          <div className="total">
            <span>Today’s page views</span>
            <b>{overview?.traffic?.todayViews ?? 0}</b>
          </div>
        </div>
        <div className="panel">
          <div className="section-title">
            <h2>Recent orders</h2>
            <button className="text-button" onClick={onViewOrders}>
              View all ↗
            </button>
          </div>
          {orders.length ? (
            <div
              className="table-wrap"
              role="region"
              aria-label="Recent orders"
              tabIndex={0}
            >
              <table>
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Customer</th>
                    <th>Amount</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.slice(0, 6).map((o) => (
                    <tr key={o.id}>
                      <td>{o.id}</td>
                      <td>{o.customer.name}</td>
                      <td>{money(o.total)}</td>
                      <td>{o.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="empty">Your orders will appear here</p>
          )}
        </div>
        <div className="panel">
          <h2>Stock attention</h2>
          {products
            .filter(
              (p) =>
                p.stock - p.reserved <= p.threshold || p.status !== "active",
            )
            .map((p) => (
              <div className="stock-row" key={p.id}>
                <img src={p.image} alt="" />
                <span>
                  {p.en}
                  <small>
                    {(p.stock - p.reserved) / 1000} kg available · {p.status}
                  </small>
                </span>
              </div>
            ))}
        </div>
      </div>
      <div className="panel">
        <h2>Financial definitions</h2>
        <p>
          Revenue is counted only for delivered orders. Collected and settled
          COD remain separate states. Product margin is an estimate before
          courier costs, overhead and taxes; it is not audited profit. Open
          Reports for all aggregate definitions, unknown costs and product/date
          breakdowns.
        </p>
      </div>
    </>
  );
}
