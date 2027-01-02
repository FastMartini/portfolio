import { enterClimb } from "./helpers/climb";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { extractText, getDocumentProxy } from "unpdf";
import { waypoints } from "../content/waypoints";

test("visitor understands Diego's professional identity at the Trailhead", async ({
  page,
}) => {
  await page.goto("./#list-view");

  await expect(page).toHaveTitle("Diego Martinez — Software Engineer");
  await expect(page.getByRole("banner")).toContainText("Diego Martinez");
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "Howdy, I'm Diego.",
    }),
  ).toBeVisible();
  await expect(page.locator("#trailhead .trailhead-lead")).toContainText(
    "I’m Diego, a software engineer and a teacher.",
  );
});

test("visitor follows the Mountain Journey and reaches direct contact options", async ({
  page,
}) => {
  await page.goto("./#list-view");

  await expect(
    page.getByRole("heading", { level: 2, name: "Engineering with intent." }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { level: 2, name: "Beyond the build." }),
  ).toHaveCount(0);

  await page.getByRole("link", { name: "Contact me" }).click();

  await expect(page).toHaveURL(/#summit$/);
  await expect(
    page.getByRole("heading", { level: 2, name: "Let's build what comes next." }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "diegommart2004@gmail.com" })).toHaveAttribute(
    "href",
    "mailto:diegommart2004@gmail.com",
  );
  await expect(page.getByRole("link", { name: "LinkedIn" })).toHaveAttribute(
    "href",
    "https://www.linkedin.com/in/diegomartinez30",
  );
  await expect(page.getByRole("link", { name: "GitHub" })).toHaveAttribute(
    "href",
    "https://github.com/FastMartini",
  );
});

test("portfolio remains complete without client-side JavaScript", async ({
  baseURL,
  browser,
}) => {
  const context = await browser.newContext({
    baseURL,
    javaScriptEnabled: false,
  });
  const page = await context.newPage();

  await page.goto("./#list-view");

  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "Howdy, I'm Diego.",
    }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "Engineering with intent." })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Built, tested, and learned in public." }),
  ).toBeVisible();
  await expect(page.locator("[data-waypoint-slug]")).toHaveCount(6);
  await expect(page.getByRole("heading", { name: "Beyond the build." })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Let's build what comes next." })).toBeVisible();

  const resumes = page.getByRole("link", { name: "View résumé (PDF, opens in a new tab)" });
  await expect(resumes).toHaveCount(3);
  for (const resume of await resumes.all()) {
    await expect(resume).toBeVisible();
    await expect(resume).toHaveAttribute("href", /\/resume\/Martinez_Diego_2026\.pdf$/);
    await expect(resume).toHaveAttribute("target", "_blank");
    await expect(resume).toHaveAttribute("rel", "noopener noreferrer");
  }
  const resumeResponse = await page.request.get(await resumes.first().getAttribute("href") ?? "");
  expect(resumeResponse.status()).toBe(200);
  expect(resumeResponse.headers()["content-type"]).toBe("application/pdf");
  // Open it with a PDF reader, since a damaged file can keep a valid header.
  const resume = await getDocumentProxy(new Uint8Array(await resumeResponse.body()));
  expect((await extractText(resume, { mergePages: true })).text).toContain("Diego Martinez");
  await expect(page.getByRole("button", { name: /résumé/i })).toHaveCount(0);
  await expect(page.getByRole("form", { name: "Sign the summit register" })).toBeVisible();
  await expect(page.locator("audio")).toHaveCount(0);
  await expect(page.locator("#climb")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Climb view" })).toHaveCount(0);

  await context.close();
});

