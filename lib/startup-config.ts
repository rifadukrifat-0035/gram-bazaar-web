import { isIP } from "node:net";
import {
  ConfigurationError,
  isVerifiedIsolatedE2EEnv,
  validateProductionConfig,
  type EnvLike,
} from "./config";
import { mfaKeyring } from "./mfa";
import {
  buildRuntimePoolConfig,
  validateOperatorConnectionSeparation,
} from "./db-runtime-config";

function fail(): never {
  throw new ConfigurationError(
    "Production startup configuration is incomplete or unsafe",
  );
}
function realOrigin(value: string) {
  const u = new URL(value);
  return (
    u.protocol === "https:" &&
    !isIP(u.hostname) &&
    !/(^|\.)(localhost|invalid|test|example)$/.test(u.hostname) &&
    !/(^|\.)example\.(com|org|net)$/.test(u.hostname) &&
    u.hostname.includes(".")
  );
}
// Shared by Next's production-server phase and production API/DB boundaries;
// serverless/warmed workers must not depend on a CLI startup hook being called.
// This validates shape/boundaries only; it does not connect or prove custody,
// grant safety, domain ownership or entropy of an operator-provided secret.
export function validateStartupConfig(env: EnvLike = process.env) {
  // Call only from production paths or the explicit production-server phase.
  // A mistyped/development NODE_ENV in that phase must not skip validation.
  if (env.NODE_ENV !== "production") fail();
  try {
    if (env.OWNER_PREVIEW === "true") fail();
    validateProductionConfig(env);
    if (isVerifiedIsolatedE2EEnv(env)) return;
    validateOperatorConnectionSeparation(env);
    buildRuntimePoolConfig(env);
    if (
      env.DATA_DIR ||
      env.ADMIN_EMAIL ||
      env.ADMIN_PASSWORD ||
      env.NODE_TLS_REJECT_UNAUTHORIZED === "0" ||
      env.R6_MFA_BROWSER_TEST === "true"
    )
      fail();
    if (
      ![
        env.SITE_URL!,
        ...(env.ALLOWED_ORIGINS?.split(",").filter(Boolean) ?? []),
      ].every(realOrigin)
    )
      fail();
    const db = new URL(env.DATABASE_URL!);
    const connectionOptions = new Set([
      "sslmode",
      "connect_timeout",
      "application_name",
    ]);
    // pg-connection-string query parameters can override URL credentials/host
    // and pool timeouts. Do not validate one identity then connect as another.
    for (const name of db.searchParams.keys())
      if (
        !connectionOptions.has(name) ||
        db.searchParams.getAll(name).length !== 1
      )
        fail();
    const user = decodeURIComponent(db.username),
      password = decodeURIComponent(db.password);
    if (
      !user ||
      /^(postgres(?:\.|$)|supabase_admin$|service_role$|anon$|authenticated$)/i.test(
        user,
      ) ||
      password.length < 16 ||
      /password|change.?me|placeholder|example|fixture/i.test(password) ||
      db.pathname.length < 2 ||
      db.searchParams.getAll("sslmode").length !== 1 ||
      db.searchParams.get("sslmode") !== "verify-full" ||
      db.searchParams.has("uselibpqcompat")
    )
      fail();
    for (const [name, value] of Object.entries(env))
      if (
        value &&
        /^NEXT_PUBLIC_.*(?:SECRET|PASSWORD|TOKEN|PRIVATE|DATABASE|MFA|SUPABASE)/i.test(
          name,
        )
      )
        fail();
    const keys = mfaKeyring({ ...env, NODE_ENV: "production" });
    for (const key of [keys.active, keys.previous])
      if (key && new Set(key).size < 16) fail();
    if (
      env.MFA_ENROLLMENT_CODE !== undefined &&
      !/^[\x21-\x7e]{32,256}$/.test(env.MFA_ENROLLMENT_CODE)
    )
      fail();
  } catch {
    // Never propagate URL parsing, key material or operator-supplied values.
    fail();
  }
}
