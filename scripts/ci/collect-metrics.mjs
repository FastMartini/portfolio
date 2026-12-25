import { readFileSync, readdirSync, writeFileSync } from "node:fs";

const { GITHUB_RUN_ID, GITHUB_RUN_ATTEMPT, GITHUB_SHA, GITHUB_EVENT_NAME } = process.env;
const refresh = process.env.CI_REFRESH_BASELINES === "true";
const lightweight = process.env.CI_LIGHTWEIGHT === "true";
const warnings = [];

function readJobs() {
  try {
    return JSON.parse(readFileSync("jobs.json", "utf8")).jobs;
  } catch {
    warnings.push("Job timings unavailable");
    return [];
  }
}

function readSample(directory, name) {
  try {
    return readFileSync(directory + "/" + name, "utf8").trim();
  } catch {
    warnings.push("Missing " + directory + "/" + name);
    return null;
  }
}

const tests = { total: 0, passed: 0, failed: 0, skipped: 0, flaky: 0, interrupted: 0, retries: 0 };
const browsers = [];
const builds = lightweight ? 0 : readSample(`samples/metrics-${GITHUB_RUN_ATTEMPT}-exports`, "builds")?.split("\n").length ?? null;
const jobs = [];
for (const job of readJobs()) {
  const match = job.name.match(/^(.+) \((\d+)\/\d+\)$/);
  if (!match && !["plan", "static-checks", "build-exports"].includes(job.name)) continue;
  if (lightweight && job.conclusion === "skipped") continue;
  const start = Date.parse(job.started_at);
  const end = Date.parse(job.completed_at);
  if (!Number.isFinite(end - start)) warnings.push("Incomplete timing for " + job.name);
  if (!["success", "failure"].includes(job.conclusion)) warnings.push("Unfinished job " + job.name);
  jobs.push({ name: job.name, conclusion: job.conclusion, start, end, durationMs: end - start });
  if (!match) continue;

  const [, project, shard] = match;
  const directory = `samples/metrics-${GITHUB_RUN_ATTEMPT}-${project}-${shard}`;
  const cache = readSample(directory, "cache-hit");
  const reports = [];
  try {
    for (const file of readdirSync(directory).filter(name => name.startsWith("tests-"))) {
      const report = JSON.parse(readSample(directory, file));
      if (!report || Object.keys(tests).some(key => !Number.isInteger(report[key]))) {
        throw new Error("Invalid counts");
      }
      reports.push(report);
      if (!["passed", "failed"].includes(report.status) || report.interrupted > 0) {
        warnings.push("Unfinished Playwright run for " + job.name + " " + report.configuration);
      }
      for (const key of Object.keys(tests)) tests[key] += report[key];
    }
  } catch {
    warnings.push("Incomplete Playwright data for " + job.name);
  }
  const expected = !refresh && shard === "4" ? ["default", "domain-root", "mocked-delivery"] : ["default"];
  if (reports.length !== expected.length ||
      expected.some(config => !reports.some(report => report.configuration === config && report.project === project))) {
    warnings.push("Unexpected test reports for " + job.name);
  }
  browsers.push({ project, shard, npmCacheHit: cache ? cache === "true" : null, reports });
}

if (browsers.length !== (lightweight ? 0 : refresh ? 1 : 12) || jobs.length !== browsers.length + (lightweight ? 2 : 3)) {
  warnings.push("Partial verification job set");
}

// Measure the parallel verification jobs only. Exclude reporting and deployment.
const elapsedMs = jobs.length ? Math.max(...jobs.map(job => job.end)) - Math.min(...jobs.map(job => job.start)) : null;
const runnerMs = jobs.reduce((sum, job) => sum + job.durationMs, 0);
const metrics = {
  schemaVersion: 1,
  runId: GITHUB_RUN_ID,
  attempt: Number(GITHUB_RUN_ATTEMPT),
  commit: GITHUB_SHA,
  event: GITHUB_EVENT_NAME,
  scenario: lightweight ? "lightweight" : refresh ? "baseline-refresh" : "full",
  phase: 4,
  plannedBuilds: lightweight ? 0 : refresh ? 1 : 3,
  complete: warnings.length === 0,
  warnings,
  elapsedMs,
  runnerMinutes: jobs.length ? runnerMs / 60000 : null,
  jobs,
  browserJobs: browsers.length,
  builds,
  tests,
  browsers,
};
writeFileSync("ci-performance.json", JSON.stringify(metrics, null, 2));
if (warnings.length) console.warn("::warning::Partial CI metrics. See ci-performance.json for missing data.");
