import assert from "node:assert/strict";
import test from "node:test";
import { browserJobs, planMode } from "./changes.mjs";
import { brokenLinks } from "./check-links.mjs";
import { blockers } from "./verify.mjs";

const workflow = ".github/workflows/pages.yml";

test("skip browsers only for documentation and cosmetic workflow edits", () => {
  for (const paths of [["README.md"], ["docs/adr/0001.md", "GLOSSARY.md"]]) assert.equal(planMode(paths, false), "lightweight");
  assert.equal(planMode([workflow, "README.md"], true), "lightweight");
  assert.equal(planMode([workflow, "README.md"], false), "full");
  for (const path of ["public/README.md", "docs/image.png", "content/journey.ts", "public/resume/cv.txt",
    "app/work/new/page.mdx", "scripts/ci/plan.mjs", "unknown"]) {
    assert.equal(planMode(["README.md", path], true), "full", path);
  }
  for (const paths of [null, []]) assert.equal(planMode(paths, true), "full");
});

test("target only validated areas and describe their browser jobs", () => {
  assert.equal(planMode(["content/about.ts", "README.md"], false), "targeted-about");
  assert.equal(planMode(["content/about.ts", workflow], true), "targeted-about");
  assert.equal(planMode(["content/about.ts", "content/contact.ts"], false), "targeted-about-summit");
  assert.equal(planMode(["app/theme.css", "components/climb/weather.ts"], false), "targeted-climb-theme");
  assert.equal(planMode(["components/climb/weather.ts"], false), "targeted-climb");
  assert.equal(planMode(["public/resume/old.pdf", "public/resume/new.pdf"], false), "targeted-resume");
  assert.equal(planMode(["public/social/veritas.png", "app/work/momentumx/page.mdx"], false), "targeted-momentumx-veritas");
  for (const path of [workflow, "components/climb/climb.css", "app/globals.css", "tests/about-redesign.spec.ts"]) {
    assert.equal(planMode(["content/about.ts", path], false), "full", path);
  }
  const group = (project, configuration, tests) => ({ project, configuration, tests, ids: tests });
  const jobs = browserJobs("targeted-about", [
    group("chromium", "default", ["a.spec.ts", "b.spec.ts › one"]), group("chromium", "domain-root", ["d.spec.ts"]),
    group("chromium", "mocked-delivery", []), group("firefox-adaptive", "default", []),
  ]);
  assert.deepEqual(jobs, [{ project: "chromium", shard: 1, shards: 1, count: 2,
    tests: "a.spec.ts\nb.spec.ts › one", configurations: ["default", "domain-root"] }]);
  const many = Array.from({ length: 251 }, (_, index) => `${index}.spec.ts`);
  assert.deepEqual(browserJobs("targeted-climb", [group("chromium", "default", many), group("chromium", "domain-root", ["d"])])
    .map(({ shard, shards, count, configurations }) => [shard, shards, count, configurations.length]),
  [[1, 3, 84, 1], [2, 3, 84, 1], [3, 3, 83, 2]]);
  assert.equal(browserJobs("full").length, 12);
  assert.deepEqual(browserJobs("lightweight"), []);
});

test("verification accepts only the skips its plan allows", () => {
  const needs = (plan, result) => ({
    plan: { result: "success", outputs: { mode: plan } },
    "static-checks": { result: "success" }, "build-exports": { result }, "browser-tests": { result },
  });
  assert.deepEqual(blockers(needs("lightweight", "skipped")), []);
  assert.deepEqual(blockers(needs("full", "success")), []);
  for (const result of ["skipped", "failure", "cancelled"]) {
    assert.deepEqual(blockers(needs("full", result)), ["build-exports", "browser-tests"]);
    for (const job of ["static-checks", "build-exports", "browser-tests"]) {
      assert.deepEqual(blockers({ ...needs("full", "success"), [job]: { result } }), [job]);
    }
    assert.deepEqual(blockers({ ...needs("lightweight", "skipped"), plan: { result, outputs: { mode: "lightweight" } } }), ["plan"]);
  }
  const missing = needs("full", "success");
  delete missing["browser-tests"];
  assert.deepEqual(blockers(missing), ["browser-tests"]);
  for (const plan of [undefined, "", "targeted-"]) assert.deepEqual(blockers(needs(plan, "skipped")), ["plan"]);
});

test("find links to moved or deleted files", () => {
  const files = new Set(["docs/adr/0002.md", "docs/a b.md", "README.md"]);
  const source = [
    "[ok](./0002.md#why) [root](/README.md) [web](https://example.com/x.md) [here](#top) [space](../a%20b.md)",
    "[ok](<../a b.md>) [spaced](<../a c.md>)", "[moved](./0001.md) ![image](../missing.png)", "[ref]: ../gone.md", "`[code](nope.md)`",
    "```md", "[example](nope.md)", "```",
  ].join("\n");
  assert.deepEqual(brokenLinks("docs/adr/0003.md", source, path => files.has(path)),
    ["../a c.md", "./0001.md", "../missing.png", "../gone.md"]);
});
