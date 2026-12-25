import { appendFileSync, writeFileSync } from "node:fs";
import { basename } from "node:path";
import { caseName, essentialCases } from "./check-coverage.mjs";
import { changedPaths, onlyCosmeticWorkflows, planMode } from "./changes.mjs";
import { selectChanges } from "./select.mjs";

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
        return (plan.suites.includes(suite) && (plan.detailed || !test.tags.includes("@detailed"))) ||
          (!extra && smoke && project.title === "chromium" && essentialCases.has(caseName(test)));
      });
      const partial = new Set(plan.detailed ? [] : available
        .filter(test => test.tags.includes("@detailed")).map(test => basename(test.location.file)));
      const suites = [...new Set(selected.map(test => basename(test.location.file)))].sort();
      for (const suite of suites) selectedSuites.add(suite);
      if (extra && plan.suites.includes(extra) && !selected.length) {
        throw new Error(`Missing ${configuration} tests in ${project.title}`);
      }
      if (smoke && !extra && project.title === "chromium" &&
        new Set(selected.map(caseName).filter(name => essentialCases.has(name))).size !== essentialCases.size) {
        throw new Error("Missing essential Chromium tests");
      }
      groups.push({
        project: project.title, configuration, suites, ids: selected.map(test => test.id),
        // Lines for Playwright's --test-list, which accepts whole files or single tests.
        tests: [...new Set(selected.map(test => {
          const suite = basename(test.location.file);
          return plan.suites.includes(suite) && !partial.has(suite) ? suite : [suite, ...test.titlePath().slice(3)].join(" › ");
        }))],
        omitted: available.length - selected.length,
      });
    }
  }
  if (!projects.some(project => project.title === "chromium") ||
      plan.suites.some(suite => !selectedSuites.has(suite)) ||
      (plan.full && groups.some(group => !group.ids.length))) {
    throw new Error("Playwright discovery does not match the proposed test selection");
  }
  // Browser jobs share one export per configuration.
  const plannedBuilds = new Set(groups.filter(group => group.ids.length).map(group => group.configuration)).size;
  return { ...plan, suites: [...selectedSuites].sort(), groups, plannedBuilds };
}

function summary(plan) {
  return [
    "## Proposed CI selection",
    "",
    (plan.mode === "lightweight" ? "Browser jobs are skipped. "
      : plan.mode === "full" ? "The full suite still runs. " : "Only the selected tests run. ") + plan.reasons.join(". ") + ".",
    "",
    "Areas: " + (plan.areas.join(", ") || "unknown"),
    "",
    "Detailed visual tests: " + (plan.detailed ? "included." : "omitted."),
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

  async onEnd(result) {
    if (result.status !== "passed") return;
    try {
      const { PR_BASE_SHA, PR_HEAD_SHA } = process.env;
      const paths = changedPaths(PR_BASE_SHA, PR_HEAD_SHA);
      const cosmetic = await onlyCosmeticWorkflows(paths, PR_BASE_SHA, PR_HEAD_SHA);
      const plan = selectionPlan(paths, this.projects, cosmetic);
      plan.mode = planMode(paths, cosmetic);
      plan.elapsedMs = Math.round(process.uptime() * 1000);
      writeFileSync("selection.json", JSON.stringify(plan));
      if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary(plan));
    } catch (error) {
      console.error(error.message);
      return { status: "failed" };
    }
  }
}
