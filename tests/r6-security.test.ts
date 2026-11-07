import assert from "node:assert/strict";
import { test } from "node:test";
import { Readable } from "node:stream";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  validateProductionConfig,
  validateDatabaseUrl,
  validateE2EIsolation,
  isAllowedMutationOrigin,
  ConfigurationError,
  isVerifiedIsolatedE2EEnv,
} from "../lib/config";
import {
  parseApiRequest,
  errorResponse,
  readStreamedBody,
  PayloadTooLargeError,
  BadRequestError,
  ForbiddenError,
} from "../lib/api/request";
import { z } from "../lib/zod-config";
import nextConfigFactory from "../next.config";
import { PHASE_PRODUCTION_BUILD } from "next/constants";
const nextConfig = nextConfigFactory(PHASE_PRODUCTION_BUILD);

// --- Requirement 1 & 2: Production Configuration & Environment Isolation ---

test("production configuration enforces HTTPS SITE_URL", () => {
  assert.throws(
    () =>
      validateProductionConfig({
        NODE_ENV: "production",
        SITE_URL: "http://insecure-shop.example",
        DATABASE_URL: "postgresql://user:pass@db.example:5432/db",
      }),
    /SITE_URL must use HTTPS in production/,
  );

  assert.throws(
    () =>
      validateProductionConfig({
        NODE_ENV: "production",
        SITE_URL: "not-a-valid-url",
        DATABASE_URL: "postgresql://user:pass@db.example:5432/db",
      }),
    /Invalid SITE_URL/,
  );

  assert.doesNotThrow(() =>
    validateProductionConfig({
      NODE_ENV: "production",
      SITE_URL: "https://shop.grambazaar.com",
      DATABASE_URL: "postgresql://user:pass@db.example:5432/db",
    }),
  );
});

test("production configuration rejects wildcard and insecure ALLOWED_ORIGINS", () => {
  assert.throws(
    () =>
      validateProductionConfig({
        NODE_ENV: "production",
        SITE_URL: "https://shop.example",
        ALLOWED_ORIGINS: "*",
        DATABASE_URL: "postgresql://user:pass@db.example:5432/db",
      }),
    /Wildcard origin is strictly prohibited in production/,
  );

  assert.throws(
    () =>
      validateProductionConfig({
        NODE_ENV: "production",
        SITE_URL: "https://shop.example",
        ALLOWED_ORIGINS: "http://attacker.example",
        DATABASE_URL: "postgresql://user:pass@db.example:5432/db",
      }),
    /Insecure HTTP origin not allowed in production/,
  );

  assert.doesNotThrow(() =>
    validateProductionConfig({
      NODE_ENV: "production",
      SITE_URL: "https://shop.example",
      ALLOWED_ORIGINS: "https://admin.example,https://checkout.example",
      DATABASE_URL: "postgresql://user:pass@db.example:5432/db",
    }),
  );
});

test("production configuration requires PostgreSQL and rejects local DB override", () => {
  assert.throws(
    () => validateProductionConfig({
      NODE_ENV: "production",
      SITE_URL: "https://shop.example",
    }),
    /DATABASE_URL is required in production/,
  );

  assert.throws(
    () => validateProductionConfig({
      NODE_ENV: "production",
      SITE_URL: "https://shop.example",
      ALLOW_LOCAL_DB: "true",
    }),
    /ALLOW_LOCAL_DB is prohibited in production/,
  );
});

test("database URL validator rejects non-PostgreSQL protocols and invalid hosts", () => {
  assert.throws(
    () => validateDatabaseUrl("mysql://user:pass@localhost:3306/db"),
    /Only PostgreSQL connections are permitted/,
  );
  assert.throws(
    () => validateDatabaseUrl("sqlite:///tmp/test.db"),
    /Only PostgreSQL connections are permitted/,
  );
  assert.throws(
    () => validateDatabaseUrl("postgresql://"),
    /Database URL must include a host name/,
  );
  assert.doesNotThrow(() =>
    validateDatabaseUrl("postgresql://user:pass@aws-db.example:5432/production"),
  );
  assert.doesNotThrow(() =>
    validateDatabaseUrl("postgres://user:pass@localhost:5432/dev"),
  );
});

