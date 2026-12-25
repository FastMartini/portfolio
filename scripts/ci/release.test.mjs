import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { load } from "js-yaml";
import { validates } from "./release-check.mjs";

const workflow = load(readFileSync(new URL("../../.github/workflows/pages.yml", import.meta.url), "utf8"));
const main = "refs/heads/main";
// GitHub's == and && behave like JavaScript's for the strings used here.
const evaluate = (expression, event, mode = "", ref = main) => new Function("github", "inputs", `return ${expression}`)(
  { ref, event_name: event }, { mode });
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

test("the weekly run uses every browser, shard and configuration", () => {
  assert.equal(workflow.on.schedule.length, 1);
  const directory = mkdtempSync(join(tmpdir(), "plan-"));
  try {
    const output = join(directory, "output");
    execFileSync(process.execPath, [new URL("plan.mjs", import.meta.url).pathname],
      { env: { ...process.env, GITHUB_EVENT_NAME: "schedule", GITHUB_OUTPUT: output, DISPATCH_MODE: "" } });
    const lines = readFileSync(output, "utf8");
    assert.match(lines, /^mode=full$/m);
    assert.match(lines, /^exports=default domain-root mocked-delivery$/m);
    const jobs = JSON.parse(lines.match(/^jobs=(.+)$/m)[1]);
    assert.equal(jobs.length, 12);
    assert.ok(jobs.every(job => !job.tests));
  } finally {
    rmSync(directory, { recursive: true });
  }
});

test("a release needs a full passing run of the exact commit", () => {
  const sha = "a".repeat(40);
  const run = { head_sha: sha, event: "push" };
  const names = ["plan", "static-checks", "build-exports", "verify",
    ...["chromium", "firefox-adaptive", "webkit-adaptive"].flatMap(project => [1, 2].map(shard => `${project} (${shard}/2)`))];
  const jobs = names.map(name => ({ name, conclusion: "success" }));
  for (const event of ["push", "schedule", "workflow_dispatch"]) assert.equal(validates({ ...run, event }, jobs, sha), true, event);
  assert.equal(validates({ ...run, event: "pull_request" }, jobs, sha), false);
  assert.equal(validates(run, jobs, "b".repeat(40)), false);
  assert.equal(validates(run, [...jobs, { name: "deploy-pages", conclusion: "failure" }], sha), true);
  for (const name of names) {
    assert.equal(validates(run, jobs.filter(job => job.name !== name), sha), false, `missing ${name}`);
    for (const conclusion of ["failure", "skipped", "cancelled", null]) {
      assert.equal(validates(run, jobs.map(job => job.name === name ? { name, conclusion } : job), sha), false, `${conclusion} ${name}`);
    }
  }
  // refresh-baselines runs one Chromium job.
  assert.equal(validates(run, [...jobs.slice(0, 4), { name: "chromium (1/1)", conclusion: "success" }], sha), false);
});
