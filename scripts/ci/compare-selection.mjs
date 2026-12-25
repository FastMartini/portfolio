import { appendFileSync, readFileSync } from "node:fs";

const metrics = JSON.parse(readFileSync("ci-performance.json", "utf8"));
const lines = ["## Selection check", ""];
if (!process.env.GITHUB_STEP_SUMMARY) throw new Error("Missing job summary destination");

let plan;
try {
  plan = JSON.parse(readFileSync("selection.json", "utf8"));
} catch {
  lines.push("Selection unavailable for this attempt.");
}

if (plan) {
  let selected = 0;
  let omitted = 0;
  const missed = [];
  const missing = [];
  for (const group of plan.groups) {
    const jobs = metrics.browsers.filter(job => job.project === group.project);
    const results = new Map();
    for (const report of jobs.flatMap(job => job.reports)) {
      if (report.configuration !== group.configuration) continue;
      for (const [id, outcome] of Object.entries(report.outcomes)) results.set(id, outcome);
    }
    const proposed = new Set(group.ids);
    for (const id of proposed) {
      if (!results.has(id)) missing.push(id);
    }
    for (const [id, { name, outcome }] of results) {
      if (proposed.has(id)) {
        selected++;
      } else {
        omitted++;
        if (outcome === "unexpected" || outcome === "flaky") {
          missed.push(`${group.project} / ${group.configuration} / ${name} (${outcome})`);
        }
      }
    }
  }
  lines.push(`Of the recorded cases, the proposal selects ${selected} and omits ${omitted}.`);
  if (missing.length || !metrics.complete || selected + omitted !== metrics.tests.total) {
    lines.push("", "> [!WARNING]", `> Incomplete comparison. ${missing.length} proposed cases lack results. After a partial rerun, check earlier attempts too.`);
  }
  if (missed.length) {
    lines.push("", "> [!WARNING]", "> The proposed selection misses these failures or flaky cases.", "",
      ...missed.map(name => "- " + name));
  }
}
appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.join("\n") + "\n");