test("E2E isolation guard strictly rejects non-isolated DATABASE_URL", async () => {
  await assert.rejects(
    () =>
      validateE2EIsolation({
        E2E_ISOLATED: "true",
        DATABASE_URL: "postgresql://remote-db.example/production",
      }),
    /E2E isolation is not configured safely/,
  );
});

// --- Requirement 3: Streamed Request-Size Limits ---

function createChunkedStream(chunkSize: number, totalChunks: number) {
  let emitted = 0;
  return new ReadableStream<Uint8Array>({
    pull(controller) {
      if (emitted < totalChunks) {
        controller.enqueue(new Uint8Array(chunkSize).fill(65)); // 'A'
        emitted++;
      } else {
        controller.close();
      }
    },
  });
}

test("streamed body reader aborts immediately when chunked stream exceeds maxBytes", async () => {
  // 5 chunks of 30,000 bytes = 150,000 bytes. Limit = 100,000 bytes.
  // The stream reader must abort on chunk 4 without reading chunk 5.
  const stream = createChunkedStream(30000, 5);
  const req = new Request("http://localhost/api/orders", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: stream,
    duplex: "half",
  } as any);

  await assert.rejects(
    () => readStreamedBody(req, 100000),
    (err: any) => {
      assert.ok(err instanceof PayloadTooLargeError);
      assert.equal(err.status, 413);
      assert.equal(err.message, "Request too large");
      return true;
    },
  );
});

test("parseApiRequest rejects mutation with Content-Length exceeding limit with HTTP 413", async () => {
  const req = new Request("http://localhost/api/orders", {
    method: "POST",
    headers: {
      origin: "http://localhost",
      "content-type": "application/json",
      "content-length": "200000",
    },
    body: "{}",
  });

  await assert.rejects(
    () => parseApiRequest(req, Promise.resolve({ path: ["orders"] })),
    (err: any) => {
      assert.ok(err instanceof PayloadTooLargeError);
      assert.equal(err.status, 413);
      return true;
    },
  );
});

test("parseApiRequest accepts valid streamed JSON payload within limit", async () => {
  const payload = JSON.stringify({ key: "test-key", items: [] });
  const req = new Request("http://localhost/api/orders", {
    method: "POST",
    headers: {
      origin: "http://localhost",
      "content-type": "application/json",
    },
    body: payload,
  });

  const parsed = await parseApiRequest(req, Promise.resolve({ path: ["orders"] }));
  assert.equal(parsed.mut, true);
  assert.equal(parsed.body.key, "test-key");
});

// --- Requirement 4: Safe API Error Handling ---

test("safe error response conceals internal database errors with HTTP 500", async () => {
  const leaks = [
    new Error('relation "orders" does not exist'),
    new Error('column "secret_token" does not exist at character 42'),
    new Error("connect ECONNREFUSED 10.0.0.1:5432"),
    new Error("syntax error at or near 'SELECT'"),
    new Error("deadlock detected"),
    new Error("null value in column violates not-null constraint"),
  ];

  for (const leak of leaks) {
    const res = errorResponse(leak);
    assert.equal(res.status, 500);
    const body = await res.json();
    assert.equal(body.error, "Server configuration or data conflict");
    // Verify no internal names leaked
    assert.doesNotMatch(body.error, /orders|secret_token|10\.0\.0\.1|character|deadlock/);
  }
});

test("safe error response maps unhandled internal exceptions to generic HTTP 500", async () => {
  const internalErr = new TypeError("Cannot read properties of undefined (reading 'token')");
  const res = errorResponse(internalErr);
  assert.equal(res.status, 500);
  const body = await res.json();
  assert.equal(body.error, "Internal server error / সার্ভারে অভ্যন্তরীণ ত্রুটি হয়েছে");
  assert.doesNotMatch(body.error, /properties of undefined/);
});

test("safe error response preserves domain validation error messages with HTTP 400", async () => {
  const res = errorResponse(new Error("Delivery method unavailable"));
  assert.equal(res.status, 400);
  const body = await res.json();
  assert.equal(body.error, "Delivery method unavailable");
});

test("safe error response preserves HTTP 403 for Forbidden", async () => {
  const res = errorResponse(new Error("Forbidden"));
  assert.equal(res.status, 403);
  const body = await res.json();
  assert.equal(body.error, "Forbidden");
});

test("safe error response returns HTTP 413 for PayloadTooLargeError", async () => {
  const res = errorResponse(new PayloadTooLargeError("Request too large"));
  assert.equal(res.status, 413);
  const body = await res.json();
  assert.equal(body.error, "Request too large");
});

