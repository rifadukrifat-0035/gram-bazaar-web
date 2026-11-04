import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const dataDir = await fs.mkdtemp(
  path.join(os.tmpdir(), "gram-bazaar-e2e-"),
);
const child = spawn(
  process.execPath,
  ["node_modules/@playwright/test/cli.js", "test"],
  {
    env: { ...process.env, E2E_DATA_DIR: dataDir },
    stdio: "inherit",
  },
);
const exitCode = await new Promise((resolve) => {
  child.on("exit", (code, signal) => resolve(code ?? (signal ? 1 : 0)));
});
await fs.rm(dataDir, { recursive: true, force: true });
process.exitCode = exitCode;
