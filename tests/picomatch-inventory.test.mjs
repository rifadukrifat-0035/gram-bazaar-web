import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { picomatchInventory } from "../scripts/report-picomatch-dependency.mjs";

test("locked picomatch graph remains visible and marked withdrawn after official GitHub advisory review", () => {
  const graph = picomatchInventory(JSON.parse(readFileSync("package-lock.json", "utf8")));
  assert.equal(graph.advisory, "GHSA-fc5q-39xc-vjpf");
  assert.equal(graph.resolution, "WITHDRAWN");
  assert.ok(graph.nodes.some((p) => p.version === "2.3.2"));
  assert.ok(graph.nodes.some((p) => p.version === "4.0.7"));
  assert.equal(graph.devOnlyLockfileEvidence, true);
  assert.ok(graph.edges.some((p) => p.parent.endsWith("/micromatch")));
  assert.ok(graph.edges.some((p) => p.parent.endsWith("/tinyglobby")));
});

test("production node is never misreported as dev-only", () => {
  const synthetic = {
    lockfileVersion: 3,
    packages: {
      "": { name: "synthetic", version: "1.0.0" },
      "node_modules/picomatch": { version: "4.0.7" },
      "node_modules/a": { version: "1.0.0", dependencies: { picomatch: "4.0.7" } },
    },
  };
  assert.equal(picomatchInventory(synthetic).devOnlyLockfileEvidence, false);
});
test("missing or unsupported lockfile fails closed", () => {
  assert.throws(() => picomatchInventory({}), /Unsupported/);
  assert.throws(() => picomatchInventory({lockfileVersion:3,packages:{"":{}}}), /No picomatch/);
});