// --- Requirement 5: Security Headers & CSP ---

test("security headers include strong restrictive CSP and defense-in-depth headers", async () => {
  const headersList = await nextConfig.headers!();
  const rootHeaders = headersList.find((h: any) => h.source === "/(.*)")?.headers;
  assert.ok(rootHeaders, "Headers configuration for /(.*) must exist");

  const headerMap = new Map(rootHeaders.map((h: any) => [h.key, h.value]));

  // Content-Security-Policy checks
  const csp = headerMap.get("Content-Security-Policy");
  assert.ok(csp, "Content-Security-Policy must be configured");
  assert.ok(csp.includes("default-src 'self'"), "CSP must include default-src 'self'");
  assert.ok(csp.includes("script-src 'none'"), "Non-page fallback denies scripts; page proxy supplies request nonce");
  assert.ok(!csp.includes("script-src 'self' 'unsafe-inline'"));
  // Restrictive CSP: 'unsafe-eval' must NOT be present!
  assert.ok(!csp.includes("'unsafe-eval'"), "Restrictive CSP must strictly omit 'unsafe-eval'");
  assert.ok(csp.includes("object-src 'none'"), "CSP must forbid plugins with object-src 'none'");
  assert.ok(csp.includes("frame-ancestors 'none'"), "CSP must prevent framing with frame-ancestors 'none'");

  // Defense-in-depth headers
  assert.equal(headerMap.get("X-Content-Type-Options"), "nosniff");
  assert.equal(headerMap.get("X-Frame-Options"), "DENY");
  assert.equal(headerMap.get("Cross-Origin-Opener-Policy"), "same-origin");
  assert.equal(headerMap.get("Cross-Origin-Resource-Policy"), "same-origin");
  assert.equal(headerMap.get("X-Permitted-Cross-Domain-Policies"), "none");
  assert.ok(headerMap.get("Permissions-Policy")?.includes("camera=()"));
});

// --- Requirement 6: Zod Runtime Compatibility with Restrictive CSP ---

test("Zod runs in jitless mode and never attempts new Function() or eval under restrictive CSP", () => {
  const origFunction = globalThis.Function;
  let probeAttempted = false;

  // Emulate browser environment with strict CSP that throws on eval/new Function
  globalThis.Function = function ThrowingFunctionStub(..._args: any[]): any {
    probeAttempted = true;
    throw new Error("CSP violation: [Report Only] Refused to evaluate a string as JavaScript because 'unsafe-eval' is not an allowed source of script in Content Security Policy");
  } as any;

  try {
    // Execute complex Zod schemas including validation, transforms, refinements
    const schema = z.object({
      name: z.string().min(2),
      quantity: z.number().int().min(1).max(50),
      items: z.array(z.string()).nonempty(),
      transformed: z.string().transform((s) => s.toUpperCase()),
      refined: z.number().refine((n) => n % 2 === 0, { message: "Must be even" }),
    });

    const parsed = schema.parse({
      name: "Gram Bazaar",
      quantity: 5,
      items: ["item1", "item2"],
      transformed: "bangladesh",
      refined: 10,
    });

    assert.equal(parsed.name, "Gram Bazaar");
    assert.equal(parsed.transformed, "BANGLADESH");
    assert.equal(parsed.refined, 10);
    // Crucial check: the CSP violation probe was NEVER attempted
    assert.equal(probeAttempted, false, "Zod must never call new Function() when jitless mode is active");
  } finally {
    globalThis.Function = origFunction;
  }
});

// --- R6A Remediation: Runtime Enforcement, Adversarial Errors & Origin Hardening ---

test("runtime boundary rejects invalid production configuration at API request entry", async () => {
  const { GET } = await import("../app/api/[...path]/route");
  const { resetRuntimeConfigCache } = await import("../lib/config");

  const prevEnv = { ...process.env };
  try {
    resetRuntimeConfigCache();
    Reflect.set(process.env, "NODE_ENV", "production");
    delete process.env.SITE_URL;
    delete process.env.ALLOW_LOCAL_DB;
    process.env.DATABASE_URL = "postgresql://user:pass@localhost:5432/gram";

    const req = new Request("http://localhost/api/catalog", { method: "GET" });
    const res = await GET(req, { params: Promise.resolve({ path: ["catalog"] }) });

    // Must fail closed with HTTP 500 without leaking configuration details
    assert.equal(res.status, 500);
    const body = await res.json();
    assert.equal(body.error, "Server configuration or data conflict");
  } finally {
    process.env = prevEnv;
    resetRuntimeConfigCache();
  }
});

