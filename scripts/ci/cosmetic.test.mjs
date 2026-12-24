import assert from "node:assert/strict";
import test from "node:test";
import { cosmeticWorkflow } from "./cosmetic.mjs";

const workflow = `name: Portfolio
on: push
jobs:
  verify:
    name: Required check
    runs-on: ubuntu-latest
    steps:
      - name: Discover tests
        env:
          name: production
          COUNT: 01
        run: |
          # This comment belongs to the shell
          npm test
`;

test("accept YAML comments and static step display names", () => {
  for (const updated of [
    "# Comment\n" + workflow,
    workflow.replace("on: push", "on: push # trigger"),
    workflow.replace("Discover tests", "List tests"),
    workflow.replace("name: Discover tests\n        ", ""),
  ]) assert.equal(cosmeticWorkflow(workflow, updated), true);
});

test("reject changed checks, triggers, inputs, scripts and expressions", () => {
  for (const [from, to] of [
    ["Portfolio", "Website"],
    ["Required check", "New check"],
    ["push", "pull_request"],
    ["production", "staging"],
    ["01", "1"],
    ["01", '"01"'],
    ["npm test", "npm run build"],
    ["# This comment", "# Different text"],
    ["Discover tests", "${{ github.ref }}"],
    ["name: Discover tests", "id: discovery"],
    ["on: push", "on: ["],
  ]) assert.equal(cosmeticWorkflow(workflow, workflow.replace(from, to)), false, from);
});
