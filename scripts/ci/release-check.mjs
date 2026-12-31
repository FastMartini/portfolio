import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { jobNames } from "./job-names.mjs";

export const evidenceStep = "Confirm the full suite passed";

// Whether a run tested this exact commit in full. Pull request runs test a merge commit instead.
// The verify job reaches the evidence step only if every required job passed and the plan was full. Its latest result
// counts, which is in an earlier attempt if only the deployment was rerun. Older runs show the job as "verify".
export function validates(run, jobs, sha) {
  if (run.head_sha !== sha || !["push", "schedule", "workflow_dispatch"].includes(run.event)) return false;
  const verify = jobs.filter(job => ["verify", jobNames.verify].includes(job.name)).sort((a, b) => b.run_attempt - a.run_attempt)[0];
  return verify?.conclusion === "success" &&
    verify.steps.some(step => step.name === evidenceStep && step.conclusion === "success");
}

function main(ref) {
  const run = (command, ...args) => execFileSync(command, args, { encoding: "utf8" }).trim();
  const api = (path, key) => JSON.parse(run("gh", "api", "--paginate", "--slurp", `repos/{owner}/{repo}/actions/${path}`))
    .flatMap(page => page[key]);
  const sha = run("git", "rev-parse", "--verify", "--end-of-options", `${ref}^{commit}`);
  const match = api(`workflows/pages.yml/runs?head_sha=${sha}&per_page=100`, "workflow_runs")
    .find(candidate => validates(candidate, api(`runs/${candidate.id}/jobs?filter=all&per_page=100`, "jobs"), sha));
  if (match) {
    console.log(`${sha} passed the full suite: ${match.html_url}`);
    return;
  }
  console.error(`No full run has passed for ${sha}.

If it is the latest commit on main, start one with:
  gh workflow run pages.yml --ref main -f mode=validate
Otherwise, put the commit on a temporary branch first:
  git push origin ${sha}:refs/heads/release-check
  gh workflow run pages.yml --ref release-check -f mode=validate
Run this command again when the run finishes. Commits from before this check was added cannot pass it.`);
  process.exitCode = 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    if (process.argv.length !== 3) throw new Error("Usage: node scripts/ci/release-check.mjs <commit, tag or branch>");
    main(process.argv[2]);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
