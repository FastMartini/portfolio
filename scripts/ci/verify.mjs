import { fileURLToPath } from "node:url";

// Return the jobs that block verification. Only a lightweight plan may skip the browser jobs.
export function blockers(needs) {
  const mode = needs.plan?.outputs?.mode;
  if (needs.plan?.result !== "success" || !/^(full|lightweight|baseline-refresh|targeted-[a-z-]+)$/.test(mode)) return ["plan"];
  const browser = mode === "lightweight" ? "skipped" : "success";
  const expected = { "static-checks": "success", "build-exports": browser, "browser-tests": browser };
  return Object.keys(expected).filter(job => needs[job]?.result !== expected[job]);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const blocked = blockers(JSON.parse(process.env.NEEDS));
  if (blocked.length) {
    console.error(`::error::Verification blocked by ${blocked.join(", ")}.`);
    process.exit(1);
  }
}
