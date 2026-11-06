import {
  orderPage,
  financialReport,
  exportOrders,
  customerRecord,
  trafficAggregates,
} from "@/lib/reporting";
import {
  listNotifications,
  acknowledgeNotification,
  operationalSweep,
  processOutboxBatch,
  previewNotification,
  lowStockEvent,
} from "@/lib/outbox";
import { isDeepStrictEqual } from "node:util";
import {
  shipmentSchema,
  recordShipment,
  publicShipment,
  ShipmentConflictError,
} from "@/lib/shipments";
import {
  shippingSettingsSchema,
  ShippingConflictError,
} from "@/lib/shipping-rules";
import {
  adjustInventory,
  inventoryOverview,
  recordProductStockEdit,
} from "@/lib/inventory";
import { purchaseRulesSchema } from "@/lib/purchase-rules";
import { readCart, writeCart, reorderDraft } from "@/lib/cart";
import { galleryError } from "@/lib/gallery";
import {
  ContentConflictError,
  invalidChangedContentImage,
} from "@/lib/content-images";
import { listMedia } from "@/lib/media-list";
import { getCatalog } from "@/lib/catalog";
import { randomUUID, randomBytes } from "node:crypto";
import { z } from "zod";
import { query, transaction } from "@/lib/db";
import {
  hash,
  passwordHashAsync,
  passwordMatchesAsync,
  rateLimit,
  userFor,
  requireRole,
} from "@/lib/auth";
import { createOrder, updateOrder, audit } from "@/lib/orders";
import { phone, productSchema } from "@/lib/domain";
import { ApiRequest, json } from "./request";

const staff = ["owner", "admin", "orders", "inventory"];