test("adversarial unhandled exceptions are completely sanitized and never leak raw error message", async () => {
  class CustomAdversarialError extends Error {
    constructor(msg: string) {
      super(msg);
      this.name = "CustomAdversarialError";
    }
  }

  const adversarialErrors = [
    new Error("Payment gateway failure: token=sk_live_998877665544332211"),
    new Error("Redis connection timed out at 192.168.1.100:6379"),
    new Error("Internal microservice DNS resolution failed for billing.internal.local"),
    new Error("JWT signature verification failed: secret=supersecretkey"),
    new Error("File /var/www/gram-bazaar/.env not found"),
    new CustomAdversarialError("Custom error with sensitive state"),
  ];

  for (const err of adversarialErrors) {
    const res = errorResponse(err);
    assert.equal(res.status, 500);
    const body = await res.json();
    assert.equal(body.error, "Internal server error / সার্ভারে অভ্যন্তরীণ ত্রুটি হয়েছে");
    // Verify zero sensitive data is leaked
    assert.doesNotMatch(body.error, /sk_live|192\.168|billing\.internal|supersecret|var\/www|sensitive/);
  }
});

test("origin validator rejects malformed, userinfo, and malicious scheme origins", () => {
  const maliciousOrigins = [
    "javascript:alert(1)",
    "data:text/html,<script>alert(1)</script>",
    "https://attacker.example/path",
    "https://user:password@attacker.example",
    "https://attacker.example?param=1",
    "https://attacker.example#hash",
    "https://shop.example?bypass=1",
    "https://shop.example#bypass",
    "https://shop.example?",
    "https://shop.example#",
    "https://shop.example/?",
    "https://shop.example/#",
    "https://shop.example/admin",
    "http://insecure.example\r\nHeader-Injection: 1",
    "   ",
    "",
    "null",
  ];

  for (const origin of maliciousOrigins) {
    const allowed = isAllowedMutationOrigin(origin, "https://shop.example", {
      NODE_ENV: "production",
      SITE_URL: "https://shop.example",
    });
    assert.equal(allowed, false, `Origin "${origin}" must be strictly rejected`);
  }
});

test("HSTS requires a configured HTTPS domain and omits subdomains/preload", async () => {
  const prevSite = process.env.SITE_URL;
  process.env.SITE_URL = "https://shop.grambazaar.com";
  const prevEnv = process.env.NODE_ENV;
  Reflect.set(process.env, "NODE_ENV", "production");
  try {
    const headersList = await nextConfig.headers!();
    const rootHeaders = headersList.find((h: any) => h.source === "/(.*)")?.headers;
    const hsts = rootHeaders?.find((h: any) => h.key === "Strict-Transport-Security");

    assert.ok(hsts, "Strict-Transport-Security must be configured in production");
    assert.ok(hsts.value.includes("max-age=31536000"));
    assert.ok(!hsts.value.includes("includeSubDomains"), "Unverified subdomains must not inherit HSTS");
    // Preload should be omitted before irreversible merchant domain authorization
    assert.ok(!hsts.value.includes("preload"), "Preload should be omitted until authorized");
  } finally {
    if (prevSite === undefined) delete process.env.SITE_URL; else process.env.SITE_URL = prevSite;
    if (prevEnv === undefined) Reflect.deleteProperty(process.env, "NODE_ENV");
    else Reflect.set(process.env, "NODE_ENV", prevEnv);
  }
});



test("production configuration refuses even explicitly allowed localhost HTTP origins", () => {
  assert.throws(
    () => validateProductionConfig({
      NODE_ENV: "production",
      SITE_URL: "https://shop.example",
      ALLOWED_ORIGINS: "http://localhost:3000",
      DATABASE_URL: "postgresql://user:pass@db.example:5432/shop",
    }),
    /Insecure HTTP origin not allowed in production/,
  );
});

