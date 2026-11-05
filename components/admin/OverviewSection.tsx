import { ShoppingBag } from "lucide-react";
import { money } from "../client";
import { type Order, type Overview, type Product, sumOrders } from "../admin-data";

type OverviewSectionProps = {
  metrics: (string | number)[][];
  recent: any[];
  all: any[];
  delivered: any[];
  products: Product[];
  overview: Overview | null;
  orders: Order[];
  now: number;
  onViewOrders: () => void;
};

export function OverviewSection({
  metrics,
  recent,
  all,
  delivered,
  products,
  overview,
  orders,
  now,
  onViewOrders,
}: OverviewSectionProps) {
  return (
    <>
      <div className="metric-grid">
        {metrics.map(([label, value]) => (
          <div className="metric" key={label}>
            <span>{label}</span>
            <strong>{value}</strong>
            <small>Selected reporting period</small>
          </div>
        ))}
      </div>
      <div className="dashboard-grid">
        <div className="panel">
          <h2>Fulfilment and inventory</h2>
          {Object.entries({
            ...Object.fromEntries(
              [
                "awaiting",
                "confirmed",
                "packing",
                "ready",
                "shipped",
                "delivered",
                "cancelled",
              ].map((status) => [
                status,
                recent.filter((o: any) => o.status === status).length,
              ]),
            ),
            "Available products": products.filter(
              (p) => p.status === "active" && p.stock > p.reserved,
            ).length,
            "Unavailable products": products.filter(
              (p) => p.status !== "active" || p.stock <= p.reserved,
            ).length,
            "Today’s visitor sessions": overview?.traffic?.today || 0,
            "Today’s page views": overview?.traffic?.todayViews || 0,
            "Today’s orders": all.filter(
              (o: any) =>
                new Date(o.created_at).toLocaleDateString("en-CA", {
                  timeZone: "Asia/Dhaka",
                }) ===
                new Date(now).toLocaleDateString("en-CA", {
                  timeZone: "Asia/Dhaka",
                }),
            ).length,
          }).map(([k, v]) => (
            <div className="total" key={k}>
              <span>{k}</span>
              <b>{String(v)}</b>
            </div>
          ))}
        </div>
        <div className="panel">
          <div className="section-title">
            <h2>Recent orders</h2>
            <button className="text-button" onClick={onViewOrders}>
              View all ↗
            </button>
          </div>
          {orders.length ? (
            <div className="table-wrap" role="region" aria-label="Recent orders" tabIndex={0}><table>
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
                    <td>
                      <span className="status">{o.status}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          ) : (
            <div className="empty">
              <ShoppingBag />
              <h3>Your orders will appear here</h3>
              <p>
                New orders will appear here for review and fulfilment.
              </p>
            </div>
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
        <div className="metric-grid">
          <div>
            <small>Delivered product revenue</small>
            <h3>{money(sumOrders(delivered, "subtotal"))}</h3>
          </div>
          <div>
            <small>Shipping charged on delivered orders</small>
            <h3>{money(sumOrders(delivered, "shipping"))}</h3>
          </div>
          <div>
            <small>Product margin estimate before shipping costs</small>
            <h3>
              {money(
                sumOrders(delivered, "subtotal") -
                  sumOrders(delivered, "cost"),
              )}
            </h3>
          </div>
          <div>
            <small>Returned / refunded orders</small>
            <h3>
              {
                recent.filter((o: any) =>
                  ["returned", "refunded"].includes(o.status),
                ).length
              }
            </h3>
          </div>
        </div>
        <p className="subtle">
          Revenue is counted only for delivered orders. COD collected and
          settled are separate payment states. Product margin excludes courier
          costs, overhead and taxes; it is not audited profit.
        </p>
      </div>
    </>
  );
}
