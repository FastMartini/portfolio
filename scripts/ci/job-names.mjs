// Job names shown in GitHub that the CI scripts look up. Keep them the same as in pages.yml.
export const jobNames = {
  plan: "Choose which tests to run",
  "static-checks": "Check code, types and links",
  "build-exports": "Build test versions of the site",
  verify: "All required checks passed",
};

const browsers = { chromium: "Chrome", "firefox-adaptive": "Firefox", "webkit-adaptive": "Safari" };

export function browserJobName({ project, shard, shards }) {
  return `${browsers[project]} tests${shards > 1 ? `, part ${shard} of ${shards}` : ""}`;
}
