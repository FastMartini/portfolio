import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { configurations, manifest, sharedExport } from "./test-exports.mjs";

const run = { GITHUB_SHA: "abc", GITHUB_RUN_ID: "1" };

test("serve only the export built for this commit, run and configuration", context => {
  const directory = mkdtempSync(join(tmpdir(), "exports-"));
  context.after(() => rmSync(directory, { recursive: true }));
  const save = (name, content) => {
    mkdirSync(join(directory, name), { recursive: true });
    writeFileSync(join(directory, name, "export.json"), JSON.stringify(content));
  };
  const names = Object.keys(configurations);
  for (const name of names) save(name, manifest(name, run));
  for (const name of names) {
    assert.equal(sharedExport(directory, { ...run, ...configurations[name] }), join(directory, name, "out"));
  }

  const env = { ...run, ...configurations.default };
  assert.throws(() => sharedExport(directory, { ...env, GITHUB_SHA: "def" }), /another commit/);
  assert.throws(() => sharedExport(directory, { ...env, GITHUB_RUN_ID: "2" }), /another commit/);
  assert.throws(() => sharedExport(directory, { ...env, NEXT_PUBLIC_SITE_URL: "https://other.example" }), /No shared/);
  save("default", manifest("mocked-delivery", run));
  assert.throws(() => sharedExport(directory, env), /another commit/);
  rmSync(join(directory, "default"), { recursive: true });
  assert.throws(() => sharedExport(directory, env), /ENOENT/);
});