test("API parser enforces exact JSON media type with HTTP 415", async () => {
  const previous = process.env.NODE_ENV;
  Reflect.set(process.env, "NODE_ENV", "development");
  try {
    for (const contentType of ["text/application/json", "application/json-patch+json", "text/plain"]) {
      const request = new Request("http://localhost/api/orders", {
        method: "POST",
        headers: { origin: "http://localhost", "content-type": contentType },
        body: "{}",
      });
      await assert.rejects(
        () => parseApiRequest(request, Promise.resolve({ path: ["orders"] })),
        (err: any) => {
          assert.equal(err.status, 415);
          assert.equal(err.message, "Invalid content type");
          return true;
        },
      );
    }

    const valid = new Request("http://localhost/api/orders", {
      method: "POST",
      headers: { origin: "http://localhost", "content-type": "application/json; charset=utf-8" },
      body: "{}",
    });
    await assert.doesNotReject(
      () => parseApiRequest(valid, Promise.resolve({ path: ["orders"] })),
    );
  } finally {
    if (previous === undefined) Reflect.deleteProperty(process.env, "NODE_ENV");
    else Reflect.set(process.env, "NODE_ENV", previous);
  }
});

test("only a verified disposable E2E loopback harness may use production-mode HTTP origins", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "gram-bazaar-e2e-"));
  const loopback = "http://127.0.0.1:4173";
  const valid = {
    NODE_ENV: "production",
    E2E_ISOLATED: "true",
    DATABASE_URL: "e2e-isolation-disabled",
    DATA_DIR: dir,
    ALLOWED_ORIGINS: loopback,
  };
  try {
    assert.equal(isVerifiedIsolatedE2EEnv(valid), false, "missing owner marker");
    assert.throws(() => validateProductionConfig(valid), /E2E isolation is not configured safely/);
    await writeFile(path.join(dir, ".owned-by-e2e-server"), "gram-bazaar-e2e\n");
    assert.equal(isVerifiedIsolatedE2EEnv(valid), true);
    assert.doesNotThrow(() => validateProductionConfig(valid));
    assert.equal(isAllowedMutationOrigin(loopback, loopback, valid), true);
    // Next 16's internal absolute request URL may be localhost despite a 127 listener.
    assert.equal(isAllowedMutationOrigin(loopback, "http://localhost:4173", valid), true);

    for (const badOrigin of [
      "http://localhost:4173", "http://0.0.0.0:4173",
      "http://127.0.0.1:4174", "http://127.0.0.1:4173/path",
      "http://127.0.0.1:4173?x=1", "http://127.0.0.1:4173#x",
      "http://user:pass@127.0.0.1:4173",
      "https://attacker.example", "null", "",
    ]) {
      assert.equal(isAllowedMutationOrigin(badOrigin, loopback, valid), false, badOrigin);
    }
    assert.equal(isAllowedMutationOrigin(loopback, "http://evil.example", valid), false);
    assert.equal(isAllowedMutationOrigin(loopback, "http://127.0.0.1:4174", valid), false);
    assert.equal(isAllowedMutationOrigin("http://localhost:4173", "http://localhost:4173", valid), false);
    for (const invalid of [
      { DATABASE_URL: "postgresql://user@prod.example/shop" },
      { DATABASE_URL: undefined },
      { E2E_ISOLATED: undefined },
      { DATA_DIR: os.tmpdir() },
      { ALLOWED_ORIGINS: "*" },
      { ALLOWED_ORIGINS: "http://127.0.0.1:4173,http://evil.example" },
      { SITE_URL: "https://shop.example" },
      { ALLOW_LOCAL_DB: "true" },
    ]) {
      const env = { ...valid, ...invalid };
      assert.equal(isAllowedMutationOrigin(loopback, loopback, env), false, JSON.stringify(invalid));
      assert.equal(isVerifiedIsolatedE2EEnv(env), false, JSON.stringify(invalid));
    }
    assert.equal(isAllowedMutationOrigin(loopback, loopback, {
      ...valid, E2E_ISOLATED: undefined,
      DATABASE_URL: "postgresql://user@prod.example/shop",
      SITE_URL: "https://shop.example",
    }), false);

    // File ownership is checked, not merely the presence of an E2E flag.
    await writeFile(path.join(dir, ".owned-by-e2e-server"), "untrusted\n");
    assert.equal(isAllowedMutationOrigin(loopback, loopback, valid), false);
    assert.throws(() => validateProductionConfig(valid), /E2E isolation/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
