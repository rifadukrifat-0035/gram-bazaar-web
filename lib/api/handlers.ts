import { setRuntimeScope, withinRuntimeScope } from "@/lib/runtime-scope";
import { publicTracking } from "@/lib/tracking";
import { hasRuntimeTrackingProjection, trackingFields } from "@/lib/tracking-query";
import { reviewActionSchema, dispatchEligible } from "@/lib/order-review";
import {
  bookCourierPayloadSchema,
  courierSnapshot,
  dispatchReconcileActionSchema,
  reconcileCourierSchema,
  initiateCourierBooking,
  reconcileCourierBooking,
} from "@/lib/courier-dispatch";
import { publicOrderItems, publicCustomer, publicOrderHistory } from "@/lib/public-order";
import { retentionPreview } from "@/lib/retention-preview";
import { analyticsPathGroup, analyticsSourceGroup } from "@/lib/analytics-dimensions";
import { serviceReady } from "@/lib/readiness";
import {prepareUploadedImage,ImageUploadError} from "@/lib/media-image";
import { inspectMfaRetirement } from "@/lib/mfa-retirement";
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
import { supportsCurrentWeightPricing } from "@/lib/product-package";
import { readCart, writeCart, reorderDraft } from "@/lib/cart";
import { galleryError } from "@/lib/gallery";
import {
  ContentConflictError,
  invalidChangedContentImage,
} from "@/lib/content-images";
import { listMedia } from "@/lib/media-list";
import { getCatalog } from "@/lib/catalog";
import { randomUUID, randomBytes } from "node:crypto";
import { z } from "@/lib/zod-config";
import { query, transaction, type DB } from "@/lib/db";
import {
  hash,
  passwordHashAsync,
  passwordMatchesAsync,
  readPasswordAccount,
  lockPasswordAccount,
  rateLimit,
  userFor,
  requireRole,
} from "@/lib/auth";
import { createOrder, updateOrder, reviewOrder, audit } from "@/lib/orders";
import {
  PRIVILEGED_ROLES, staffNeedsMfa, mfaKeyring, newTotpSecret,
  encryptMfaSecret, decryptMfaSecretWithKeyring, verifiedTotpStep,
  provisioningUri, generateRecoveryCodes, recoveryCodeHashV2, recoveryCodeCandidates,
  validMfaEnrollmentInvite,
} from "@/lib/mfa";
import { phone, productSchema } from "@/lib/domain";
import { ApiRequest, ApiError, json } from "./request";

const staff = ["owner", "admin", "orders", "inventory"];

const sessionCookie = (response: ReturnType<typeof json>, token: string) => {
  response.cookies.set("gram_session", token, {
    httpOnly: true, secure: process.env.NODE_ENV === "production",
    sameSite: "lax", path: "/", maxAge: 604800,
  });
};
const challengeCookie = (response: ReturnType<typeof json>, token: string) => {
  response.cookies.set("gram_mfa_challenge", token, {
    httpOnly: true, secure: process.env.NODE_ENV === "production",
    sameSite: "lax", path: "/", maxAge: 300,
  });
};
const clearChallengeCookie = (response: ReturnType<typeof json>) =>
  response.cookies.set("gram_mfa_challenge", "", { maxAge: 0, path: "/" });
const getChallenge = (req: Request) => req.headers.get("cookie")
  ?.match(/(?:^|; )gram_mfa_challenge=([a-f0-9]{64})(?:;|$)/)?.[1];
const challengeFailure = () => new Error("Invalid verification code");
// Canonical per-account order for challenge creation/consumption and revocation:
// account (NO KEY UPDATE), then challenge/factor/session rows. Always recheck
// the challenge after acquiring the account lock; the first lookup grants nothing.
async function lockChallengeAccount(tx: DB, challenge: string) {
  const pending=(await tx.query("SELECT user_id FROM mfa_challenges WHERE token_hash=$1",[hash(challenge)])).rows[0];
  if(!pending) return false;
  setRuntimeScope({ account: pending.user_id });
  return !!(await tx.query("SELECT id FROM users WHERE id=$1 FOR NO KEY UPDATE",[pending.user_id])).rows[0];
}



