import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import test from "node:test";
import { selectChanges } from "./select.mjs";
import { changedPaths } from "./changes.mjs";
import { selectionPlan } from "./selection-report.mjs";
import { essentialCases } from "./check-coverage.mjs";

const available = new Set(readdirSync(new URL("../../tests/", import.meta.url)));
for (const [path, area, required] of [
  ["docs/adr/removed.md", "docs", []],
  ["components/about/PhotoRing.tsx", "about", ["about-redesign", "about-interaction", "ascent", "base-camp-gallery", "external-links"]],
  ["content/contact.ts", "summit", ["ascent", "summit-register", "summit-delivery"]],
  ["components/climb/weather.ts", "climb", ["climb-panel", "climb-audio", "climb-rendering", "climb-visual", "climb-adaptive", "summit-register", "theme"]],
  ["app/theme.css", "theme", ["theme", "ascent", "climb-visual", "about-redesign", "home-navigation", "summit-register"]],
  ["public/resume/cv.pdf", "resume", ["portfolio", "home-navigation"]],
  ...["momentumx", "veritas", "membership-inference-attack"].map(study =>
    [`app/work/${study}/page.mdx`, study, [study.replace("-attack", ""), "discoverability", "climb-behavior", "climb-panel", "external-links", "portfolio", "theme"]]),
]) {
  test(`isolated ${area} uses existing suites`, () => {
    const plan = selectChanges([path]);
    assert.equal(plan.full, false);
    assert.deepEqual(plan.areas, [area]);
    for (const name of required) assert.ok(plan.suites.includes(`${name}.spec.ts`), name);
    for (const suite of plan.suites) assert.ok(available.has(suite), suite);
    if (area === "docs") assert.deepEqual(plan.suites, []);
  });
}

test("combine both sides of renames, retain docs and deduplicate suites", () => {
  const plan = selectChanges(["components/about/ring.ts", "components/summit/summit.css",
    "content/contact.ts", "README.md", "components/climb/TeachingCarousel.tsx"]);
  assert.deepEqual(plan.areas, ["about", "climb", "docs", "summit"]);
  assert.equal(plan.full, false);
  assert.ok(plan.suites.includes("summit-delivery.spec.ts"));
  assert.equal(plan.suites.filter(name => name === "base-camp-gallery.spec.ts").length, 1);
  assert.equal(plan.suites.length, new Set(plan.suites).size);
});

test("uncertain or shared changes take precedence over feature selections", () => {
  for (const path of [".github/workflows/pages.yml", "package-lock.json", "content/journey.ts",
    "app/page.tsx", "tests/helpers/climb.ts", "scripts/ci/select.mjs", "app/work/new/page.mdx",
    "public/README.md", "unmapped", "components/about/wheel.ts", "components/about/about.css",
    "components/climb/Climb.tsx", "components/climb/StopCards.tsx", "components/climb/climb.css", "components/climb/audio/profile.ts",
    "components/climb/new.css", "components/climb/mountain/new.css", "components/summit/new.tsx",
    "components/theme/theme.css", "components/theme/ThemeProvider.tsx",
    "app/work/case-study.module.css", "components/resume-link.tsx", "public/social/portfolio.png"]) {
    const plan = selectChanges(["content/about.ts", path]);
    assert.equal(plan.full, true, path);
    assert.ok(plan.reasons.some(reason => reason.includes("full coverage")));
  }
  for (const input of [null, []]) assert.equal(selectChanges(input).full, true);
});

const chromium = {
  title: "chromium",
  allTests: () => [...essentialCases, ...[...available].filter(file => file.endsWith(".spec.ts")).map(file => file + ": other")]
    .map(id => {
      const [file, title] = id.split(": ");
      return { id, title, tags: [], location: { file }, titlePath: () => ["", "chromium", file, title] };
    }),
};

test("discovery selects smoke once and moves delivery into its enabled export", () => {
  const [normal, root, delivery] = selectionPlan(["content/about.ts", "content/contact.ts"], [chromium]).groups;
  assert.equal(new Set(normal.ids).size, normal.ids.length);
  for (const id of essentialCases) assert.ok(normal.ids.includes(id));
  assert.ok(!normal.suites.includes("summit-delivery.spec.ts"));
  assert.deepEqual(delivery.suites, ["summit-delivery.spec.ts"]);
  assert.deepEqual(root.ids, []);
});

test("reject a browser missing the selected delivery cases", () => {
  const firefox = { title: "firefox-adaptive", allTests: () => chromium.allTests()
    .filter(test => test.location.file !== "summit-delivery.spec.ts") };
  assert.throws(() => selectionPlan(["content/contact.ts"], [chromium, firefox]), /mocked-delivery tests in firefox/);
});

test("reject a selection missing an essential case", () => {
  const partial = { ...chromium, allTests: () => chromium.allTests().slice(1) };
  assert.throws(() => selectionPlan(["content/about.ts"], [partial]), /Missing essential Chromium tests/);
});

test("count distinct builds and reject missing discovery", () => {
  const plan = paths => selectionPlan(paths, [chromium]);
  assert.equal(plan(["README.md"]).plannedBuilds, 0);
  assert.equal(selectionPlan([".github/workflows/pages.yml"], [chromium], true).plannedBuilds, 0);
  assert.equal(plan(["components/about/About.tsx"]).plannedBuilds, 1);
  assert.equal(plan(["app/work/veritas/page.mdx"]).plannedBuilds, 2);
  assert.equal(plan(null).plannedBuilds, 3);
  assert.equal(selectionPlan(null, [chromium, { ...chromium, title: "firefox-adaptive" }]).plannedBuilds, 3);
  assert.equal(changedPaths(undefined, undefined), null);
  assert.throws(() => selectionPlan(["content/about.ts"], [{ title: "chromium", allTests: () => [] }]));
});

test("omit detailed visual tests only when no changed file can affect them", () => {
  const detail = "detailed scenery";
  const suite = "climb-rendering.spec.ts";
  const detailed = { id: detail, title: detail, tags: ["@detailed"], location: { file: suite },
    titlePath: () => ["", "chromium", suite, detail] };
  const project = { ...chromium, allTests: () => [...chromium.allTests(), detailed] };
  const normal = (...paths) => selectionPlan(paths, [project]).groups[0];
  for (const path of ["components/climb/hud.ts", "components/climb/WaypointPanel.tsx", "components/theme/tokens.json", "app/theme.css"]) {
    const group = normal(path, "content/about.ts");
    assert.ok(!group.ids.includes(detail), path);
    // The rest of the suite is listed one test at a time.
    assert.ok(group.tests.includes(`${suite} › other`), path);
    assert.ok(!group.tests.includes(suite), path);
  }
  for (const paths of [["components/climb/Sky.tsx"], ["components/climb/mountain/motion.ts"], ["components/theme/color.ts"],
    ["components/theme/controller.ts"], ["components/climb/hud.ts", "components/climb/weather.ts"]]) {
    const group = normal(...paths);
    assert.ok(group.ids.includes(detail), paths.join());
    assert.ok(group.tests.includes(suite), paths.join());
  }
  // Shared files run everything.
  assert.ok(normal("components/climb/climb.css").ids.includes(detail));
});
