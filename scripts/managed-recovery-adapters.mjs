import assert from "node:assert/strict";

export const RECOVERY_ORDER = Object.freeze([
  "publicDatabase",
  "rolesAndGrants",
  "extensions",
  "auth",
  "storageMetadata",
  "storageObjectBytes",
  "realtime",
  "vault",
  "providerConfiguration",
  "applicationConfiguration",
]);

const exactKeys = (value, expected, label) => {
  assert(value && typeof value === "object" && !Array.isArray(value), `${label}: object required`);
  assert.deepEqual(Object.keys(value).sort(), [...expected].sort(), `${label}: unexpected or missing fields`);
};

/**
 * Test-only orchestration contract. This module does not sandbox injected
 * functions and must never be given operational/provider adapters. Real
 * provider restore procedures remain outside this contract: Supabase project
 * cloning does not copy Storage files, and provider-specific settings require
 * separate reconfiguration.
 */
export async function runSyntheticReconstruction({ scope, adapters, environment }) {
  assert.equal(process.env.NODE_ENV, "test", "synthetic reconstruction runner is test-only");
  exactKeys(environment, ["mode", "network", "credentials", "target"], "environment");
  assert.equal(environment.mode, "isolated-synthetic", "live/provider recovery is not enabled here");
  assert.equal(environment.network, false, "synthetic reconstruction must not use the network");
  assert.equal(environment.credentials, false, "synthetic reconstruction must not receive credentials");
  assert.equal(environment.target, "throwaway", "target must be disposable synthetic state");
  assert.equal(scope?.environment, "synthetic-only");
  assert.equal(scope?.fullProjectRestorable, false, "source contract must not claim a complete project restore");
  assert.equal(scope?.liveActionsEnabled, false, "source contract must not enable live actions");
  const services = Object.keys(scope.services ?? {}).sort();
  assert.deepEqual(services, [...RECOVERY_ORDER].sort(), "all recovery domains must be explicitly inventoried");
  exactKeys(adapters, RECOVERY_ORDER, "adapters");

  const completed = [];
  const evidence = {};
  let service;
  let phase;
  try {
    for (const name of RECOVERY_ORDER) {
      service = name;
      phase = "preflight";
      const adapter = adapters[name];
      exactKeys(adapter, ["preflight", "restore", "verify", "rollback"], `${name} adapter`);
      for (const [method, fn] of Object.entries(adapter))
        assert.equal(typeof fn, "function", `${name}.${method} must be callable`);
      assert.equal(scope.services[name].included, true, `${name} missing from recovery scope`);
      assert.equal(scope.services[name].realRecoveryVerified, false, `${name} cannot be pre-approved as live verified`);

      const context = Object.freeze({ mode: "isolated-synthetic", network: false, credentials: false, target: "throwaway", service: name });
      const readiness = await adapter.preflight(context);
      assert.equal(readiness?.ready, true, `${name} adapter is not ready`);
      // A restore call can fail after a partial write, so register rollback
      // before invoking it rather than only after it returns a receipt.
      completed.push({ name, adapter, context });
      phase = "restore";
      const receipt = await adapter.restore(context);
      phase = "verify";
      const verified = await adapter.verify(context, receipt);
      exactKeys(verified, ["verified", "secretValuesIncluded", "evidenceSha256"], `${name} verification`);
      assert.equal(verified.verified, true, `${name} reconstruction verification failed`);
      assert.equal(verified.secretValuesIncluded, false, `${name} evidence must not contain secret values`);
      const { evidenceSha256 } = verified;
      assert(typeof evidenceSha256 === "string" && /^[a-f0-9]{64}$/.test(evidenceSha256), `${name} evidence digest must be SHA-256`);
      // Never return or log the adapter receipt; it may contain provider data.
      evidence[name] = Object.freeze({ verified: true, evidenceSha256 });
    }
    return Object.freeze({ environment: "isolated-synthetic", liveRecoveryVerified: false, services: Object.freeze(evidence) });
  } catch {
    const rollbackErrors = [];
    for (const item of completed.reverse()) {
      try {
        await item.adapter.rollback(item.context, { reason: "synthetic-rehearsal-failed" });
      } catch {
        rollbackErrors.push(item.name);
      }
    }
    const failure = new Error("Synthetic recovery stopped; completed synthetic steps were rolled back where possible");
    failure.service = service;
    failure.phase = phase;
    failure.rollbackFailures = Object.freeze(rollbackErrors);
    throw failure;
  }
}
