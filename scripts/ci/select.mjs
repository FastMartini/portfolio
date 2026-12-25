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
  ],
  theme: ["theme", "ascent", "climb-visual", "about-interaction", "climb-behavior"],
  resume: ["home-navigation", "portfolio"],
  momentumx: ["momentumx", "discoverability"],
  veritas: ["veritas", "discoverability"],
  "membership-inference-attack": ["membership-inference", "discoverability"],
};

function areaFor(path) {
  if (/^(README|AGENTS|GLOSSARY)\.md$|^docs\/.+\.md$/.test(path)) return "docs";
  if (/^\.github\/workflows\/.+\.ya?ml$/.test(path)) return "workflow";
  // The trail, wheel and about.css in this folder also affect the rest of List View, so they stay shared.
  if (/^components\/about\/(About\.tsx|PhotoRing\.tsx|ring\.ts)$|^public\/about\/|^content\/about\.ts$/.test(path)) return "about";
  if (/^components\/summit\/|^content\/contact\.ts$/.test(path)) return "summit";
  // These also affect List View: the wrapper, view switch, sound, inline Case Studies and their styles.
  if (/^components\/climb\/((Climb|ViewToggle|AmbientSound|CaseStudies)\.tsx|climb\.css|audio\/)/.test(path)) return "shared";
  if (path.startsWith("components/climb/")) return "climb";
  if (path.startsWith("components/theme/") || path === "app/theme.css") return "theme";
  if (/^public\/resume\/[^/]+\.pdf$/.test(path)) return "resume";
  const study = path.match(/^app\/work\/(momentumx|veritas|membership-inference-attack)\/page\.mdx$/);
  return study?.[1] ?? "shared";
}

// Pass both paths of a rename, the old path of a deletion, or null for an incomplete diff.
// The caller adds the essential Chromium cases separately, and uses all discovered cases for full runs.
export function selectChanges(paths, cosmetic = false) {
  if (!paths?.length) {
    return { areas: [], reasons: ["Missing or incomplete change list"], full: true, suites: [] };
  }

  const areas = [...new Set(paths.map(areaFor))].sort();
  const full = areas.some(area => !(area === "workflow" && cosmetic) && !Object.hasOwn(suitesByArea, area));
  const reasons = areas.map(area => {
    if (area === "shared") return "Shared or unrecognized files require full coverage";
    if (area === "workflow") return cosmetic ? "Validate cosmetic workflow edits" : "Workflow changes require full coverage";
    if (area === "docs") return "Check repository documentation and local links";
    return `Run checks for ${area} changes`;
  });
  const suites = full ? [] : [...new Set(areas.flatMap(area => suitesByArea[area] ?? []))].sort();
  return { areas, reasons, full, suites: suites.map(name => `${name}.spec.ts`) };
}
