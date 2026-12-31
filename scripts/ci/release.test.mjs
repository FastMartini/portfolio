import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { load } from "js-yaml";
import { browserJobName, jobNames } from "./job-names.mjs";
import { evidenceStep, validates } from "./release-check.mjs";

const workflow = load(readFileSync(new URL("../../.github/workflows/pages.yml", import.meta.url), "utf8"));
const main = "refs/heads/main";
// GitHub's == and && behave like JavaScript's for the strings used here.
const evaluate = (expression, event, mode = "", ref = main, extra = {}) => {
  const context = { github: { ref, event_name: event }, inputs: { mode }, contains: (list, item) => list.includes(item), ...extra };
  return new Function(...Object.keys(context), `return ${expression}`)(...Object.values(context));
};
const publishes = (...context) => evaluate(workflow.jobs["deploy-pages"].if, ...context);
const group = (...context) => workflow.concurrency.group.replace(/\$\{\{(.+?)\}\}/g, (_, expression) => evaluate(expression, ...context));

const deployments = [["push"], ["workflow_dispatch", "deploy"]];
const validations = [["schedule"], ["workflow_dispatch", "validate"], ["workflow_dispatch", "refresh-baselines"], ["pull_request"]];

test("only a push to main or a requested deployment can publish", () => {
  for (const context of deployments) assert.equal(publishes(...context), true, context.join());
  for (const context of validations) assert.equal(publishes(...context), false, context.join());
  assert.equal(publishes("workflow_dispatch", "deploy", "refs/heads/other"), false);
  assert.equal(workflow.jobs["build-pages"].if, workflow.jobs["deploy-pages"].if);
  assert.deepEqual(workflow.permissions, { contents: "read" });
  const writers = Object.keys(workflow.jobs).filter(name => Object.values(workflow.jobs[name].permissions ?? {}).includes("write"));
  assert.deepEqual(writers, ["build-pages", "deploy-pages"]);
});

test("validation on main cannot cancel a deployment", () => {
  const deploying = new Set(deployments.map(context => group(...context)));
  assert.equal(deploying.size, 1);
  for (const context of validations) assert.ok(!deploying.has(group(...context)), context.join());
});

test("run titles say what each run does", () => {
  const title = (...context) => evaluate(workflow["run-name"].match(/^\$\{\{(.+)\}\}$/s)[1].trim(), ...context);
  assert.equal(title("schedule"), "Weekly full test (no deploy)");
  assert.equal(title("workflow_dispatch", "validate"), "Manual test (no deploy)");
  assert.equal(title("workflow_dispatch", "refresh-baselines"), "Manual snapshot refresh (no deploy)");
  assert.equal(title("workflow_dispatch", "deploy"), "Manual test and deploy");
  // GitHub then shows the pull request title or commit message.
  for (const event of ["pull_request", "push"]) assert.equal(title(event), "");
});

test("the CI scripts look up the job names GitHub shows", () => {
  for (const [id, name] of Object.entries(jobNames)) assert.equal(workflow.jobs[id].name, name);
  assert.equal(workflow.jobs["browser-tests"].name, "${{ matrix.name }}");
  assert.equal(browserJobName({ project: "chromium", shard: 1, shards: 1 }), "Chrome tests");
});

test("the weekly run uses every browser, shard and configuration", () => {
  assert.equal(workflow.on.schedule.length, 1);
  const directory = mkdtempSync(join(tmpdir(), "plan-"));
  try {
    const output = join(directory, "output");
    execFileSync(process.execPath, [new URL("plan.mjs", import.meta.url).pathname],
      { env: { ...process.env, GITHUB_EVENT_NAME: "schedule", GITHUB_OUTPUT: output, DISPATCH_MODE: "" } });
    const lines = readFileSync(output, "utf8");
    assert.match(lines, /^mode=full$/m);
    const jobs = JSON.parse(lines.match(/^jobs=(.+)$/m)[1]);
    assert.equal(new Set(jobs.map(job => job.name)).size, 12);
    assert.equal(jobs.at(-1).name, "Safari tests, part 4 of 4");
    const browserSteps = workflow.jobs["browser-tests"].steps;
    const runs = (job, command) => browserSteps.some(step => step.run?.includes(command) &&
      evaluate(step.if ?? "true", "schedule", "", main, { matrix: job }));
    for (const project of ["chromium", "firefox-adaptive", "webkit-adaptive"]) {
      const shards = jobs.filter(job => job.project === project);
      assert.deepEqual(shards.map(job => `${job.shard}/${job.shards}`), ["1/4", "2/4", "3/4", "4/4"]);
      for (const job of shards) {
        assert.equal(job.tests, "");
        assert.ok(runs(job, "--shard="));
        assert.ok(!runs(job, "--update-snapshots"));
        assert.equal(runs(job, "tests/discoverability.spec.ts"), job.shard === 4);
        assert.equal(runs(job, "test:contact-delivery"), job.shard === 4);
      }
    }
  } finally {
    rmSync(directory, { recursive: true });
  }
});

test("a release needs a full passing run of the exact commit", () => {
  const sha = "a".repeat(40);
  const run = { head_sha: sha, event: "push" };
  const jobs = (step = "success", conclusion = "success", run_attempt = 1) =>
    [{ name: jobNames.verify, run_attempt, conclusion, steps: [{ name: evidenceStep, conclusion: step }] }];
  for (const event of ["push", "schedule", "workflow_dispatch"]) assert.equal(validates({ ...run, event }, jobs(), sha), true, event);
  // Runs from before the jobs were renamed still count.
  assert.equal(validates(run, jobs().map(job => ({ ...job, name: "verify" })), sha), true);
  assert.equal(validates({ ...run, event: "pull_request" }, jobs(), sha), false);
  assert.equal(validates(run, jobs(), "b".repeat(40)), false);
  // Targeted, lightweight and refresh-baselines plans skip the step.
  assert.equal(validates(run, jobs("skipped"), sha), false);
  assert.equal(validates(run, jobs("skipped", "failure"), sha), false);
  assert.equal(validates(run, [], sha), false);
  // Rerunning only the deployment leaves verify in the first attempt. Otherwise the latest verify decides.
  assert.equal(validates(run, [{ name: "deploy-pages", run_attempt: 2, conclusion: "success" }, ...jobs()], sha), true);
  assert.equal(validates(run, [...jobs(), ...jobs("skipped", "failure", 2)], sha), false);
  assert.equal(validates(run, [...jobs("skipped", "failure"), ...jobs("success", "success", 2)], sha), true);

  const steps = workflow.jobs.verify.steps;
  const evidence = steps.findIndex(step => step.name === evidenceStep);
  assert.equal(steps[evidence].if, "needs.plan.outputs.mode == 'full'");
  assert.match(steps[evidence - 1].run, /verify\.mjs/);
  assert.ok(!steps[evidence - 1]["continue-on-error"]);
});
