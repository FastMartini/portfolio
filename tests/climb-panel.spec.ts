import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { openClimb, scrollToClimbStop as stop } from "./helpers/climb";
import { waypoints } from "../content/waypoints";
import { summitStopIndex } from "../content/journey";

async function expectAccessiblePanel(page: Page) {
  // The nonmodal panel leaves the mountain usable. Climb/List View tests audit
  // that background separately; these repeated scans target the reading surface.
  const textColor = "rgb(31, 38, 33)"; // First visits use Light, independent of device appearance.
  // WebKit can update the panel background before its inherited text colors.
  for (const text of await page.locator("#panel-title, .climb-panel .waypoint-story h3, .climb-panel .waypoint-summary, .climb-panel .waypoint-attribution dd").all())
    await expect(text).toHaveCSS("color", textColor);
  const result = await new AxeBuilder({ page }).include("#waypoint-panel")
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
  expect(result.violations).toEqual([]);
}

test("Waypoint circles highlight only on hover or while open", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openClimb(page);
  for (const index of [2, 3, 4, 3, 2]) {
    await stop(page, index);
    await page.mouse.move(5, 5);
    for (const circle of await page.locator(".climb-marker-pin").all())
      await expect(circle).toHaveCSS("background-color", "rgb(255, 251, 237)");
    const marker = page.locator(`[data-marker="${index}"]`);
    await marker.hover();
    await marker.click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.mouse.move(5, 5);
    for (const circle of await page.locator(".climb-marker").all()) {
      const opened = Number(await circle.getAttribute("data-marker")) === index;
      await expect(circle.locator(".climb-marker-pin")).toHaveCSS("background-color", opened ? "rgb(23, 63, 53)" : "rgb(255, 251, 237)");
    }
    await stop(page, index + 1);
    await expect(marker.locator(".climb-marker-pin")).toHaveCSS("background-color", "rgb(23, 63, 53)");
    await page.keyboard.press("Escape");
    await expect(marker).toBeFocused();
    await expect(marker.locator(".climb-marker-pin")).toHaveCSS("background-color", "rgb(255, 251, 237)");
    const other = page.locator('.climb-marker:not([hidden]):not([data-current="true"])').first();
    if (await other.count()) {
      await other.hover();
      await expect(other.locator(".climb-marker-pin")).toHaveCSS("background-color", "rgb(23, 63, 53)");
      await other.focus();
      await page.mouse.move(5, 5);
      await expect(other.locator(".climb-marker-pin")).toHaveCSS("background-color", "rgb(255, 251, 237)");
    }
  }
  await stop(page, 3);
  const passed = page.locator('[data-marker="2"] .climb-marker-pin');
  await page.locator('.lm[data-stop="2"] ellipse[fill="transparent"]').hover();
  await expect(passed).toHaveCSS("background-color", "rgb(23, 63, 53)");
  await page.mouse.move(5, 5);
  await expect(passed).toHaveCSS("background-color", "rgb(255, 251, 237)");
});

for (const target of ["marker", "Landmark"] as const) {
  for (const reducedMotion of ["reduce", "no-preference"] as const) {
    test(`pointer dismissal clears the ${target} highlight with ${reducedMotion} motion`, async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.emulateMedia({ reducedMotion });
      await openClimb(page);
      await stop(page, 3);
      const marker = page.locator('[data-marker="3"]');
      const landmark = page.locator('.lm[data-stop="3"]');
      const control = target === "marker" ? marker : landmark.locator('ellipse[fill="transparent"]');
      await control.click();
      await expect(page.getByRole("dialog")).toBeVisible();
      await page.getByRole("button", { name: "Close panel", exact: true }).click();
      await expect(page.getByRole("dialog")).toBeHidden();
      await expect(marker).toBeFocused();
      await expect(marker.locator(".climb-marker-label")).toHaveCSS("opacity", "0");
      await expect(marker.locator(".climb-marker-pin")).toHaveCSS("background-color", "rgb(255, 251, 237)");
      await expect(landmark).toHaveCSS("filter", "none");

      await control.hover();
      await expect(marker.locator(".climb-marker-label")).toHaveCSS("opacity", "1");
      await expect(landmark).not.toHaveCSS("filter", "none");
      await page.mouse.move(5, 5);
      await expect(marker.locator(".climb-marker-label")).toHaveCSS("opacity", "0");
      await expect(landmark).toHaveCSS("filter", "none");
    });
  }

  test(`keyboard focus on a ${target} highlights its paired marker and Landmark without filling the circle`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openClimb(page);
    await stop(page, 3);
    await page.mouse.move(5, 5);
    const marker = page.locator('[data-marker="3"]');
    const landmark = page.locator('.lm[data-stop="3"]');
    const label = marker.locator(".climb-marker-label");
    const pin = marker.locator(".climb-marker-pin");
    await page.keyboard.press("Tab");
    const control = target === "marker" ? marker : landmark;
    await control.evaluate((element) => element.focus({ preventScroll: true }));
    await expect(control).toBeFocused();
    await expect(label).toHaveCSS("opacity", "1");
    await expect(landmark).not.toHaveCSS("filter", "none");
    await expect(pin).toHaveCSS("background-color", "rgb(255, 251, 237)");
    await expect(marker).toHaveAttribute("aria-expanded", "false");

    await page.getByRole("button", { name: "List view", exact: true }).focus();
    await expect(label).toHaveCSS("opacity", "0");
    await expect(landmark).toHaveCSS("filter", "none");
    await expect(pin).toHaveCSS("background-color", "rgb(255, 251, 237)");
  });
}

