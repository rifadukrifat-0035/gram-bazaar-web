import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const knownDevOnly = new Set([
  "minimatch",
  "@typescript-eslint/typescript-estree",
  "@typescript-eslint/parser",
  "@typescript-eslint/eslint-plugin",
  "@typescript-eslint/type-utils",
  "@typescript-eslint/utils",
  "typescript-eslint",
  "eslint-config-next",
]);
const lock = JSON.parse(readFileSync("package-lock.json", "utf8"));
let stdout = "";
try {
  stdout = execFileSync("npm", ["audit", "--json"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
} catch (error) {
  stdout = error.stdout?.toString?.() ?? "";
}
assert(stdout, "npm audit did not return JSON");
const report = JSON.parse(stdout);
const vulnerabilities = report.vulnerabilities ?? {};
const entries = Object.entries(vulnerabilities);
if (!entries.length) {
  console.log("PASS full dependency audit: no advisories");
  process.exit(0);
}
assert.equal(report.metadata?.vulnerabilities?.critical ?? 0, 0, "critical dependency advisory present");
assert.equal(report.metadata?.vulnerabilities?.high ?? 0, 0, "high dependency advisory present");
assert.equal(report.metadata?.vulnerabilities?.low ?? 0, 0, "unexpected low dependency advisory present");
for (const [name, finding] of entries) {
  assert(knownDevOnly.has(name), "unexpected dependency advisory: " + name);
  assert.equal(finding.severity, "moderate", "unexpected advisory severity for " + name);
  if (finding.isDirect)
    assert(
      Object.prototype.hasOwnProperty.call(lock.packages?.[""]?.devDependencies ?? {}, name),
      "direct advisory must remain confined to root devDependencies: " + name,
    );
  for (const node of finding.nodes ?? []) {
    assert.equal(lock.packages?.[node]?.dev, true, "advisory escaped dev-only dependency tree: " + node);
  }
}
const minimatch = vulnerabilities.minimatch;
assert(minimatch, "expected minimatch root advisory missing while propagated findings remain");
assert(
  (minimatch.via ?? []).some(
    (via) => typeof via === "object" && via.url === "https://github.com/advisories/GHSA-g3hv-75wg-m249",
  ),
  "unexpected minimatch advisory identity",
);
console.log(
  "PASS full dependency review: only GHSA-g3hv-75wg-m249 and its exact dev-only moderate propagation remain; production audit is gated separately",
);
