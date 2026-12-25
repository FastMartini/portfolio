import assert from "node:assert/strict";
import test from "node:test";
import { renderReport } from "./report-metrics.mjs";

const run = {
  runId: "20", complete: true, scenario: "full", phase: 2,
  elapsedMs: 100000, runnerMinutes: 100, builds: 18, plannedBuilds: 18,
  tests: { total: 40, passed: 19, skipped: 20, flaky: 1, failed: 0, retries: 1 },
  browsers: [{ reports: [{ suites: ["gallery.spec.ts", "bad|title", "gallery.spec.ts"] }] }],
};

test("a cold start shows scope and distinguishes zero references from missing history", () => {
  const report = renderReport(run, [], run);
  assert.match(report, /gallery.spec.ts/);
  assert.doesNotMatch(report, /bad\|title/);
  assert.match(report, /Failed \| 0 \| 0 \(no %\) \| unavailable/);
  assert.match(renderReport(run, [], null), /Elapsed time growth.*unavailable/);
});

test("compare a lightweight run with the original full run", () => {
  const light = { ...run, scenario: "lightweight", runnerMinutes: 2, browsers: [] };
  assert.match(renderReport(light, [], { ...run, scenario: "full" }), /Runner minutes \| 2 \| 100 \(-98.0%\)/);
  const full = { ...run, runId: "3", phase: 1, runnerMinutes: 80 };
  const report = renderReport({ ...light, scenario: "targeted-about" }, [full, { ...light, runId: "4", scenario: "targeted-about", runnerMinutes: 4 }], run);
  assert.match(report, /Runner minutes \| 2 \| 100 .* \| 80 \(-97.5%\) \| 4 \(-50.0%\) \|/);
  assert.match(renderReport({ ...run, scenario: "baseline-refresh" }, [], run), /Runner minutes \| 100 \| unavailable/);
});

test("compare prior phases and ten recent runs without double counting retries or mixing scenarios", () => {
  const history = Array.from({ length: 12 }, (_, index) => ({
    ...run, runId: String(19 - index), phase: index < 10 ? 2 : 1,
    elapsedMs: index === 0 ? 900000 : index * 1000,
  }));
  history.unshift(run, history[0], { ...run, runId: "5", complete: false }, { ...run, runId: "4", scenario: "other" });
  const report = renderReport(run, history, null);
  assert.match(report, /Elapsed seconds \| 100 \| unavailable \| 10.5 .* \| 5.5 /);
  assert.match(report, /Recent median \(n=10\)/);
  assert.doesNotMatch(renderReport({ ...run, complete: false }, history, run), /Advisory budgets|WARNING/);
});

test("warn only above each threshold, using executed tests for the flaky rate", () => {
  const boundary = { ...run, elapsedMs: 120000, runnerMinutes: 115 };
  assert.doesNotMatch(renderReport(boundary, [], run), /WARNING/);
  assert.doesNotMatch(renderReport({ ...run, runnerMinutes: 3496 / 60 }, [],
    { ...run, runnerMinutes: 3040 / 60 }), /WARNING/);
  assert.match(renderReport({ ...run, complete: false, builds: 19 }, [], run), /WARNING/);
  for (const change of [
    { elapsedMs: 121000 }, { runnerMinutes: 116 }, { builds: 19 },
    { tests: { ...run.tests, passed: 18, flaky: 2 } },
  ]) {
    assert.match(renderReport({ ...run, ...change }, [], run), /WARNING/);
  }
  assert.doesNotMatch(renderReport(run, [{ ...run, runId: "1" }], { ...run, elapsedMs: 1000 }), /WARNING/);
});
