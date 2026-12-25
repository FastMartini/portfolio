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

// Only documentation and cosmetic workflow edits may skip the browser jobs.
export function lightweight(paths, cosmetic) {
  const { areas, full } = selectChanges(paths, cosmetic);
  return !full && areas.every(area => area === "docs" || area === "workflow");
}
