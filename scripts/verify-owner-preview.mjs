/* global document, localStorage, window */
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { chromium, devices } from "@playwright/test";
const { AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright");
const origin = "http://127.0.0.1:4182";
const localRequest = (url) =>
  url.hostname === "127.0.0.1" &&
  url.port === "4182" &&
  ["http:", "ws:"].includes(url.protocol);
const runtimeEntries = [
  "app",
  "components",
  "lib",
  "public",
  "migrations",
  "next.config.ts",
  "proxy.ts",
  "tsconfig.json",
  "package.json",
  "package-lock.json",
];
async function sourceDigest(root) {
  const hash = createHash("sha256");
  async function visit(relative) {
    const full = path.join(root, relative),
      stat = await fs.lstat(full);
    if (stat.isDirectory())
      for (const entry of (await fs.readdir(full)).sort())
        await visit(path.join(relative, entry));
    else {
      assert(stat.isFile(), "Runtime source must be a regular file");
      hash.update(relative + "\0").update(await fs.readFile(full));
    }
  }
  for (const entry of runtimeEntries) await visit(entry);
  return hash.digest("hex");
}

test(
  "R6 owner preview: private lifecycle, actual bilingual commerce, admin recovery and captured accessible views",
  { timeout: 180000 },
  async () => {
    const artifacts = path.resolve("test-results/owner-preview");
    await fs.mkdir(artifacts, { recursive: true });
    const sourceHash = await sourceDigest(process.cwd());
    const child = spawn(process.execPath, ["scripts/preview.mjs"], {
      env: process.env,
      stdio: ["ignore", "pipe", "pipe"],
      detached: true,
    });
    let output = "",
      access,
      ownedRoot,
      browser,
      release,
      phase = "startup";
    child.stdout.on("data", (b) => {
      output += b;
    });
    child.stderr.on("data", (b) => {
      output += b;
    });
    const exited = new Promise((resolve, reject) => {
      child.once("exit", resolve);
      child.once("error", reject);
    });
    const watchdog = setTimeout(() => {
      try {
        process.kill(-child.pid, "SIGTERM");
      } catch {}
    }, 170000);
    const scans = [],
      screenshots = [],
      reviewManifest = [],
      external = [];
    const sourceGitSha = process.env.GITHUB_SHA ?? null;
    if (process.env.GITHUB_ACTIONS === "true")
      assert.match(
        sourceGitSha ?? "",
        /^[a-f0-9]{40}$/,
        "CI owner-review evidence must identify the exact Git source SHA",
      );
    async function capture(page, name, scenario = name) {
      await page.evaluate(() => document.fonts.ready);
      // Exercise actual scrolling so below-fold lazy assets are represented in
      // the review pack. A full-page screenshot alone does not load them.
      const scrollY = await page.evaluate(() => window.scrollY);
      // Resolve image locators by index on each attempt. Scrolling/lazy
      // hydration can replace an image node between visibility and scroll;
      // retry the whole pass rather than silently omitting review evidence.
      let imagesStable = false;
      for (let pass = 0; pass < 3 && !imagesStable; pass++) {
        imagesStable = true;
        const images = page.locator("img");
        const count = await images.count();
        for (let index = 0; index < count; index++) {
          const image = images.nth(index);
          try {
            if (!(await image.isVisible())) continue;
            await image.scrollIntoViewIfNeeded();
            await image.evaluate(async (element) => {
              if (!element.isConnected)
                throw new Error("Preview image detached during capture");
              await element.decode();
            });
          } catch (error) {
            const message =
              error instanceof Error ? error.message : String(error);
            if (/not attached to the DOM|detached during capture/i.test(message)) {
              imagesStable = false;
              await page.waitForTimeout(50);
              break;
            }
            throw error;
          }
        }
      }
      assert.equal(
        imagesStable,
        true,
        "Owner preview image DOM did not stabilize for accessible capture",
      );
      await page.evaluate((y) => window.scrollTo(0, y), scrollY);
      await page.screenshot({
        path: path.join(artifacts, name + ".png"),
        fullPage: true,
      });
      screenshots.push(name + ".png");
      const result = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
        .analyze();
      const violations = result.violations.map((v) => ({
        id: v.id,
        impact: v.impact,
        targets: v.nodes.map((n) => n.target),
      }));
      const incompleteRules = result.incomplete.map((v) => v.id);
      scans.push({
        view: name,
        violations,
        incompleteRules,
      });
      const viewport = page.viewportSize();
      reviewManifest.push({
        scenario,
        file: name + ".png",
        path: new URL(page.url()).pathname,
        viewport,
        accessibility: {
          automatedAxeViolations: violations.length,
          incompleteRules,
        },
      });
      assert.deepEqual(violations, [], "Unexcluded WCAG findings at " + name);
    }
    try {
      let health;
      const startupDeadline = Date.now() + 90000;
      while (Date.now() < startupDeadline) {
        health = await fetch(origin + "/api/health", {
          signal: AbortSignal.timeout(5000),
        })
          .then(async (response) => ({
            status: response.status,
            body: await response.json(),
          }))
          .catch(() => null);
        if (health?.status === 200) break;
        if (child.exitCode !== null)
          throw new Error("Owner preview exited before HTTP readiness");
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
      assert.equal(health?.status, 200);
      assert.deepEqual(health.body, { status: "ok" });
      phase = "snapshot/readiness";
      const accessFile = output.match(
        /Private demo access file: ([^\r\n]+)/,
      )?.[1];
      assert(accessFile);
      ownedRoot = path.dirname(accessFile);
      access = JSON.parse(await fs.readFile(accessFile, "utf8"));
      assert.equal((await fs.stat(accessFile)).mode & 0o777, 0o600);
      assert.equal(
        await sourceDigest(path.join(ownedRoot, "app-source")),
        sourceHash,
        "Preview snapshot must match reviewed runtime source",
      );
      const ready = await fetch(origin + "/api/ready");
      assert.equal(ready.status, 200);
      assert.equal(ready.headers.get("cache-control"), "no-store");
      assert.deepEqual(await ready.json(), { ready: true });
      const catalog = await (await fetch(origin + "/api/catalog")).json();
      assert.equal(catalog.content.email, "preview@example.test");
      assert.equal(catalog.content.phone, "+880 0000 000000");
      assert.equal(catalog.products.length, 6);
      assert.equal((await fetch(origin + "/api/admin/overview")).status, 403);
      const robots = await (await fetch(origin + "/robots.txt")).text();
      assert.match(robots, /Disallow: \/\s/);
      phase = "browser/rendering";
      browser = await chromium.launch({
        ...(process.env.CHROMIUM_PATH
          ? { executablePath: process.env.CHROMIUM_PATH }
          : {}),
      });
      const desktop = await browser.newContext({
        viewport: { width: 1440, height: 1000 },
      });
      await desktop.addInitScript(() =>
        localStorage.setItem("gram-consent", "no"),
      );
      await desktop.route("**/*", async (route) => {
        const url = new URL(route.request().url());
        if (localRequest(url)) await route.continue();
        else {
          external.push(url.origin);
          await route.abort();
        }
      });
      const page = await desktop.newPage();
      await page.goto(origin + "/bn");
      assert.equal(await page.locator("html").getAttribute("lang"), "bn");
      await page
        .getByRole("complementary", {
          name: "Private demonstration / ব্যক্তিগত ডেমো",
        })
        .waitFor();
      assert.match(
        await page.locator('meta[name="robots"]').getAttribute("content"),
        /noindex/,
      );
      await capture(page, "home-bn-desktop");
      await page.getByRole("link", { name: "EN", exact: true }).click();
      await page.waitForURL("**/en");
      await page.waitForFunction(() => document.documentElement.lang === "en");
      assert.equal(await page.locator("html").getAttribute("lang"), "en");
      await capture(page, "home-en-desktop");
      await page.goto(origin + "/en/search");
      await page
        .getByPlaceholder("Find something delicious…")
        .fill("NO_SUCH_DEMO_PRODUCT");
      await page.waitForFunction(
        () => document.querySelectorAll("article.product").length === 0,
      );
      assert.equal(await page.locator("article.product").count(), 0);
      await capture(page, "catalogue-empty");
      await page.goto(origin + "/en/products/patali");
      await page
        .getByRole("button", { name: "Add to bag", exact: true })
        .waitFor();
      await capture(page, "product-desktop");
      await page
        .getByRole("button", { name: "Add to bag", exact: true })
        .click();
      const desktopFlight = page.locator(".bag-flight").first();
      await desktopFlight.waitFor({ state: "attached" });
      await desktopFlight.evaluate((element) => {
        for (const animation of element.getAnimations()) animation.pause();
      });
      await capture(page, "product-add-motion-desktop");
      await desktopFlight
        .evaluate((element) => {
          for (const animation of element.getAnimations()) animation.play();
        })
        .catch(() => {});
      await page.goto(origin + "/en/cart");
      await page.getByRole("heading", { level: 1 }).waitFor();
      await capture(page, "bag-desktop");
      phase = "demo checkout";
      await page.goto(origin + "/en/checkout");
      await page.getByLabel("Full name").fill("Synthetic Owner Review");
      await page.getByLabel("Mobile number").fill("01700000000");
      await page.getByLabel("District", { exact: true }).fill("Rajshahi");
      await page.getByLabel("Upazila / thana").fill("Boalia");
      await page
        .getByLabel("House, street & neighbourhood")
        .fill("Synthetic review road, never deliver");
      await page.getByRole("checkbox").check();
      await capture(page, "checkout-demo");
      await page.waitForLoadState("networkidle");
      const placeOrder = page.getByRole("button", { name: "Place test order" });
      await placeOrder.waitFor({ state: "visible" });
      assert.equal(
        await placeOrder.isEnabled(),
        true,
        "Owner preview checkout must be ready before submission",
      );
      const checkoutResponsePromise = page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname === "/api/orders" &&
          response.request().method() === "POST",
        { timeout: 30000 },
      );
      await placeOrder.click();
      const checkoutResponse = await checkoutResponsePromise;
      assert.equal(
        checkoutResponse.status(),
        201,
        "Owner preview checkout must create the synthetic order",
      );
      await page.getByRole("heading", { name: "Thank you!" }).waitFor();
      await capture(page, "confirmation-demo", "Guest COD order confirmation");
      const lastOrder = await page.evaluate(() => {
        try {
          return JSON.parse(sessionStorage.getItem("gram-last-order") || "null");
        } catch {
          return null;
        }
      });
      assert.match(lastOrder?.id ?? "", /^GB-[A-Z0-9]{8}$/);
      assert.equal(typeof lastOrder?.token, "string");
      assert(lastOrder.token.length >= 16);
      phase = "customer tracking";
      await page.goto(origin + "/en/tracking");
      await page.getByRole("button", { name: "Find my order" }).click();
      await page
        .getByRole("region", { name: "Recorded order progress" })
        .waitFor();
      await capture(page, "customer-order-tracking", "Private customer order tracking");
      phase = "customer account";
      await page.goto(origin + "/en/login");
      await page
        .getByLabel("Email", { exact: true })
        .fill(access.customer.email);
      await page
        .getByLabel("Password (10+ characters)")
        .fill(access.customer.password);
      await page.getByRole("button", { name: "Sign in", exact: true }).click();
      await page
        .getByRole("button", { name: "Sign out", exact: true })
        .waitFor();
      await capture(page, "customer-account");
      assert.equal(
        (await page.request.get(origin + "/api/admin/overview")).status(),
        403,
      );
      await page.request.post(origin + "/api/auth/logout", {
        headers: { Origin: origin },
        data: {},
      });
      phase = "admin loading/recovery";
      let seen;
      const requested = new Promise((resolve) => {
          seen = resolve;
        }),
        held = new Promise((resolve) => {
          release = resolve;
        });
      await desktop.route("**/api/auth/me", async (route) => {
        seen();
        await held;
        await route.fulfill({
          status: 503,
          json: { error: "Synthetic identity availability failure" },
        });
      });
      await page.goto(origin + "/admin");
      await requested;
      await page
        .getByRole("status")
        .filter({ hasText: "Loading administration" })
        .waitFor();
      await capture(page, "admin-loading");
      release();
      await page
        .getByRole("alert")
        .filter({ hasText: "Synthetic identity availability failure" })
        .waitFor();
      await capture(page, "admin-retry-error");
      await desktop.unroute("**/api/auth/me");
      await page.getByRole("button", { name: /^Retry/ }).click();
      await page.getByRole("button", { name: "Sign in securely" }).waitFor();
      await page.getByLabel("Email", { exact: true }).fill(access.owner.email);
      await page
        .getByLabel("Password", { exact: true })
        .fill(access.owner.password);
      await page.getByRole("button", { name: "Sign in securely" }).click();
      await page
        .getByRole("button", { name: "Products", exact: true })
        .waitFor();
      await capture(page, "admin-dashboard", "Owner administration overview");
      await page.getByRole("button", { name: "Products", exact: true }).click();
      await page
        .getByRole("button", { name: "Add product", exact: true })
        .waitFor();
      await capture(page, "admin-products", "Admin product catalogue and stock summary");
      await page.getByRole("button", { name: "Inventory", exact: true }).click();
      await page
        .getByRole("heading", { name: "Inventory", exact: true })
        .waitFor();
      await capture(page, "admin-inventory", "Admin inventory management");
      await page.getByRole("button", { name: "Orders", exact: true }).click();
      await page.getByLabel("Search orders").fill(lastOrder.id);
      await page.getByRole("button", { name: "Search orders" }).click();
      const orderRegion = page.getByRole("region", { name: "Filtered orders" });
      const syntheticOrderRow = orderRegion.locator("tbody tr").filter({
        hasText: lastOrder.id,
      });
      await syntheticOrderRow.waitFor();
      await syntheticOrderRow.getByRole("button", { name: "Manage ↗" }).click();
      await page.getByRole("heading", { name: "Admin verification" }).waitFor();
      await page
        .getByRole("heading", { name: "Courier dispatch & booking" })
        .waitFor();
      await capture(
        page,
        "admin-order-review-dispatch",
        "Admin order verification and manual courier dispatch boundaries",
      );
      const notifications = await (
        await page.request.get(origin + "/api/admin/notifications")
      ).json();
      for (const row of notifications.items ?? [])
        if (row.channel !== "internal") assert.equal(row.status, "disabled");
      phase = "mobile rendering";
      const mobile = await browser.newContext({ ...devices["Pixel 7"] });
      await mobile.addInitScript(() =>
        localStorage.setItem("gram-consent", "no"),
      );
      await mobile.route("**/*", async (route) => {
        const url = new URL(route.request().url());
        if (localRequest(url)) await route.continue();
        else {
          external.push(url.origin);
          await route.abort();
        }
      });
      const small = await mobile.newPage();
      await small.goto(origin + "/bn");
      await capture(small, "home-bn-mobile");
      assert(
        await small.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      );
      await small.goto(origin + "/en/products/patali");
      await capture(small, "product-mobile");
      assert(
        await small.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      );
      await small
        .getByRole("button", { name: "Add to bag", exact: true })
        .click();
      const mobileFlight = small.locator(".bag-flight").first();
      await mobileFlight.waitFor({ state: "attached" });
      await mobileFlight.evaluate((element) => {
        for (const animation of element.getAnimations()) animation.pause();
      });
      await capture(small, "product-add-motion-mobile");
      await mobileFlight
        .evaluate((element) => {
          for (const animation of element.getAnimations()) animation.play();
        })
        .catch(() => {});
      assert.deepEqual(
        external,
        [],
        "Preview must make no third-party browser requests",
      );
      await fs.rm(path.join(artifacts, "review-failure.json"), { force: true });
      await fs.writeFile(
        path.join(artifacts, "review-evidence.json"),
        JSON.stringify(
          {
            sourceGitSha,
            runtimeSourceSHA256: sourceHash,
            screenshots,
            reviewManifest,
            scans,
            externalRequests: external,
            profile:
              "owned disposable development snapshot; no production keys/data/providers",
            hostedPreview: false,
          },
          null,
          2,
        ) + "\n",
      );
    } catch (error) {
      let message =
        error instanceof Error ? error.message : "Preview integration failed";
      for (const account of [access?.owner, access?.customer])
        if (account?.password)
          message = message.replaceAll(
            account.password,
            "[redacted demo password]",
          );
      await fs.writeFile(
        path.join(artifacts, "review-failure.json"),
        JSON.stringify(
          { phase, message, completedViews: screenshots, scans },
          null,
          2,
        ) + "\n",
      );
      throw new Error(phase + ": " + message);
    } finally {
      release?.();
      await browser?.close();
      if (child.exitCode === null)
        try {
          process.kill(-child.pid, "SIGTERM");
        } catch {}
      const force = setTimeout(() => {
        try {
          process.kill(-child.pid, "SIGKILL");
        } catch {}
      }, 8000);
      await exited;
      clearTimeout(force);
      clearTimeout(watchdog);
      if (ownedRoot)
        await assert.rejects(
          fs.stat(ownedRoot),
          { code: "ENOENT" },
          "Stopping must remove only the owned preview snapshot/database/access file",
        );
    }
  },
);
