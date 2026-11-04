import assert from "node:assert/strict";
import { test } from "node:test";
import { isAllowedMutationOrigin, parseApiRequest } from "../lib/api/request";

function request(
  origin: string | undefined,
  headers: Record<string, string> = {},
  url = "http://localhost/api/orders",
) {
  return new Request(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(origin ? { origin } : {}),
      ...headers,
    },
    body: "{}",
  });
}

test("allows localhost origins without trusting proxy headers", async () => {
  await assert.doesNotReject(() =>
    parseApiRequest(request("http://localhost"), Promise.resolve({ path: ["orders"] })),
  );
  await assert.doesNotReject(() =>
    parseApiRequest(
      request("http://127.0.0.1:3000", {
        host: "attacker.example",
        "x-forwarded-proto": "https",
      }, "http://127.0.0.1:3000/api/orders"),
      Promise.resolve({ path: ["orders"] }),
    ),
  );
});

test("requires an origin and rejects cross-origin requests", async () => {
  await assert.rejects(() =>
    parseApiRequest(request(undefined), Promise.resolve({ path: ["orders"] })),
    /Forbidden/,
  );
  await assert.rejects(() =>
    parseApiRequest(
      request("https://attacker.example"),
      Promise.resolve({ path: ["orders"] }),
    ),
    /Forbidden/,
  );
});

test("forged Host and forwarded headers cannot authorize production origins", async () => {
  const previous = process.env.SITE_URL;
  process.env.SITE_URL = "https://shop.example";
  try {
    assert.equal(
      isAllowedMutationOrigin("https://attacker.example", "https://internal:3000"),
      false,
    );
    assert.equal(
      isAllowedMutationOrigin("https://shop.example", "https://internal:3000"),
      true,
    );
    await assert.rejects(() =>
      parseApiRequest(
        request("https://attacker.example", {
          host: "shop.example",
          "x-forwarded-proto": "https",
        }, "http://internal:3000/api/orders"),
        Promise.resolve({ path: ["orders"] }),
      ),
      /Forbidden/,
    );
  } finally {
    if (previous === undefined) delete process.env.SITE_URL;
    else process.env.SITE_URL = previous;
  }
});

test("allows an explicitly configured Codespaces origin", () => {
  const previous = process.env.ALLOWED_ORIGINS;
  process.env.ALLOWED_ORIGINS = "https://workspace-3000.app.github.dev";
  try {
    assert.equal(
      isAllowedMutationOrigin(
        "https://workspace-3000.app.github.dev",
        "http://internal:3000",
      ),
      true,
    );
  } finally {
    if (previous === undefined) delete process.env.ALLOWED_ORIGINS;
    else process.env.ALLOWED_ORIGINS = previous;
  }
});
