import { execFileSync } from "node:child_process";
import { appendFileSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { renderReport, replacedScenario } from "./report-metrics.mjs";

const current = JSON.parse(readFileSync("ci-performance.json", "utf8"));
const baseline = JSON.parse(readFileSync(new URL("./baseline.json", import.meta.url), "utf8"));
const { GITHUB_REPOSITORY, GITHUB_RUN_NUMBER, GITHUB_STEP_SUMMARY } = process.env;

function gh(...args) {
  return execFileSync("gh", args, { encoding: "utf8", timeout: 10000, stdio: ["ignore", "pipe", "pipe"] });
}

function download(run) {
  const directory = mkdtempSync(join(tmpdir(), "ci-history-"));
  try {
    gh("run", "download", String(run.id), "--repo", GITHUB_REPOSITORY,
      "--name", `ci-performance-${run.run_attempt}`, "--dir", directory);
    return JSON.parse(readFileSync(join(directory, "ci-performance.json"), "utf8"));
  } catch {
    console.warn(`Skipping unavailable performance data for run ${run.id}.`);
    return null;
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

function loadHistory(samples) {
  const deadline = Date.now() + 90000;
  const workflow = `repos/${GITHUB_REPOSITORY}/actions/workflows/pages.yml`;
  const seen = new Set();
  const replaced = replacedScenario(current);
  let previousCount = 0;
  let recentCount = 0;
  for (let page = 1; ; page++) {
    const runs = JSON.parse(gh("api", `${workflow}/runs?status=success&per_page=100&page=${page}`,
      "--jq", "[.workflow_runs[] | {id,run_number,run_attempt}]"));
    for (const run of runs.sort((a, b) => b.run_number - a.run_number)) {
      if (run.id < Number(baseline.firstRunId)) return;
      if (run.run_number >= Number(GITHUB_RUN_NUMBER) || seen.has(run.id)) continue;
      if (Date.now() >= deadline) throw new Error("History timeout");
      seen.add(run.id);
      const sample = download(run);
      if (sample?.schemaVersion !== current.schemaVersion || sample.runId !== String(run.id)
          || sample.attempt !== run.run_attempt || !sample.complete || ![replaced, current.scenario].includes(sample.scenario)) continue;
      samples.push(sample);
      if (sample.scenario === current.scenario) recentCount++;
      if (sample.scenario === replaced && sample.phase === current.phase - 1) previousCount++;
      if (recentCount >= 10 && (current.phase === 1 || previousCount >= 10)) return;
    }
    if (runs.length < 100) return;
  }
}

const samples = [];
try {
  loadHistory(samples);
} catch {
  appendFileSync(GITHUB_STEP_SUMMARY, "History lookup incomplete. Comparisons use available samples.\n\n");
}
appendFileSync(GITHUB_STEP_SUMMARY, renderReport(current, samples, baseline));
