// Private, disposable owner review. Never a production/serverless DB bypass.
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs/promises";
import fsSync from "node:fs";
import os from "node:os";
import path from "node:path";
import { randomBytes } from "node:crypto";
import {
  ownerPreviewOptions,
  ownerPreviewEnv,
} from "./owner-preview-config.mjs";

let dataDir,
  server,
  stopping = false;
const marker = ".owned-by-owner-preview";
function cleanup() {
  if (!dataDir) return;
  try {
    if (
      fsSync.readFileSync(path.join(dataDir, marker), "utf8") ===
      "gram-bazaar-owner-preview\n"
    )
      fsSync.rmSync(dataDir, { recursive: true, force: true });
  } catch {
    console.error(
      "Owner preview cleanup incomplete; retain the owned temporary directory for inspection",
    );
    process.exitCode = 1;
  }
}
try {
  const options = ownerPreviewOptions(process.argv.slice(2), process.env);
  for (const filename of [
    ".env",
    ".env.local",
    ".env.development",
    ".env.development.local",
  ]) {
    if (fsSync.existsSync(path.join(process.cwd(), filename)))
      throw new Error(
        "Owner preview refused: use a clean checkout without private env files; no existing file is changed",
      );
  }
  if (options.check) {
    console.log(
      JSON.stringify({
        mode: "development",
        hostname: options.hostname,
        port: options.port,
        database: "fresh disposable PGlite",
        productionAllowed: false,
      }),
    );
  } else {
    dataDir = await fs.mkdtemp(
      path.join(os.tmpdir(), "gram-bazaar-owner-preview-"),
    );
    await fs.writeFile(
      path.join(dataDir, marker),
      "gram-bazaar-owner-preview\n",
      { flag: "wx", mode: 0o600 },
    );
    const databaseDir = path.join(dataDir, "database");
    await fs.mkdir(databaseDir, { mode: 0o700 });
    const env = ownerPreviewEnv(process.env, databaseDir, options.port);
    // Next dev writes next-env.d.ts and type/config artifacts. Keep those in an
    // owned runtime-source snapshot, never mutate the reviewed Git worktree.
    const appDir = path.join(dataDir, "app-source");
    await fs.mkdir(appDir, { mode: 0o700 });
    for (const entry of [
      "app",
      "components",
      "lib",
      "public",
      "migrations",
      "next.config.ts",
      "next-env.d.ts",
      "proxy.ts",
      "tsconfig.json",
      "package.json",
      "package-lock.json",
    ])
      await fs.cp(path.join(process.cwd(), entry), path.join(appDir, entry), {
        recursive: true,
        errorOnExist: true,
        force: false,
      });
    await fs.symlink(
      path.join(process.cwd(), "node_modules"),
      path.join(appDir, "node_modules"),
      "dir",
    );
    const ownerPassword = randomBytes(24).toString("base64url"),
      customerPassword = randomBytes(24).toString("base64url");
    const setup = spawnSync(
      process.execPath,
      ["--import", "tsx", "scripts/owner-preview-setup.ts"],
      {
        env: {
          ...env,
          PREVIEW_OWNER_PASSWORD: ownerPassword,
          PREVIEW_CUSTOMER_PASSWORD: customerPassword,
        },
        stdio: "inherit",
        timeout: 60000,
      },
    );
    if (setup.error || setup.status !== 0)
      throw new Error(
        "Owner preview setup failed; no persistent database is used",
      );
    const access = path.join(dataDir, "owner-access.json");
    await fs.writeFile(
      access,
      JSON.stringify(
        {
          notice:
            "Synthetic local demo accounts only. Never reuse these credentials.",
          url: `http://127.0.0.1:${options.port}`,
          owner: {
            email: "owner@preview.example.test",
            password: ownerPassword,
          },
          customer: {
            email: "customer@preview.example.test",
            password: customerPassword,
          },
        },
        null,
        2,
      ) + "\n",
      { flag: "wx", mode: 0o600 },
    );
    console.log(
      `Owner preview (environment loopback only): http://127.0.0.1:${options.port}`,
    );
    console.log(`Private demo access file: ${access}`);
    console.log(
      "Development-only synthetic review. No production database, MFA keys or live providers.",
    );
    server = spawn(
      process.execPath,
      [
        path.join(process.cwd(), "node_modules/next/dist/bin/next"),
        "dev",
        "--webpack",
        "--hostname",
        options.hostname,
        "--port",
        String(options.port),
      ],
      { env, cwd: appDir, stdio: "inherit" },
    );
    const exit = new Promise((resolve, reject) => {
      server.once("exit", (code, signal) => resolve(code ?? (signal ? 1 : 0)));
      server.once("error", reject);
    });
    for (const signal of ["SIGINT", "SIGTERM"])
      process.on(signal, () => {
        stopping = true;
        if (server.exitCode === null) server.kill(signal);
      });
    const code = await exit;
    process.exitCode = stopping ? 0 : code;
  }
} catch (error) {
  console.error(
    error instanceof Error && error.message.startsWith("Owner preview")
      ? error.message
      : "Owner preview failed; inspect isolated local setup without exposing secrets",
  );
  process.exitCode = 1;
} finally {
  if (dataDir) cleanup();
}
