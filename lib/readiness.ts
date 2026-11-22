import { PGlite } from "@electric-sql/pglite";
import { assertCourierVisibility } from "./courier-safety";
import { database, type DB } from "./db";
import {
  migrationStatus,
  readMigrationFiles,
  runtimeMigrationReady,
} from "./migration-plan";
import { assertRuntimeBusinessAccess } from "./runtime-access";
import { shippingSettingsSchema } from "./shipping-rules";

// Source manifest is immutable for a running deployment. Database state is
// checked afresh; readiness never initializes, repairs or seeds the database.
let sources: ReturnType<typeof readMigrationFiles> | undefined;
export async function serviceReady(provided?: DB): Promise<boolean> {
  try {
    const db: DB = provided ?? (await database());
    const files = await (sources ??= readMigrationFiles());
    if (db instanceof PGlite) {
      const status = await migrationStatus(db, files);
      if (status.legacyDatabase || status.pending.length) return false;
    } else {
      if (!(await runtimeMigrationReady(db, files))) return false;
      await assertRuntimeBusinessAccess(db, process.env.NODE_ENV === "production");
    }
    await assertCourierVisibility(db);
    await db.query(
      "SELECT b.booking_state,b.revision,b.mode,b.lease_token,b.history,c.key FROM public.courier_bookings b,public.courier_booking_commands c WHERE false",
    );
    // Resolve critical runtime columns and SELECT permissions without reading
    // customer rows. A forged journal alone cannot make an empty schema ready.
    await db.query(`SELECT p.gallery,p.delivery_rules,p.min_quantity,
      p.quarantined,c.revision,s.mfa_verified_at,m.secret_ciphertext,
      r.code_hash,q.kind,n.status,o.cost_items,u.password,u.role,
      mc.token_hash,rl.key,media.mime,cat.id,review.moderation
      FROM public.products p,public.carts c,public.sessions s,
      public.staff_mfa m,public.mfa_recovery_codes r,
      public.privacy_requests q,public.notification_outbox n,public.orders o,
      public.users u,public.mfa_challenges mc,public.rate_limits rl,
      public.media media,public.categories cat,public.reviews review
      WHERE false`);
    const settings = (
      await db.query(
        "SELECT key,value FROM public.settings WHERE key IN ('shipping','content')",
      )
    ).rows;
    const shipping = settings.find((s) => s.key === "shipping")?.value;
    const content = settings.find((s) => s.key === "content")?.value;
    return (
      shippingSettingsSchema.safeParse(shipping).success &&
      !!content &&
      typeof content === "object" &&
      !Array.isArray(content)
    );
  } catch {
    return false;
  }
}
