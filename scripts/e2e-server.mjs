import { spawn, spawnSync } from "node:child_process";
import fsSync from "node:fs";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const port = "4173";
const dataDir = await fs.mkdtemp(path.join(os.tmpdir(), "gram-bazaar-e2e-"));
const ownerMarker = path.join(dataDir, ".owned-by-e2e-server");
await fs.writeFile(ownerMarker, "gram-bazaar-e2e\n", { flag: "wx" });
const inherited = process.env;
// This opt-in mode exists only in the same marker-owned, disposable PGlite
// browser harness. Fixture keys are intentionally NOT production credentials.
const forcedMfaBrowser = inherited.R6_MFA_BROWSER_TEST === "true";
const env = {
  PATH: inherited.PATH,
  HOME: inherited.HOME,
  TMPDIR: inherited.TMPDIR,
  TEMP: inherited.TEMP,
  TMP: inherited.TMP,
  LANG: inherited.LANG,
  LC_ALL: inherited.LC_ALL,
  CI: inherited.CI,
  FORCE_COLOR: inherited.FORCE_COLOR,
  E2E_ISOLATED: "true",
  DATABASE_URL: "e2e-isolation-disabled",
  DATA_DIR: dataDir,
  ALLOWED_ORIGINS: `http://127.0.0.1:${port}`,
  NEXT_TELEMETRY_DISABLED: "1",
  ...(forcedMfaBrowser ? {
    R6_FORCE_STAFF_MFA: "true",
    MFA_ENCRYPTION_KEY: Buffer.alloc(32, 0x59).toString("hex"),
    MFA_ENROLLMENT_CODE: "R6-local-owner-invitation-NEVER-PRODUCTION-2026",
  } : {}),
};
const setupEnv = {
  ...env,
  ADMIN_EMAIL: "e2e-owner@example.test",
  ADMIN_PASSWORD: "E2E-owner-password-2026!",
  E2E_STAFF_PASSWORD: "E2E-staff-password-2026!",
};

function cleanup() {
  return fs.rm(dataDir, { recursive: true, force: true });
}
function cleanupSync() {
  if (fsSync.existsSync(ownerMarker))
    fsSync.rmSync(dataDir, { recursive: true, force: true });
}
process.on("exit", () => {
  cleanupSync();
});

// One-time preflight validates the same restricted production environment
// outside the Next compiler. No database URL, secrets or personal data are logged.
const preflight = spawnSync(process.execPath, [
  "--import", "tsx", "--input-type=module", "-e",
  'import {isVerifiedIsolatedE2EEnv} from "./lib/config.ts"; if (!isVerifiedIsolatedE2EEnv(process.env)) throw new Error("R6 isolated origin preflight failed");',
], { env: { ...env, NODE_ENV: "production" }, stdio: "inherit" });
if (preflight.status !== 0) throw new Error("R6 isolated origin preflight failed");

const setup = spawnSync(
  process.execPath,
  ["--import", "tsx", "scripts/setup.ts"],
    { env: setupEnv, stdio: "inherit" },
);
if (setup.error || setup.status !== 0) {
  await cleanup();
  throw setup.error || new Error("Isolated E2E database setup failed");
}

const server = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", port],
  { env, stdio: "inherit" },
);
let stopping = false;
let exited = false;
let resolveExit;
const exitComplete = new Promise((resolve) => {
  resolveExit = resolve;
});
async function stop(signal) {
  if (stopping) return;
  stopping = true;
  if (server.exitCode === null) server.kill(signal);
  if (!exited) await exitComplete;
  await cleanup();
}
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    void stop(signal);
  });
}
server.on("exit", async (code, signal) => {
  exited = true;
  resolveExit();
  await cleanup();
  if (!stopping) process.exitCode = code ?? (signal ? 1 : 0);
});
