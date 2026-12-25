import { execFileSync } from "node:child_process";
import { selectChanges } from "./select.mjs";

const git = (...args) => execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });

export function changedPaths(base, head) {
  if (![base, head].every(sha => /^[a-f0-9]{40}$/.test(sha))) return null;
  try {
    const diff = git("diff", "--name-only", "--no-renames", "-z", base + "..." + head, "--");
    return diff.endsWith("\0") ? diff.slice(0, -1).split("\0") : null;
  } catch {
    return null;
  }
}

export async function onlyCosmeticWorkflows(paths, base, head) {
  const workflows = paths?.filter(path => path.startsWith(".github/workflows/"));
  if (!workflows?.length) return false;
  try {
    // The YAML parser needs npm ci, which the plan job skips for other changes.
    const { cosmeticWorkflow } = await import("./cosmetic.mjs");
    const ancestor = git("merge-base", base, head).trim();
    return workflows.every(path => cosmeticWorkflow(git("show", ancestor + ":" + path), git("show", head + ":" + path)));
  } catch {
    return false;
  }
}

// Areas whose test mapping has matched a full run. Remove one here to restore full coverage for it.
const targetedAreas = new Set([
  "about", "climb", "membership-inference-attack", "momentumx", "resume", "summit", "theme", "veritas",
]);

// Return "lightweight", "full" or "targeted-<areas>".
export function planMode(paths, cosmetic) {
  const { areas, full } = selectChanges(paths, cosmetic);
  if (full) return "full";
  const features = areas.filter(area => area !== "docs" && area !== "workflow");
  if (!features.length) return "lightweight";
  return features.every(area => targetedAreas.has(area)) ? `targeted-${features.join("-")}` : "full";
}

const configurations = ["default", "domain-root", "mocked-delivery"];

// Climb tests run longer than most. With these limits, a Climb run should finish no later than a full run.
const testsPerJob = project => project === "chromium" ? 100 : 60;

// Describe the browser jobs for a run. The last shard for each browser also runs the extra configurations.
export function browserJobs(mode, groups = []) {
  if (mode === "lightweight") return [];
  if (mode === "baseline-refresh") {
    return [{ project: "chromium", shard: 1, shards: 1, configurations: ["default"], tests: "", count: 0 }];
  }
  if (mode === "full") {
    return ["chromium", "firefox-adaptive", "webkit-adaptive"].flatMap(project => [1, 2, 3, 4].map(shard => ({
      project, shard, shards: 4, configurations: shard === 4 ? configurations : ["default"], tests: "", count: 0,
    })));
  }
  return groups.filter(group => group.configuration === "default" && group.ids.length).flatMap(({ project, tests, ids }) => {
    const shards = Math.ceil(ids.length / testsPerJob(project));
    const selected = groups.filter(group => group.project === project && group.ids.length).map(group => group.configuration);
    return Array.from({ length: shards }, (_, index) => ({
      project, shard: index + 1, shards, tests: tests.join("\n"),
      // Playwright gives any remainder to the first shards.
      count: Math.floor((ids.length + shards - index - 1) / shards),
      configurations: index + 1 === shards ? selected : ["default"],
    }));
  });
}
