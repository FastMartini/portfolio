import assert from "node:assert/strict";
import test from "node:test";
import { lightweight } from "./changes.mjs";
import { brokenLinks } from "./check-links.mjs";
import { blockers } from "./verify.mjs";

const workflow = ".github/workflows/pages.yml";

test("skip browsers only for documentation and cosmetic workflow edits", () => {
  for (const paths of [["README.md"], ["docs/adr/0001.md", "GLOSSARY.md"]]) assert.equal(lightweight(paths, false), true);
  assert.equal(lightweight([workflow, "README.md"], true), true);
  assert.equal(lightweight([workflow, "README.md"], false), false);
  for (const path of ["public/README.md", "docs/image.png", "content/about.ts", "public/resume/cv.pdf",
    "app/work/veritas/page.mdx", "scripts/ci/plan.mjs", "unknown"]) {
    assert.equal(lightweight(["README.md", path], true), false, path);
  }
  for (const paths of [null, []]) assert.equal(lightweight(paths, true), false);
});

test("verification accepts only the skips its plan allows", () => {
  const needs = (plan, result) => ({
    plan: { result: "success", outputs: { lightweight: plan } },
    "static-checks": { result: "success" }, "build-exports": { result }, "browser-tests": { result },
  });
  assert.deepEqual(blockers(needs("true", "skipped")), []);
  assert.deepEqual(blockers(needs("false", "success")), []);
  for (const result of ["skipped", "failure", "cancelled"]) {
    assert.deepEqual(blockers(needs("false", result)), ["build-exports", "browser-tests"]);
    for (const job of ["static-checks", "build-exports", "browser-tests"]) {
      assert.deepEqual(blockers({ ...needs("false", "success"), [job]: { result } }), [job]);
    }
    assert.deepEqual(blockers({ ...needs("true", "skipped"), plan: { result, outputs: { lightweight: "true" } } }), ["plan"]);
  }
  const missing = needs("false", "success");
  delete missing["browser-tests"];
  assert.deepEqual(blockers(missing), ["browser-tests"]);
  for (const plan of [undefined, "", "yes"]) assert.deepEqual(blockers(needs(plan, "skipped")), ["plan"]);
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
