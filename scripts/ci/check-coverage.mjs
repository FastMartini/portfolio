import { basename } from "node:path";

// These names also identify the smoke cases when a PR runs a narrower selection.
export const essentialCases = new Set([
  "portfolio.spec.ts: Trailhead reaches the first Waypoint and links every published Case Study",
  "portfolio.spec.ts: visitor follows the Mountain Journey and reaches direct contact options",
  "portfolio.spec.ts: portfolio remains complete without client-side JavaScript",
  "portfolio.spec.ts: mobile visitor receives a stable, readable layout",
  "portfolio.spec.ts: page has no detectable WCAG AA violations",
  "climb-panel.spec.ts: each marker and its Landmark open canonical Waypoint content and return focus",
  "climb-adaptive.spec.ts: reduced-motion visitors start in the complete List View",
  "veritas.spec.ts: visitor can open the Veritas Case Study from its Waypoint",
  "veritas.spec.ts: visitor can return from Veritas to its homepage Waypoint",
]);

export function caseName(test) {
  return `${basename(test.location.file)}: ${test.title}`;
}

// Playwright's --list runs once before sharding and does not launch a browser.
export default class CheckCoverage {
  onBegin(_config, suite) {
    const discovered = new Set(suite.allTests()
      .filter(test => test.parent.project()?.name === "chromium" && test.expectedStatus === "passed")
      .map(caseName));
    this.missing = [...essentialCases].filter(name => !discovered.has(name));
  }

  onEnd() {
    if (this.missing.length) {
      console.error("Missing essential Chromium tests:", this.missing);
      return { status: "failed" };
    }
  }
}
