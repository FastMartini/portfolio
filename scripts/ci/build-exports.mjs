import { execFileSync } from "node:child_process";
import { appendFileSync, mkdirSync, renameSync, writeFileSync } from "node:fs";
import { configurations, manifest } from "./test-exports.mjs";

// Usage: node scripts/ci/build-exports.mjs <directory> <configuration>...
const [directory, ...names] = process.argv.slice(2);
if (!names.length || names.some(name => !Object.hasOwn(configurations, name))) {
  throw new Error(`Choose test exports from ${Object.keys(configurations).join(", ")}`);
}
for (const name of names) {
  execFileSync("npm", ["run", "build:test"], { stdio: "inherit", env: { ...process.env, ...configurations[name] } });
  mkdirSync(`${directory}/${name}`, { recursive: true });
  renameSync("out", `${directory}/${name}/out`);
  writeFileSync(`${directory}/${name}/export.json`, JSON.stringify(manifest(name)));
  if (process.env.CI_METRICS_DIR) appendFileSync(`${process.env.CI_METRICS_DIR}/builds`, "build\n");
}