test("Waypoint pointer clicks have no box outline and keyboard focus follows the circle", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openClimb(page);
  await stop(page, 3);
  const marker = page.locator('[data-marker="3"]');
  const landmark = page.locator('.lm[data-stop="3"]');
  for (const target of [marker, landmark.locator('ellipse[fill="transparent"]')]) {
    const hit = await target.evaluate((element) => {
      const box = element.getBoundingClientRect();
      return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    });
    await page.mouse.move(hit.x, hit.y);
    await page.mouse.down();
    await expect(marker).toHaveCSS("outline-style", "none");
    await expect(landmark).toHaveCSS("outline-style", "none");
    await page.mouse.up();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.getByRole("button", { name: "Close panel" }).click();
    await expect(marker).toBeFocused();
    await expect(marker).toHaveCSS("outline-style", "none");
  }
  await page.keyboard.press("Tab");
  await marker.focus();
  await expect(marker).toHaveCSS("outline-style", "none");
  await expect(marker.locator(".climb-marker-pin")).toHaveCSS("outline-style", "solid");
  await expect(marker.locator(".climb-marker-pin")).toHaveCSS("border-radius", "50%");
});

test("each marker and its Landmark open canonical Waypoint content and return focus", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openClimb(page);
  await expect(page.locator("#climb")).toBeVisible();
  const panel = page.getByRole("dialog");
  for (const waypoint of waypoints) {
    const index = waypoint.order + 1;
    await stop(page, index);
    const marker = page.getByRole("button", { name: `Open Waypoint ${String(waypoint.order).padStart(2, "0")}: ${waypoint.name}`, exact: true });
    await expect(marker).toBeVisible();
    await page.keyboard.press("Tab");
    await marker.focus();
    await expect(page.locator(`.lm[data-stop="${index}"]`)).toHaveClass(/is-hot/);
    await page.keyboard.press("Enter");
    await expect(panel).toBeVisible();
    await expect(panel.locator("#panel-title")).toHaveText(waypoint.name);
    await expect(panel.getByRole("heading", { level: 3 })).toHaveText(`${String(waypoint.order).padStart(2, "0")} ${waypoint.name}`);
    for (const copy of [waypoint.summary, waypoint.role, waypoint.team, ...waypoint.technologies, ...waypoint.links.map((link) => link.label)])
      await expect(panel).toContainText(copy);
    await expect(panel.locator(".waypoint-stamp")).toHaveCount("stamp" in waypoint ? 1 : 0);
    if ("stamp" in waypoint) await expect(panel.getByRole("img", { name: waypoint.stamp.label, exact: true })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();
    await expect(marker).toBeFocused();
    const hit = await page.locator(`.lm[data-stop="${index}"] ellipse[fill="transparent"]`).evaluate((element) => {
      const box = element.getBoundingClientRect(); return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    });
    await page.mouse.click(hit.x, hit.y);
    await expect(panel.locator("#panel-title")).toHaveText(waypoint.name);
    await panel.getByRole("button", { name: "Close panel" }).click();
    await expect(marker).toBeFocused();
    await marker.click();
    await expect(panel.locator("#panel-title")).toHaveText(waypoint.name);
    await panel.getByRole("button", { name: "Close panel" }).click();
    await expect(panel).toBeHidden();
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
});

test("visible markers tab in Waypoint order; offscreen markers are not tab stops", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openClimb(page);
  await expect(page.locator("#climb")).toBeVisible();
  await stop(page, 4);
  const visible = page.locator(".climb-marker:not([hidden])");
  const names = await visible.evaluateAll((nodes) => nodes.map((node) => node.getAttribute("aria-label")!));
  expect(names.length).toBeGreaterThan(1);
  await visible.first().focus();
  for (const name of names.slice(1)) {
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name, exact: true })).toBeFocused();
  }
  for (const marker of await page.locator(".climb-marker[hidden]").all())
    await expect(marker).toHaveAttribute("tabindex", "-1");
  const landmark = page.locator('.lm[data-stop="4"]');
  const hit = await landmark.locator('ellipse[fill="transparent"]').evaluate((element) => {
    const box = element.getBoundingClientRect(); return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  });
  await page.mouse.move(hit.x, hit.y);
  await expect(page.locator('[data-marker="4"]')).toHaveAttribute("data-hot", "true");
  await page.mouse.move(5, 5);
  await page.getByRole("button", { name: "List view", exact: true }).focus();
  await expect(landmark).not.toHaveClass(/is-hot/);
});

