import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, writeFile, readdir, readFile, rm } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import {
  ownerPreviewEnv,
  ownerPreviewOptions,
} from "../scripts/owner-preview-config.mjs";

test("R6 preview uses loopback development and never inherits task/provider credentials", () => {
  assert.deepEqual(
    ownerPreviewOptions(
      ["--host", "localhost", "--port", "4182", "--strictPort"],
      {},
    ),
    { port: 4182, hostname: "127.0.0.1", check: false },
  );
  const env = ownerPreviewEnv(
    {
      GH_TOKEN: "PRIVATE-CANARY",
      AZURE_FEDERATED_TOKEN_FILE: "PRIVATE-CANARY",
      NEXT_PUBLIC_PASSWORD: "PRIVATE-CANARY",
      HTTPS_PROXY: "http://proxy:8080",
      NODE_EXTRA_CA_CERTS: "/approved/ca.pem",
    },
    "/tmp/owned-demo",
    4182,
  );
  assert.equal(env.NODE_ENV, "development");
  assert.equal(env.OWNER_PREVIEW, "true");
  assert.equal(env.DATABASE_URL, "");
  assert.equal(env.HTTPS_PROXY, "http://proxy:8080");
  assert.equal(env.NODE_EXTRA_CA_CERTS, "/approved/ca.pem");
  assert(!JSON.stringify(env).includes("PRIVATE-CANARY"));
});
test("R6 preview refuses production, external databases, inherited keys and public binding requests before setup", () => {
  for (const env of [
    { NODE_ENV: "production" },
    { DATABASE_URL: "postgresql://PRIVATE-CANARY@db.invalid/store" },
    { MIGRATION_DATABASE_URL: "PRIVATE-CANARY" },
    { DATA_DIR: "/tmp/PRIVATE-CANARY" },
    { MFA_ENCRYPTION_KEY: "PRIVATE-CANARY" },
    { SUPABASE_URL: "PRIVATE-CANARY" },
    { E2E_ISOLATED: "true" },
  ])
    assert.throws(
      () => ownerPreviewOptions([], env),
      (e) =>
        e instanceof Error &&
        /Owner preview refused/.test(e.message) &&
        !e.message.includes("PRIVATE-CANARY"),
    );
  for (const args of [
    ["--host", "0.0.0.0"],
    ["--hostname", "remote.invalid"],
    ["--port", "80"],
    ["--port", "65536"],
    ["--port"],
    ["--unsafe"],
  ])
    assert.throws(() => ownerPreviewOptions(args, {}), /Owner preview refused/);
});
test("R6 preview dry run performs no DB setup and production invocation exits safely", () => {
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    NODE_ENV: "development",
    DATABASE_URL: "",
    MIGRATION_DATABASE_URL: "",
    DATA_DIR: "",
    E2E_ISOLATED: "",
    ALLOW_LOCAL_DB: "",
  };
  const dry = spawnSync(process.execPath, ["scripts/preview.mjs", "--check"], {
    env,
    encoding: "utf8",
    timeout: 10000,
  });
  assert.equal(dry.status, 0, dry.stderr);
  assert.equal(JSON.parse(dry.stdout).productionAllowed, false);
  const denied = spawnSync(
    process.execPath,
    ["scripts/preview.mjs", "--check"],
    {
      env: { ...env, NODE_ENV: "production" },
      encoding: "utf8",
      timeout: 10000,
    },
  );
  assert.equal(denied.status, 1);
  assert.match(denied.stderr, /Owner preview refused/);
});
test("R6 preview setup refuses arbitrary existing data directories without changing or deleting them", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "gram-preview-refusal-"));
  try {
    await writeFile(path.join(dir, "preserve.txt"), "must remain unchanged");
    for (const mode of ["development", "production"] as const) {
      const result = spawnSync(
        process.execPath,
        ["--import", "tsx", "scripts/owner-preview-setup.ts"],
        {
          env: {
            ...process.env,
            NODE_ENV: mode,
            OWNER_PREVIEW: "true",
            DATA_DIR: dir,
            DATABASE_URL: "",
            MIGRATION_DATABASE_URL: "",
            PREVIEW_OWNER_PASSWORD: "PRIVATE-CANARY-MUST-NOT-BE-LOGGED",
            PREVIEW_CUSTOMER_PASSWORD: "PRIVATE-CANARY-MUST-NOT-BE-LOGGED",
          },
          encoding: "utf8",
          timeout: 10000,
        },
      );
      assert.equal(result.status, 1);
      assert(!result.stderr.includes("PRIVATE-CANARY"));
      assert.deepEqual(await readdir(dir), ["preserve.txt"]);
      assert.equal(
        await readFile(path.join(dir, "preserve.txt"), "utf8"),
        "must remain unchanged",
      );
    }
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
