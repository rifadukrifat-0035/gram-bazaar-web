import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";

test("R7H final audit keeps the published migration ledger immutable and complete", async () => {
  const files = (await readdir("migrations")).filter((name) => name.endsWith(".sql")).sort();
  assert.deepEqual(files, [
    "001_initial.sql",
    "002_customer_tools.sql",
    "003_security.sql",
    "004_product_gallery.sql",
    "005_media_chronology.sql",
    "006_cart_revision.sql",
    "007_inventory_rules.sql",
    "008_delivery_workflows.sql",
    "009_notification_outbox.sql",
    "010_operations_reporting.sql",
    "011_r6_privileged_mfa.sql",
    "012_r6_privacy_requests.sql",
    "013_order_verification.sql",
    "014_courier_dispatch.sql",
    "015_courier_dispatch_safety.sql",
    "016_product_package_metadata.sql",
  ]);
});

test("R7H CI gates the final branch, complete dependencies and retained R7 safety suites", async () => {
  const workflow = await readFile(".github/workflows/r6-verification.yml", "utf8");
  assert.match(workflow, /- feat\/r7h-\*/);
  assert.match(workflow, /name: Full dependency advisory review\s+run: node scripts\/review-r7h-dependency-audit\.mjs/);
  assert.match(workflow, /tests\/r7h-final-audit\.test\.ts/);
  assert.match(workflow, /tests\/r7g-animation\.test\.ts/);
  assert.match(workflow, /tests\/r7d-tracking\.test\.ts/);
  assert.match(workflow, /tests\/r7c-courier-dispatch\.test\.ts/);
  assert.match(workflow, /Verify real PostgreSQL migration, ledger concurrency and backup\/restore/);
  assert.match(workflow, /Full isolated desktop E2E/);
  assert.match(workflow, /Full isolated mobile E2E/);
});

test("R7H owner-review package identifies exact source and covers required final journeys", async () => {
  const preview = await readFile("scripts/verify-owner-preview.mjs", "utf8");
  for (const evidence of [
    "sourceGitSha",
    "reviewManifest",
    "customer-order-tracking",
    "admin-inventory",
    "admin-order-review-dispatch",
    "product-add-motion-desktop",
    "product-add-motion-mobile",
    "checkout-demo",
    "catalogue-empty",
  ]) assert.ok(preview.includes(evidence), "missing owner-review evidence: " + evidence);
  assert.match(preview, /GITHUB_ACTIONS/);
  assert.match(preview, /automatedAxeViolations/);
  assert.match(preview, /externalRequests: external/);
  assert.match(preview, /hostedPreview: false/);
});

test("R7H preserves private indexing and truthful release boundaries", async () => {
  const robots = await readFile("app/robots.ts", "utf8");
  const seo = await readFile("lib/seo.ts", "utf8");
  const seed = await readFile("lib/seed.ts", "utf8");
  assert.match(robots, /disallow:\s*"\/"|disallow:\s*'\/'/);
  assert.match(seo, /robots:\s*\{\s*index:\s*false,\s*follow:\s*false\s*\}/);
  assert.match(seo, /"x-default": localized\("en"\)/);
  assert.match(seed, /"mustard-oil"/);
  assert.match(seed, /"Mustard Oil — Draft"/);
  assert.match(seed, /stock=0,status='draft'/);
  assert.match(seed, /package_value=5,package_unit='l',shipping_weight_grams=NULL/);
  assert.match(seed, /115000/);
  assert.match(seed, /GB-MUSTARD-OIL/);
});

test("R7H keeps R7G presentation isolated from server commerce state", async () => {
  const motion = await readFile("components/presentation/BagMotionLayer.tsx", "utf8");
  const css = await readFile("app/globals.css", "utf8");
  for (const forbidden of [
    "@/lib/orders",
    "@/lib/db",
    "@/lib/courier-dispatch",
    "@/lib/outbox",
    "postgres",
  ]) assert.equal(motion.includes(forbidden), false, "presentation import boundary regressed: " + forbidden);
  assert.match(motion, /className="bag-motion-layer"/);
  assert.match(css, /\.bag-motion-layer[\s\S]*?pointer-events:\s*none/);
});
