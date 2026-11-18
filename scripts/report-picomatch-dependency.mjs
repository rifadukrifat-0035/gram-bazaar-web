// Offline dependency inventory only. This is NOT a vulnerability exemption or audit substitute.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

export function picomatchInventory(lock) {
  if (lock?.lockfileVersion !== 3 || !lock.packages || !lock.packages[""])
    throw new Error("Unsupported or incomplete npm lockfile");
  const packages = lock.packages;
  const nodes = Object.entries(packages)
    .filter(([location]) => location === "node_modules/picomatch" || location.endsWith("/node_modules/picomatch"))
    .map(([location, details]) => ({
      location, version: details.version, dev: details.dev === true,
    })).sort((a, b) => a.location.localeCompare(b.location));
  if (!nodes.length) throw new Error("No picomatch nodes; review source/audit status before removing this evidence");
  const edges = [];
  for (const [location, details] of Object.entries(packages)) {
    const requested = details.dependencies?.picomatch ??
      details.optionalDependencies?.picomatch ?? details.peerDependencies?.picomatch;
    if (requested !== undefined) edges.push({
      parent: location || "(root)", parentVersion: details.version ?? null,
      requested, dev: details.dev === true,
    });
  }
  return { nodes, edges: edges.sort((a, b) => a.parent.localeCompare(b.parent)),
    devOnlyLockfileEvidence: nodes.every((node) => node.dev),
    advisory: "GHSA-fc5q-39xc-vjpf", resolution: "UNRESOLVED" };
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.length !== 2) throw new Error("No runtime inputs or URLs accepted");
  const lock = JSON.parse(readFileSync("package-lock.json", "utf8"));
  const result = picomatchInventory(lock);
  console.log(JSON.stringify(result, null, 2));
  if (!result.devOnlyLockfileEvidence) {
    console.error("FAIL: picomatch detected outside dev-only lockfile nodes");
    process.exitCode = 1;
  }
}
