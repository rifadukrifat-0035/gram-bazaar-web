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

// Log only fixed checkpoint identifiers in operator-only Function logs.
// Never emit exception text, SQL, database contents, or environment values.
type ReadinessCheckpoint =
  | "database.identity"
  | "migration.files"
  | "migration.evidence"
  | "runtime.access"
  | "courier.safety"
  | "courier.columns"
  | "business.columns"
  | "settings.read"
  | "settings.validation";
const reportedReadinessFailures = new Set<ReadinessCheckpoint>();
function reportReadinessFailure(stage: ReadinessCheckpoint, provided?: DB) {
  if (provided || process.env.NODE_ENV !== "production" ||
      reportedReadinessFailures.has(stage)) return;
  reportedReadinessFailures.add(stage);
  console.error(JSON.stringify({ event: "readiness.check_failed", stage }));
}
export async function serviceReady(provided?: DB): Promise<boolean> {
  let stage: ReadinessCheckpoint = "database.identity";
  try {
    const db: DB = provided ?? (await database());
    stage = "migration.files";
    const files = await (sources ??= readMigrationFiles());
    stage = "migration.evidence";
    if (db instanceof PGlite) {
      const status = await migrationStatus(db, files);
      if (status.legacyDatabase || status.pending.length) {
        reportReadinessFailure(stage, provided);
        return false;
      }
    } else {
      if (!(await runtimeMigrationReady(db, files))) {
        reportReadinessFailure(stage, provided);
        return false;
      }
      stage = "runtime.access";
      await assertRuntimeBusinessAccess(db, process.env.NODE_ENV === "production");
    }
    stage = "courier.safety";
    await assertCourierVisibility(db);
    stage = "courier.columns";
    await db.query(
      "SELECT b.booking_state,b.revision,b.mode,b.lease_token,b.history,c.key FROM public.courier_bookings b,public.courier_booking_commands c WHERE false",
    );
    stage = "business.columns";
    // Resolve critical runtime columns and SELECT permissions without reading
    // customer rows. A forged journal alone cannot make an empty schema ready.
    await db.query(`SELECT p.gallery,p.delivery_rules,p.min_quantity,
      p.quarantined,c.revision,s.mfa_verified_at,m.secret_ciphertext,
      r.code_hash,q.kind,n.status,o.cost_items,u.id,u.role,
      mc.token_hash,rl.key,media.mime,cat.id,review.moderation
      FROM public.products p,public.carts c,public.sessions s,
      public.staff_mfa m,public.mfa_recovery_codes r,
      public.privacy_requests q,public.notification_outbox n,public.orders o,
      public.users u,public.mfa_challenges mc,public.rate_limits rl,
      public.media media,public.categories cat,public.reviews review
      WHERE false`);
    stage = "settings.read";
    const settings = (
      await db.query(
        "SELECT key,value FROM public.settings WHERE key IN ('shipping','content')",
      )
    ).rows;
    const shipping = settings.find((s) => s.key === "shipping")?.value;
    const content = settings.find((s) => s.key === "content")?.value;
    stage = "settings.validation";
    const ready = (
      shippingSettingsSchema.safeParse(shipping).success &&
      !!content &&
      typeof content === "object" &&
      !Array.isArray(content)
    );
    if (!ready) reportReadinessFailure(stage, provided);
    return ready;
  } catch {
    reportReadinessFailure(stage, provided);
    return false;
  }
}
