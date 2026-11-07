import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { NextRequest } from "next/server";
import { proxy } from "../proxy";
import { contentSecurityPolicy, isHstsEnabled } from "../lib/security-policy";
import { parseApiRequest, errorResponse } from "../lib/api/request";
import { validateProductionConfig } from "../lib/config";
const params = Promise.resolve({ path: ["orders"] });
const request = (
  body: string | Uint8Array,
  headers: Record<string, string> = {},
) =>
  new Request("http://localhost/api/orders", {
    method: "POST",
    headers: {
      Origin: "http://localhost",
      "Content-Type": "application/json",
      ...headers,
    },
    body: body as BodyInit,
  });
test("reconciliation: reject non-object/empty JSON, invalid UTF-8 and malformed length before dispatch", async () => {
  for (const body of [
    "",
    " ",
    "null",
    "[]",
    '"text"',
    "42",
    "{bad",
    new Uint8Array([123, 34, 120, 34, 58, 34, 0xff, 34, 125]),
  ]) {
    const error = await parseApiRequest(request(body), params).catch((e) => e);
    assert.equal(errorResponse(error).status, 400);
  }
  for (const length of ["-1", "NaN", "1e3", "0x20", "1.5"])
    await assert.rejects(
      parseApiRequest(request("{}", { "Content-Length": length }), params),
      /Invalid Content-Length/,
    );
  const unicode = JSON.stringify({ bn: "বাংলা".repeat(9000) });
  assert(unicode.length < 100000);
  assert.equal(
    errorResponse(
      await parseApiRequest(request(unicode), params).catch((e) => e),
    ).status,
    413,
  );
  assert.deepEqual(
    (await parseApiRequest(request('{"bn":"বাংলা"}'), params)).body,
    { bn: "বাংলা" },
  );
});
test("reconciliation: unsupported methods deny dispatch and advertise only supported methods", async () => {
  for (const method of ["PUT", "PATCH", "DELETE", "OPTIONS"]) {
    const e = await parseApiRequest(
      new Request("http://localhost/api/orders", { method }),
      params,
    ).catch((e) => e);
    const response = errorResponse(e);
    assert.equal(response.status, 405);
    assert.equal(response.headers.get("allow"), "GET, POST");
  }
});
test("reconciliation: per-response nonces override hostile incoming policy/nonce and private cache", () => {
  const req = () =>
    new NextRequest("https://shop.grambazaar.com/en", {
      headers: {
        "x-nonce": "attacker",
        "content-security-policy": "script-src *",
      },
    });
  const first = proxy(req()),
    second = proxy(req());
  const policy = first.headers.get("content-security-policy")!;
  assert(policy.includes("'strict-dynamic'"));
  assert(!policy.includes("attacker"));
  assert(
    !policy
      .split(";")
      .find((x) => x.startsWith("script-src"))
      ?.includes("unsafe-inline"),
  );
  assert.notEqual(policy, second.headers.get("content-security-policy"));
  assert.equal(first.headers.get("cache-control"), "private, no-store");
  assert.equal(
    first.headers.get("x-middleware-request-content-security-policy"),
    policy,
  );
  assert.equal(
    first.headers.get("x-middleware-request-x-nonce"),
    policy.match(/'nonce-([^']+)'/)![1],
  );
  assert(
    !contentSecurityPolicy("fixtureNonceOnlyForTests123").includes(
      "unsafe-eval",
    ),
  );
  assert(
    contentSecurityPolicy("fixtureNonceOnlyForTests123", true).includes(
      "unsafe-eval",
    ),
  );
  assert.throws(() => contentSecurityPolicy("injected;script-src *"));
});
test("reconciliation: HSTS excludes local, unknown, malformed and isolated preview origins", () => {
  for (const site of [
    undefined,
    "http://shop.grambazaar.com",
    "https://localhost",
    "https://127.0.0.1",
    "https://ci.example.invalid",
    "https://owner:canary@shop.grambazaar.com",
    "https://shop.grambazaar.com/path",
  ])
    assert.equal(
      isHstsEnabled({ NODE_ENV: "production", SITE_URL: site }),
      false,
    );
  assert.equal(
    isHstsEnabled({
      NODE_ENV: "production",
      SITE_URL: "https://shop.grambazaar.com",
    }),
    true,
  );
  assert.equal(
    isHstsEnabled({
      NODE_ENV: "production",
      SITE_URL: "https://shop.grambazaar.com",
      E2E_ISOLATED: "true",
    }),
    false,
  );
});
test("reconciliation: config errors redact hostile values even outside HTTP sanitization", () => {
  for (const extra of [
    { SITE_URL: "https://secret-canary@shop.grambazaar.com" },
    { ALLOWED_ORIGINS: "https://shop.grambazaar.com/secret-canary" },
  ])
    assert.throws(
      () =>
        validateProductionConfig({
          NODE_ENV: "production",
          SITE_URL: "https://shop.grambazaar.com",
          DATABASE_URL: "postgresql://fixture:fixture@localhost/test",
          ...extra,
        }),
      (e) => e instanceof Error && !e.message.includes("secret-canary"),
    );
});
test("reconciliation: demo setup refuses PostgreSQL before connection, seeding or owner mutation", () => {
  const result = spawnSync(
    process.execPath,
    ["--import", "tsx", "scripts/setup.ts"],
    {
      env: {
        ...process.env,
        NODE_ENV: "test",
        DATABASE_URL:
          "postgresql://not-real:secret-canary@127.0.0.1:1/no_connection",
        ADMIN_PASSWORD: "secret-canary",
      },
      encoding: "utf8",
      timeout: 15000,
    },
  );
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Local\/demo setup refused/);
  assert(!result.stderr.includes("secret-canary"));
  assert(!result.stderr.includes("ECONNREFUSED"));
  assert(!result.stdout.includes("Owner configured"));
});

test("reconciliation: approved HTTPS retains mixed-content/upgrade defenses without upgrading local previews", () => {
  assert(
    contentSecurityPolicy("fixtureNonceOnlyForTests123", false, true).includes(
      "upgrade-insecure-requests",
    ),
  );
  assert(
    contentSecurityPolicy("fixtureNonceOnlyForTests123").includes(
      "block-all-mixed-content",
    ),
  );
  assert(
    !contentSecurityPolicy("fixtureNonceOnlyForTests123").includes(
      "upgrade-insecure-requests",
    ),
  );
});
