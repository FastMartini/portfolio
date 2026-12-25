import { execFileSync } from "node:child_process";
import { appendFileSync } from "node:fs";
import { changedPaths, lightweight, onlyCosmeticWorkflows } from "./changes.mjs";

// Everything except a pull request, including an unreadable diff, runs the full suite.
const { GITHUB_EVENT_NAME, GITHUB_OUTPUT, PR_BASE_SHA, PR_HEAD_SHA } = process.env;
const paths = GITHUB_EVENT_NAME === "pull_request" ? changedPaths(PR_BASE_SHA, PR_HEAD_SHA) : null;
let result = lightweight(paths, true);
if (result && paths.some(path => path.startsWith(".github/workflows/"))) {
  try {
    execFileSync("npm", ["ci", "--ignore-scripts"], { stdio: "inherit" });
    result = lightweight(paths, await onlyCosmeticWorkflows(paths, PR_BASE_SHA, PR_HEAD_SHA));
  } catch {
    console.warn("::warning::Could not install the workflow parser.");
    result = false;
  }
}
appendFileSync(GITHUB_OUTPUT, `lightweight=${result}\n`);
console.log(result ? "Only documentation or cosmetic workflow edits. Skip browser jobs." : "Run the full suite.");