for (const width of [390, 1440]) {
  for (const waypoint of waypoints.slice(0, 3)) {
    test(`${waypoint.name} panel and embedded MDX Case Study are accessible at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await openClimb(page);
      await expect(page.locator("#climb")).toBeVisible();
      await stop(page, waypoint.order + 1);
      await page.locator(`[data-marker="${waypoint.order + 1}"]`).click();
      const panel = page.getByRole("dialog");
      await expect(panel).toBeInViewport();
      await expectAccessiblePanel(page);
      await panel.getByRole("link", { name: "Read case study" }).click();
      await expect(panel.locator("#panel-title")).toHaveText(waypoint.name + " · Case Study");
      await expect(panel.getByRole("heading", { name: "Key decisions", exact: true })).toBeVisible();
      await expectAccessiblePanel(page);
      expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
      await panel.getByRole("button", { name: "Summary" }).click();
      await expect(panel.locator("#panel-title")).toHaveText(waypoint.name);
      await page.emulateMedia({ colorScheme: "dark" });
      await expectAccessiblePanel(page);
      await panel.getByRole("link", { name: "Read case study" }).click();
      await expectAccessiblePanel(page);
      await page.emulateMedia({ colorScheme: "light" });
      await panel.getByRole("button", { name: "Close panel" }).click();
    });
  }
}

for (const width of [320, 390, 1440]) {
  test(`names, stamps and Close stay apart at ${width}px and Close stays put while reading`, async ({ page }) => {
    await page.setViewportSize({ width, height: 640 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openClimb(page);
    const panel = page.getByRole("dialog");
    const body = panel.locator(".climb-panel-body");
    const close = panel.getByRole("button", { name: "Close panel" });
    for (const waypoint of waypoints) {
      await stop(page, waypoint.order + 1);
      await page.locator(`[data-marker="${waypoint.order + 1}"]`).click();
      await expect(panel).toBeVisible();
      const overlaps = await panel.evaluate((element) => {
        // Text lines, not block boxes, show what a reader would see collide.
        const lines = (selector: string) => {
          const range = document.createRange();
          range.selectNodeContents(element.querySelector(selector)!);
          return [...range.getClientRects()];
        };
        const name = lines(".waypoint-heading h3");
        const button = element.querySelector('[aria-label="Close panel"]')!.getBoundingClientRect();
        const hit = (a: DOMRect, b: DOMRect) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
        const stamp = element.querySelector<HTMLElement>(".waypoint-stamp");
        // The stamp is a tilted circle, so its square bounds reach past its ink.
        const inked = (box: DOMRect) => {
          if (!stamp) return false;
          const bounds = stamp.getBoundingClientRect(), x = bounds.x + bounds.width / 2, y = bounds.y + bounds.height / 2;
          return Math.hypot(x - Math.max(box.left, Math.min(x, box.right)), y - Math.max(box.top, Math.min(y, box.bottom))) < stamp.offsetWidth / 2;
        };
        return name.some((line) => hit(line, button)) || [...name, ...lines(".waypoint-summary"), button].some(inked);
      });
      expect(overlaps, waypoint.name).toBe(false);
      expect(await body.evaluate((element) => element.scrollWidth > element.clientWidth), waypoint.name).toBe(false);
      await page.keyboard.press("Escape");
      await expect(panel).toBeHidden();
    }

    await stop(page, 2);
    await page.locator('[data-marker="2"]').click();
    await panel.getByRole("link", { name: "Read case study" }).click();
    await expect(panel.getByRole("heading", { name: "Key decisions", exact: true })).toBeVisible();
    const before = await close.boundingBox();
    // Case Study text scrolls below the buttons, never behind them.
    expect((await body.boundingBox())!.y).toBeGreaterThanOrEqual(before!.y + before!.height);
    await body.evaluate((element) => { element.scrollTop = element.scrollHeight; });
    expect(await body.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
    expect(await close.boundingBox()).toEqual(before);
    await panel.getByRole("button", { name: "Summary" }).click();
    await expect(panel.locator(".waypoint-summary")).toBeVisible();
    await close.click();
    await expect(page.locator('[data-marker="2"]')).toBeFocused();
  });
}

test("an award stamp presses onto the panel, or is simply there with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openClimb(page);
  await stop(page, 2);
  const marker = page.locator('[data-marker="2"]');
  const stamp = page.getByRole("dialog").locator(".waypoint-stamp");
  const presses = () => stamp.evaluate((element) => element.getAnimations().map((animation) => (animation as CSSAnimation).animationName));
  await marker.click();
  await expect(stamp).toBeVisible();
  expect(await presses()).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(stamp).toBeHidden();

  await page.emulateMedia({ reducedMotion: "no-preference" });
  await marker.click();
  expect(await presses()).toEqual(["stamp-press"]);
  await stamp.evaluate((element) => Promise.all(element.getAnimations().map((animation) => animation.finished)));
  await expect(stamp).toHaveCSS("opacity", "1");
  await expect(stamp).toHaveCSS("scale", "none");
});

test("direct Case Study hashes reveal complete server content without JavaScript", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await page.goto("./#case-veritas");
  await expect(page.locator("#case-veritas")).toBeVisible();
  await expect(page.locator("#case-veritas").getByRole("heading", { name: "Veritas", exact: true })).toBeVisible();
  await expect(page.locator(".list-sections")).toBeHidden();
  await page.getByRole("link", { name: "Back to selected work", exact: false }).click();
  await expect(page.locator("#veritas")).toBeVisible();
  await expect(page.locator("#case-veritas")).toBeHidden();
  await context.close();
});

test("nested Case Study hashes switch to List View and keep unique content anchors", async ({ page }) => {
  await openClimb(page);
  await expect(page.locator("#climb")).toBeVisible();
  await page.evaluate(() => { location.hash = "case-veritas-decisions"; });
  await expect(page.locator("#climb")).toBeHidden();
  await expect(page.locator("#case-veritas")).toBeVisible();
  await expect(page.locator("#case-veritas-decisions")).toBeInViewport();
  const duplicates = await page.locator("[id]").evaluateAll((nodes) => {
    const ids = nodes.map((node) => node.id); return ids.filter((id, index) => ids.indexOf(id) !== index);
  });
  expect(duplicates).toEqual([]);
  await page.getByRole("button", { name: "Climb view", exact: true }).click();
  await expect(page.locator("#climb")).toBeVisible();
  await page.goto("./#%invalid");
  await expect(page.locator("#climb")).toBeVisible();
});

test("the Summit card stays usable beside an open Waypoint panel", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openClimb(page);
  await stop(page, 2);
  await page.locator('[data-marker="2"]').click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await stop(page, summitStopIndex);
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Trail stops" })).toBeHidden();
  await page.locator(`[data-card="${summitStopIndex}"]`).getByRole("link", { name: "Write to Diego" }).click();
  await expect(page).toHaveURL(/#summit-register$/);
  await expect(page.locator("#summit-register")).toBeInViewport();
});

test("on narrow screens the open panel hides the cards it covers", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openClimb(page);
  await stop(page, 2);
  await page.locator('[data-marker="2"]').click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await stop(page, summitStopIndex);
  await expect(page.getByRole("dialog")).toBeVisible();
  const card = page.locator(`[data-card="${summitStopIndex}"]`);
  await expect(card).toHaveAttribute("data-visible", "true");
  await expect(card).toBeHidden();
});
