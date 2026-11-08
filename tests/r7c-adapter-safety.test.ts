import { test } from "node:test";
import assert from "node:assert/strict";
import {
  SteadfastCourierAdapter,
  redactCourierPayload,
} from "../lib/courier-adapter";
const request = {
  orderId: "GB-FIXTURE",
  invoice: "GB-FIXTURE",
  recipient: {
    name: "Synthetic Recipient",
    phone: "01700000000",
    address: "Disposable fixture address",
    district: "Dhaka",
    division: "Dhaka",
  },
  weightGrams: 500,
  codAmount: 125,
  deliveryType: "home" as const,
  idempotencyKey: "00000000-0000-4000-8000-000000000001",
};
test("R7C live adapter cannot be activated by constructor options or environment flags", async () => {
  const original = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    return Response.json({
      status: 200,
      consignment: {
        consignment_id: 1,
        invoice: request.invoice,
        tracking_code: "FIXTURE",
      },
    });
  };
  try {
    const adapter = new SteadfastCourierAdapter({
      enabled: true,
      apiKey: "fixture-only",
      secretKey: "fixture-only",
      baseUrl: "https://fixture.invalid",
    });
    await assert.rejects(
      () => adapter.book(request),
      (e: any) => e.errorType === "INTEGRATION_DISABLED",
    );
    await assert.rejects(
      () => adapter.checkStatus(request.invoice),
      (e: any) => e.errorType === "INTEGRATION_DISABLED",
    );
    assert.equal(calls, 0);
  } finally {
    globalThis.fetch = original;
  }
});
test("R7C redaction covers nested arrays, names, email and free-form provider data", () => {
  const result = JSON.stringify(
    redactCourierPayload({
      recipient: {
        name: "SyntheticSecretName",
        email: "fixture-contact@example.test",
      },
      items: [
        {
          phone: "01700000000",
          address: "Sensitive fixture street",
          apiKey: "fixture-key",
        },
      ],
      rawResponse: "Fixture raw body",
    }),
  );
  for (const secret of [
    "SyntheticSecretName",
    "fixture-contact@example.test",
    "Sensitive fixture street",
    "fixture-key",
    "Fixture raw body",
  ])
    assert(!result.includes(secret));
});

test("R7C environment activation flags and synthetic credentials cannot enable live transport", async () => {
  const keys = [
    "COURIER_AUTOMATION_ENABLED",
    "STEADFAST_ENABLED",
    "STEADFAST_API_KEY",
    "STEADFAST_SECRET_KEY",
  ] as const;
  const prior = Object.fromEntries(keys.map((k) => [k, process.env[k]]));
  const original = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    throw Error("No network permitted in fixture");
  };
  try {
    process.env.COURIER_AUTOMATION_ENABLED = "true";
    process.env.STEADFAST_ENABLED = "true";
    process.env.STEADFAST_API_KEY = "fixture-only";
    process.env.STEADFAST_SECRET_KEY = "fixture-only";
    await assert.rejects(
      () => new SteadfastCourierAdapter().book(request),
      (e: any) => e.errorType === "INTEGRATION_DISABLED",
    );
    assert.equal(calls, 0);
  } finally {
    globalThis.fetch = original;
    for (const key of keys) {
      if (prior[key] === undefined) delete process.env[key];
      else process.env[key] = prior[key];
    }
  }
});
