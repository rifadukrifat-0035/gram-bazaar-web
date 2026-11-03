"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Leaf,
  LayoutDashboard,
  Package,
  ShoppingBag,
  Settings,
  BarChart3,
  LogOut,
  ArrowUpRight,
  Plus,
  Search,
  Download,
  Truck,
  FileText,
} from "lucide-react";
import { api, money } from "./client";
import { Timeline } from "./Timeline";
import { transitions } from "@/lib/domain";
export default function Admin() {
  const [notes,setNotes]=useState<any[]>([]),[reviews,setReviews]=useState<any[]>([]);
  const [now] = useState(() => Date.now());
  const [user, setUser] = useState<any>(undefined),
    [tab, setTab] = useState("Overview"),
    [error, setError] = useState(""),
    [success, setSuccess] = useState(""),
    [products, setProducts] = useState<any[]>([]),
    [orders, setOrders] = useState<any[]>([]),
    [overview, setOverview] = useState<any>(null),
    [catalog, setCatalog] = useState<any>(null),
    [editing, setEditing] = useState<any>(null),
    [selected, setSelected] = useState<any>(null),
    [search, setSearch] = useState(""),
    [filter, setFilter] = useState("all"),
    [period, setPeriod] = useState("30");
  useEffect(() => {
    api("auth/me").then((d) => setUser(d.user));
  }, []);
  async function load() {
    try {
      const c = await api("catalog");
      setCatalog(c);
      setProducts(await api("admin/products"));
      if (user?.role !== "inventory") setOrders(await api("admin/orders"));
      if (["owner", "admin"].includes(user?.role))
        {setOverview(await api("admin/overview"));setNotes(await api("admin/customers"));setReviews(await api("admin/reviews"));}
    } catch (e: any) {
      setError(e.message);
    }
  }
  useEffect(() => {
    if (user && user.role !== "customer") load();
  }, [user]);
  async function save(path: string, data: any) {
    try {
      await api(path, data);
      setError("");
      setSuccess("Saved successfully");
      await load();
      return true;
    } catch (e: any) {
      setError(e.message);
      return false;
    }
  }
  if (user === undefined)
    return <div className="empty">Loading administration…</div>;
  if (!user || user.role === "customer")
    return (
      <div className="admin-login">
        <Link className="brand" href="/bn">
          <Leaf />
          <span>
            gram bazaar<small>OWNER WORKSPACE</small>
          </span>
        </Link>
        <form
          className="panel"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              const d = await api(
                "auth/login",
                Object.fromEntries(new FormData(e.currentTarget)),
              );
              if (d.user.role === "customer")
                throw new Error("Staff access required");
              setUser(d.user);
              setError("");
            } catch (e: any) {
              setError(e.message);
            }
          }}
        >
          <p className="eyebrow">PRIVATE BUSINESS WORKSPACE</p>
          <h1>Welcome back.</h1>
          <p className="subtle">Sign in to manage your seasonal business.</p>
          <label>
            Email
            <input name="email" type="email" required autoComplete="username" />
          </label>
          <label>
            Password
            <input
              name="password"
              type="password"
              required
              minLength={10}
              autoComplete="current-password"
            />
          </label>
          <button className="button full">
            Sign in securely <ArrowUpRight size={18} />
          </button>
          {error && <p className="error">{error}</p>}
          <small>
            No default admin password. Create the owner with the setup command.
          </small>
        </form>
        <Link href="/bn">← Back to storefront</Link>
      </div>
    );
  const owner = ["owner", "admin"].includes(user.role);
  const tabs = owner
    ? ["Overview", "Orders", "Products","Customers", "Analytics", "Settings"]
    : user.role === "inventory"
      ? ["Products"]
      : ["Orders", "Products"];
  const view = tabs.includes(tab) ? tab : tabs[0];
  const filtered = orders.filter(
    (o) =>
      (filter === "all" || o.status === filter) &&
      (o.id + " " + o.customer.name + " " + o.customer.phone)
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  const all = overview?.orders || [];
  const recent = all.filter(
    (o: any) => now - new Date(o.created_at).getTime() < +period * 86400000,
  );
  const delivered = recent.filter((o: any) => o.status === "delivered");
  const sum = (arr: any[], key: string) => arr.reduce((s, o) => s + o[key], 0);
  const metrics = [
    ["Orders", recent.length],
    ["Delivered sales", money(sum(delivered, "subtotal"))],
    [
      "Pending COD",
      money(
        sum(
          recent.filter(
            (o: any) =>
              !["cancelled", "returned", "refunded"].includes(o.status) &&
              o.payment === "pending",
          ),
          "total",
        ),
      ),
    ],
    [
      "Settled COD",
      money(
        sum(
          recent.filter((o: any) => o.payment === "settled"),
          "total",
        ),
      ),
    ],
  ];
  function exportCSV() {
    const rows = [
      [
        "Order",
        "Customer",
        "Phone",
        "Status",
        "Payment",
        "Total BDT",
        "Created",
      ],
      ...filtered.map((o) => [
        o.id,
        o.customer.name,
        o.customer.phone,
        o.status,
        o.payment,
        o.total / 100,
        o.created_at,
      ]),
    ];
    const csv = rows
      .map((r) =>
        r
          .map(
            (v) =>
              '"' +
              String(v)
                .replace(/^[=+@-]/, "'$&")
                .replace(/"/g, '""') +
              '"',
          )
          .join(","),
      )
      .join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }),
    );
    a.download = "gram-bazaar-orders.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  }
  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <Link className="brand" href="/bn">
          <Leaf />
          <span>
            gram bazaar<small>BUSINESS WORKSPACE</small>
          </span>
        </Link>
        <p className="eyebrow">MANAGE YOUR BUSINESS</p>
        <nav>
          {tabs.map((name, i) => {
            const Icon = (
              {
                Overview: LayoutDashboard,
                Orders: ShoppingBag,
                Products: Package,
                Customers:ShoppingBag,
                Analytics: BarChart3,
                Settings: Settings,
              } as any
            )[name];
            return (
              <button
                key={name}
                className={view === name ? "active" : ""}
                onClick={() => {
                  setTab(name);
                  setSelected(null);
                  setEditing(null);
                  setError("");
                  setSuccess("");
                }}
              >
                <Icon size={19} />
                {name}
              </button>
            );
          })}
        </nav>
        <div className="sidebar-bottom">
          <span className="badge">Development edition</span>
          <p>Demo catalogue · real local records</p>
          <Link href="/en">
            Visit storefront <ArrowUpRight size={16} />
          </Link>
          <button
            onClick={async () => {
              await api("auth/logout", {});
              setUser(null);
            }}
          >
            <LogOut size={16} /> Sign out
          </button>
        </div>
      </aside>
      <div className="admin-content">
        <div className="admin-top">
          <span>
            Workspace / <b>{view}</b>
          </span>
          <span>
            {user.name} · {user.role}
          </span>
        </div>
        <section className="admin-main">
          <div className="section-title">
            <div>
              <p className="eyebrow">GRAM BAZAAR · ASIA / DHAKA</p>
              <h1>
                {view === "Overview" ? "Your business, at a glance." : view}
              </h1>
              <p className="subtle">
                {view === "Overview"
                  ? "A clear view of your orders, stock and seasonal sales."
                  : "Manage your business records. Changes are saved to the database."}
              </p>
            </div>
            {view === "Overview" && (
              <select
                value={period}
                onChange={(e) => setPeriod(e.target.value)}
              >
                <option value="1">Last 24 hours</option>
                <option value="7">Last 7 days</option>
                <option value="30">Last 30 days</option>
                <option value="3650">All time</option>
              </select>
            )}
            {view === "Products" && owner && (
              <button
                className="button"
                onClick={() =>
                  setEditing({
                    id: "",
                    sku: "",
                    en: "",
                    bn: "",
                    description_en: "",
                    description_bn: "",
                    category: catalog?.categories[0]?.id || "jaggery",
                    price: 0,
                    cost: 0,
                    stock: 0,
                    threshold: 5000,
                    status: "draft",
                    weights: [500, 1000],
                    image: "/jaggery.svg",
                    featured: false,
                  })
                }
              >
                <Plus size={18} /> Add product
              </button>
            )}
          </div>
          {error && (
            <div className="error alert" role="alert">
              {error}
            </div>
          )}
          {success && (
            <div className="success alert" role="status">
              {success}
            </div>
          )}
          {view === "Overview" && (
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
                <div className="panel"><h2>Fulfilment and inventory</h2>{Object.entries({...Object.fromEntries(["awaiting","confirmed","packing","ready","shipped","delivered","cancelled"].map(status=>[status,recent.filter((o:any)=>o.status===status).length])),"Available products":products.filter(p=>p.status==="active"&&p.stock>p.reserved).length,"Unavailable products":products.filter(p=>p.status!=="active"||p.stock<=p.reserved).length,"Today’s visitor sessions":overview?.traffic?.today||0,"Today’s page views":overview?.traffic?.todayViews||0,"Today’s orders":all.filter((o:any)=>new Date(o.created_at).toLocaleDateString("en-CA",{timeZone:"Asia/Dhaka"})===new Date(now).toLocaleDateString("en-CA",{timeZone:"Asia/Dhaka"})).length}).map(([k,v])=><div className="total" key={k}><span>{k}</span><b>{String(v)}</b></div>)}</div>
                <div className="panel">
                  <div className="section-title">
                    <h2>Recent orders</h2>
                    <button
                      className="text-button"
                      onClick={() => setTab("Orders")}
                    >
                      View all ↗
                    </button>
                  </div>
                  {orders.length ? (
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
                            <td>
                              <span className="status">{o.status}</span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    <div className="empty">
                      <ShoppingBag />
                      <h3>Your first order starts here</h3>
                      <p>
                        Place a test order on the storefront to verify the
                        complete flow.
                      </p>
                    </div>
                  )}
                </div>
                <div className="panel">
                  <h2>Stock attention</h2>
                  {products
                    .filter(
                      (p) =>
                        p.stock - p.reserved <= p.threshold ||
                        p.status !== "active",
                    )
                    .map((p) => (
                      <div className="stock-row" key={p.id}>
                        <img src={p.image} alt="" />
                        <span>
                          {p.en}
                          <small>
                            {(p.stock - p.reserved) / 1000} kg available ·{" "}
                            {p.status}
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
                    <h3>{money(sum(delivered, "subtotal"))}</h3>
                  </div>
                  <div>
                    <small>Shipping charged on delivered orders</small>
                    <h3>{money(sum(delivered, "shipping"))}</h3>
                  </div>
                  <div>
                    <small>Product margin estimate before shipping costs</small>
                    <h3>
                      {money(
                        sum(delivered, "subtotal") - sum(delivered, "cost"),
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
                  Revenue is counted only for delivered orders. COD collected
                  and settled are separate payment states. Product margin
                  excludes courier costs, overhead and taxes; it is not audited
                  profit.
                </p>
              </div>
            </>
          )}
          {view === "Orders" && (
            <>
              <div className="filters">
                <input
                  placeholder="Search reference, customer or phone"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                <select
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                >
                  <option value="all">All statuses</option>
                  {Object.keys(transitions).map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
                <button className="button secondary" onClick={exportCSV}>
                  <Download size={17} /> Export CSV
                </button>
              </div>
              <div className="panel table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Order</th>
                      <th>Customer</th>
                      <th>Destination</th>
                      <th>Total</th>
                      <th>Payment</th>
                      <th>Status</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((o) => (
                      <tr key={o.id}>
                        <td>
                          {o.id}
                          <small>
                            {new Date(o.created_at).toLocaleDateString(
                              "en-BD",
                              { timeZone: "Asia/Dhaka" },
                            )}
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
                        </td>
                        <td>
                          <button
                            className="text-button"
                            onClick={() => setSelected(o)}
                          >
                            Manage ↗
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {!filtered.length && (
                  <p className="empty">No orders match this view.</p>
                )}
              </div>
              {selected && (
                <div className="panel order-edit">
                  <div className="section-title">
                    <h2>{selected.id}</h2>
                    <button
                      className="text-button"
                      onClick={() => window.print()}
                    >
                      Print invoice
                    </button>
                    <button
                      className="text-button"
                      onClick={() => setSelected(null)}
                    >
                      Close
                    </button>
                  </div>
                  <p>
                    {selected.customer.name} · {selected.customer.phone}
                  </p>
                  <p>
                    {selected.customer.address || selected.customer.hub},{" "}
                    {selected.customer.district}
                  </p>
                  {selected.items.map((i: any, k: number) => (
                    <p key={k}>
                      {i.en} · {i.weight / 1000} kg × {i.quantity} —{" "}
                      {money(i.total)}
                    </p>
                  ))}
                  <p>
                    Total: <b>{money(selected.total)}</b> · Payment:{" "}
                    {selected.payment}
                  </p>
                  <Timeline history={selected.history} />
                  <div className="pills">
                    {transitions[selected.status]?.map((s) => (
                      <button
                        key={s}
                        onClick={async () => {
                          if (
                            await save("admin/order", {
                              id: selected.id,
                              status: s,
                            })
                          )
                            setSelected(null);
                        }}
                      >
                        Move to {s}
                      </button>
                    ))}
                  </div>
                  <h3>Manual courier details</h3>
                  <form
                    className="form-grid"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const f = Object.fromEntries(
                        new FormData(e.currentTarget),
                      );
                      await save("admin/order", {
                        id: selected.id,
                        shipment: {
                          courier: f.courier,
                          reference: f.reference,
                          cost: Math.round(Number(f.cost) * 100),
                        },
                      });
                      setSelected(null);
                    }}
                  >
                    <label>
                      Courier
                      <input
                        name="courier"
                        defaultValue={selected.shipment.courier}
                        required
                      />
                    </label>
                    <label>
                      Tracking reference
                      <input
                        name="reference"
                        defaultValue={selected.shipment.reference}
                        required
                      />
                    </label>
                    <label>
                      Courier cost (BDT)
                      <input
                        name="cost"
                        type="number"
                        step=".01"
                        min="0"
                        defaultValue={(selected.shipment.cost || 0) / 100}
                      />
                    </label>
                    <button className="button">Save shipment</button>
                  </form>
                  {owner && (
                    <div className="pills">
                      {(
                        {
                          pending: ["collected"],
                          collected: ["settled", "refunded"],
                          settled: ["refunded"],
                          refunded: [],
                        } as any
                      )[selected.payment].map((p: string) => (
                        <button
                          key={p}
                          onClick={async () => {
                            if (
                              await save("admin/order", {
                                id: selected.id,
                                payment: p,
                              })
                            )
                              setSelected(null);
                          }}
                        >
                          Mark COD {p}
                        </button>
                      ))}
                    </div>
                  )}
                  <p className="subtle">
                    Returns are quarantined, not automatically returned to
                    sellable stock. After inspection, adjust product stock
                    explicitly.
                  </p>
                </div>
              )}
            </>
          )}
          {view === "Products" && (
            <>
              <div className="panel table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th>Price/kg</th>
                      <th>On hand</th>
                      <th>Reserved</th>
                      <th>Available</th>
                      <th>Status</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {products.map((p) => (
                      <tr key={p.id}>
                        <td>
                          <div className="stock-row">
                            <img src={p.image} alt="" />
                            <span>
                              {p.en}
                              <small>
                                {p.bn} · {p.sku}
                              </small>
                            </span>
                          </div>
                        </td>
                        <td>{money(p.price)}</td>
                        <td>{p.stock / 1000} kg</td>
                        <td>{p.reserved / 1000} kg</td>
                        <td>{(p.stock - p.reserved) / 1000} kg</td>
                        <td>
                          <span className="status">{p.status}</span>
                        </td>
                        <td>
                          <button
                            className="text-button"
                            onClick={() => setEditing(p)}
                          >
                            Edit ↗
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {editing && (
                <form
                  className="panel"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const f: any = Object.fromEntries(
                      new FormData(e.currentTarget),
                    );
                    const v = {
                      ...editing,
                      ...f,
                      price: Math.round(+f.price * 100),
                      cost: Math.round(+f.cost * 100),
                      stock: Math.round(+f.stock * 1000),
                      threshold: Math.round(+f.threshold * 1000),
                      weights: f.weights.split(",").map(Number),
                      featured: f.featured === "on",
                    };
                    if (await save("admin/product", v)) setEditing(null);
                  }}
                >
                  <div className="section-title">
                    <h2>Product editor</h2>
                    <button type="button" onClick={() => setEditing(null)}>
                      Close
                    </button>
                  </div>
                  <div className="form-grid">
                    {[
                      ["id", "Product ID"],
                      ["sku", "SKU"],
                      ["en", "English name"],
                      ["bn", "বাংলা নাম"],
                      ["description_en", "English description"],
                      ["description_bn", "বাংলা বিবরণ"],
                    ].map(([k, label]) => (
                      <label key={k}>
                        {label}
                        <input
                          name={k}
                          defaultValue={editing[k]}
                          required
                          readOnly={k === "id" && !!editing.created_at}
                        />
                      </label>
                    ))}
                    <label>
                      Category
                      <select name="category" defaultValue={editing.category}>
                        {catalog?.categories.map((c: any) => (
                          <option key={c.id} value={c.id}>
                            {c.en}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Availability
                      <select name="status" defaultValue={editing.status}>
                        {[
                          "active",
                          "coming",
                          "seasonal",
                          "draft",
                          "discontinued",
                        ].map((s) => (
                          <option key={s}>{s}</option>
                        ))}
                      </select>
                    </label>
                    {[
                      ["price", "Price / kg (BDT)", 100],
                      ["cost", "Cost / kg (BDT)", 100],
                      ["stock", "On-hand stock (kg)", 1000],
                      ["threshold", "Low-stock threshold (kg)", 1000],
                    ].map(([k, l, d]: any) => (
                      <label key={k}>
                        {l}
                        <input
                          name={k}
                          type="number"
                          min="0"
                          step=".01"
                          defaultValue={editing[k] / d}
                          required
                        />
                      </label>
                    ))}
                    <label>
                      Package weights (grams, comma-separated)
                      <input
                        name="weights"
                        defaultValue={editing.weights.join(",")}
                        required
                      />
                    </label>
                    <label>
                      Image path or HTTPS URL
                      <input
                        name="image"
                        value={editing.image}
                        onChange={(e) =>
                          setEditing({ ...editing, image: e.target.value })
                        }
                        required
                      />
                    </label>
                    <label>
                      Upload product photograph (PNG/JPEG/WebP, max 2 MB)
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          if (file.size > 2000000) {
                            setError("Maximum upload size is 2 MB");
                            return;
                          }
                          try {
                            const encoded = await new Promise<string>(
                              (resolve, reject) => {
                                const reader = new FileReader();
                                reader.onload = () =>
                                  resolve(String(reader.result).split(",")[1]);
                                reader.onerror = reject;
                                reader.readAsDataURL(file);
                              },
                            );
                            const r = await api("admin/media", {
                              data: encoded,
                            });
                            setEditing({ ...editing, image: r.url });
                            setSuccess(
                              "Photo uploaded. Save the product to apply it.",
                            );
                          } catch (e: any) {
                            setError(e.message);
                          }
                        }}
                      />
                    </label>
                    <label className="check">
                      <input
                        type="checkbox"
                        name="featured"
                        defaultChecked={editing.featured}
                      />
                      Featured product
                    </label>
                  </div>
                  <button className="button">Save product</button>
                  <p className="subtle">
                    Prices use integer poisha; bulk inventory uses integer
                    grams. Image uploads are limited to PNG, JPEG and WebP, up
                    to 2 MB.
                  </p>
                </form>
              )}
              {owner && (
                <form
                  className="panel form-grid"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (
                      await save(
                        "admin/category",
                        Object.fromEntries(new FormData(e.currentTarget)),
                      )
                    )
                      e.currentTarget?.reset();
                  }}
                >
                  <h3 className="span2">Add or update category</h3>
                  <label>
                    Category ID
                    <input name="id" required />
                  </label>
                  <label>
                    English name
                    <input name="en" required />
                  </label>
                  <label>
                    বাংলা নাম
                    <input name="bn" required />
                  </label>
                  <button className="button">Save category</button>
                </form>
              )}
            </>
          )}
          {view==="Customers" && <div className="panel"><h2>Customers and order history</h2><p className="subtle">Grouped by the normalized contact number in the latest 500 orders.</p>{Array.from(new Set(orders.map(o=>o.customer.phone))).map(phone=>{const history=orders.filter(o=>o.customer.phone===phone);return <details key={phone} className="panel"><summary>{history[0].customer.name} · {phone} · {history.length} orders</summary>{history.map(o=><div key={o.id} className="total"><span>{o.id} · {o.status}</span><b>{money(o.total)}</b></div>)}<form onSubmit={async e=>{e.preventDefault();await save("admin/customers",{phone,note:new FormData(e.currentTarget).get("note")})}}><label>Private staff note<textarea name="note" defaultValue={notes.find(n=>n.phone===phone)?.note||""} maxLength={1500}/></label><button className="button">Save note</button></form></details>})}{!orders.length&&<p>No customers with orders yet.</p>}</div>}
          {view === "Analytics" && (
            <><div className="metric-grid">{Object.entries({"Today’s visitor sessions":overview?.traffic?.today,"7-day visitor sessions":overview?.traffic?.week,"30-day visitor sessions":overview?.traffic?.month,"Today’s page views":overview?.traffic?.todayViews,"Consented completed orders":overview?.traffic?.completed,"Session conversion":(overview?.traffic?.conversion||0).toFixed(1)+"%"}).map(([name,value])=><div className="metric" key={name}><span>{name}</span><strong>{String(value??0)}</strong></div>)}</div><div className="panel"><h2>Traffic sources</h2>{overview?.traffic?.sources?.map(([source,views]:any)=><div key={source} className="total">{source}<b>{views} views</b></div>)}<p className="subtle">A visitor session represents one consenting browser tab. Conversion is the share of observed page-view sessions that placed an order within the 30-day window.</p></div>
              <div className="metric-grid">
                {[
                  [
                    "Page views",
                    (overview?.events || []).reduce(
                      (s: number, e: any) => s + e.views,
                      0,
                    ),
                  ],
                  [
                    "Daily sessions summed",
                    (overview?.events || []).reduce(
                      (s: number, e: any) => s + e.sessions,
                      0,
                    ),
                  ],
                  [
                    "Cart additions",
                    (overview?.events || []).reduce(
                      (s: number, e: any) => s + e.carts,
                      0,
                    ),
                  ],
                  [
                    "Checkout starts",
                    (overview?.events || []).reduce(
                      (s: number, e: any) => s + e.checkouts,
                      0,
                    ),
                  ],
                ].map(([l, v]) => (
                  <div className="metric" key={l}>
                    <span>{l}</span>
                    <strong>{v}</strong>
                    <small>Last 30 days · consented events</small>
                  </div>
                ))}
              </div>
              <div className="panel">
                <h2>Daily traffic</h2>
                <div className="traffic-chart">
                  {overview?.events.map((e: any) => (
                    <div key={e.day}>
                      <span
                        style={{
                          height: Math.max(
                            3,
                            (e.views /
                              Math.max(
                                ...overview.events.map((x: any) => x.views),
                                1,
                              )) *
                              150,
                          ),
                        }}
                        title={e.views + " views"}
                      />
                      <small>{e.day.slice(5)}</small>
                      <b>{e.views}</b>
                    </div>
                  ))}
                </div>
                {!overview?.events.length && (
                  <p>
                    No consented events yet. No estimates or simulated visitors
                    are displayed.
                  </p>
                )}
              </div>
              <div className="panel">
                <h2>Most viewed pages</h2>
                {overview?.top.map((r: any) => (
                  <div className="total" key={r.path}>
                    <span>{r.path}</span>
                    <b>{r.views}</b>
                  </div>
                ))}
                <p className="subtle">
                  Sessions are anonymous browser-tab sessions, not unique
                  people. Consent refusal, blockers and browser resets limit
                  coverage. Real-time active visitors and cross-device identity
                  are not inferred.
                </p>
              </div>
            </>
          )}
          {view === "Settings" && catalog && (
            <><section className="panel"><h2>Review moderation</h2>{reviews.length===0?<p>No submitted reviews.</p>:reviews.map(r=><div key={r.id} className="panel"><strong>{r.product_id} · {r.rating}/5 · {r.moderation}</strong><p>{r.message}</p>{["approved","hidden"].map(m=><button className="button secondary" key={m} onClick={()=>save("admin/reviews",{id:r.id,moderation:m})}>{m==="approved"?"Publish":"Hide"}</button>)}</div>)}</section>
              <form
                className="panel"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const f: any = Object.fromEntries(
                    new FormData(e.currentTarget),
                  );
                  await save("admin/settings", {
                    key: "shipping",
                    value: {
                      home: {
                        enabled: f.home_enabled === "on",
                        base: Math.round(+f.home_base * 100),
                        outsideBase: Math.round(+f.home_outside*100),
                        extra: Math.round(+f.home_extra * 100),
                      },
                      hub: {
                        enabled: f.hub_enabled === "on",
                        base: Math.round(+f.hub_base * 100),
                        outsideBase: Math.round(+f.hub_outside*100),
                        extra: Math.round(+f.hub_extra * 100),
                      },
                      hubs: f.hubs
                        .split("\n")
                        .map((s: string) => s.trim())
                        .filter(Boolean),
                    },
                  });
                }}
              >
                <h2>Delivery configuration</h2>
                <p className="subtle">
                  Demo rates use the destination district. Rajshahi district and other districts have separate first-kilogram charges.
                </p>
                <div className="form-grid">
                  {["home", "hub"].map((m) => (
                    <div key={m}>
                      <h3>{m === "home" ? "Home delivery" : "Hub pickup"}</h3>
                      <label className="check">
                        <input
                          name={m + "_enabled"}
                          type="checkbox"
                          defaultChecked={catalog.shipping[m].enabled}
                        />
                        Enabled
                      </label>
                      <label>
                        Rajshahi district, first kg (BDT)
                        <input
                          type="number"
                          name={m + "_base"}
                          defaultValue={catalog.shipping[m].base / 100}
                          min="0"
                          required
                        />
                      </label>
                      <label>
                        Other districts, first kg (BDT)
                        <input type="number" name={m+"_outside"} min="0" required defaultValue={(catalog.shipping[m].outsideBase??catalog.shipping[m].base)/100}/>
                      </label><label>Each additional kg (BDT)
                        <input
                          type="number"
                          name={m + "_extra"}
                          defaultValue={catalog.shipping[m].extra / 100}
                          min="0"
                          required
                        />
                      </label>
                    </div>
                  ))}
                  <label className="span2">
                    Supported pickup hubs, one per line
                    <textarea
                      name="hubs"
                      defaultValue={catalog.shipping.hubs.join("\n")}
                    />
                  </label>
                </div>
                <button className="button">Save delivery settings</button>
              </form>
              <form
                className="panel"
                onSubmit={async (e) => {
                  e.preventDefault();
                  await save("admin/settings", {
                    key: "content",
                    value: Object.fromEntries(new FormData(e.currentTarget)),
                  });
                }}
              >
                <h2>Storefront content & translations</h2>
                <div className="form-grid">
                  {Object.entries(catalog.content).map(([k, v]: any) => (
                    <label key={k}>
                      {k.replaceAll("_", " ")}
                      <textarea name={k} defaultValue={v} />
                    </label>
                  ))}
                </div>
                <button className="button">Save website content</button>
              </form>
              <div className="panel">
                <h2>Integrations</h2>
                <p>
                  COD: enabled · Courier: manual · Email/SMS: disabled · Online
                  payment: disabled.
                </p>
                <p>
                  No external messages are sent. Configure and verify merchant
                  APIs before activating provider adapters.
                </p>
              </div>
              <div className="panel">
                <h2>Recent audit trail</h2>
                {overview?.audit.map((a: any, i: number) => (
                  <div className="total" key={i}>
                    <span>
                      {a.action}
                      <small>{JSON.stringify(a.detail)}</small>
                    </span>
                    <small>
                      {new Date(a.created_at).toLocaleString("en-BD", {
                        timeZone: "Asia/Dhaka",
                      })}
                    </small>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
