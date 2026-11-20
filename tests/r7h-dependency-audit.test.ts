import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { test } from "node:test";

function review(report: object, npmStatus: number) {
  const dir = mkdtempSync(join(tmpdir(), "gram-audit-test-"));
  try {
    writeFileSync(
      join(dir, "npm-stub.cjs"),
      "console.log(process.env.GRAM_TEST_AUDIT_JSON); process.exitCode = Number(process.env.GRAM_TEST_AUDIT_STATUS);\n",
    );
    writeFileSync(
      join(dir, "npm"),
      '#!/bin/sh\nexec "$GRAM_TEST_NODE" "$GRAM_TEST_NPM_STUB"\n',
      { mode: 0o700 },
    );
    const result = spawnSync(
      process.execPath,
      ["scripts/review-r7h-dependency-audit.mjs"],
      {
        encoding: "utf8",
        env: {
          NODE_ENV: "test",
          PATH: dir + delimiter + process.env.PATH,
          GRAM_TEST_NODE: process.execPath,
          GRAM_TEST_NPM_STUB: join(dir, "npm-stub.cjs"),
          GRAM_TEST_AUDIT_JSON: JSON.stringify(report),
          GRAM_TEST_AUDIT_STATUS: String(npmStatus),
        },
      },
    );
    assert.ifError(result.error);
    return result;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const noAdvisories = {
  auditReportVersion: 2,
  vulnerabilities: {},
  metadata: {
    vulnerabilities: {
      info: 0,
      low: 0,
      moderate: 0,
      high: 0,
      critical: 0,
      total: 0,
    },
  },
};

test(
  "strict dependency audit refuses an npm error or missing result metadata",
  { skip: process.platform === "win32" },
  () => {
    for (const [report, status] of [
      [
        {
          error: {
            code: "E503",
            summary: "Synthetic audit endpoint unavailable",
          },
        },
        1,
      ],
      [{ auditReportVersion: 2, vulnerabilities: {} }, 0],
      [noAdvisories, 1],
    ] as const) {
      const result = review(report, status);
      assert.equal(result.status, 1, result.stdout);
      assert.doesNotMatch(result.stdout, /PASS/);
    }
  },
);

test(
  "strict dependency audit accepts a completed clean audit and blocks High advisories",
  { skip: process.platform === "win32" },
  () => {
    assert.equal(review(noAdvisories, 0).status, 0);
    const result = review(
      {
        ...noAdvisories,
        vulnerabilities: { picomatch: { severity: "high" } },
        metadata: {
          vulnerabilities: {
            ...noAdvisories.metadata.vulnerabilities,
            high: 1,
            total: 1,
          },
        },
      },
      1,
    );
    assert.equal(result.status, 1);
    assert.match(result.stderr, /high dependency advisory present/);
  },
);
