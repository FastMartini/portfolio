import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const projects = ["chromium", "firefox-adaptive", "webkit-adaptive"];

// Whether a run tested this exact commit in full. Pull request runs test a merge commit, and may select fewer tests.
export function validates(run, jobs, sha) {
  if (run.head_sha !== sha || !["push", "schedule", "workflow_dispatch"].includes(run.event)) return false;
  const passed = new Set(jobs.filter(job => job.conclusion === "success").map(job => job.name));
  if (!["plan", "static-checks", "build-exports", "verify"].every(name => passed.has(name))) return false;
  return projects.every(project => {
    const shards = jobs.map(job => job.name.match(/^(.+) \(\d+\/(\d+)\)$/)).find(match => match?.[1] === project)?.[2];
    return shards && Array.from({ length: Number(shards) }, (_, i) => `${project} (${i + 1}/${shards})`).every(name => passed.has(name));
  });
}

function main(ref) {
  const run = (command, ...args) => execFileSync(command, args, { encoding: "utf8" }).trim();
  const api = path => JSON.parse(run("gh", "api", `repos/{owner}/{repo}/actions/${path}`));
  const sha = run("git", "rev-parse", "--verify", "--end-of-options", `${ref}^{commit}`);
  const match = api(`workflows/pages.yml/runs?head_sha=${sha}&per_page=100`).workflow_runs
    .find(candidate => validates(candidate, api(`runs/${candidate.id}/jobs?per_page=100`).jobs, sha));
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
Run this command again when the run finishes.`);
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
