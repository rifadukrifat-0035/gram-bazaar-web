import { test } from "node:test";
import assert from "node:assert/strict";
import { inspect } from "node:util";
import { readFile } from "node:fs/promises";
import { RECOVERY_ORDER, runSyntheticReconstruction } from "../scripts/managed-recovery-adapters.mjs";

process.env.NODE_ENV = "test";
const scope = JSON.parse(await readFile("docs/W03_W05_SOURCE_CONTRACT.json", "utf8"));
const environment = { mode: "isolated-synthetic", network: false, credentials: false, target: "throwaway" };
function adapters({ fail, unsafe } = {}) {
  return Object.fromEntries(RECOVERY_ORDER.map((name) => [name, {
    preflight: async (ctx) => ({ ready: ctx.mode === "isolated-synthetic" && ctx.network === false && ctx.credentials === false }),
    restore: async (ctx) => ({ service: ctx.service, synthetic: true }),
    verify: async (ctx, receipt) => {
      if (name === fail) throw new Error("synthetic verification failure");
      return { verified: receipt.service === name && receipt.synthetic, secretValuesIncluded: name === unsafe, evidenceSha256: "a".repeat(64) };
    },
    rollback: async () => {},
  }]));
}

test("adapter sequence covers all ten managed and application domains without live capability", async () => {
  const result = await runSyntheticReconstruction({ scope, adapters: adapters(), environment });
  assert.deepEqual(Object.keys(result.services), RECOVERY_ORDER);
  assert.equal(result.liveRecoveryVerified, false);
  assert(!JSON.stringify(result).includes("receipt"));
});

test("incomplete adapter inventory and live/network/credential targets fail before reconstruction", async () => {
  const previousNodeEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = "production";
  await assert.rejects(runSyntheticReconstruction({ scope, adapters: adapters(), environment }), /test-only/);
  process.env.NODE_ENV = "test";
  const omitted = adapters(); delete omitted.vault;
  await assert.rejects(runSyntheticReconstruction({ scope, adapters: omitted, environment }));
  for (const bad of [
    { ...environment, mode: "production" },
    { ...environment, network: true },
    { ...environment, credentials: true },
    { ...environment, target: "supabase" },
  ]) await assert.rejects(runSyntheticReconstruction({ scope, adapters: adapters(), environment: bad }));
  const falseClaim = structuredClone(scope); falseClaim.fullProjectRestorable = true;
  await assert.rejects(runSyntheticReconstruction({ scope: falseClaim, adapters: adapters(), environment }));
  if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
  else process.env.NODE_ENV = previousNodeEnv;
});

test("failed Auth, Storage, Realtime or Vault checks stop and roll back prior synthetic work", async () => {
  for (const failedService of ["auth", "storageMetadata", "storageObjectBytes", "realtime", "vault"]) {
    const rolledBack = [];
    const fixture = adapters({ fail: failedService });
    for (const name of RECOVERY_ORDER) fixture[name].rollback = async () => { rolledBack.push(name); };
    await assert.rejects(runSyntheticReconstruction({ scope, adapters: fixture, environment }), /Synthetic recovery stopped/);
    assert.deepEqual(rolledBack, RECOVERY_ORDER.slice(0, RECOVERY_ORDER.indexOf(failedService) + 1).reverse());
  }
});

test("plaintext secret evidence is rejected and recovery does not report success", async () => {
  await assert.rejects(
    runSyntheticReconstruction({ scope, adapters: adapters({ unsafe: "vault" }), environment }),
    { message: /Synthetic recovery stopped/, service: "vault", phase: "verify" },
  );
});

test("cleanup failures are recorded by service without masking the original refusal", async () => {
  const fixture = adapters({ fail: "storageObjectBytes" });
  fixture.publicDatabase.rollback = async () => { throw new Error("do not expose raw cleanup details"); };
  await assert.rejects(async () => {
    try { await runSyntheticReconstruction({ scope, adapters: fixture, environment }); }
    catch (error) {
      assert.equal(error.service, "storageObjectBytes");
      assert.equal(error.phase, "verify");
      assert.doesNotMatch(inspect(error), /do not expose raw cleanup details/);
      assert.deepEqual(error.rollbackFailures, ["publicDatabase"]);
      throw error;
    }
  }, /Synthetic recovery stopped/);
});

test("partial writes from a failed restore are included in reverse rollback", async () => {
  const rolledBack = [];
  const fixture = adapters();
  fixture.storageMetadata.restore = async () => { throw new Error("partial synthetic write"); };
  for (const name of RECOVERY_ORDER) fixture[name].rollback = async () => { rolledBack.push(name); };
  await assert.rejects(runSyntheticReconstruction({ scope, adapters: fixture, environment }), /Synthetic recovery stopped/);
  assert.deepEqual(rolledBack, RECOVERY_ORDER.slice(0, RECOVERY_ORDER.indexOf("storageMetadata") + 1).reverse());
});

test("adapter diagnostics and malformed digest values stay out of recovery errors", async () => {
  const privateMarker = "synthetic-private-adapter-diagnostic";
  for (const phase of ["preflight", "restore", "verify"]) {
    const fixture = adapters();
    fixture.auth[phase] = async () => {
      throw new Error(privateMarker);
    };
    await assert.rejects(runSyntheticReconstruction({ scope, adapters: fixture, environment }), (error) => {
      assert.equal(error.service, "auth");
      assert.equal(error.phase, phase);
      assert.equal(error.cause, undefined);
      assert.doesNotMatch(inspect(error), new RegExp(privateMarker));
      return true;
    });
  }
  const fixture = adapters();
  fixture.vault.verify = async () => ({
    verified: true,
    secretValuesIncluded: false,
    evidenceSha256: { toString: () => "a".repeat(64), privateMarker },
  });
  await assert.rejects(
    runSyntheticReconstruction({ scope, adapters: fixture, environment }),
    { message: /Synthetic recovery stopped/, service: "vault", phase: "verify" },
  );
});
