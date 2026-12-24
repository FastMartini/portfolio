import { readFileSync, readdirSync, writeFileSync } from "node:fs";

const { GITHUB_RUN_ID, GITHUB_RUN_ATTEMPT, GITHUB_SHA, GITHUB_EVENT_NAME, GITHUB_REF } = process.env;
const refresh = GITHUB_EVENT_NAME === "workflow_dispatch" && GITHUB_REF !== "refs/heads/main";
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
let builds = 0;
const jobs = [];
for (const job of readJobs()) {
  const match = job.name.match(/^(.+) \((\d+)\/\d+\)$/);
  if (!match && job.name !== "static-checks") continue;
  const start = Date.parse(job.started_at);
  const end = Date.parse(job.completed_at);
  if (!Number.isFinite(end - start)) warnings.push("Incomplete timing for " + job.name);
  if (!["success", "failure"].includes(job.conclusion)) warnings.push("Unfinished job " + job.name);
  jobs.push({ name: job.name, conclusion: job.conclusion, start, end, durationMs: end - start });
  if (!match) continue;

  const [, project, shard] = match;
  const directory = `samples/metrics-${GITHUB_RUN_ATTEMPT}-${project}-${shard}`;
  const cache = readSample(directory, "cache-hit");
  const count = readSample(directory, "builds")?.split("\n").filter(line => line === "build").length;
  builds += count ?? 0;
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
  const expected = !refresh && shard === "1" ? ["default", "domain-root", "mocked-delivery"] : ["default"];
  if (count !== expected.length || reports.length !== expected.length ||
      expected.some(config => !reports.some(report => report.configuration === config && report.project === project))) {
    warnings.push("Unexpected builds or test reports for " + job.name);
  }
  browsers.push({ project, shard, builds: count ?? null, npmCacheHit: cache ? cache === "true" : null, reports });
}

if (browsers.length !== (refresh ? 1 : 12) || !jobs.some(job => job.name === "static-checks")) {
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
  scenario: refresh ? "baseline-refresh" : "full",
  phase: 1,
  plannedBuilds: refresh ? 1 : 18,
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
