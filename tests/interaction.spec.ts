import { expect, test, type Page } from "@playwright/test";

import { BASE_URL, markWelcomeSeen } from "./helpers";

test.beforeEach(async ({ page }) => {
  await markWelcomeSeen(page);
});

async function themeSnapshot(page: Page) {
  return page.evaluate(() => {
    const root = document.documentElement;
    const toggle = document.querySelector(".theme-toggle");
    return {
      attr: root.getAttribute("data-theme"),
      stored: localStorage.getItem("hiram-theme"),
      bg: getComputedStyle(document.body).backgroundColor,
      color: getComputedStyle(document.body).color,
      label: toggle?.getAttribute("aria-label"),
      toggleText: toggle?.textContent?.trim(),
    };
  });
}

test.describe("theme behavior with system dark default", () => {
  test.use({ colorScheme: "dark" });

  test("defaults to dark and persists explicit light/dark choices", async ({
    page,
  }) => {
    await page.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
    await expect(page.locator(".theme-toggle")).toHaveAttribute(
      "aria-label",
      "Current theme: dark. Switch to light theme.",
    );
    const initial = await themeSnapshot(page);
    expect(initial.attr).toBeNull();
    expect(initial.stored).toBeNull();
    expect(initial.bg).toBe("rgb(7, 9, 13)");
    expect(initial.color).toBe("rgb(255, 253, 247)");
    expect(initial.label).toBe("Current theme: dark. Switch to light theme.");
    expect(initial.toggleText).toBe("Dark");

    await page.locator(".theme-toggle").click();
    const light = await themeSnapshot(page);
    expect(light.attr).toBe("light");
    expect(light.stored).toBe("light");
    expect(light.bg).toBe("rgb(244, 238, 226)");
    expect(light.color).toBe("rgb(15, 12, 8)");
    expect(light.label).toBe("Current theme: light. Switch to dark theme.");
    expect(light.toggleText).toBe("Light");

    await page.reload({ waitUntil: "networkidle" });
    // Wait for hydration: SSR first paints the generic theme label.
    await expect(page.locator(".theme-toggle")).toHaveAttribute(
      "aria-label",
      "Current theme: light. Switch to dark theme.",
    );
    const reloaded = await themeSnapshot(page);
    expect(reloaded.attr).toBe("light");
    expect(reloaded.stored).toBe("light");
    expect(reloaded.label).toBe("Current theme: light. Switch to dark theme.");

    await page.locator(".theme-toggle").click();
    const dark = await themeSnapshot(page);
    expect(dark.attr).toBe("dark");
    expect(dark.stored).toBe("dark");
    expect(dark.bg).toBe("rgb(7, 9, 13)");
    expect(dark.label).toBe("Current theme: dark. Switch to light theme.");
  });
});

test.describe("theme behavior with system light default", () => {
  test.use({ colorScheme: "light" });

  test("defaults to light and switches to dark with persistence", async ({
    page,
  }) => {
    await page.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
    await expect(page.locator(".theme-toggle")).toHaveAttribute(
      "aria-label",
      "Current theme: light. Switch to dark theme.",
    );
    const initial = await themeSnapshot(page);
    expect(initial.attr).toBeNull();
    expect(initial.stored).toBeNull();
    expect(initial.bg).toBe("rgb(244, 238, 226)");
    expect(initial.color).toBe("rgb(15, 12, 8)");
    expect(initial.label).toBe("Current theme: light. Switch to dark theme.");
    expect(initial.toggleText).toBe("Light");

    await page.locator(".theme-toggle").click();
    const dark = await themeSnapshot(page);
    expect(dark.attr).toBe("dark");
    expect(dark.stored).toBe("dark");
    expect(dark.bg).toBe("rgb(7, 9, 13)");
    expect(dark.label).toBe("Current theme: dark. Switch to light theme.");

    await page.reload({ waitUntil: "networkidle" });
    await expect(page.locator(".theme-toggle")).toHaveAttribute(
      "aria-label",
      "Current theme: dark. Switch to light theme.",
    );
    const reloaded = await themeSnapshot(page);
    expect(reloaded.attr).toBe("dark");
    expect(reloaded.stored).toBe("dark");
    expect(reloaded.bg).toBe("rgb(7, 9, 13)");
  });
});

test("skip link is the first tab stop, visibly focused, and moves focus to main", async ({
  page,
}) => {
  await page.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
  await page.keyboard.press("Tab");

  const focused = await page.evaluate(() => {
    const active = document.activeElement;
    const rect = active?.getBoundingClientRect();
    const style = active ? getComputedStyle(active) : null;
    return {
      tag: active?.tagName,
      className: active?.className,
      text: active?.textContent?.trim(),
      top: rect ? Math.round(rect.top) : null,
      height: rect ? Math.round(rect.height) : null,
      width: rect ? Math.round(rect.width) : null,
      outlineStyle: style?.outlineStyle,
      outlineWidth: style?.outlineWidth,
    };
  });

  expect(focused.tag).toBe("A");
  expect(focused.className).toContain("skip-link");
  expect(focused.text).toBe("Skip to main content");
  expect(focused.top ?? -1).toBeGreaterThanOrEqual(0);
  expect(focused.height ?? 0).toBeGreaterThanOrEqual(44);
  expect(focused.width ?? 0).toBeGreaterThanOrEqual(44);
  expect(focused.outlineStyle).toBe("solid");
  expect(focused.outlineWidth).toBe("2px");

  await page.keyboard.press("Enter");
  const afterSkip = await page.evaluate(() => ({
    hash: location.hash,
    activeId: document.activeElement?.id,
    activeTag: document.activeElement?.tagName,
  }));
  expect(afterSkip.hash).toBe("#main-content");
  expect(afterSkip.activeId).toBe("main-content");
  expect(afterSkip.activeTag).toBe("MAIN");
});

