import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { caseName, essentialCases } from "./check-coverage.mjs";

function configuration() {
  if (process.env.TEST_WEB3FORMS_KEY) return "mocked-delivery";
  return process.env.TEST_SITE_BASE_PATH === "" ? "domain-root" : "default";
}

export default class PlaywrightMetrics {
  onBegin(_config, suite) {
    this.suite = suite;
  }

  async onEnd(result) {
    const directory = process.env.CI_METRICS_DIR;
    if (!directory) return;

    const projects = this.suite?.suites ?? [];
    const tests = this.suite?.allTests() ?? [];
    const counts = { passed: 0, failed: 0, skipped: 0, flaky: 0, interrupted: 0, retries: 0 };
    for (const test of tests) {
      const last = test.results.at(-1);
      counts.retries += last?.retry ?? 0;
      if (!last || last.status === "interrupted") {
        counts.interrupted++;
        continue;
      }
      const outcome = test.outcome();
      if (outcome === "expected") counts.passed++;
      else if (outcome === "unexpected") counts.failed++;
      else counts[outcome]++;
    }

    const metrics = {
      project: projects.length > 1 ? "multiple" : projects[0]?.project()?.name || "unknown",
      configuration: configuration(),
      suites: [...new Set(tests.map(test => basename(test.location.file)))].sort(),
      status: result.status,
      durationMs: result.duration,
      total: tests.length,
      outcomes: Object.fromEntries(tests.map(test =>
        [test.id, { name: test.titlePath().slice(2).join(" > "), outcome: test.outcome() }])),
      ...counts,
    };
    try {
      await mkdir(directory, { recursive: true });
      await writeFile(join(directory, `tests-${randomUUID()}.json`), JSON.stringify(metrics));
    } catch {
      console.warn("Could not save Playwright metrics.");
    }
    const expected = Number(process.env.CI_EXPECTED_TESTS);
    if (expected && metrics.configuration === "default" && tests.length !== expected) {
      console.error(`The plan selected ${expected} tests, but Playwright found ${tests.length}.`);
      return { status: "failed" };
    }
    if (metrics.project === "chromium" && metrics.configuration === "default") {
      const found = tests.filter(test => essentialCases.has(caseName(test)));
      const passed = new Set(found.filter(test => test.results.at(-1)?.status === "passed").map(caseName));
      // Shards share the essential cases. A targeted run must include all of them.
      const required = expected ? [...essentialCases] : found.map(caseName);
      const missed = required.filter(name => !passed.has(name));
      if (missed.length) {
        console.error("Essential Chromium tests did not pass:", missed);
        return { status: "failed" };
      }
    }
  }
}
