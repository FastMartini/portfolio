import { FAILSAFE_SCHEMA, load } from "js-yaml";

// Reject source changes that YAML can normalize away, such as quoting a number.
function executableLines(source) {
  return source.split(/\r?\n/)
    .map(line => line.replace(/^( *)- /, "$1  ").replace(/(?:^|\s+)#.*$/, "").trimEnd())
    .filter(line => line && !/^ *name: /.test(line))
    .join("\n");
}

// Parsing separately keeps comments inside shell scripts and all job names significant.
function workflow(source) {
  const document = load(source, { schema: FAILSAFE_SCHEMA });
  if (!document?.jobs || typeof document.jobs !== "object") return null;
  const jobs = Object.entries(document.jobs).map(([id, job]) => {
    if (!Array.isArray(job.steps)) return [id, job];
    const steps = job.steps.map(step => {
      if (typeof step.name !== "string" || step.name.includes("${{")) return step;
      const copy = { ...step };
      delete copy.name;
      return copy;
    });
    return [id, { ...job, steps }];
  });
  return JSON.stringify({ ...document, jobs });
}

export function cosmeticWorkflow(before, after) {
  try {
    if (executableLines(before) !== executableLines(after)) return false;
    const original = workflow(before);
    return original !== null && original === workflow(after);
  } catch {
    return false;
  }
}
