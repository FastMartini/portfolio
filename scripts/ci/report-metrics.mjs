const metrics = [
  ["Elapsed seconds", run => run.elapsedMs == null ? null : run.elapsedMs / 1000],
  ["Runner minutes", run => run.runnerMinutes],
  ["Browser jobs", run => run.browserJobs],
  ["Builds", run => run.builds],
  ["Selected tests", run => run.tests?.total],
  ["Passed", run => run.tests?.passed],
  ["Failed", run => run.tests?.failed],
  ["Skipped", run => run.tests?.skipped],
  ["Flaky", run => run.tests?.flaky],
  ["Interrupted", run => run.tests?.interrupted],
  ["Retries", run => run.tests?.retries],
];

function median(values) {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  if (!sorted.length) return null;
  if (sorted.length % 2) return sorted[middle];
  return (sorted[middle - 1] + sorted[middle]) / 2;
}

function format(value) {
  return Number.isFinite(value) ? String(Number(value.toFixed(2))) : "unavailable";
}

function comparison(value, reference) {
  if (!Number.isFinite(reference)) return "unavailable";
  if (reference === 0) return "0 (no %)";
  if (!Number.isFinite(value)) return format(reference);
  const change = 100 * (value - reference) / reference;
  return `${format(reference)} (${change > 0 ? "+" : ""}${change.toFixed(1)}%)`;
}

function budgets(current, recent, original) {
  const checks = [];
  function check(label, value, limit, unit) {
    const available = Number.isFinite(value) && Number.isFinite(limit);
    const status = !available ? "unavailable" : value > limit ? "warning" : "within budget";
    checks.push(`- ${label}, ${status}. Observed ${format(value)}${unit}, limit ${format(limit)}${unit}.`);
  }

  for (const [key, label, percent] of [["elapsedMs", "Elapsed time", 20], ["runnerMinutes", "Runner minutes", 15]]) {
    const milliseconds = run => Number.isFinite(run?.[key])
      ? Math.round(run[key] * (key === "runnerMinutes" ? 60000 : 1)) : null;
    const reference = median(recent.map(milliseconds)) ?? milliseconds(original);
    const value = milliseconds(current);
    const growth = reference > 0 && Number.isFinite(value) ? 100 * (value - reference) / reference : null;
    check(`${label} growth`, growth, percent, "%");
  }
  const { passed, failed, flaky } = current.tests;
  const executed = passed + failed + flaky;
  check("Flaky cases", executed ? 100 * flaky / executed : null, 5, "%");
  check("Builds", current.builds, current.plannedBuilds, "");
  return checks;
}

// Narrower pull request runs also compare with the full suite they replace.
export function replacedScenario(run) {
  return run.scenario === "baseline-refresh" ? run.scenario : "full";
}

export function renderReport(current, history, baseline) {
  const replaced = replacedScenario(current);
  const usable = run => run?.complete === true && [current.scenario, replaced].includes(run.scenario);
  const seen = new Set([String(current.runId)]);
  const prior = history.filter(run => {
    if (!usable(run) || !run.runId || seen.has(String(run.runId))) return false;
    seen.add(String(run.runId));
    return true;
  });
  const recent = prior.filter(run => run.scenario === current.scenario).slice(0, 10);
  const previous = prior.filter(run => run.scenario === replaced && run.phase === current.phase - 1).slice(0, 10);
  const original = usable(baseline) ? baseline : null;
  const lines = [
    "## CI performance",
    "",
    `| Metric | Current | Original full run | Previous phase median (n=${previous.length}) | Recent median (n=${recent.length}) |`,
    "| --- | ---: | ---: | ---: | ---: |",
  ];
  for (const [name, read] of metrics) {
    const value = read(current);
    const references = [original && read(original), median(previous.map(read)), median(recent.map(read))];
    const cells = references.map(reference => comparison(current.complete ? value : null, reference));
    lines.push(`| ${name} | ${format(value)} | ${cells.join(" | ")} |`);
  }

  const suites = new Set();
  for (const browser of current.browsers) {
    for (const report of browser.reports) {
      for (const name of report.suites ?? []) {
        if (/^[\w.-]+$/.test(name)) suites.add(name);
      }
    }
  }
  lines.push("", `### Selected suites (${suites.size})`, "", [...suites].sort().join(", ") || "unavailable");
  if (!current.complete) {
    lines.push("", "**Partial data.** See the performance artifact for missing measurements. Changes and rate comparisons are unavailable.");
    if (current.builds > current.plannedBuilds) {
      lines.push("", "> [!WARNING]", `> Recorded ${format(current.builds)} builds against a budget of ${format(current.plannedBuilds)}.`);
    }
  } else {
    const checks = budgets(current, recent, original);
    lines.push("", "### Advisory budgets", "", "Growth uses the recent median, falling back to the original baseline.", "");
    if (checks.some(line => line.includes("warning"))) lines.push("> [!WARNING]", "> CI exceeded a performance budget.", "");
    lines.push(...checks);
  }
  return lines.join("\n") + "\n";
}
