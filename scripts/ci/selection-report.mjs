import { execFileSync } from "node:child_process";
import { appendFileSync, writeFileSync } from "node:fs";
import { basename } from "node:path";
import { caseName, essentialCases } from "./check-coverage.mjs";
import { selectChanges } from "./select.mjs";
import { cosmeticWorkflow } from "./cosmetic.mjs";

function onlyCosmeticWorkflows(paths, base, head) {
  const workflows = paths?.filter(path => path.startsWith(".github/workflows/"));
  if (!workflows?.length) return false;
  try {
    const read = (...args) => execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    const ancestor = read("merge-base", base, head).trim();
    return workflows.every(path => cosmeticWorkflow(read("show", ancestor + ":" + path), read("show", head + ":" + path)));
  } catch {
    return false;
  }
}

export function changedPaths(base, head) {
  if (![base, head].every(sha => /^[a-f0-9]{40}$/.test(sha))) return null;
  try {
    const diff = execFileSync("git", [
      "diff", "--name-only", "--no-renames", "-z", base + "..." + head, "--",
    ], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    return diff.endsWith("\0") ? diff.slice(0, -1).split("\0") : null;
  } catch {
    return null;
  }
}

const extraRuns = {
  "domain-root": "discoverability.spec.ts",
  "mocked-delivery": "summit-delivery.spec.ts",
};

export function selectionPlan(paths, projects, cosmetic = false) {
  const plan = selectChanges(paths, cosmetic);
  const smoke = plan.areas.some(area => !["docs", "resume", "workflow"].includes(area));
  const groups = [];
  const selectedSuites = new Set();
  for (const project of projects) {
    const tests = project.allTests();
    for (const configuration of ["default", ...Object.keys(extraRuns)]) {
      const extra = extraRuns[configuration];
      const available = extra ? tests.filter(test => basename(test.location.file) === extra) : tests;
      const selected = available.filter(test => {
        if (plan.full) return true;
        const suite = basename(test.location.file);
        // Delivery tests skip in the keyless export and run separately with the fake key.
        if (!extra && suite === extraRuns["mocked-delivery"]) return false;
        return plan.suites.includes(suite) ||
          (!extra && smoke && project.title === "chromium" && essentialCases.has(caseName(test)));
      });
      const suites = [...new Set(selected.map(test => basename(test.location.file)))].sort();
      for (const suite of suites) selectedSuites.add(suite);
      if (extra && plan.suites.includes(extra) && !selected.length) {
        throw new Error(`Missing ${configuration} tests in ${project.title}`);
      }
      groups.push({
        project: project.title, configuration, suites, ids: selected.map(test => test.id),
        omitted: available.length - selected.length,
      });
    }
  }
  if (!projects.some(project => project.title === "chromium") ||
      plan.suites.some(suite => !selectedSuites.has(suite)) ||
      (plan.full && groups.some(group => !group.ids.length))) {
    throw new Error("Playwright discovery does not match the proposed test selection");
  }
  // Full runs rebuild per shard. Focused runs use one job per selected browser.
  const plannedBuilds = groups.filter(group => group.ids.length).length + (plan.full ? 3 * projects.length : 0);
  return { ...plan, suites: [...selectedSuites].sort(), groups, plannedBuilds };
}

function summary(plan) {
  return [
    "## Proposed CI selection",
    "",
    "The full suite still runs. " + plan.reasons.join(". ") + ".",
    "",
    "Areas: " + (plan.areas.join(", ") || "unknown"),
    "",
    "Proposed test builds: " + plan.plannedBuilds + ". Discovery and selection: " + plan.elapsedMs + " ms.",
    "",
    "| Browser | Export | Selected | Omitted |",
    "| --- | --- | ---: | ---: |",
    ...plan.groups.map(group =>
      `| ${group.project} | ${group.configuration} | ${group.ids.length} | ${group.omitted} |`),
    "",
    "Selected suites: " + (plan.suites.join(", ") || "none"),
    "",
  ].join("\n");
}

export default class SelectionReporter {
  onBegin(_config, suite) {
    this.projects = suite.suites;
  }

  onEnd(result) {
    if (result.status !== "passed") return;
    try {
      const { PR_BASE_SHA, PR_HEAD_SHA } = process.env;
      const paths = changedPaths(PR_BASE_SHA, PR_HEAD_SHA);
      const cosmetic = onlyCosmeticWorkflows(paths, PR_BASE_SHA, PR_HEAD_SHA);
      const plan = selectionPlan(paths, this.projects, cosmetic);
      plan.elapsedMs = Math.round(process.uptime() * 1000);
      writeFileSync("selection.json", JSON.stringify(plan));
      if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary(plan));
    } catch (error) {
      console.error(error.message);
      return { status: "failed" };
    }
  }
}
