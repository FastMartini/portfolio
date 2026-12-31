import { execFileSync } from "node:child_process";
import { appendFileSync, readFileSync } from "node:fs";
import { browserJobs, changedPaths, onlyCosmeticWorkflows, planMode } from "./changes.mjs";
import { browserJobName } from "./job-names.mjs";

const { GITHUB_EVENT_NAME, GITHUB_OUTPUT, DISPATCH_MODE, PR_BASE_SHA, PR_HEAD_SHA } = process.env;

// Anything except a readable pull request diff runs the full suite.
async function plan() {
  if (DISPATCH_MODE === "refresh-baselines") return ["baseline-refresh"];
  const paths = GITHUB_EVENT_NAME === "pull_request" ? changedPaths(PR_BASE_SHA, PR_HEAD_SHA) : null;
  let mode = planMode(paths, true);
  const workflow = paths?.some(path => path.startsWith(".github/workflows/"));
  if (mode === "full" || (mode === "lightweight" && !workflow)) return [mode];
  try {
    execFileSync("npm", ["ci", "--ignore-scripts"], { stdio: "inherit" });
    mode = planMode(paths, await onlyCosmeticWorkflows(paths, PR_BASE_SHA, PR_HEAD_SHA));
    if (!mode.startsWith("targeted-")) return [mode];
    // static-checks publishes the same selection in its summary.
    execFileSync("npm", ["test", "--", "--list", "--reporter=./scripts/ci/selection-report.mjs"],
      { stdio: "inherit", env: { ...process.env, GITHUB_STEP_SUMMARY: "" } });
    return [mode, JSON.parse(readFileSync("selection.json", "utf8")).groups];
  } catch {
    console.warn("::warning::Could not prepare a narrower plan.");
    return ["full"];
  }
}

const [mode, groups] = await plan();
const jobs = browserJobs(mode, groups).map(job => ({ name: browserJobName(job), ...job }));
const exports = [...new Set(jobs.flatMap(job => job.configurations))];
appendFileSync(GITHUB_OUTPUT, `mode=${mode}\njobs=${JSON.stringify(jobs)}\nexports=${exports.join(" ")}\n`);
console.log(`Plan: ${mode}, ${jobs.length} browser jobs, exports: ${exports.join(", ") || "none"}`);
