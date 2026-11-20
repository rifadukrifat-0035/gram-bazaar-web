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
let auditFailed = false;
try {
  stdout = execFileSync("npm", ["audit", "--json"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
} catch (error) {
  auditFailed = true;
  stdout = error.stdout?.toString?.() ?? "";
}
assert(stdout, "npm audit did not return JSON");
const report = JSON.parse(stdout);
assert(
  report && !report.error && report.auditReportVersion === 2,
  "npm audit did not return a completed report",
);
const vulnerabilities = report.vulnerabilities;
const counts = report.metadata?.vulnerabilities;
assert(
  vulnerabilities && typeof vulnerabilities === "object" && !Array.isArray(vulnerabilities),
  "npm audit did not return advisory entries",
);
const entries = Object.entries(vulnerabilities);
assert(
  ["info", "low", "moderate", "high", "critical", "total"].every(
    (severity) => Number.isSafeInteger(counts?.[severity]) && counts[severity] >= 0,
  ) && counts.total === entries.length &&
    counts.total === counts.info + counts.low + counts.moderate + counts.high + counts.critical,
  "npm audit did not return consistent advisory counts",
);
if (!entries.length) {
  assert(!auditFailed, "npm audit exited unsuccessfully without advisory entries");
  console.log("PASS full dependency audit: no advisories");
  process.exit(0);
}
assert.equal(counts.critical, 0, "critical dependency advisory present");
assert.equal(counts.high, 0, "high dependency advisory present");
assert.equal(counts.low, 0, "unexpected low dependency advisory present");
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