export function dispatchApiRequest(req: Request, parsed: ApiRequest) {
  return withinRuntimeScope({ operation: parsed.route, write: parsed.mut }, () => dispatchScopedRequest(req, parsed));
}

async function dispatchScopedRequest(req: Request, parsed: ApiRequest) {
  const { path, route, mut, body: b } = parsed;
  if (route.startsWith("media/") && !mut) {
    setRuntimeScope({ operation: "media", resource: path[1] });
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
  // Public probes expose only boolean service state: no PII, credentials,
  // hostnames or SQL errors. Liveness is deliberately separate from DB readiness.
  if (route === "health" && !mut) return json({status:"ok"});
  if (route === "ready" && !mut) {
    try {
      const ready = await serviceReady();
      return json({ready},ready ? 200 : 503);
    } catch {
      return json({ready:false},503);
    }
  }
  if (route === "catalog" && !mut) return json(await getCatalog());
  if (route === "auth/me" && !mut) return json({ user: await userFor(req) });
  if (route === "auth/logout" && mut) {
    const t = req.headers
      .get("cookie")
      ?.match(/(?:^|; )gram_session=([^;]+)/)?.[1];
    if (t) {
      setRuntimeScope({ session: hash(t) });
      await query("DELETE FROM sessions WHERE token=$1", [hash(t)]);
    }
    const r = json({ ok: true });
    r.cookies.set("gram_session", "", { maxAge: 0, path: "/" });
    const challenge = getChallenge(req);
    if (challenge) {
      setRuntimeScope({ challenge: hash(challenge) });
      await query("DELETE FROM mfa_challenges WHERE token_hash=$1", [hash(challenge)]);
    }
    clearChallengeCookie(r);
    return r;
  }
  if (route === "auth/logout-all" && mut) {
    const u = await userFor(req);
    if (!u) throw new Error("Forbidden");
    await transaction(async (tx) => {
      await tx.query("SELECT id FROM users WHERE id=$1 FOR NO KEY UPDATE", [u.id]);
      await tx.query("DELETE FROM sessions WHERE user_id=$1", [u.id]);
      // A password-authenticated MFA challenge is also an active sign-in
      // capability. Revoke it with all sessions to prevent post-logout access.
      await tx.query("DELETE FROM mfa_challenges WHERE user_id=$1", [u.id]);
    });
    const r = json({ ok: true });
    r.cookies.set("gram_session", "", { maxAge: 0, path: "/" });
    clearChallengeCookie(r);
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
    setRuntimeScope({ email: v.email });
    let u = await readPasswordAccount(v.email);
    const token = randomBytes(32).toString("hex");
    if (route === "auth/register") {
      if (u || !v.name)
        throw new Error("Unable to register with these details");
      const id = randomUUID();
      setRuntimeScope({ account: id });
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
      setRuntimeScope({ account: u.id });
      if (PRIVILEGED_ROLES.has(u.role) && staffNeedsMfa()) {
        // No password-only privileged session, even if MFA is not yet enrolled.
        // Missing key fails closed without impacting guest/customer checkout.
        mfaKeyring();
        const active = (await query(
          "SELECT enabled FROM staff_mfa WHERE user_id=$1", [u.id]
        )).rows[0]?.enabled === true;
        const pending = randomBytes(32).toString("hex");
        await transaction(async (tx) => {
          const account=await lockPasswordAccount(tx, u.id);
          if(!account || account.password!==u.password || account.role!==u.role) throw new Error("Invalid email or password");
          await tx.query(
            "DELETE FROM mfa_challenges WHERE user_id=$1", [u.id]
          );
          await tx.query(
            "INSERT INTO mfa_challenges(token_hash,user_id,expires_at) VALUES($1,$2,now()+interval '5 minutes')",
            [hash(pending), u.id],
          );
        });
        const r = json({ mfaRequired: true, setupRequired: !active });
        challengeCookie(r, pending);
        r.cookies.set("gram_session", "", { maxAge: 0, path: "/" });
        return r;
      }
      await transaction(async tx=>{
        const account=await lockPasswordAccount(tx, u.id);
        if(!account || account.password!==u.password || account.role!==u.role) throw new Error("Invalid email or password");
        await tx.query(
          "INSERT INTO sessions(token,user_id,expires_at) VALUES($1,$2,now()+interval '7 days')",
          [hash(token), u.id],
        );
      });
    }
    const r = json({
      user: { id: u.id, name: u.name, email: u.email, role: u.role },
    });
    sessionCookie(r, token);
    clearChallengeCookie(r);
    return r;
  }
  if (route === "auth/mfa/setup" && mut) {
    // Password authentication yields only a restricted, 5-minute challenge.
    // First enrollment additionally requires a separate owner-provided invite.
    const input = z.object({ enrollmentCode: z.string().min(1).max(256) }).strict().parse(b);
    const challenge = getChallenge(req);
    if (!challenge) throw challengeFailure();
    setRuntimeScope({ challenge: hash(challenge) });
    await rateLimit("mfa-setup:" + hash(challenge), 5, 300);
    if (!validMfaEnrollmentInvite(input.enrollmentCode)) throw challengeFailure();
    const keyring = mfaKeyring();
    const key = keyring.active;
    const secret = newTotpSecret();
    const data = await transaction(async tx => {
      if(!(await lockChallengeAccount(tx,challenge))) return null;
      const pending = (await tx.query(
        "SELECT c.user_id,u.email,u.role FROM mfa_challenges c JOIN users u ON u.id=c.user_id WHERE c.token_hash=$1 AND c.expires_at>now() AND c.attempts<5 FOR UPDATE OF c",
        [hash(challenge)],
      )).rows[0];
      if (!pending || !PRIVILEGED_ROLES.has(pending.role)) return null;
      const existing = (await tx.query(
        "SELECT enabled FROM staff_mfa WHERE user_id=$1 FOR UPDATE", [pending.user_id]
      )).rows[0];
      if (existing?.enabled) return null;
      const encrypted = encryptMfaSecret(pending.user_id, secret, key);
      await tx.query(
        "INSERT INTO staff_mfa(user_id,secret_ciphertext,pending_until) VALUES($1,$2,now()+interval '10 minutes') ON CONFLICT(user_id) DO UPDATE SET secret_ciphertext=$2,pending_until=now()+interval '10 minutes',last_step=-1,updated_at=now() WHERE staff_mfa.enabled=false",
        [pending.user_id, encrypted],
      );
      return { email: pending.email };
    });
    if (!data) throw challengeFailure();
    return json({ secret, provisioningUri: provisioningUri(data.email, secret) });
  }
  if (["auth/mfa/activate", "auth/mfa/verify"].includes(route) && mut) {
    const value = z.object({ code: z.string().min(6).max(80) }).strict().parse(b);
    const challenge = getChallenge(req);
    if (!challenge) throw challengeFailure();
    setRuntimeScope({ challenge: hash(challenge) });
    await rateLimit("mfa-global", 500, 60);
    await rateLimit("mfa-challenge:" + hash(challenge), 8, 300);
    const keyring = mfaKeyring();
    const key = keyring.active;
    const activate = route === "auth/mfa/activate";
    const token = randomBytes(32).toString("hex");
    const result = await transaction(async tx => {
      if(!(await lockChallengeAccount(tx,challenge))) return null;
      const c = (await tx.query(
        "SELECT c.user_id,c.attempts,u.id,u.email,u.name,u.role FROM mfa_challenges c JOIN users u ON u.id=c.user_id WHERE c.token_hash=$1 AND c.expires_at>now() AND c.attempts<5 FOR UPDATE OF c",
        [hash(challenge)],
      )).rows[0];
      if (!c || !PRIVILEGED_ROLES.has(c.role)) return null;
      const factor = (await tx.query(
        "SELECT enabled,secret_ciphertext,last_step,pending_until FROM staff_mfa WHERE user_id=$1 FOR UPDATE",
        [c.user_id],
      )).rows[0];
      let accepted = false, usedRecovery = false, step: number | null = null;
      if (factor && ((activate && !factor.enabled && factor.pending_until && new Date(factor.pending_until).getTime()>Date.now()) ||
                    (!activate && factor.enabled))) {
        if (!activate && /^[A-Z2-7-]{32,40}$/i.test(value.code)) {
          const normalized = value.code.replace(/-/g, "").toUpperCase();
          if (/^[A-Z2-7]{32}$/.test(normalized)) {
            const candidates = recoveryCodeCandidates(c.user_id, normalized, keyring);
            const placeholders = candidates.map((_,i)=>"$"+(i+2)).join(",");
            const deleted = await tx.query(
              `DELETE FROM mfa_recovery_codes WHERE user_id=$1 AND code_hash IN (${placeholders}) RETURNING code_hash`,
              [c.user_id,...candidates],
            );
            accepted = deleted.rows.length > 0;
            usedRecovery = accepted;
          }
        } else if (/^[0-9]{6}$/.test(value.code)) {
          const secret = decryptMfaSecretWithKeyring(c.user_id, factor.secret_ciphertext, keyring).secret;
          step = verifiedTotpStep(secret, value.code, Number(factor.last_step));
          accepted = step !== null;
        }
      }
      if (!accepted) {
        await tx.query(
          "UPDATE mfa_challenges SET attempts=attempts+1 WHERE token_hash=$1",
          [hash(challenge)],
        );
        return null;
      }
      let recoveryCodes: string[] | undefined;
      if (step !== null) {
        await tx.query(
          "UPDATE staff_mfa SET last_step=$2 WHERE user_id=$1",
          [c.user_id, step],
        );
      }
      if (activate) {
        await tx.query(
          "UPDATE staff_mfa SET enabled=true,pending_until=NULL,updated_at=now() WHERE user_id=$1",
          [c.user_id],
        );
        recoveryCodes = generateRecoveryCodes();
        for (const code of recoveryCodes) await tx.query(
          "INSERT INTO mfa_recovery_codes(user_id,code_hash) VALUES($1,$2)",
          [c.user_id, recoveryCodeHashV2(c.user_id, code, key)],
        );
      }
      await tx.query("DELETE FROM mfa_challenges WHERE user_id=$1", [c.user_id]);
      await tx.query(
        "INSERT INTO sessions(token,user_id,expires_at,mfa_verified_at) VALUES($1,$2,now()+interval '7 days',now())",
        [hash(token),c.user_id],
      );
      await tx.query(
        "INSERT INTO audit(id,actor,action,detail) VALUES($1,$2,$3,$4)",
        [randomUUID(),c.user_id,activate ? "mfa.enrolled" : (usedRecovery ? "mfa.recovery_used" : "mfa.verified"),JSON.stringify({})],
      );
      return {
        user: { id:c.id, email:c.email, name:c.name, role:c.role },
        recoveryCodes,
      };
    });
    if (!result) throw challengeFailure();
    const response = json(result);
    sessionCookie(response, token);
    clearChallengeCookie(response);
    return response;
  }
  if (route === "auth/mfa/recovery/regenerate" && mut) {
    // This sensitive action requires an existing *fully MFA-verified* staff
    // session, the account password AND an unused TOTP step. A recovery code
    // alone never authorizes regenerating the remaining recovery codes.
    const input = z.object({
      password:z.string().min(10).max(128),
      code:z.string().regex(/^[0-9]{6}$/),
    }).strict().parse(b);
    const user = await requireRole(req, staff);
    const rawSession = req.headers.get("cookie")
      ?.match(/(?:^|; )gram_session=([^;]+)/)?.[1];
    if (!rawSession) throw challengeFailure();
    await rateLimit("mfa-recovery-rotate:" + user.id, 5, 900);
    const keyring = mfaKeyring();
    const key = keyring.active;
    const nextToken = randomBytes(32).toString("hex");
    const changed = await transaction(async tx => {
      // All rotations for one account serialize BEFORE locking a session.
      // Two different presenting sessions must not each hold a row that the
      // other transaction needs to delete. NO KEY UPDATE also permits the
      // FK key-share acquired by concurrent MFA session creation.
      const account = await lockPasswordAccount(tx, user.id);
      if (!account || !PRIVILEGED_ROLES.has(account.role)) return null;
      const current = (await tx.query(
        "SELECT token FROM sessions WHERE token=$1 AND user_id=$2 AND expires_at>now() AND mfa_verified_at IS NOT NULL FOR UPDATE",
        [hash(rawSession), user.id],
      )).rows[0];
      if (!current) return null;
      const factor = (await tx.query(
        "SELECT enabled,secret_ciphertext,last_step FROM staff_mfa WHERE user_id=$1 FOR UPDATE",
        [user.id],
      )).rows[0];
      if (!factor?.enabled || !(await passwordMatchesAsync(input.password, account.password)))
        return null;
      const secret = decryptMfaSecretWithKeyring(user.id, factor.secret_ciphertext, keyring).secret;
      const step = verifiedTotpStep(secret, input.code, Number(factor.last_step));
      if (step === null) return null;
      const codes = generateRecoveryCodes();
      // If the old key was needed, re-encrypt in the SAME transaction that
      // replaces old recovery hashes and revokes every historical session.
      await tx.query(
        "UPDATE staff_mfa SET last_step=$2,secret_ciphertext=$3,updated_at=now() WHERE user_id=$1",
        [user.id,step,encryptMfaSecret(user.id,secret,key)],
      );
      await tx.query("DELETE FROM mfa_recovery_codes WHERE user_id=$1", [user.id]);
      for (const code of codes) await tx.query(
        "INSERT INTO mfa_recovery_codes(user_id,code_hash) VALUES($1,$2)",
        [user.id, recoveryCodeHashV2(user.id, code, key)],
      );
      // Revoke every other device and outstanding password-only challenge.
      await tx.query("DELETE FROM sessions WHERE user_id=$1", [user.id]);
      await tx.query("DELETE FROM mfa_challenges WHERE user_id=$1", [user.id]);
      await tx.query(
        "INSERT INTO sessions(token,user_id,expires_at,mfa_verified_at) VALUES($1,$2,now()+interval '7 days',now())",
        [hash(nextToken),user.id],
      );
      await tx.query(
        "INSERT INTO audit(id,actor,action,detail) VALUES($1,$2,$3,$4)",
        [randomUUID(),user.id,"mfa.recovery_regenerated",JSON.stringify({sessionsRevoked:true})],
      );
      return codes;
    });
    if (!changed) throw challengeFailure();
    const response = json({ok:true,recoveryCodes:changed,otherSessionsRevoked:true});
    sessionCookie(response,nextToken);
    clearChallengeCookie(response);
    return response;
  }
  if (route === "auth/sessions" && !mut) {
    const user = await userFor(req);
    if (!user) throw new Error("Forbidden");
    const rows = (await query(
      "SELECT token,expires_at,mfa_verified_at FROM sessions WHERE user_id=$1 AND expires_at>now() ORDER BY expires_at DESC LIMIT 50",
      [user.id],
    )).rows;
    return json({ sessions: rows.map((s:any) => ({
      id:s.token, expiresAt:s.expires_at, mfaVerified:!!s.mfa_verified_at,
    })) });
  }
  if (route === "auth/sessions/revoke" && mut) {
    const user = await userFor(req);
    if (!user) throw new Error("Forbidden");
    const input = z.object({ id: z.string().regex(/^[a-f0-9]{64}$/) }).strict().parse(b);
    await query("DELETE FROM sessions WHERE token=$1 AND user_id=$2", [input.id,user.id]);
    return json({ ok:true });
  }
  if (route === "orders" && mut) {
    if (process.env.STAGING_COMMERCE_DISABLED === "true")
      return json({ error: "Order placement is disabled on this staging site." }, 503);
    await rateLimit("orders-global", 100, 60);
    const u = await userFor(req);
    return json(await createOrder(b, u?.id || null), 201);
  }
  if (route === "track" && mut) {
    await rateLimit("track-global", 150, 60);
    const v = z
      .object({ id: z.string().max(30), token: z.string().max(100) })
      .parse(b);
    setRuntimeScope({ order: v.id, orderToken: hash(v.token) });
    const privateProjection = await hasRuntimeTrackingProjection();
    const o = (
      await query(
        `SELECT id,items,subtotal,shipping,total,status,payment,method,shipment,history,review_status,created_at,${trackingFields(privateProjection)} FROM orders WHERE id=$1 AND token_hash=$2`,
        [v.id, hash(v.token)],
      )
    ).rows[0];
    if (!o) return json({ error: "Order not found / অর্ডার পাওয়া যায়নি" }, 404);
    const { review_history, tracking_bookings, tracking_shipments, ...safe } = o;
    return json({ ...safe, items: publicOrderItems(o.items), history: publicOrderHistory(o.history), shipment: publicShipment(o.shipment), tracking: publicTracking({ ...safe, review_history, tracking_bookings, tracking_shipments }) });
  }
  if (route === "account/privacy/export" && !mut) {
    // Portable, private JSON: explicit allowlist, never SELECT * from orders.
    // Do not expose password hashes, session tokens, procurement cost,
    // request idempotency secrets or internal shipment/provider metadata.
    const user = await requireRole(req, ["customer", ...staff]);
    await rateLimit("privacy-export:" + user.id, 10, 3600);
    const rows = (await query(
      "SELECT id,customer,items,subtotal,shipping,total,status,payment,method,created_at FROM orders WHERE user_id=$1 ORDER BY created_at DESC,id DESC LIMIT 1001",
      [user.id],
    )).rows;
    const preferences = (await query(
      "SELECT language FROM preferences WHERE user_id=$1", [user.id]
    )).rows[0] || null;
    await audit({query},user.id,"privacy.exported",{orders:Math.min(rows.length,1000)});
    return json({
      schemaVersion:1,
      generatedAt:new Date().toISOString(),
      account:{name:user.name,email:user.email,addresses:user.addresses},
      preferences,
      orders:rows.slice(0,1000).map((order: any) => ({
        ...order,
        items:publicOrderItems(order.items),
        customer:publicCustomer(order.customer),
      })),
      moreOrdersAvailable:rows.length>1000,
      note:rows.length>1000
        ? "Export contains first 1000 orders. Contact the business for an additional copy."
        : undefined,
    });
  }
  if (route === "account/privacy/requests" && !mut) {
    const user = await requireRole(req, ["customer", ...staff]);
    const requests = (await query(
      "SELECT id,kind,status,created_at,reviewed_at FROM privacy_requests WHERE user_id=$1 ORDER BY created_at DESC,id DESC LIMIT 50",
      [user.id],
    )).rows;
    return json({requests});
  }
  if (route === "account/privacy/request" && mut) {
    const user = await requireRole(req, ["customer"]);
    const value = z.object({
      kind:z.enum(["delete_account","correct_data"]),
    }).strict().parse(b);
    await rateLimit("privacy-request:" + user.id, 10, 86400);
    const id = randomUUID();
    const inserted = await transaction(async tx => {
      const r = await tx.query(
        "INSERT INTO privacy_requests(id,user_id,kind) VALUES($1,$2,$3) ON CONFLICT DO NOTHING RETURNING id",
        [id,user.id,value.kind],
      );
      if (r.rows.length) {
        await tx.query(
          "INSERT INTO audit(id,actor,action,detail) VALUES($1,$2,$3,$4)",
          [randomUUID(),user.id,"privacy.requested",JSON.stringify({kind:value.kind})],
        );
        return id;
      }
      return (await tx.query(
        "SELECT id FROM privacy_requests WHERE user_id=$1 AND kind=$2 AND status='requested'",
        [user.id,value.kind],
      )).rows[0]?.id;
    });
    return json({
      ok:true,id:inserted,status:"requested",
      // Critical: no data is actually deleted pending a human-reviewed policy.
      deletionPerformed:false,
    },201);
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
      [randomUUID(), v.session, v.kind, analyticsPathGroup(v.path), analyticsSourceGroup(v.source)],
    );
    return json({ ok: true });
  }
  if (route.startsWith("admin/")) {
    const u = await requireRole(req, staff);
    if (mut && process.env.STAGING_COMMERCE_DISABLED === "true" &&
        (route === "admin/order" || route === "admin/dispatch/book" || route === "admin/dispatch/reconcile"))
      return json({ error: "Order and dispatch changes are disabled on this staging site." }, 503);
    if (route === "admin/privacy/retention-preview" && !mut) {
      await requireRole(req, ["owner"]);
      return json(await retentionPreview());
    }
    if (route === "admin/security/mfa-retirement" && !mut) {
      await requireRole(req, ["owner"]);
      return json(await inspectMfaRetirement());
    }
    if (route === "admin/privacy/requests" && !mut) {
      await requireRole(req, ["owner","admin"]);
      const requests = (await query(
        "SELECT p.id,p.user_id,p.kind,p.status,p.created_at,u.email FROM privacy_requests p JOIN users u ON u.id=p.user_id WHERE p.status='requested' ORDER BY p.created_at DESC,p.id DESC LIMIT 100",
      )).rows;
      return json({requests});
    }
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
      setRuntimeScope({ resource: id });
      return json(await previewNotification(id, u.role, locale));
    }
    if (route === "admin/notifications/acknowledge" && mut) {
      const value = z
        .object({ id: z.string().min(1).max(100) })
        .strict()
        .parse(b);
      setRuntimeScope({ resource: value.id });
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
      setRuntimeScope({ resource: v.phone });
      await query(
        "INSERT INTO customer_notes(phone,note) VALUES($1,$2) ON CONFLICT(phone) DO UPDATE SET note=$2",
        [v.phone, v.note],
      );
      await audit({ query }, u.id, "customer.note_saved", { contactKey: hash("customer-note:"+v.phone) });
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
      const u = await requireRole(req, ["owner", "admin", "orders"]);
      const id = z
        .string()
        .min(1)
        .max(80)
        .parse(parsed.url.searchParams.get("id"));
      setRuntimeScope({ order: id });
      const snapshot = await transaction(async (db) => {
        const order = (
          await db.query(
            `SELECT id,customer,items,total,subtotal,shipping${["owner", "admin"].includes(u.role) ? ",cost" : ""},status,payment,method,shipment,history,review_status,review_revision,review_history,created_at FROM orders WHERE id=$1 FOR SHARE`,
            [id],
          )
        ).rows[0];
        return order ? { order, booking: await courierSnapshot(db, order) } : null;
      });
      if (!snapshot) return json({ error: "Order not found" }, 404);
      const { order, booking } = snapshot;
      return json({
        ...order,
        dispatchEligible: dispatchEligible(order) && !booking.bookingSafety.dispatchBlocked,
        ...booking,
        shipmentEvents: (
          await query(
            "SELECT id,detail,created_at FROM shipment_events WHERE order_id=$1 ORDER BY created_at DESC,id DESC LIMIT 50",
            [id],
          )
        ).rows,
      });
    }
    if (route === "admin/dispatch/book" && mut) {
      const u = await requireRole(req, ["owner", "admin", "orders"]);
      z.string().uuid().parse(b.idempotencyKey);
      return json(await initiateCourierBooking(b, u.id));
    }
    if (route === "admin/dispatch/reconcile" && mut) {
      const u = await requireRole(req, ["owner", "admin", "orders"]);
      z.string().uuid().parse(b.idempotencyKey);
      return json(await reconcileCourierBooking(b, u.id));
    }
    if (route === "admin/order" && mut) {
      const u = await requireRole(req, ["owner", "admin", "orders"]);
      const v = z
        .object({
          id: z.string(),
          status: z.string().optional(),
          expectedRevision: z.number().int().nonnegative().max(2147483646).optional(),
          review: reviewActionSchema.optional(),
          shipment: shipmentSchema.optional(),
          dispatch: bookCourierPayloadSchema.optional(),
          reconcile: dispatchReconcileActionSchema.extend({expectedRevision:z.number().int().nonnegative().max(2147483646)}).optional(),
          payment: z
            .enum(["pending", "collected", "settled", "refunded"])
            .optional(),
        })
        .parse(b);
      if ([v.status, v.payment, v.shipment, v.review, v.dispatch, v.reconcile].filter(Boolean).length !== 1)
        throw new Error("Submit one order action at a time");
      if(v.review)return json(await reviewOrder(v.id,v.review,u.id));
      if(v.dispatch){z.string().uuid().parse(v.dispatch.idempotencyKey);return json(await initiateCourierBooking({ ...v.dispatch, orderId: v.id }, u.id));}
      if(v.reconcile){z.string().uuid().parse(v.reconcile.idempotencyKey);return json(await reconcileCourierBooking({ ...v.reconcile, orderId: v.id }, u.id));}
      if (v.status) {
        if(v.status==='confirmed'||v.status==='cancelled')throw new Error('Submit an explicit approval or rejection review action');
        const revision=z.number().int().nonnegative().max(2147483646).parse(v.expectedRevision);
        return json(await updateOrder(v.id,v.status,u.id,revision));
      }
      setRuntimeScope({ order: v.id });
      await transaction(async (db) => {
        // Serialize role revocation before locking the order, as review services do.
        const actor=(await db.query("SELECT role FROM users WHERE id=$1 FOR SHARE",[u.id])).rows[0];
        if(!actor||!["owner","admin","orders"].includes(actor.role))throw new Error("Forbidden");
        const o = (
          await db.query("SELECT * FROM orders WHERE id=$1 FOR UPDATE", [v.id])
        ).rows[0];
        if (!o) throw new Error("Order not found");
        if (v.payment) {
          if (!["owner", "admin"].includes(actor.role))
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
        await audit(db, u.id, "order.details", {orderId:v.id,changedFields:v.payment?["payment"]:["shipment"]});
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
      let prepared;
      try {prepared=await prepareUploadedImage(Buffer.from(v.data,"base64"));}
      catch(error){if(error instanceof ImageUploadError)throw new ApiError(error.message,error.status);throw error;}
      const {mime,bytes}=prepared;
      const id = randomUUID();
      await transaction(async (db) => {
        await db.query("INSERT INTO media(id,mime,data) VALUES($1,$2,$3)", [
          id,
          mime,
          bytes.toString("base64"),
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
            `SELECT id,sku,en,bn,description_en,description_bn,category,price,stock,reserved,quarantined,threshold,status,weights,package_value,package_unit,shipping_weight_grams,image,featured,gallery,min_quantity,max_quantity,quantity_step,delivery_rules,created_at${["owner", "admin"].includes(u.role) ? ",cost" : ""} FROM products ORDER BY created_at,id`,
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
      setRuntimeScope({ resource: v.id });
      await transaction(async (db) => {
        const old = (
          await db.query("SELECT * FROM products WHERE id=$1 FOR UPDATE", [
            v.id,
          ])
        ).rows[0];
        const packageUnit = v.package_unit ?? old?.package_unit ?? "kg";
        if (v.status === "active" && !supportsCurrentWeightPricing(packageUnit))
          throw new ApiError("Non-mass package pricing is not supported for sale yet", 400);
        if (old && v.stock < old.reserved)
          throw new Error("Stock cannot be below reserved quantity");
        if (u.role === "inventory" && (!old || v.price !== old.price))
          throw new Error("Forbidden");
        if (u.role === "inventory") v.cost = old.cost;
        if (
          u.role === "inventory" &&
          old &&
          [
            ["package_value", v.package_value, old.package_value],
            ["package_unit", v.package_unit, old.package_unit],
            [
              "shipping_weight_grams",
              v.shipping_weight_grams,
              old.shipping_weight_grams,
            ],
          ].some(
            ([key, value, previous]) =>
              Object.hasOwn(b, key as string) && value !== previous,
          )
        )
          throw new Error("Forbidden");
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
          "INSERT INTO products(id,sku,en,bn,description_en,description_bn,category,price,cost,stock,threshold,status,weights,package_value,package_unit,shipping_weight_grams,image,featured,gallery,min_quantity,max_quantity,quantity_step,delivery_rules) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23) ON CONFLICT(id) DO UPDATE SET sku=$2,en=$3,bn=$4,description_en=$5,description_bn=$6,category=$7,price=$8,cost=$9,stock=$10,threshold=$11,status=$12,weights=$13,package_value=$14,package_unit=$15,shipping_weight_grams=$16,image=$17,featured=$18,gallery=$19,min_quantity=$20,max_quantity=$21,quantity_step=$22,delivery_rules=$23",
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
            v.package_value === undefined
              ? (old?.package_value ?? null)
              : v.package_value,
            packageUnit,
            v.shipping_weight_grams === undefined
              ? (old?.shipping_weight_grams ?? null)
              : v.shipping_weight_grams,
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
      setRuntimeScope({ resource: key });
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
          // Approval is an explicit attestation on this save. An old editor
          // can update rates, but cannot carry forward a previous attestation.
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
