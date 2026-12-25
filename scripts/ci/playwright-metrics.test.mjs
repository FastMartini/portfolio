import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { essentialCases } from "./check-coverage.mjs";
import PlaywrightMetrics from "./playwright-metrics.mjs";

async function verdict(names, skipped) {
  const tests = names.map(name => {
    const [file, title] = name.split(": ");
    return { id: name, title, location: { file }, results: [{ status: name === skipped ? "skipped" : "passed", retry: 0 }],
      outcome: () => name === skipped ? "skipped" : "expected", titlePath: () => ["", "chromium", file, title] };
  });
  const reporter = new PlaywrightMetrics();
  reporter.onBegin({}, { suites: [{ project: () => ({ name: "chromium" }) }], allTests: () => tests });
  return (await reporter.onEnd({ status: "passed", duration: 1 }))?.status ?? "passed";
}

test("a targeted run fails without its planned count or a passing essential case", async context => {
  const directory = mkdtempSync(join(tmpdir(), "metrics-"));
  const names = [...essentialCases];
  Object.assign(process.env, { CI_METRICS_DIR: directory, CI_EXPECTED_TESTS: String(names.length) });
  context.after(() => {
    rmSync(directory, { recursive: true });
    delete process.env.CI_METRICS_DIR;
    delete process.env.CI_EXPECTED_TESTS;
  });
  assert.equal(await verdict(names), "passed");
  assert.equal(await verdict(names.slice(1)), "failed");
  assert.equal(await verdict(names, names[0]), "failed");
  process.env.CI_EXPECTED_TESTS = "0";
  assert.equal(await verdict(names.slice(1)), "passed");
});
