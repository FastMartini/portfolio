import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";

const key = "00000000-0000-4000-8000-000000000000";
const settings = (basePath, siteUrl, web3formsKey = "") => ({
  NEXT_PUBLIC_BASE_PATH: basePath,
  NEXT_PUBLIC_SITE_URL: siteUrl,
  NEXT_PUBLIC_WEB3FORMS_KEY: web3formsKey,
});

// The static exports the browser jobs share. Playwright passes the same settings to its web server.
export const configurations = {
  "default": settings("/portfolio", "http://127.0.0.1:4173/portfolio"),
  "domain-root": settings("", "https://portfolio.example"),
  "mocked-delivery": settings("/portfolio", "http://127.0.0.1:4173/portfolio", key),
};

export function manifest(configuration, env = process.env) {
  return {
    commit: env.GITHUB_SHA,
    run: env.GITHUB_RUN_ID,
    configuration,
    settings: configurations[configuration],
  };
}

// Return the export built for these settings in this run, or throw.
export function sharedExport(directory, env = process.env) {
  const configuration = Object.keys(configurations).find(name =>
    Object.entries(configurations[name]).every(([setting, value]) => env[setting] === value));
  if (!configuration) throw new Error("No shared test export has these site settings");
  const root = resolve(directory, configuration);
  const found = readFileSync(join(root, "export.json"), "utf8");
  if (found !== JSON.stringify(manifest(configuration, env))) {
    throw new Error(`The ${configuration} test export belongs to another commit, run or configuration`);
  }
  return join(root, "out");
}