export async function dispatchApiRequest(req: Request, parsed: ApiRequest) {
  const { path, route, mut, body: b } = parsed;
  if (route.startsWith("media/") && !mut) {
    const m = (
      await query("SELECT mime,data FROM media WHERE id=$1", [path[1]])
    ).rows[0];
    if (!m) return json({ error: "Not found" }, 404);
    return new Response(Buffer.from(m.data, "base64"), {
      headers: {
        "Content-Type": m.mime,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "public, max-age=86400",
        "Content-Security-Policy": "default-src 'none'",
      },
    });
  }
  if (route === "catalog" && !mut) return json(await getCatalog());
  if (route === "auth/me" && !mut) return json({ user: await userFor(req) });
  if (route === "auth/logout" && mut) {
    const t = req.headers
      .get("cookie")
      ?.match(/(?:^|; )gram_session=([^;]+)/)?.[1];
    if (t) await query("DELETE FROM sessions WHERE token=$1", [hash(t)]);
    const r = json({ ok: true });
    r.cookies.set("gram_session", "", { maxAge: 0, path: "/" });
    return r;
  }
  if (route === "auth/logout-all" && mut) {
    const u = await userFor(req);
    if (!u) throw new Error("Forbidden");
    await query("DELETE FROM sessions WHERE user_id=$1", [u.id]);
    const r = json({ ok: true });
    r.cookies.set("gram_session", "", { maxAge: 0, path: "/" });
    return r;
  }
  if (["auth/login", "auth/register"].includes(route) && mut) {
    const v = z
      .object({
        email: z
          .email()
          .max(200)
          .transform((s) => s.toLowerCase()),
        password: z.string().min(10).max(128),
        name: z.string().min(2).max(100).optional(),
      })
      .parse(b);
    await rateLimit("login:" + v.email, 15);
    await rateLimit("login-global", 300, 60);
    let u = (await query("SELECT * FROM users WHERE email=$1", [v.email]))
      .rows[0];
    const token = randomBytes(32).toString("hex");
    if (route === "auth/register") {
      if (u || !v.name)
        throw new Error("Unable to register with these details");
      const id = randomUUID();
      const derivedPassword = await passwordHashAsync(v.password);
      // An account and its initial session commit atomically.
      await transaction(async (db) => {
        await db.query(
          "INSERT INTO users(id,email,name,password) VALUES($1,$2,$3,$4)",
          [id, v.email, v.name, derivedPassword],
        );
        await db.query(
          "INSERT INTO sessions(token,user_id,expires_at) VALUES($1,$2,now()+interval '7 days')",
          [hash(token), id],
        );
      });
      u = { id, name: v.name, email: v.email, role: "customer" };
    } else {
      if (!u || !(await passwordMatchesAsync(v.password, u.password)))
        throw new Error("Invalid email or password");
      await query(
        "INSERT INTO sessions(token,user_id,expires_at) VALUES($1,$2,now()+interval '7 days')",
        [hash(token), u.id],
      );
    }
    const r = json({
      user: { id: u.id, name: u.name, email: u.email, role: u.role },
    });
    r.cookies.set("gram_session", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 604800,
    });
    return r;
  }
  if (route === "orders" && mut) {
    await rateLimit("orders-global", 100, 60);
    const u = await userFor(req);
    return json(await createOrder(b, u?.id || null), 201);
  }
  if (route === "track" && mut) {
    await rateLimit("track-global", 150, 60);
    const v = z
      .object({ id: z.string().max(30), token: z.string().max(100) })
      .parse(b);
    const o = (
      await query(
        "SELECT id,items,subtotal,shipping,total,status,payment,method,shipment,history,created_at FROM orders WHERE id=$1 AND token_hash=$2",
        [v.id, hash(v.token)],
      )
    ).rows[0];
    if (!o) return json({ error: "Order not found / অর্ডার পাওয়া যায়নি" }, 404);
    return json({ ...o, shipment: publicShipment(o.shipment) });
  }
  if (route === "account/cart") {
    const u = await requireRole(req, ["customer", ...staff]);
    if (!mut) {
      const snapshot = await readCart(u.id);
      return json(
        parsed.url.searchParams.get("versioned") === "1"
          ? snapshot
          : snapshot.items.map(({ id, weight, quantity }) => ({
              id,
              weight,
              quantity,
            })),
      );
    }
    const version = z
      .number()
      .int()
      .min(0)
      .optional()
      .parse(b.expectedRevision);
    if (version !== undefined && b.accountId !== u.id)
      throw new Error("Forbidden");
    return json(await writeCart(u.id, b.items, version));
  }
  if (route === "account/reorder" && mut) {
    const u = await requireRole(req, ["customer", ...staff]);
    const id = z.string().min(1).max(80).parse(b.orderId);
    return json(await reorderDraft(u.id, id));
  }

  if (route === "account/preferences") {
    const u = await requireRole(req, ["customer", ...staff]);
    if (!mut)
      return json(
        (
          await query("SELECT language FROM preferences WHERE user_id=$1", [
            u.id,
          ])
        ).rows[0] || { language: "bn" },
      );
    const v = z.enum(["bn", "en"]).parse(b.language);
    await query(
      "INSERT INTO preferences(user_id,language) VALUES($1,$2) ON CONFLICT(user_id) DO UPDATE SET language=$2",
      [u.id, v],
    );
    return json({ ok: true });
  }
  if (route === "account/review" && mut) {
    const u = await requireRole(req, ["customer", ...staff]);
    const v = z
      .object({
        order: z.string(),
        product: z.string(),
        rating: z.number().int().min(1).max(5),
        message: z.string().trim().min(3).max(1000),
      })
      .parse(b);
    const order = (
      await query(
        "SELECT items FROM orders WHERE id=$1 AND user_id=$2 AND status='delivered'",
        [v.order, u.id],
      )
    ).rows[0];
    if (!order?.items.some((i: any) => i.id === v.product))
      throw new Error("Forbidden");
    await query(
      "INSERT INTO reviews(id,order_id,user_id,product_id,rating,message) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(order_id,product_id) DO UPDATE SET rating=$5,message=$6,moderation='pending'",
      [randomUUID(), v.order, u.id, v.product, v.rating, v.message],
    );
    return json({ ok: true });
  }
  if (route === "account" && !mut) {
    const u = await requireRole(req, ["customer", ...staff]);
    const page = await orderPage(parsed.url, { userId: u.id });
    return json({ user: u, orders: page.items, nextCursor: page.nextCursor });
  }

  if (route === "account" && mut) {
    const u = await requireRole(req, ["customer", ...staff]);
    if (b.accountId !== undefined && b.accountId !== u.id)
      throw new Error("Forbidden");
    const v = z
      .object({ addresses: z.array(z.string().max(500)).max(5) })
      .parse(b);
    await query("UPDATE users SET addresses=$1 WHERE id=$2", [
      JSON.stringify(v.addresses),
      u.id,
    ]);
    return json({ ok: true });
  }
  if (route === "events" && mut) {
    const v = z
      .object({
        session: z.string().uuid(),
        kind: z.enum(["pageview", "cart", "checkout"]),
        path: z.string().max(200),
        source: z.string().max(100),
      })
      .parse(b);
    await rateLimit("event:" + v.session, 120, 60);
    await query(
      "INSERT INTO events(id,session,kind,path,source) VALUES($1,$2,$3,$4,$5)",
      [randomUUID(), v.session, v.kind, v.path.split("?")[0], v.source],
    );
    return json({ ok: true });
  }
  if (route.startsWith("admin/")) {
    const u = await requireRole(req, staff);
    if (route === "admin/notifications" && !mut)
      return json(await listNotifications(parsed.url, u.role));
    if (route === "admin/notifications/preview" && !mut) {
      const id = z
        .string()
        .min(1)
        .max(100)
        .parse(parsed.url.searchParams.get("id"));
      const locale = z
        .enum(["bn", "en"])
        .parse(parsed.url.searchParams.get("locale") ?? "en");
      return json(await previewNotification(id, u.role, locale));
    }
    if (route === "admin/notifications/acknowledge" && mut) {
      const value = z
        .object({ id: z.string().min(1).max(100) })
        .strict()
        .parse(b);
      return json(await acknowledgeNotification(value.id, u));
    }
    if (route === "admin/notifications/sweep" && mut) {
      await requireRole(req, ["owner", "admin"]);
      await rateLimit("outbox:" + u.id, 20, 60);
      const value = z
        .object({
          days: z.number().int().min(1).max(365).optional(),
          limit: z.number().int().min(1).max(100).optional(),
        })
        .strict()
        .parse(b);
      const result = await operationalSweep(value.days ?? 7, value.limit ?? 50);
      await audit({ query }, u.id, "notifications.reviewed", result);
      return json(result);
    }
    if (route === "admin/notifications/process" && mut) {
      await requireRole(req, ["owner", "admin"]);
      await rateLimit("outbox:" + u.id, 20, 60);
      const value = z
        .object({ limit: z.number().int().min(1).max(50).optional() })
        .strict()
        .parse(b);
      const result = await processOutboxBatch({ limit: value.limit ?? 20 });
      await audit({ query }, u.id, "notifications.internal_worker", result);
      return json({ ...result, providersEnabled: false });
    }
    if (route === "admin/notifications/retry" && mut) {
      await requireRole(req, ["owner", "admin"]);
      throw new Error(
        "External notification delivery is disabled; nothing was queued.",
      );
    }
    if (route === "admin/customers") {
      await requireRole(req, ["owner", "admin"]);
      if (!mut) {
        if (parsed.url.searchParams.has("phone"))
          return json(await customerRecord(parsed.url));
        return json([]); // Legacy callers receive a bounded empty list; exact contact lookup is required.
      }
      const v = z
        .object({
          phone,
          note: z.string().max(1500),
        })
        .parse(b);
      await query(
        "INSERT INTO customer_notes(phone,note) VALUES($1,$2) ON CONFLICT(phone) DO UPDATE SET note=$2",
        [v.phone, v.note],
      );
      await audit({ query }, u.id, "customer.note_saved", { phone: v.phone });
      return json({ ok: true });
    }
    if (route === "admin/reviews") {
      await requireRole(req, ["owner", "admin"]);
      if (!mut)
        return json(
          (
            await query(
              "SELECT id,product_id,rating,message,moderation FROM reviews ORDER BY created_at DESC LIMIT 100",
            )
          ).rows,
        );
      const v = z
        .object({ id: z.string(), moderation: z.enum(["approved", "hidden"]) })
        .parse(b);
      await query("UPDATE reviews SET moderation=$1 WHERE id=$2", [
        v.moderation,
        v.id,
      ]);
      return json({ ok: true });
    }
    if (route === "admin/reports" && !mut) {
      await requireRole(req, ["owner", "admin"]);
      return json(await financialReport(parsed.url));
    }
    if (route === "admin/orders/export" && !mut) {
      await requireRole(req, ["owner", "admin"]);
      await rateLimit("export:" + u.id, 20, 60);
      const csv = await exportOrders(parsed.url);
      return new Response(csv, {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": "attachment; filename=gram-bazaar-orders.csv",
          "Cache-Control": "no-store",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }
    if (route === "admin/overview" && !mut) {
      await requireRole(req, ["owner", "admin"]);
      const reportUrl = new URL(parsed.url);
      const days = z.coerce
        .number()
        .int()
        .min(1)
        .max(3650)
        .parse(parsed.url.searchParams.get("days") ?? 30);
      const today = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Dhaka",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date());
      const from = new Date(today + "T00:00:00+06:00");
      from.setUTCDate(from.getUTCDate() - (days - 1));
      reportUrl.searchParams.set(
        "from",
        new Intl.DateTimeFormat("en-CA", {
          timeZone: "Asia/Dhaka",
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        }).format(from),
      );
      const report = await financialReport(reportUrl),
        traffic = await trafficAggregates();
      return json({
        ...traffic,
        report,
        orders: [],
        audit: (
          await query(
            "SELECT action,detail,created_at FROM audit ORDER BY created_at DESC,id DESC LIMIT 30",
          )
        ).rows,
      });
    }
    if (route === "admin/orders" && !mut) {
      await requireRole(req, ["owner", "admin", "orders"]);
      const page = await orderPage(parsed.url);
      return json(
        parsed.url.searchParams.get("versioned") === "1" ? page : page.items,
      );
    }
    if (route === "admin/order" && !mut) {
      await requireRole(req, ["owner", "admin", "orders"]);
      const id = z
        .string()
        .min(1)
        .max(80)
        .parse(parsed.url.searchParams.get("id"));
      const order = (
        await query(
          `SELECT id,customer,items,total,subtotal,shipping${["owner", "admin"].includes(u.role) ? ",cost" : ""},status,payment,method,shipment,history,created_at FROM orders WHERE id=$1`,
          [id],
        )
      ).rows[0];
      if (!order) return json({ error: "Order not found" }, 404);
      return json({
        ...order,
        shipmentEvents: (
          await query(
            "SELECT id,detail,created_at FROM shipment_events WHERE order_id=$1 ORDER BY created_at DESC,id DESC LIMIT 50",
            [id],
          )
        ).rows,
      });
    }
    if (route === "admin/order" && mut) {
      await requireRole(req, ["owner", "admin", "orders"]);
      const v = z
        .object({
          id: z.string(),
          status: z.string().optional(),
          shipment: shipmentSchema.optional(),
          payment: z
            .enum(["pending", "collected", "settled", "refunded"])
            .optional(),
        })
        .parse(b);
      if ([v.status, v.payment, v.shipment].filter(Boolean).length !== 1)
        throw new Error("Submit one order action at a time");
      if (v.status) return json(await updateOrder(v.id, v.status, u.id));
      await transaction(async (db) => {
        const o = (
          await db.query("SELECT * FROM orders WHERE id=$1 FOR UPDATE", [v.id])
        ).rows[0];
        if (!o) throw new Error("Order not found");
        if (v.payment) {
          if (!["owner", "admin"].includes(u.role))
            throw new Error("Forbidden");
          const allowed: Record<string, string[]> = {
            pending: ["collected"],
            collected: ["settled", "refunded"],
            settled: ["refunded"],
            refunded: [],
          };
          if (
            !allowed[o.payment]?.includes(v.payment) ||
            !["delivered", "returned", "refunded"].includes(o.status)
          )
            throw new Error("Invalid payment transition");
          await db.query("UPDATE orders SET payment=$1 WHERE id=$2", [
            v.payment,
            v.id,
          ]);
        }
        if (v.shipment) {
          if (b.expectedShipment === undefined)
            throw new ShipmentConflictError();
          {
            const expected = z
              .record(z.string().max(50), z.unknown())
              .parse(b.expectedShipment);
            const matches = (
              await db.query(
                "SELECT shipment=$1::jsonb AS matches FROM orders WHERE id=$2",
                [JSON.stringify(expected), v.id],
              )
            ).rows[0]?.matches;
            if (!matches) throw new ShipmentConflictError();
          }
          await recordShipment(db, o, v.shipment, u.id);
        }
        await audit(db, u.id, "order.details", v);
      });
      return json({ ok: true });
    }
    if (route === "admin/media" && !mut) {
      await requireRole(req, ["owner", "admin"]);
      return json(await listMedia(parsed.url));
    }
    if (route === "admin/media" && mut) {
      await requireRole(req, ["owner", "admin"]);
      const v = z.object({ data: z.string().max(2800000) }).parse(b);
      const bytes = Buffer.from(v.data, "base64");
      if (bytes.length > 2000000)
        throw new Error("Maximum upload size is 2 MB");
      let mime = "";
      if (
        bytes
          .subarray(0, 8)
          .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
      )
        mime = "image/png";
      else if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255)
        mime = "image/jpeg";
      else if (
        bytes.subarray(0, 4).toString() === "RIFF" &&
        bytes.subarray(8, 12).toString() === "WEBP"
      )
        mime = "image/webp";
      if (!mime) throw new Error("Upload PNG, JPEG or WebP only");
      const id = randomUUID();
      await transaction(async (db) => {
        await db.query("INSERT INTO media(id,mime,data) VALUES($1,$2,$3)", [
          id,
          mime,
          v.data,
        ]);
        await audit(db, u.id, "media.uploaded", { id, bytes: bytes.length });
      });
      return json({ url: "/api/media/" + id });
    }
    if (route === "admin/inventory" && !mut) {
      await requireRole(req, ["owner", "admin", "inventory"]);
      const days = z.coerce
        .number()
        .int()
        .min(1)
        .max(365)
        .parse(parsed.url.searchParams.get("days") ?? 7);
      const productId = z
        .string()
        .max(80)
        .optional()
        .parse(parsed.url.searchParams.get("product") ?? undefined);
      return json(await inventoryOverview(days, productId));
    }
    if (route === "admin/inventory/adjust" && mut) {
      await requireRole(req, ["owner", "admin", "inventory"]);
      return json(await adjustInventory(b, u));
    }
    if (route === "admin/products" && !mut)
      return json(
        (
          await query(
            `SELECT id,sku,en,bn,description_en,description_bn,category,price,stock,reserved,quarantined,threshold,status,weights,image,featured,gallery,min_quantity,max_quantity,quantity_step,delivery_rules,created_at${["owner", "admin"].includes(u.role) ? ",cost" : ""} FROM products ORDER BY created_at,id`,
          )
        ).rows,
      );
    if (route === "admin/product" && mut) {
      await requireRole(req, ["owner", "admin", "inventory"]);
      if (u.role === "inventory" && Object.hasOwn(b, "gallery"))
        throw new Error("Forbidden");
      // Inventory edits never receive or echo procurement cost. Preserve it under the row lock.
      if (u.role === "inventory" && Object.hasOwn(b, "cost"))
        throw new Error("Forbidden");
      const v = productSchema.parse(
        u.role === "inventory" ? { ...b, cost: 0 } : b,
      );
      await transaction(async (db) => {
        const old = (
          await db.query("SELECT * FROM products WHERE id=$1 FOR UPDATE", [
            v.id,
          ])
        ).rows[0];
        if (old && v.stock < old.reserved)
          throw new Error("Stock cannot be below reserved quantity");
        if (u.role === "inventory" && (!old || v.price !== old.price))
          throw new Error("Forbidden");
        if (u.role === "inventory") v.cost = old.cost;
        if (
          u.role === "inventory" &&
          v.delivery_rules !== undefined &&
          !isDeepStrictEqual(v.delivery_rules, old?.delivery_rules ?? {})
        )
          throw new Error("Forbidden");
        const rules = purchaseRulesSchema.parse({
          min_quantity: v.min_quantity ?? old?.min_quantity ?? 1,
          max_quantity: v.max_quantity ?? old?.max_quantity ?? 50,
          quantity_step: v.quantity_step ?? old?.quantity_step ?? 1,
        });
        if (
          u.role === "inventory" &&
          old &&
          Object.entries(rules).some(([key, value]) => value !== old[key])
        )
          throw new Error("Forbidden");
        if (
          old &&
          v.stock !== old.stock &&
          (!v.stock_reason || v.stock_reason.length < 8)
        )
          throw new Error(
            "Explain the stock change with a reason of at least eight characters",
          );
        const gallery = v.gallery ?? old?.gallery ?? [];
        const invalidGallery = galleryError(gallery, v.image);
        if (invalidGallery) throw new Error(invalidGallery);
        await db.query(
          "INSERT INTO products(id,sku,en,bn,description_en,description_bn,category,price,cost,stock,threshold,status,weights,image,featured,gallery,min_quantity,max_quantity,quantity_step,delivery_rules) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20) ON CONFLICT(id) DO UPDATE SET sku=$2,en=$3,bn=$4,description_en=$5,description_bn=$6,category=$7,price=$8,cost=$9,stock=$10,threshold=$11,status=$12,weights=$13,image=$14,featured=$15,gallery=$16,min_quantity=$17,max_quantity=$18,quantity_step=$19,delivery_rules=$20",
          [
            v.id,
            v.sku,
            v.en,
            v.bn,
            v.description_en,
            v.description_bn,
            v.category,
            v.price,
            v.cost,
            v.stock,
            v.threshold,
            v.status,
            JSON.stringify(v.weights),
            v.image,
            v.featured,
            JSON.stringify(gallery),
            rules.min_quantity,
            rules.max_quantity,
            rules.quantity_step,
            JSON.stringify(v.delivery_rules ?? old?.delivery_rules ?? {}),
          ],
        );
        if (old)
          await recordProductStockEdit(
            db,
            u.id,
            v.id,
            old.stock,
            v.stock,
            old.quarantined,
            v.stock_reason,
          );
        else if (v.stock)
          await recordProductStockEdit(
            db,
            u.id,
            v.id,
            0,
            v.stock,
            0,
            v.stock_reason || "Initial product stock",
          );
        if (old)
          await lowStockEvent(db, {
            key: `product:${v.id}:stock:${randomUUID()}`,
            productId: v.id,
            before: old.stock - old.reserved,
            after: v.stock - old.reserved,
            threshold: v.threshold,
          });
        await audit(db, u.id, "product.saved", { id: v.id });
      });
      return json({ ok: true });
    }
    if (route === "admin/category" && mut) {
      await requireRole(req, ["owner", "admin"]);
      const v = z
        .object({
          id: z.string().regex(/^[a-z0-9-]+$/),
          en: z.string().min(2).max(100),
          bn: z.string().min(2).max(100),
        })
        .parse(b);
      await query(
        "INSERT INTO categories(id,en,bn) VALUES($1,$2,$3) ON CONFLICT(id) DO UPDATE SET en=$2,bn=$3",
        [v.id, v.en, v.bn],
      );
      return json({ ok: true });
    }
    if (route === "admin/settings" && mut) {
      await requireRole(req, ["owner", "admin"]);
      const key = z.enum(["shipping", "content"]).parse(b.key);
      const value =
        key === "shipping"
          ? shippingSettingsSchema.parse(b.value)
          : z.record(z.string().max(50), z.string().max(5000)).parse(b.value);
      const expectedContent =
        key === "content"
          ? z
              .record(z.string().max(50), z.string().max(5000))
              .parse(b.expectedContent)
          : undefined;
      await transaction(async (db) => {
        if (key === "shipping") {
          if (b.expectedShipping === undefined)
            throw new ShippingConflictError();
          const expected = z
            .record(z.string().max(50), z.unknown())
            .parse(b.expectedShipping);
          const row = (
            await db.query(
              "SELECT value,value=$1::jsonb AS matches FROM settings WHERE key='shipping' FOR UPDATE",
              [JSON.stringify(expected)],
            )
          ).rows[0];
          if (!row?.matches) throw new ShippingConflictError();
          // Legacy rate edits retain new restrictions unless explicitly supplied.
          for (const field of ["zones", "allowUnlisted"] as const)
            if (
              !Object.hasOwn(b.value, field) &&
              row?.value[field] !== undefined
            )
              (value as any)[field] = row.value[field];
          shippingSettingsSchema.parse(value);
        }
        if (key === "content") {
          const row = (
            await db.query(
              "SELECT value, value=$1::jsonb AS matches FROM settings WHERE key='content' FOR UPDATE",
              [JSON.stringify(expectedContent)],
            )
          ).rows[0];
          if (!row?.matches) throw new ContentConflictError();
          const previous = row.value;
          if (
            invalidChangedContentImage(
              value as Record<string, string>,
              previous,
            )
          )
            throw new Error(
              "Changed image fields require a valid public path or HTTPS URL",
            );
        }
        await db.query("UPDATE settings SET value=$1 WHERE key=$2", [
          JSON.stringify(value),
          key,
        ]);
        await audit(db, u.id, "settings.saved", { key });
      });
      return json({ ok: true });
    }
  }
  return json({ error: "Not found" }, 404);
}