test("keyboard visitor can enter the full text from the Climb", async ({ page }) => {
  await page.goto("./");
  await enterClimb(page);
  await expect(page.locator("#climb")).toBeVisible();

  await page.getByRole("link", { name: "Skip to full text" }).focus();
  await expect(page.getByRole("link", { name: "Skip to full text" })).toBeFocused();
  await page.keyboard.press("Enter");

  await expect(page).toHaveURL(/#list-view$/);
  await expect(page.locator("#list-view")).toBeFocused();
});

test("Editorial Alpine foundation uses the approved visual tokens", async ({ page }) => {
  // Check the default Light reading palette independently of the illustrated Climb.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./#list-view");

  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(243, 238, 221)");
  await expect(page.locator("#about")).toHaveCSS("background-color", "rgb(23, 63, 53)");
  await expect(page.locator("#summit")).toHaveCSS("background-color", "rgb(31, 38, 33)");

  const headingFont = await page.locator("#list-view h1").evaluate(
    (element) => getComputedStyle(element).fontFamily,
  );
  const bodyFont = await page.locator("body").evaluate(
    (element) => getComputedStyle(element).fontFamily,
  );

  expect(headingFont).toContain("Newsreader");
  expect(bodyFont).toContain("Manrope");
});

test("mobile visitor receives a stable, readable layout", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./#list-view");

  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("banner").getByText("Diego Martinez", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Contact", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "diegommart2004@gmail.com" })).toBeVisible();

  const hasHorizontalOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(hasHorizontalOverflow).toBe(false);
});

test("page has no detectable WCAG AA violations", async ({ page }) => {
  await page.goto("./#list-view");

  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();

  expect(results.violations).toEqual([]);
});

test("Mountain Journey presents Waypoints strongest first with the approved tiers", async ({
  page,
}) => {
  await page.goto("./#list-view");

  const waypoints = page.locator("[data-waypoint-slug]");
  await expect(waypoints).toHaveCount(6);
  await expect(waypoints.locator("h3")).toHaveText([
    "MomentumX",
    "Veritas",
    "Membership Inference Attack Study",
    "High-Momentum Scanner",
    "MedVoyage",
    "HaRi",
  ]);

  expect(await waypoints.evaluateAll((items) => items.map((item) => item.getAttribute("data-waypoint-tier")))).toEqual([
    "case-study",
    "case-study",
    "case-study",
    "compact",
    "compact",
    "compact",
  ]);
  await expect(waypoints.locator(".waypoint-meta")).toHaveCount(0);
});

test("List View shows each Waypoint's short content without JavaScript", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("./#work");
  await expect(page.locator(".work-heading > p")).toHaveText("Six Waypoints, ordered by the strength of the signal rather than the date.");

  for (const waypoint of waypoints) {
    const article = page.locator(`[data-waypoint-slug="${waypoint.slug}"]`);
    await expect(article.getByRole("heading", { name: waypoint.name, exact: true })).toBeVisible();
    await expect(article.locator("p")).toHaveText([waypoint.summary]);
    await expect(article.getByRole("img")).toHaveCount("stamp" in waypoint ? 1 : 0);
    await expect(article.locator("dd")).toHaveText([waypoint.role, waypoint.team]);
    await expect(article.locator(".technology-list li")).toHaveText([...waypoint.technologies]);
    await expect(article.locator(".waypoint-links a")).toHaveText([
      ..."caseStudyHref" in waypoint ? ["Read case study"] : [],
      ...waypoint.links.map((link) => link.label),
    ]);
  }
  await context.close();
});

test("Waypoint awards and factual boundaries are stated exactly", async ({ page }) => {
  await page.goto("./#list-view");

  await expect(page.locator(".waypoint-list .waypoint-stamp")).toHaveCount(2);
  for (const [slug, name, print] of [
    ["momentumx", "Winner, Best Use of Solana, ShellHacks 2026", ["Winner", "Best Use of Solana", "ShellHacks 2026"]],
    ["medvoyage", "3rd place, ShellHacks 2023", ["3rd place", "ShellHacks", "2023"]],
  ] as const) {
    const stamp = page.locator(`#${slug}`).getByRole("img", { name, exact: true });
    await expect(stamp).toBeVisible();
    await expect(stamp.locator("text")).toHaveText([...print]);
  }
  await expect(page.locator("#medvoyage .waypoint-summary")).toContainText("isn’t a clinically validated medical tool");
  await expect(page.locator("#veritas")).toContainText("political leaning");
  await expect(page.locator("#membership-inference-attack")).not.toContainText(/\bLLM\b/i);

  const scanner = page.locator("#high-momentum-scanner");
  await expect(scanner).toContainText("Solo project");
  await expect(scanner.locator(".waypoint-story a")).toHaveCount(0);
  await expect(scanner).not.toContainText(/Alpaca|Finnhub|RVOL formula|source code/i);
});

test("Trailhead reaches the first Waypoint and links every published Case Study", async ({
  page,
}) => {
  await page.goto("./#list-view");

  await page.getByRole("navigation", { name: "Primary navigation" }).getByRole("link", { name: "Work", exact: true }).click();
  await expect(page).toHaveURL(/#work$/);
  await expect(page.locator("#momentumx")).toBeVisible();
  await expect(
    page
      .locator('[data-waypoint-slug="momentumx"]')
      .getByRole("link", { name: "Read case study" }),
  ).toHaveAttribute(
    "href",
    "#case-momentumx",
  );
  await expect(
    page
      .locator('[data-waypoint-slug="veritas"]')
      .getByRole("link", { name: "Read case study" }),
  ).toHaveAttribute(
    "href",
    "#case-veritas",
  );
  await expect(
    page
      .locator('[data-waypoint-slug="membership-inference-attack"]')
      .getByRole("link", { name: "Read case study" }),
  ).toHaveAttribute("href", "#case-membership-inference-attack");
  await expect(page.locator('a[href*="/work/"]')).toHaveCount(3);
  await expect(page.locator(".waypoint-list")).not.toContainText("Grassroots");
});