test("keyboard tab order keeps visible focus and theme toggle activates with Enter", async ({
  page,
}) => {
  await page.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
  const tabStops: Array<{ element: string; outline: string }> = [];

  for (let index = 0; index < 12; index += 1) {
    await page.keyboard.press("Tab");
    const stop = await page.evaluate(() => {
      const active = document.activeElement;
      const style = active ? getComputedStyle(active) : null;
      return {
        element: `${active?.tagName}:${(active?.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 30)}`,
        outline: `${style?.outlineStyle} ${style?.outlineWidth}`,
      };
    });
    tabStops.push(stop);
  }

  expect(tabStops).toHaveLength(12);
  for (const stop of tabStops) {
    expect(stop.element).not.toBe("BODY:");
    expect(stop.outline).toBe("solid 2px");
  }

  const toggle = page.locator(".theme-toggle");
  await toggle.focus();
  await expect(toggle).toHaveAttribute(
    "aria-label",
    "Current theme: dark. Switch to light theme.",
  );
  await page.keyboard.press("Enter");
  await expect(toggle).toHaveAttribute(
    "aria-label",
    "Current theme: light. Switch to dark theme.",
  );
});

test("command palette opens from its trigger, traps focus, and Escape returns focus", async ({
  page,
}) => {
  await page.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
  const trigger = page.getByRole("button", { name: "Open command palette" });
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await trigger.focus();
  await page.keyboard.press("Enter");

  const dialog = page.getByRole("dialog", { name: "Command palette" });
  await expect(dialog).toBeVisible();
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  const input = page.locator(".palette-input");
  await expect(input).toBeFocused();
  expect(await page.evaluate(() => document.body.style.overflow)).toBe(
    "hidden",
  );

  await page.keyboard.press("Shift+Tab");
  await expect(
    page.getByRole("button", { name: "Close command palette" }),
  ).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(input).toBeFocused();

  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
  expect(await page.evaluate(() => document.body.style.overflow)).toBe("");
});

test("command palette Ctrl+K filters commands and runs the active result", async ({
  page,
}) => {
  await page.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
  await page.keyboard.press("Control+k");

  const dialog = page.getByRole("dialog", { name: "Command palette" });
  await expect(dialog).toBeVisible();
  const input = page.locator(".palette-input");
  await expect(input).toBeFocused();

  await input.fill("case study");
  await expect(page.getByRole("option")).toHaveCount(3);
  const firstActive = await input.getAttribute("aria-activedescendant");
  await page.keyboard.press("ArrowDown");
  const secondActive = await input.getAttribute("aria-activedescendant");
  expect(secondActive).not.toBe(firstActive);
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await expect(input).toHaveAttribute("aria-activedescendant", firstActive ?? "");

  await input.fill("no-such-command");
  await expect(page.getByRole("option")).toHaveCount(0);
  await expect(input).toHaveAttribute("aria-expanded", "false");
  await expect(page.locator(".palette-empty")).toBeVisible();

  await input.fill("afritrade");
  await expect(page.getByRole("option")).toHaveCount(1);
  await expect(page.getByRole("option")).toContainText("AfriTrade OS");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(`${BASE_URL}/work/afritrade-os`);
});

test("command palette theme command toggles theme and closes", async ({
  page,
}) => {
  await page.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
  const trigger = page.getByRole("button", { name: "Open command palette" });
  await trigger.click();
  const input = page.locator(".palette-input");
  await input.fill("toggle color theme");
  await expect(page.getByRole("option")).toHaveCount(1);
  await page.getByRole("option").click();

  await expect(page.locator(".command-palette")).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await expect(page.locator(".theme-toggle")).toHaveAttribute(
    "aria-label",
    "Current theme: light. Switch to dark theme.",
  );
});

test.describe("reduced motion", () => {
  test.use({
    reducedMotion: "reduce",
    viewport: { width: 390, height: 844 },
    colorScheme: "dark",
  });

  test("disables non-essential motion while keeping theme changes and native scrolling usable", async ({
    page,
  }) => {
    await page.goto(`${BASE_URL}/work`, { waitUntil: "networkidle" });
    const motion = await page.evaluate(() => {
      const card = document.querySelector(".card");
      const toggle = document.querySelector(".theme-toggle");
      return {
        matches: matchMedia("(prefers-reduced-motion: reduce)").matches,
        cardTransition: card ? getComputedStyle(card).transitionDuration : null,
        toggleTransition: toggle
          ? getComputedStyle(toggle).transitionDuration
          : null,
        scrollBehavior: getComputedStyle(document.documentElement)
          .scrollBehavior,
      };
    });

    expect(motion.matches).toBe(true);
    expect(motion.scrollBehavior).toBe("auto");
    expect(Number.parseFloat(motion.cardTransition ?? "1")).toBeLessThanOrEqual(
      0.001,
    );
    expect(
      Number.parseFloat(motion.toggleTransition ?? "1"),
    ).toBeLessThanOrEqual(0.001);

    await page.locator(".theme-toggle").click();
    await expect
      .poll(() => themeSnapshot(page))
      .toMatchObject({
        attr: "light",
        stored: "light",
        label: "Current theme: light. Switch to dark theme.",
        bg: "rgb(244, 238, 226)",
      });

    await page.evaluate(() => window.scrollTo(0, 500));
    const scrollY = await page.evaluate(() => window.scrollY);
    expect(scrollY).toBeGreaterThan(0);
  });
});
