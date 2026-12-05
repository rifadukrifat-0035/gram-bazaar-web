import { money } from "../client";
import type { Order } from "../admin-data";
export default function Invoice({ order }: { order: Order }) {
  return (
    <section className="invoice" aria-label="Order invoice">
      <h3>Gram Bazaar — Order invoice</h3>
      <p>
        {order.id} · Created{" "}
        {order.created_at
          ? new Date(order.created_at).toLocaleString("en-BD", {
              timeZone: "Asia/Dhaka",
            })
          : "Unknown"}{" "}
        (Asia/Dhaka)
      </p>
      <p>
        {order.customer.name} · {order.customer.phone}
      </p>
      <p>
        {order.customer.address || order.customer.hub},{" "}
        {order.customer.district} · {order.method}
      </p>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Product</th>
              <th>Package (kg)</th>
              <th>Quantity</th>
              <th>Line total</th>
            </tr>
          </thead>
          <tbody>
            {order.items.map((i, k) => (
              <tr key={k}>
                <td>{i.en}</td>
                <td>{i.weight / 1000}</td>
                <td>{i.quantity}</td>
                <td>{money(i.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        Product subtotal: {money(order.subtotal)} · Shipping charged:{" "}
        {money(order.shipping)}
      </p>
      <p>
        Total: <b>{money(order.total)}</b> · COD payment: {order.payment} ·
        Order: {order.status}
      </p>
      <p className="subtle">
        Payment state is recorded separately from delivery. This invoice does
        not certify collection of pending COD.
      </p>
    </section>
  );
}
