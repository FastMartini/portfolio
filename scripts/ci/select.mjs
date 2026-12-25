const caseStudies = ["membership-inference-attack", "momentumx", "veritas"];
// Case Studies also appear in List View and in Climb panels.
const caseStudySuites = ["climb-behavior", "climb-panel", "discoverability", "external-links", "portfolio", "theme"];

const suitesByArea = {
  docs: [],
  // Deliberate About regressions failed ascent and external-links in a full run, so both belong here.
  about: ["about-interaction", "about-redesign", "ascent", "base-camp-gallery", "external-links", "portfolio"],
  // The Summit artwork, contour and snapshot tests are in ascent.
  summit: ["ascent", "external-links", "home-navigation", "summit-delivery", "summit-register"],
  climb: [
    "climb-adaptive", "climb-audio", "climb-behavior", "climb-content", "climb-landmarks",
    "climb-mountain", "climb-panel", "climb-rendering", "climb-review", "climb-transition",
    "climb-trees", "climb-viewport", "climb-visual", "home-navigation", "base-camp-gallery",
    "list-transition",
    // These open Climb too. A deliberate Climb regression failed theme in a full run.
    "portfolio", "summit-register", "theme", "trailhead-photo",
  ],
  // Suites that switch themes or check contrast. theme covers every standalone Case Study.
  theme: [
    "about-interaction", "about-redesign", "ascent", "base-camp-gallery", "climb-behavior", "climb-panel",
    "climb-rendering", "climb-review", "climb-transition", "climb-visual", "feather-splash", "home-navigation",
    "list-transition", "portfolio", "summit-register", "theme", "trailhead-hero",
  ],
  resume: ["home-navigation", "portfolio"],
  momentumx: ["momentumx", ...caseStudySuites],
  veritas: ["veritas", ...caseStudySuites],
  "membership-inference-attack": ["membership-inference", ...caseStudySuites],
};

const climbFiles = new RegExp("^components/climb/(" + [
  "(Markers|Mountain|MountainViewport|SceneRecovery|Sky|Snow|TeachingCarousel|TrailRail|WaypointPanel)\\.tsx",
  "(environment|hud|marker-render|progress|quality|recovery|teaching-carousel|useClimbProgress|weather)\\.ts",
  "(mountain|sky|teaching-carousel)\\.css",
  "mountain/.+\\.ts",
].join("|") + ")$");

// Climb and theme files that cannot change the scenery, its snapshots or its animation timing. These skip the
// tests tagged @detailed. UI colors stay out of the scenery, so the theme's color tokens belong here too.
const interfaceFiles = new RegExp("^(" + [
  "components/climb/((SceneRecovery|TeachingCarousel|TrailRail|WaypointPanel)\\.tsx|(hud|teaching-carousel)\\.ts|teaching-carousel\\.css)",
  "components/theme/(ThemeToggle\\.tsx|(prepaint|ui-tokens)\\.ts|tokens\\.json)",
  "app/theme\\.css",
].join("|") + ")$");

function areaFor(path) {
  if (/^(README|AGENTS|GLOSSARY)\.md$|^docs\/.+\.md$/.test(path)) return "docs";
  if (/^\.github\/workflows\/.+\.ya?ml$/.test(path)) return "workflow";
  // The trail, wheel and about.css in this folder also affect the rest of List View, so they stay shared.
  if (/^components\/about\/(About\.tsx|PhotoRing\.tsx|ring\.ts)$|^public\/about\/|^content\/about\.ts$/.test(path)) return "about";
  if (/^components\/summit\/(SummitRegister\.tsx|summit\.css)$|^content\/contact\.ts$/.test(path)) return "summit";
  // Only files that affect nothing outside Climb. The wrapper, view switch, sound, inline Case Studies and
  // climb.css also affect List View. StopCards shows About, contact and résumé content.
  if (climbFiles.test(path)) return "climb";
  // ThemeProvider wraps every page, and components/theme/theme.css styles the site header and focus rings.
  if (/^components\/theme\/(ThemeToggle\.tsx|(color|controller|prepaint|ui-tokens)\.ts|tokens\.json)$|^app\/theme\.css$/.test(path)) return "theme";
  if (/^public\/resume\/[^/]+\.pdf$/.test(path)) return "resume";
  const study = path.match(/^(?:app\/work\/(.+)\/page\.mdx|public\/work\/(.+)\/[^/]+\.png|public\/social\/(.+)\.png)$/)?.slice(1).find(Boolean);
  return caseStudies.includes(study) ? study : "shared";
}

// Pass both paths of a rename, the old path of a deletion, or null for an incomplete diff.
// The caller adds the essential Chromium cases separately, and uses all discovered cases for full runs.
export function selectChanges(paths, cosmetic = false) {
  if (!paths?.length) {
    return { areas: [], reasons: ["Missing or incomplete change list"], full: true, detailed: true, suites: [] };
  }

  const areas = [...new Set(paths.map(areaFor))].sort();
  const full = areas.some(area => !(area === "workflow" && cosmetic) && !Object.hasOwn(suitesByArea, area));
  const detailed = full || paths.some(path => ["climb", "theme"].includes(areaFor(path)) && !interfaceFiles.test(path));
  const reasons = areas.map(area => {
    if (area === "shared") return "Shared or unrecognized files require full coverage";
    if (area === "workflow") return cosmetic ? "Validate cosmetic workflow edits" : "Workflow changes require full coverage";
    if (area === "docs") return "Check repository documentation and local links";
    return `Run checks for ${area} changes`;
  });
  const suites = full ? [] : [...new Set(areas.flatMap(area => suitesByArea[area] ?? []))].sort();
  return { areas, reasons, full, detailed, suites: suites.map(name => `${name}.spec.ts`) };
}
