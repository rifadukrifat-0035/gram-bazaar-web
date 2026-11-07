/** @param {string[]} raw @param {Record<string,string|undefined>} env */
export function ownerPreviewOptions(raw, env) {
  if (
    env.NODE_ENV === "production" ||
    env.DATABASE_URL ||
    env.MIGRATION_DATABASE_URL ||
    env.DATA_DIR ||
    env.E2E_ISOLATED === "true" ||
    env.ALLOW_LOCAL_DB === "true" ||
    Object.entries(env).some(
      ([key, value]) =>
        value &&
        /^(MFA_|SUPABASE_|NEXT_PUBLIC_|ADMIN_|STEADFAST_|PATHAO_|SMTP_|SMS_|PAYMENT_)/.test(
          key,
        ),
    )
  )
    throw new Error(
      "Owner preview refused: production or inherited database/credential configuration is not permitted",
    );
  let port = 4182;
  for (let i = 0; i < raw.length; i++) {
    const arg = raw[i];
    if (arg === "--check" || arg === "--strictPort") continue;
    if (["--host", "--hostname"].includes(arg)) {
      if (!["127.0.0.1", "localhost"].includes(raw[++i]))
        throw new Error(
          "Owner preview refused: only loopback access is supported; protected hosting requires separate configuration",
        );
    } else if (arg === "--port") {
      const value = raw[++i];
      if (
        !/^\d{4,5}$/.test(value ?? "") ||
        Number(value) < 1024 ||
        Number(value) > 65535
      )
        throw new Error("Owner preview refused: invalid local port");
      port = Number(value);
    } else
      throw new Error("Owner preview refused: unsupported launcher option");
  }
  return { port, hostname: "127.0.0.1", check: raw.includes("--check") };
}
/** @param {Record<string,string|undefined>} inherited @param {string} dataDir @param {number} port @returns {Record<string,string>} */
export function ownerPreviewEnv(inherited, dataDir, port) {
  /** @type {Record<string,string>} */
  const env = {};
  for (const key of [
    "PATH",
    "HOME",
    "TMPDIR",
    "TEMP",
    "TMP",
    "LANG",
    "LC_ALL",
    "CI",
    "FORCE_COLOR",
    "NO_COLOR",
    "NODE_OPTIONS",
    "HTTP_PROXY",
    "HTTPS_PROXY",
    "ALL_PROXY",
    "NO_PROXY",
    "http_proxy",
    "https_proxy",
    "all_proxy",
    "no_proxy",
    "NODE_EXTRA_CA_CERTS",
    "SSL_CERT_FILE",
    "SSL_CERT_DIR",
    "REQUESTS_CA_BUNDLE",
  ]) {
    if (inherited[key] !== undefined) env[key] = inherited[key];
  }
  return {
    ...env,
    NODE_ENV: "development",
    OWNER_PREVIEW: "true",
    DATABASE_URL: "",
    MIGRATION_DATABASE_URL: "",
    DATA_DIR: dataDir,
    E2E_ISOLATED: "false",
    ALLOW_LOCAL_DB: "false",
    SITE_URL: "",
    ALLOWED_ORIGINS: `http://127.0.0.1:${port}`,
    NEXT_TELEMETRY_DISABLED: "1",
  };
}
