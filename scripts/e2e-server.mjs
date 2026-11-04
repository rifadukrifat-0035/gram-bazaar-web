import { spawn, spawnSync } from "node:child_process";
import fsSync from "node:fs";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const port = "4173";
const dataDir = process.env.E2E_DATA_DIR
  ? path.resolve(process.env.E2E_DATA_DIR)
  : await fs.mkdtemp(path.join(os.tmpdir(), "gram-bazaar-e2e-"));
const relative = path.relative(path.resolve(os.tmpdir()), dataDir);
if (
  !relative ||
  relative.startsWith("..") ||
  path.isAbsolute(relative) ||
  !path.basename(dataDir).startsWith("gram-bazaar-e2e-")
)
  throw new Error("E2E data directory is not safely isolated");
const env = {
  ...process.env,
  E2E_ISOLATED: "true",
  DATABASE_URL: "e2e-isolation-disabled",
  DATA_DIR: dataDir,
  ALLOWED_ORIGINS: `http://127.0.0.1:${port}`,
  NEXT_TELEMETRY_DISABLED: "1",
};

function cleanup() {
  return fs.rm(dataDir, { recursive: true, force: true });
}
function cleanupSync() {
  fsSync.rmSync(dataDir, { recursive: true, force: true });
}
process.on("exit", () => {
  cleanupSync();
});

const setup = spawnSync(
  process.execPath,
  ["--import", "tsx", "scripts/setup.ts"],
  { env, stdio: "inherit" },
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
async function stop(signal) {
  if (stopping) return;
  stopping = true;
  cleanupSync();
  if (server.exitCode === null) server.kill(signal);
  await cleanup();
}
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    void stop(signal);
  });
}
server.on("exit", async (code, signal) => {
  await cleanup();
  if (!stopping) process.exitCode = code ?? (signal ? 1 : 0);
});
