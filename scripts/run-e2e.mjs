import { spawn } from "node:child_process";

const {
  E2E_DATA_DIR,
  DATABASE_URL,
  ADMIN_EMAIL,
  ADMIN_PASSWORD,
  ...inherited
} = process.env;
void E2E_DATA_DIR;
void DATABASE_URL;
void ADMIN_EMAIL;
void ADMIN_PASSWORD;
const child = spawn(
  process.execPath,
  [
    "node_modules/@playwright/test/cli.js",
    "test",
    "--config",
    "frontend/playwright.config.ts",
    ...process.argv.slice(2),
  ],
  {
    env: {
      ...inherited,
      DATABASE_URL: "e2e-isolation-disabled",
    },
    stdio: "inherit",
  },
);
const exitCode = await new Promise((resolve, reject) => {
  child.on("error", reject);
  child.on("exit", (code, signal) => resolve(code ?? (signal ? 1 : 0)));
});
process.exitCode = exitCode;
