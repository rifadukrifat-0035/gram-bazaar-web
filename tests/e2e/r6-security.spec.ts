import { test, expect } from "@playwright/test";
test("R6A nonce CSP blocks injected scripts while real bilingual commerce hydrates", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem("gram-consent", "no");
    (window as any).__r6Violations = [];
    document.addEventListener("securitypolicyviolation", (e) =>
      (window as any).__r6Violations.push({
        directive: e.effectiveDirective,
        blocked: e.blockedURI,
        source: e.sourceFile,
        line: e.lineNumber,
        sample: e.sample,
      }),
    );
  });
  const response = await page.goto("/en/products/patali");
  const csp = response!.headers()["content-security-policy"];
  expect((await response!.text()).includes('<html lang="en"')).toBe(true);
  expect(csp).toContain("'strict-dynamic'");
  expect(csp).not.toContain("unsafe-eval");
  const nonce = csp.match(/'nonce-([^']+)'/)![1];
  expect(nonce.length).toBeGreaterThan(20);
  expect(response!.headers()["strict-transport-security"]).toBeUndefined();
  await page.getByRole("button", { name: "Add to bag", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Open shopping bag" }),
  ).toContainText("1");
  expect(
    await page.evaluate(() =>
      [...document.scripts].filter((s) => !s.src).every((s) => !!s.nonce),
    ),
  ).toBeTruthy();
  expect(await page.evaluate(() => (window as any).__r6Violations)).toEqual([]);
  const second = await page.request.get("/en");
  expect(second.headers()["content-security-policy"]).not.toContain(
    `nonce-${nonce}`,
  );
  // Inject into the response HTML: parser-inserted untrusted input, not trusted DevTools JavaScript.
  await page.route("**/bn/cart", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body: (await response.text()).replace(
        "</head>",
        "<script>window.__r6Injected=true</script></head>",
      ),
    });
  });
  await page.goto("/bn/cart");
  expect(
    await page.evaluate(() => (window as any).__r6Injected),
  ).toBeUndefined();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "bn");
  expect(
    await page.evaluate(() =>
      (window as any).__r6Violations.some(
        (v: any) =>
          v.directive.startsWith("script-src") && v.blocked === "inline",
      ),
    ),
  ).toBe(true);
});
test("R6A real HTTP boundaries reject methods/types/origins and keep private responses uncached", async ({
  request,
}) => {
  const denied = await request.fetch("/api/orders", {
    method: "PUT",
    data: {},
  });
  expect(denied.status()).toBe(405);
  expect(denied.headers().allow).toBe("GET, POST");
  expect(
    (
      await request.post("/api/orders", {
        headers: {
          Origin: "https://attacker.invalid",
          "Content-Type": "application/json",
        },
        data: {},
      })
    ).status(),
  ).toBe(403);
  expect(
    (
      await request.post("/api/orders", {
        headers: {
          Origin: "http://127.0.0.1:4173",
          "Content-Type": "text/plain",
        },
        data: "{}",
      })
    ).status(),
  ).toBe(415);
  const large = await request.post("/api/orders", {
    headers: {
      Origin: "http://127.0.0.1:4173",
      "Content-Type": "application/json",
    },
    data: JSON.stringify({ x: "x".repeat(100001) }),
  });
  expect(large.status()).toBe(413);
  const me = await request.get("/api/auth/me");
  expect(me.headers()["cache-control"]).toContain("no-store");
  expect((await me.json()).user).toBeNull();
});

test("R6A reviewed nonce policy survives soft navigation, prefetch and locale changes without document reuse", async ({
  page,
}) => {
  const rsc: { csp: string; cache: string }[] = [];
  page.on("response", (response) => {
    if (response.request().headers().rsc === "1")
      rsc.push({
        csp: response.headers()["content-security-policy"] ?? "",
        cache: response.headers()["cache-control"] ?? "",
      });
  });
  await page.addInitScript(() => {
    localStorage.setItem("gram-consent", "no");
    (window as any).__reviewViolations = [];
    document.addEventListener("securitypolicyviolation", (e) =>
      (window as any).__reviewViolations.push(e.effectiveDirective),
    );
  });
  const response = await page.goto("/en/shop");
  expect(response!.headers()["cache-control"]).toContain("no-store");
  await page.evaluate(
    () => ((window as any).__documentMarker = "same-document"),
  );
  await page
    .locator('article.product a[href="/en/products/patali"]')
    .first()
    .click();
  await expect(page).toHaveURL(/\/en\/products\/patali$/);
  await page.getByRole("button", { name: "Add to bag", exact: true }).click();
  await page.locator("a.language").click();
  await expect(page).toHaveURL(/\/bn\/products\/patali$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "bn");
  await page.getByRole("button", { name: /^ব্যাগ খুলুন \d+$/, exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  expect(await page.evaluate(() => (window as any).__documentMarker)).toBe(
    "same-document",
  );
  expect(await page.evaluate(() => (window as any).__reviewViolations)).toEqual(
    [],
  );
  expect(rsc.length).toBeGreaterThan(0);
  for (const response of rsc) {
    expect(response.csp).toContain("'strict-dynamic'");
    expect(response.cache).toContain("no-store");
  }
});

test("R6A parser-inserted same-origin scripts and event handlers cannot inherit trust", async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.setItem("gram-consent", "no"));
  await page.route("**/untrusted-review.js", (route) =>
    route.fulfill({
      contentType: "text/javascript",
      body: "window.__untrustedExternal=true",
    }),
  );
  await page.route("**/en/cart", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body: (await response.text())
        .replace(
          "</head>",
          '<script src="/untrusted-review.js"></script></head>',
        )
        .replace(
          "</body>",
          '<img alt="Untrusted fixture" src="/review-absent-image.png" onerror="window.__untrustedHandler=true"></body>',
        ),
    });
  });
  await page.goto("/en/cart");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page
    .getByRole("button", { name: /^Open shopping bag \d+$/, exact: true })
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
  expect(
    await page.evaluate(() => (window as any).__untrustedExternal),
  ).toBeUndefined();
  expect(
    await page.evaluate(() => (window as any).__untrustedHandler),
  ).toBeUndefined();
});

test("R6A image-suffixed 404 documents cannot skip nonce protection or accept forged locale", async ({
  request,
  page,
}) => {
  const response = await request.get("/en/products/not-a-real-product.svg", {
    headers: {
      "x-nonce": "hostile-nonce",
      "x-gram-locale": "bn",
      "Content-Security-Policy": "script-src *",
    },
  });
  expect(response.status()).toBe(404);
  const policy = response.headers()["content-security-policy"];
  expect(policy).toContain("'strict-dynamic'");
  expect(policy).not.toContain("hostile-nonce");
  expect(response.headers()["cache-control"]).toContain("no-store");
  // Next streams an error shell, then hydrates the trusted root layout.
  await page.setExtraHTTPHeaders({
    "x-nonce": "hostile-nonce",
    "x-gram-locale": "bn",
  });
  const document = await page.goto("/en/products/not-a-real-product.svg");
  expect(document!.status()).toBe(404);
  await expect(
    page.getByRole("heading", { name: "404", exact: true }),
  ).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  const nonce = document!
    .headers()
    ["content-security-policy"].match(/'nonce-([^']+)'/)![1];
  const initialScripts =
    (await document!.text()).match(/<script\b[^>]*>/g) ?? [];
  expect(initialScripts.length).toBeGreaterThan(0);
  for (const script of initialScripts)
    expect(script).toContain(`nonce="${nonce}"`);
});
