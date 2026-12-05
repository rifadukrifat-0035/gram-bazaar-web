import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

test("E2E database guard rejects remote URLs before opening a connection", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "gram-bazaar-e2e-"));
  try {
    await writeFile(
      path.join(dir, ".owned-by-e2e-server"),
      "gram-bazaar-e2e\n",
    );
    for (const [url, dataDir] of [
      ["postgresql://test-only@invalid.example.test/not-real", dir],
      ["e2e-isolation-disabled", process.cwd()],
    ]) {
      const result = spawnSync(
        process.execPath,
        [
          "--import",
          "tsx",
          "--input-type=module",
          "-e",
          'import {database} from "./backend/lib/db.ts"; await database(); throw new Error("Isolation guard failed to reject unsafe configuration");',
        ],
        {
          encoding: "utf8",
          env: {
            ...process.env,
            E2E_ISOLATED: "true",
            DATABASE_URL: url,
            DATA_DIR: dataDir,
          },
        },
      );
      assert.equal(result.status, 1);
      assert.match(result.stderr, /E2E isolation is not configured safely/);
    }
    const safe = spawnSync(
      process.execPath,
      [
        "--import",
        "tsx",
        "--input-type=module",
        "-e",
        'import {query,close} from "./backend/lib/db.ts"; const r=await query("SELECT 1 AS ready"); if(r.rows[0].ready!==1)throw new Error("Not ready"); await close();',
      ],
      {
        encoding: "utf8",
        env: {
          ...process.env,
          E2E_ISOLATED: "true",
          DATABASE_URL: "e2e-isolation-disabled",
          DATA_DIR: dir,
        },
      },
    );
    assert.equal(safe.status, 0, safe.stderr);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
