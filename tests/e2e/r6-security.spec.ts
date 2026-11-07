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
