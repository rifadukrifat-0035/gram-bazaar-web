import { readFileSync } from "node:fs";
import { test, expect } from "@playwright/test";
import { spawn } from "node:child_process";
import AxeBuilder from "@axe-core/playwright";

for (const lang of ["en", "bn"] as const) {
  test(`R7A ${lang} catalogue retry survives repeated failure without losing the guest bag or refreshing identity`, async ({
    page,
    request,
  }, testInfo) => {
    const catalog = await (await request.get("/api/catalog")).json();
    const product = catalog.products.find(
      (p: { id: string }) => p.id === "patali",
    );
    const items = [
      {
        id: product.id,
        weight: product.weights[0],
        quantity: 1,
        seenPrice: product.price,
      },
    ];
    await page.addInitScript((bag) => {
      localStorage.setItem("gram-consent", "no");
      localStorage.setItem("gram-cart-format", "r5-guest");
      localStorage.setItem("gram-cart", JSON.stringify(bag));
    }, items);
    let attempts = 0,
      identityRequests = 0,
      orderWrites = 0;
    let release!: () => void;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    page.on("request", (r) => {
      if (new URL(r.url()).pathname === "/api/auth/me") identityRequests++;
      if (new URL(r.url()).pathname === "/api/orders" && r.method() === "POST")
        orderWrites++;
    });
    await page.route("**/api/catalog", async (route) => {
      attempts++;
      if (attempts === 2) await held;
      if (attempts <= 2)
        await route.fulfill({
          status: 503,
          json: { error: "Synthetic catalogue availability failure" },
        });
      else await route.continue();
    });
    try {
      await page.goto(`/${lang}/cart`);
      await expect(page.getByRole("main").getByRole("alert")).toContainText(
        lang === "en"
          ? "Synthetic catalogue availability failure"
          : "অনুরোধ সম্পন্ন হয়নি। তথ্য যাচাই করে আবার চেষ্টা করুন।",
      );
      const axe = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
        .analyze();
      expect(
        axe.violations.map((v) => ({
          id: v.id,
          impact: v.impact,
          targets: v.nodes.map((n) => n.target),
        })),
      ).toEqual([]);
      await testInfo.attach("catalogue-unavailable", {
        body: await page.screenshot({ fullPage: true }),
        contentType: "image/png",
      });
      const retry = page.getByRole("button", {
        name: lang === "en" ? "Retry catalogue" : "পণ্যের তালিকা আবার আনুন",
        exact: true,
      });
      await retry.click();
      await expect(retry).toBeDisabled();
      await expect(page.getByRole("status")).toContainText(
        lang === "en" ? "Retrying catalogue" : "পণ্যের তালিকা আবার আনা হচ্ছে",
      );
      expect(attempts).toBe(2);
      await testInfo.attach("catalogue-retrying", {
        body: await page.screenshot({ fullPage: true }),
        contentType: "image/png",
      });
      release();
      await expect(retry).toBeEnabled();
      await retry.focus();
      await page.keyboard.press("Enter");
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        lang === "en" ? "Your shopping bag" : "আপনার ব্যাগ",
      );
      await expect(page.locator(".cart-line h3")).toHaveText(product[lang]);
      await expect(page.getByRole("main").getByRole("alert")).toHaveCount(0);
      expect(attempts).toBe(3);
      expect(identityRequests).toBe(1);
      expect(orderWrites).toBe(0);
      await page
        .locator(".cart-line img")
        .evaluate((image) => (image as HTMLImageElement).decode());
      await testInfo.attach("catalogue-recovered", {
        body: await page.screenshot({ fullPage: true }),
        contentType: "image/png",
      });
      expect(
        await page.evaluate(() =>
          JSON.parse(localStorage.getItem("gram-cart")!),
        ),
      ).toEqual(items);
      expect((await page.request.get("/api/admin/overview")).status()).toBe(
        403,
      );
    } finally {
      release();
    }
  });

  test(`R7A ${lang} catalogue network interruption is recoverable through the real catalogue`, async ({
    page,
    request,
  }) => {
    const catalog = await (await request.get("/api/catalog")).json();
    expect(catalog.products.length).toBeGreaterThan(0);
    let attempts = 0;
    await page.route("**/api/catalog", async (route) => {
      if (++attempts === 1) await route.abort("failed");
      else await route.continue();
    });
    await page.goto(`/${lang}/shop`);
    await expect(page.getByRole("main").getByRole("alert")).toBeVisible();
    await page
      .getByRole("button", {
        name: lang === "en" ? "Retry catalogue" : "পণ্যের তালিকা আবার আনুন",
        exact: true,
      })
      .click();
    await expect(page.locator("article.product")).toHaveCount(
      catalog.products.length,
    );
    expect(
      (await page.locator("article.product h3").allTextContents())
        .map((name) => name.trim())
        .sort(),
    ).toEqual(
      catalog.products
        .map((product: Record<string, string>) => product[lang])
        .sort(),
    );
    await expect(page.getByRole("main").getByRole("alert")).toHaveCount(0);
    expect(attempts).toBe(2);
    expect(await page.locator("html").getAttribute("lang")).toBe(lang);
  });

  test(`R7A ${lang} actual server catalogue failure clears after successful client recovery`, async ({
    page,
    request,
  }) => {
    const catalog = await (await request.get("/api/catalog")).json();
    // Real built server with an unreachable, synthetic loopback DB, never a
    // persistent service. Preserve production guards; only the browser's GET
    // recovery response is fulfilled using the real isolated fixture catalogue.
    const origin = "http://127.0.0.1:4181";
    const child = spawn(
      process.execPath,
      [
        "node_modules/next/dist/bin/next",
        "start",
        "--hostname",
        "127.0.0.1",
        "--port",
        "4181",
      ],
      {
        env: {
          PATH: process.env.PATH,
          NODE_ENV: "production",
          NEXT_TELEMETRY_DISABLED: "1",
          SITE_URL: "https://shop.gram-bazaar.synthetic-domain.org",
          DATABASE_URL:
            "postgresql://commerce_app:PRIVATE-CANARY-q7R9v2N8@127.0.0.1:1/not_used?sslmode=verify-full",
          DATABASE_RUNTIME_MODE: "serverless-transaction-pooler",
          DATABASE_POOL_MAX: "1",
          DATABASE_CA_CERT:
            readFileSync(new URL("../fixtures/backup-synthetic-ca.pem", import.meta.url), "utf8").trim(),
          MFA_ENCRYPTION_KEY: Array.from({ length: 32 }, (_, i) =>
            i.toString(16).padStart(2, "0"),
          ).join(""),
        },
        stdio: "ignore",
        detached: true,
      },
    );
    const exited = new Promise((resolve, reject) => {
      child.once("exit", resolve);
      child.once("error", reject);
    });
    try {
      await expect
        .poll(async () => {
          if (child.exitCode !== null)
            throw new Error("Synthetic failure-control server exited");
          return fetch(origin + "/api/health", {
            signal: AbortSignal.timeout(1000),
          })
            .then((r) => r.status)
            .catch(() => 0);
        })
        .toBe(200);
      const response = await request.get(origin + `/${lang}`);
      expect(response.status()).toBe(200);
      const html = await response.text();
      expect(html).toContain("Catalogue temporarily unavailable");
      expect(html).not.toContain("PRIVATE-CANARY");
      await page.route(origin + "/api/catalog", (route) =>
        route.fulfill({ json: catalog }),
      );
      await page.goto(origin + `/${lang}`);
      await expect(page.locator(".hero h1")).toBeVisible();
      await expect(page.getByRole("main").getByRole("alert")).toHaveCount(0);
      expect(await page.locator("html").getAttribute("lang")).toBe(lang);
    } finally {
      if (child.exitCode === null) process.kill(-child.pid!, "SIGTERM");
      const force = setTimeout(() => {
        try {
          process.kill(-child.pid!, "SIGKILL");
        } catch {}
      }, 5000);
      await exited;
      clearTimeout(force);
    }
  });
}
