import fs from "node:fs";
import os from "node:os";

import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import { experienceSceneSpec } from "../src/data/experience";
import {
  AXE_TAGS,
  BASE_URL,
  contrastRatio,
  forceFastNetwork,
  hexToRgb,
  markWelcomeSeen,
} from "./helpers";

test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });

test.beforeEach(async ({ page }) => {
  await forceFastNetwork(page);
  await markWelcomeSeen(page);
});

async function waitForExperienceReady(page: Page): Promise<void> {
  await expect(page.locator(".spatial-scene canvas")).toBeVisible({
    timeout: 30_000,
  });
  await expect(page.locator(".spatial-scene")).toHaveAttribute(
    "data-scene-state",
    "ready",
  );
  await expect(
    page.getByRole("button", { name: "Pause visual effects" }),
  ).toBeVisible();
  await expect
    .poll(
      () =>
        page.evaluate(() =>
          document.documentElement.classList.contains("lenis"),
        ),
      { timeout: 20_000 },
    )
    .toBe(true);
}

async function readTokens(
  page: Page,
  names: readonly string[],
): Promise<Record<string, string>> {
  return page.evaluate((tokenNames) => {
    const styles = getComputedStyle(document.documentElement);
    return Object.fromEntries(
      tokenNames.map((name) => [name, styles.getPropertyValue(name).trim()]),
    ) as Record<string, string>;
  }, names);
}

async function canvasColorStats(
  page: Page,
): Promise<{ nonBlack: number; r: number; g: number; b: number }> {
  await page.evaluate(() => {
    document.documentElement.dataset.isolateScene = "true";
  });
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      }),
  );
  let buffer: Buffer;
  try {
    buffer = await page.locator(".spatial-scene canvas").screenshot();
  } finally {
    await page.evaluate(() => {
      delete document.documentElement.dataset.isolateScene;
    });
  }
  return page.evaluate(async (base64) => {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index);
    }
    const bitmap = await createImageBitmap(
      new Blob([bytes], { type: "image/png" }),
    );
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const context = canvas.getContext("2d");
    if (!context) return { nonBlack: 0, r: 0, g: 0, b: 0 };
    context.drawImage(bitmap, 0, 0);
    const data = context.getImageData(0, 0, bitmap.width, bitmap.height).data;
    let red = 0;
    let green = 0;
    let blue = 0;
    let nonBlack = 0;
    for (let index = 0; index < data.length; index += 8) {
      const r = data[index] ?? 0;
      const g = data[index + 1] ?? 0;
      const b = data[index + 2] ?? 0;
      if (Math.max(r, g, b) <= 18) continue;
      red += r;
      green += g;
      blue += b;
      nonBlack += 1;
    }
    if (nonBlack === 0) return { nonBlack: 0, r: 0, g: 0, b: 0 };
    return {
      nonBlack,
      r: red / nonBlack,
      g: green / nonBlack,
      b: blue / nonBlack,
    };
  }, buffer.toString("base64"));
}

function colorDistance(
  a: { r: number; g: number; b: number },
  b: { r: number; g: number; b: number },
): number {
  return Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b);
}

test("manual theme toggle and OS color-scheme changes recolor tokens and the live scene", async ({
  page,
}) => {
  await page.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
  await waitForExperienceReady(page);
  await page.addStyleTag({
    content: `html[data-isolate-scene="true"], html[data-isolate-scene="true"] body { background: #000 !important; }
      html[data-isolate-scene="true"] .experience-poster,
      html[data-isolate-scene="true"] .experience-content,
      html[data-isolate-scene="true"] .site-header,
      html[data-isolate-scene="true"] .site-footer { visibility: hidden !important; }`,
  });

  const darkTokens = await readTokens(page, ["--color-accent", "--color-bg"]);
  expect(darkTokens["--color-accent"]).toBe("#f4cb7e");
  expect(darkTokens["--color-bg"]).toBe("#07090d");
  const darkScene = await canvasColorStats(page);
  expect(darkScene.nonBlack, "scene renders visible pixels").toBeGreaterThan(0);

  await page.locator(".theme-toggle").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.waitForTimeout(500);
  const lightTokens = await readTokens(page, ["--color-accent", "--color-bg"]);
  expect(lightTokens["--color-accent"]).toBe("#5e3907");
  expect(lightTokens["--color-bg"]).toBe("#f4eee2");
  const lightScene = await canvasColorStats(page);
  expect(lightScene.nonBlack).toBeGreaterThan(0);
  expect(
    colorDistance(darkScene, lightScene),
    "isolated canvas pixels must recolor with the theme",
  ).toBeGreaterThan(8);
  await expect(page.locator(".spatial-scene canvas")).toHaveAttribute(
    "data-scene-state",
    "ready",
  );

  // OS scheme: clear the manual override and switch the system preference in
  // both directions without reload; the scene must stay live and recolor.
  await page.evaluate(() => {
    document.documentElement.removeAttribute("data-theme");
    try {
      window.localStorage.removeItem("hiram-theme");
    } catch {
      // Storage may be unavailable; the attribute removal is sufficient.
    }
  });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.waitForTimeout(400);
  const systemDark = await readTokens(page, ["--color-bg"]);
  expect(systemDark["--color-bg"]).toBe("#07090d");
  const systemDarkScene = await canvasColorStats(page);

  await page.emulateMedia({ colorScheme: "light" });
  await page.waitForTimeout(500);
  await expect(page.locator("html")).not.toHaveAttribute("data-theme", /.+/);
  const systemLight = await readTokens(page, ["--color-bg"]);
  expect(systemLight["--color-bg"]).toBe("#f4eee2");
  const systemLightScene = await canvasColorStats(page);
  expect(
    colorDistance(systemDarkScene, systemLightScene),
    "OS scheme light must recolor isolated canvas pixels",
  ).toBeGreaterThan(8);
  await expect(page.locator(".spatial-scene canvas")).toHaveAttribute(
    "data-scene-state",
    "ready",
  );

  await page.emulateMedia({ colorScheme: "dark" });
  await page.waitForTimeout(500);
  const systemDarkAgain = await readTokens(page, ["--color-bg"]);
  expect(systemDarkAgain["--color-bg"]).toBe("#07090d");
  const systemDarkAgainScene = await canvasColorStats(page);
  expect(
    colorDistance(systemLightScene, systemDarkAgainScene),
    "OS scheme dark must recolor isolated canvas pixels back",
  ).toBeGreaterThan(8);
});

test("scene runtime subscribes to manual and OS theme signals", () => {
  const source = fs.readFileSync(
    "src/components/spatial/spatial-scene-runtime.ts",
    "utf8",
  );
  expect(source).toContain("new MutationObserver(schedulePaletteUpdate)");
  expect(source).toContain('attributeFilter: ["data-theme"]');
  expect(source).toContain(
    'window.addEventListener("hiram-theme-change", schedulePaletteUpdate)',
  );
  expect(source).toContain('window.matchMedia("(prefers-color-scheme: light)")');
  expect(source).toContain("applyPalette");
});

test("rendered scene summary matches the verified scene descriptor", async ({
  page,
}) => {
  await page.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
  await waitForExperienceReady(page);
  const summary = experienceSceneSpec.summary;
  const scene = page.locator(".spatial-scene");
  await expect(scene).toHaveAttribute(
    "data-scene-repositories",
    String(summary.repositories),
  );
  await expect(scene).toHaveAttribute(
    "data-scene-originals",
    String(summary.originals),
  );
  await expect(scene).toHaveAttribute(
    "data-scene-forks",
    String(summary.forks),
  );
  await expect(scene).toHaveAttribute(
    "data-scene-case-studies",
    String(summary.caseStudies),
  );
  await expect(scene).toHaveAttribute(
    "data-scene-categories",
    String(summary.categories),
  );
  await expect(scene).toHaveAttribute(
    "data-scene-case-study-states",
    summary.caseStudyStates,
  );
  await expect(scene).toHaveAttribute(
    "data-scene-d2i-treatment",
    "discovery-unlit",
  );
});

test("chapter 3 suspends to the poster only and resumes on return", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
  await waitForExperienceReady(page);
  const scene = page.locator(".spatial-scene");
  const canvas = page.locator(".spatial-scene canvas");

  await page.locator("#private-work").scrollIntoViewIfNeeded();
  await expect(scene).toHaveAttribute("data-scene-suspended", "true");
  await expect
    .poll(() =>
      canvas.evaluate((element) => getComputedStyle(element).visibility),
    )
    .toBe("hidden");
  await expect
    .poll(() =>
      page
        .locator(".experience-poster")
        .evaluate((element) => Number.parseFloat(getComputedStyle(element).opacity)),
    )
    .toBeGreaterThan(0.9);

  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(scene).not.toHaveAttribute("data-scene-suspended", "true");
  await expect
    .poll(() =>
      canvas.evaluate((element) => getComputedStyle(element).visibility),
    )
    .toBe("visible");
});

test("pause control is keyboard operable, announces state, and live reduced motion tears down to the poster", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
  await waitForExperienceReady(page);

  const activeAxe = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
  expect(
    activeAxe.violations.map((violation) => violation.id),
  ).toEqual([]);

  const pauseButton = page.getByRole("button", {
    name: "Pause visual effects",
  });
  await pauseButton.focus();
  await expect(pauseButton).toBeFocused();
  await page.keyboard.press("Enter");
  const resumeButton = page.getByRole("button", {
    name: "Resume visual effects",
  });
  await expect(resumeButton).toBeVisible();
  await expect(page.locator('header [role="status"]')).toContainText(
    "Visual effects paused.",
  );
  await expect
    .poll(() =>
      page.evaluate(() =>
        document.documentElement.classList.contains("lenis"),
      ),
    )
    .toBe(false);
  const pausedAxe = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
  expect(
    pausedAxe.violations.map((violation) => violation.id),
  ).toEqual([]);

  await page.keyboard.press("Space");
  await expect(pauseButton).toBeVisible();
  await expect(page.locator('header [role="status"]')).toContainText(
    "Visual effects active.",
  );
  await expect
    .poll(() =>
      page.evaluate(() =>
        document.documentElement.classList.contains("lenis"),
      ),
    )
    .toBe(true);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(".spatial-scene canvas")).toHaveCount(0);
  await expect(page.locator(".motion-pause")).toHaveCount(0);
  await expect(page.locator(".experience-poster")).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(() =>
        document.documentElement.classList.contains("lenis"),
      ),
    )
    .toBe(false);
  await expect(page.locator("html")).not.toHaveAttribute(
    "data-motion-ready",
    "true",
  );
  const reveals = await page.evaluate(() =>
    Array.from(document.querySelectorAll<HTMLElement>("[data-reveal]")).map(
      (element) => ({
        state: element.dataset.reveal,
        opacity: getComputedStyle(element).opacity,
      }),
    ),
  );
  expect(reveals.length).toBeGreaterThan(0);
  expect(
    reveals.every((item) => item.state === "in" && item.opacity === "1"),
  ).toBe(true);
  await page.evaluate(() => window.scrollTo(0, 500));
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
});

test("command palette stops Lenis, scrolls results natively, and resumes after close", async ({
  page,
}) => {
  await page.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
  await waitForExperienceReady(page);
  await page.keyboard.press("Control+k");
  await expect(
    page.getByRole("dialog", { name: "Command palette" }),
  ).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(() =>
        document.documentElement.classList.contains("lenis-stopped"),
      ),
    )
    .toBe(true);
  const results = page.locator(".palette-results");
  await expect(results).toHaveAttribute("data-lenis-prevent", "");
  const box = await results.boundingBox();
  expect(box).not.toBeNull();
  if (box) {
    await page.mouse.move(box.x + box.width / 2, box.y + 100);
    const before = await results.evaluate((element) => element.scrollTop);
    await page.mouse.wheel(0, 300);
    await expect
      .poll(() => results.evaluate((element) => element.scrollTop))
      .toBeGreaterThan(before);
  }
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await page.keyboard.press("Escape");
  await expect
    .poll(() =>
      page.evaluate(() =>
        document.documentElement.classList.contains("lenis-stopped"),
      ),
    )
    .toBe(false);
  expect(
    await page.evaluate(() =>
      document.documentElement.classList.contains("lenis"),
    ),
  ).toBe(true);
});

test("no-JS leaves content, reveals, and the SSR poster visible", async ({
  browser,
}) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    colorScheme: "dark",
  });
  const page = await context.newPage();
  try {
    await page.goto(`${BASE_URL}/`, { waitUntil: "load" });
    await expect(page.locator("h1")).toBeVisible();
    await expect(page.locator(".hero .btn-primary")).toBeVisible();
    await expect(page.locator(".experience-poster")).toBeVisible();
    await expect(page.locator(".motion-pause")).toHaveCount(0);
    await expect(page.locator("canvas")).toHaveCount(0);
    await expect(page.locator("#case-studies")).toBeVisible();
    const state = await page.evaluate(() => {
      const reveal = document.querySelector<HTMLElement>("[data-reveal]");
      return {
        ready: document.documentElement.hasAttribute("data-motion-ready"),
        opacity: reveal ? getComputedStyle(reveal).opacity : null,
      };
    });
    expect(state.ready).toBe(false);
    expect(state.opacity).toBe("1");
  } finally {
    await context.close();
  }
});

test("320px reflow, 400% zoom equivalent, and 200% text resize have no clipping or horizontal scroll", async ({
  page,
}) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 320, height: 640 });
  const routes = ["/", "/welcome", "/work", "/work/afritrade-os"];

  const inspectReflow = async (label: string) => {
    const result = await page.evaluate(() => {
      const viewportWidth = window.innerWidth;
      const root = document.documentElement;
      const offenders: Array<{
        tag: string;
        className: string;
        left: number;
        right: number;
      }> = [];
      for (const element of Array.from(document.querySelectorAll("body *"))) {
        const style = getComputedStyle(element);
        if (
          style.display === "none" ||
          style.visibility === "hidden" ||
          style.position === "fixed"
        ) {
          continue;
        }
        const rect = element.getBoundingClientRect();
        if (rect.width === 0 && rect.height === 0) continue;
        if (
          element.closest(
            ".md-table-wrap, .md-pre, .experience-poster, .atrium-hero-backdrop, .atrium-portrait-poster, .route-backdrop",
          )
        ) {
          continue;
        }
        if (element.classList.contains("skip-link")) continue;
        if (rect.right > viewportWidth + 1 || rect.left < -1) {
          offenders.push({
            tag: element.tagName,
            className:
              typeof element.className === "string"
                ? element.className.slice(0, 50)
                : "",
            left: Math.round(rect.left),
            right: Math.round(rect.right),
          });
        }
      }

      const clippedAncestors: string[] = [];
      const heading = document.querySelector("h1");
      const cta = document.querySelector(
        ".hero .btn, .detail-header .btn, .work-header .page-title",
      );
      for (const target of [heading, cta]) {
        let node: Element | null = target;
        while (node && node !== document.body) {
          const style = getComputedStyle(node);
          if (
            style.overflowX === "hidden" ||
            style.overflowX === "clip" ||
            style.overflowY === "hidden" ||
            style.overflowY === "clip"
          ) {
            clippedAncestors.push(
              `${node.tagName}.${String(node.className).slice(0, 30)}`,
            );
          }
          node = node.parentElement;
        }
      }

      return {
        scrollWidth: root.scrollWidth,
        innerWidth: viewportWidth,
        offenders: offenders.slice(0, 10),
        clippedAncestors,
      };
    });
    expect(
      result.scrollWidth,
      `${label}: document must not scroll horizontally`,
    ).toBeLessThanOrEqual(result.innerWidth + 1);
    expect(result.offenders, `${label}: elements outside viewport`).toEqual(
      [],
    );
    expect(
      result.clippedAncestors,
      `${label}: heading/CTA must not sit inside a clipping ancestor`,
    ).toEqual([]);
  };

  for (const route of routes) {
    await page.goto(`${BASE_URL}${route}`, { waitUntil: "networkidle" });
    await page.waitForTimeout(400);
    await inspectReflow(`320px ${route}`);
  }

  await page.setViewportSize({ width: 1280, height: 900 });
  for (const route of routes) {
    await page.goto(`${BASE_URL}${route}`, { waitUntil: "networkidle" });
    await page.evaluate(() => {
      document.documentElement.style.fontSize = "200%";
    });
    await page.waitForTimeout(300);
    await inspectReflow(`200% text ${route}`);
  }
});

test("forced-colors keeps controls and focus indicators visible", async ({
  page,
}) => {
  await page.emulateMedia({ forcedColors: "active" });
  await page.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
  await waitForExperienceReady(page);
  expect(
    await page.evaluate(() =>
      window.matchMedia("(forced-colors: active)").matches,
    ),
  ).toBe(true);

  await page.keyboard.press("Tab");
  const skipLink = page.locator(".skip-link");
  await expect(skipLink).toBeFocused();
  const skipStyles = await skipLink.evaluate((element) => {
    const style = getComputedStyle(element);
    const rect = element.getBoundingClientRect();
    return {
      outlineStyle: style.outlineStyle,
      outlineWidth: Number.parseFloat(style.outlineWidth),
      outlineColor: style.outlineColor,
      width: rect.width,
      height: rect.height,
    };
  });
  expect(skipStyles.outlineStyle).toBe("solid");
  expect(skipStyles.outlineWidth).toBeGreaterThanOrEqual(2);
  expect(skipStyles.outlineColor).not.toBe("rgba(0, 0, 0, 0)");
  expect(skipStyles.height).toBeGreaterThanOrEqual(44);

  const controlChecks: Array<{
    selector: string;
    outlineStyle: string;
    outlineWidth: number;
    borderStyle: string;
    borderWidth: number;
    height: number;
    width: number;
  }> = [];
  for (const selector of [".motion-pause", ".palette-trigger", ".theme-toggle"]) {
    const control = page.locator(selector);
    await control.focus();
    controlChecks.push(
      await control.evaluate((element) => {
        const style = getComputedStyle(element);
        const rect = element.getBoundingClientRect();
        return {
          selector: "",
          outlineStyle: style.outlineStyle,
          outlineWidth: Number.parseFloat(style.outlineWidth),
          borderStyle: style.borderTopStyle,
          borderWidth: Number.parseFloat(style.borderTopWidth),
          height: rect.height,
          width: rect.width,
        };
      }),
    );
  }
  for (const check of controlChecks) {
    expect(check.borderStyle).not.toBe("none");
    expect(check.borderWidth).toBeGreaterThanOrEqual(1);
    expect(check.outlineStyle).toBe("solid");
    expect(check.outlineWidth).toBeGreaterThanOrEqual(2);
    expect(check.height).toBeGreaterThanOrEqual(44);
    expect(check.width).toBeGreaterThanOrEqual(44);
  }
});

test("prefers-contrast: more preserves AA token contrast and focus indicators", async ({
  page,
}) => {
  await page.emulateMedia({ contrast: "more" });
  await page.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
  expect(
    await page.evaluate(() =>
      window.matchMedia("(prefers-contrast: more)").matches,
    ),
  ).toBe(true);

  const pairs = [
    { fg: "--color-text", bg: "--color-bg", min: 4.5 },
    { fg: "--color-text", bg: "--color-surface", min: 4.5 },
    { fg: "--color-text-secondary", bg: "--color-bg", min: 4.5 },
    { fg: "--color-text-muted", bg: "--color-surface", min: 4.5 },
    { fg: "--color-accent", bg: "--color-bg", min: 4.5 },
    { fg: "--color-accent-ink", bg: "--color-accent", min: 4.5 },
    { fg: "--color-border", bg: "--color-bg", min: 3 },
  ];
  const tokenNames = Array.from(
    new Set(pairs.flatMap((pair) => [pair.fg, pair.bg])),
  );
  for (const theme of ["dark", "light"] as const) {
    await page.evaluate((selectedTheme) => {
      document.documentElement.setAttribute("data-theme", selectedTheme);
    }, theme);
    const tokens = await readTokens(page, tokenNames);
    for (const pair of pairs) {
      const foreground = tokens[pair.fg];
      const background = tokens[pair.bg];
      expect(foreground, `${theme} ${pair.fg}`).toBeTruthy();
      expect(background, `${theme} ${pair.bg}`).toBeTruthy();
      expect(
        contrastRatio(foreground ?? "#000000", background ?? "#000000"),
        `${theme} ${pair.fg} on ${pair.bg}`,
      ).toBeGreaterThanOrEqual(pair.min);
    }
  }

  for (const theme of ["dark", "light"] as const) {
    await page.evaluate((selectedTheme) => {
      document.documentElement.setAttribute("data-theme", selectedTheme);
    }, theme);
    const axe = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
    expect(
      axe.violations.map((violation) => `${theme}:${violation.id}`),
    ).toEqual([]);
  }

  await page.keyboard.press("Tab");
  const skipStyles = await page
    .locator(".skip-link")
    .evaluate((element) => {
      const style = getComputedStyle(element);
      return {
        outlineStyle: style.outlineStyle,
        outlineWidth: Number.parseFloat(style.outlineWidth),
      };
    });
  expect(skipStyles.outlineStyle).toBe("solid");
  expect(skipStyles.outlineWidth).toBeGreaterThanOrEqual(2);
});

test("focused targets are never obscured at any scroll position", async ({
  page,
}) => {
  test.setTimeout(180_000);
  for (const route of ["/", "/welcome", "/work", "/work/afritrade-os"]) {
    await page.goto(`${BASE_URL}${route}`, { waitUntil: "networkidle" });
    if (route === "/") await waitForExperienceReady(page);
    const result = await page.evaluate(async () => {
      const header = document.querySelector(".site-header");
      const headerPosition = header
        ? getComputedStyle(header).position
        : null;
      const selector =
        'a[href], button, input:not([type="hidden"]), select, textarea, summary, [tabindex]:not([tabindex="-1"])';
      const elements = Array.from(document.querySelectorAll<HTMLElement>(selector)).filter(
        (element) => {
          if (element.closest(".command-palette")) return false;
          if (element.classList.contains("skip-link")) return false;
          const style = getComputedStyle(element);
          if (style.display === "none" || style.visibility === "hidden") {
            return false;
          }
          const rect = element.getBoundingClientRect();
          return rect.width > 0 && rect.height > 0;
        },
      );
      const waitForPaint = () =>
        new Promise<void>((resolve) => {
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
        });
      const failures: Array<{
        tag: string;
        text: string;
        reason: string;
        covering?: string;
        top?: number;
        bottom?: number;
      }> = [];
      for (const element of elements) {
        element.focus({ preventScroll: false });
        await waitForPaint();
        const rect = element.getBoundingClientRect();
        if (rect.bottom <= 0 || rect.top >= window.innerHeight) {
          failures.push({
            tag: element.tagName,
            text: (element.textContent ?? "").trim().slice(0, 40),
            reason: "not in viewport after focus",
            top: Math.round(rect.top),
            bottom: Math.round(rect.bottom),
          });
          continue;
        }
        const x = Math.min(
          window.innerWidth - 1,
          Math.max(0, rect.left + rect.width / 2),
        );
        const y = Math.min(
          window.innerHeight - 1,
          Math.max(0, rect.top + rect.height / 2),
        );
        const covering = document.elementFromPoint(x, y);
        if (
          !covering ||
          !(
            element === covering ||
            element.contains(covering) ||
            covering.contains(element)
          )
        ) {
          failures.push({
            tag: element.tagName,
            text: (element.textContent ?? "").trim().slice(0, 40),
            reason: "covered",
            covering: covering
              ? `${covering.tagName}.${String(covering.className).slice(0, 40)}`
              : "null",
          });
        }
      }
      return { headerPosition, count: elements.length, failures };
    });
    expect(result.headerPosition, `${route}: header must be non-sticky`).toBe(
      "static",
    );
    expect(result.count, `${route}: focusable controls found`).toBeGreaterThan(
      0,
    );
    expect(result.failures, `${route}: focus obscured`).toEqual([]);
  }
});

test("frame-sampled text contrast passes in both themes over the live scene", async ({
  page,
}) => {
  test.setTimeout(180_000);
  await page.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
  await waitForExperienceReady(page);

  await page.addStyleTag({
    content: `html[data-contrast-probe="true"] .hero-copy .eyebrow,
      html[data-contrast-probe="true"] .hero-title,
      html[data-contrast-probe="true"] .hero-lead,
      html[data-contrast-probe="true"] .hero .btn-primary,
      html[data-contrast-probe="true"] .hero-contact-line span:not([aria-hidden]),
      html[data-contrast-probe="true"] #case-studies .eyebrow,
      html[data-contrast-probe="true"] #case-studies h2,
      html[data-contrast-probe="true"] #case-studies .section-lead {
        color: transparent !important;
        text-decoration-color: transparent !important;
      }`,
  });

  const heroRegions = [
    { label: "hero eyebrow", selector: ".hero-copy .eyebrow", token: "--color-accent", min: 4.5 },
    { label: "hero h1", selector: ".hero-title", token: "--color-text", min: 3 },
    { label: "hero lead", selector: ".hero-lead", token: "--color-text-secondary", min: 4.5 },
    { label: "hero primary CTA", selector: ".hero .btn-primary", token: "--color-action-ink", min: 4.5 },
    { label: "hero contact line", selector: ".hero-contact-line span:not([aria-hidden])", token: "--color-text-muted", min: 4.5 },
  ] as const;
  const sectionRegions = [
    { label: "section eyebrow", selector: "#case-studies .eyebrow", token: "--color-accent", min: 4.5 },
    { label: "section h2", selector: "#case-studies h2", token: "--color-text", min: 3 },
    { label: "section lead", selector: "#case-studies .section-lead", token: "--color-text-secondary", min: 4.5 },
  ] as const;

  type SampleRect = {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  type SampleRegion = {
    label: string;
    token: string;
    rects: SampleRect[];
    foreground: readonly [number, number, number];
    min: number;
  };

  const sampleFrames = async (
    regionsTemplate: readonly {
      label: string;
      selector: string;
      token: string;
      min: number;
    }[],
    frames: number,
  ): Promise<Record<string, number>> => {
    const tokens = await readTokens(
      page,
      regionsTemplate.map((region) => region.token),
    );
    const regions: SampleRegion[] = [];
    for (const template of regionsTemplate) {
      // Sample the actual text line boxes (Range client rects) so wrapped
      // inline copy never includes a sibling link or rounded button corners.
      const rects = await page
        .locator(template.selector)
        .evaluate((element) => {
          const result: Array<{
            x: number;
            y: number;
            width: number;
            height: number;
          }> = [];
          const range = document.createRange();
          const walker = document.createTreeWalker(
            element,
            NodeFilter.SHOW_TEXT,
          );
          let node = walker.nextNode();
          while (node) {
            if (node.textContent && node.textContent.trim().length > 0) {
              range.selectNodeContents(node);
              for (const bounds of Array.from(range.getClientRects())) {
                if (bounds.width <= 0 || bounds.height <= 0) continue;
                result.push({
                  x: Math.floor(bounds.x),
                  y: Math.floor(bounds.y),
                  width: Math.ceil(bounds.width),
                  height: Math.ceil(bounds.height),
                });
              }
            }
            node = walker.nextNode();
          }
          if (result.length === 0) {
            const bounds = element.getBoundingClientRect();
            result.push({
              x: Math.floor(bounds.x),
              y: Math.floor(bounds.y),
              width: Math.ceil(bounds.width),
              height: Math.ceil(bounds.height),
            });
          }
          return result;
        });
      const rgb = hexToRgb(tokens[template.token] ?? "#000000");
      regions.push({ ...template, rects, foreground: rgb });
    }

    const worst: Record<string, number> = {};
    await page.evaluate(() => {
      document.documentElement.dataset.contrastProbe = "true";
    });
    try {
      for (let frame = 0; frame < frames; frame += 1) {
        await page.waitForTimeout(140);
        const screenshot = await page.screenshot({ type: "png" });
        const ratios = await page.evaluate(
          async ({ base64, sampleRegions }) => {
            const binary = atob(base64);
            const bytes = new Uint8Array(binary.length);
            for (let index = 0; index < binary.length; index += 1) {
              bytes[index] = binary.charCodeAt(index);
            }
            const bitmap = await createImageBitmap(
              new Blob([bytes], { type: "image/png" }),
            );
            const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
            const context = canvas.getContext("2d");
            if (!context) return [];
            context.drawImage(bitmap, 0, 0);
            const pixels = context.getImageData(
              0,
              0,
              bitmap.width,
              bitmap.height,
            ).data;
            const linear = (channel: number): number => {
              const normalized = channel / 255;
              return normalized <= 0.03928
                ? normalized / 12.92
                : ((normalized + 0.055) / 1.055) ** 2.4;
            };
            const luminance = (r: number, g: number, b: number): number =>
              0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
            const results: Array<{
              label: string;
              minRatio: number;
              worstPixel: string;
            }> = [];
            for (const region of sampleRegions) {
              const fgLum = luminance(
                region.foreground[0],
                region.foreground[1],
                region.foreground[2],
              );
              let minRatio = Number.POSITIVE_INFINITY;
              let worstPixel = "";
              for (const rect of region.rects) {
                const x0 = Math.max(0, Math.floor(rect.x));
                const y0 = Math.max(0, Math.floor(rect.y));
                const x1 = Math.min(
                  bitmap.width,
                  Math.ceil(rect.x + rect.width),
                );
                const y1 = Math.min(
                  bitmap.height,
                  Math.ceil(rect.y + rect.height),
                );
                for (let y = y0; y < y1; y += 2) {
                  for (let x = x0; x < x1; x += 2) {
                    const offset = (y * bitmap.width + x) * 4;
                    const r = pixels[offset] ?? 0;
                    const g = pixels[offset + 1] ?? 0;
                    const b = pixels[offset + 2] ?? 0;
                    const bgLum = luminance(r, g, b);
                    const lighter = Math.max(fgLum, bgLum);
                    const darker = Math.min(fgLum, bgLum);
                    const ratio = (lighter + 0.05) / (darker + 0.05);
                    if (ratio < minRatio) {
                      minRatio = ratio;
                      worstPixel = `${r},${g},${b}`;
                    }
                  }
                }
              }
              results.push({
                label: region.label,
                minRatio: Number.isFinite(minRatio) ? minRatio : 0,
                worstPixel,
              });
            }
            return results;
          },
          { base64: screenshot.toString("base64"), sampleRegions: regions },
        );
        for (const ratio of ratios) {
          const current = worst[ratio.label] ?? Number.POSITIVE_INFINITY;
          worst[ratio.label] = Math.min(current, ratio.minRatio);
        }
      }
    } finally {
      await page.evaluate(() => {
        delete document.documentElement.dataset.contrastProbe;
      });
    }
    return worst;
  };

  const contrastRecord: Record<
    string,
    { frames: number; worst: Record<string, number> }
  > = {};
  for (const theme of ["dark", "light"] as const) {
    await page.evaluate((selectedTheme) => {
      document.documentElement.setAttribute("data-theme", selectedTheme);
      window.dispatchEvent(new Event("hiram-theme-change"));
    }, theme);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(350);
    const heroWorst = await sampleFrames(heroRegions, 4);
    contrastRecord[`${theme}-hero`] = { frames: 4, worst: heroWorst };
    for (const region of heroRegions) {
      const ratio = heroWorst[region.label] ?? 0;
      expect(
        ratio,
        `${theme} ${region.label} worst-case contrast is ${ratio.toFixed(2)}`,
      ).toBeGreaterThanOrEqual(region.min);
    }

    await page.evaluate(() => {
      document.querySelector("#case-studies")?.scrollIntoView({ block: "start" });
    });
    await page.waitForTimeout(350);
    const sectionWorst = await sampleFrames(sectionRegions, 4);
    contrastRecord[`${theme}-case-studies`] = {
      frames: 4,
      worst: sectionWorst,
    };
    for (const region of sectionRegions) {
      const ratio = sectionWorst[region.label] ?? 0;
      expect(
        ratio,
        `${theme} ${region.label} worst-case contrast is ${ratio.toFixed(2)}`,
      ).toBeGreaterThanOrEqual(region.min);
    }
  }
  fs.mkdirSync(".artifacts/verification", { recursive: true });
  fs.writeFileSync(
    ".artifacts/verification/contrast-frames.json",
    JSON.stringify(
      {
        method:
          "Playwright screenshots across 4 frames while scene is live; text made transparent in probe, sampled background pixels per text region; WCAG contrast against token foreground.",
        minRatio: 3,
        record: contrastRecord,
      },
      null,
      2,
    ),
  );
});

test("visual snapshots are captured for desktop/mobile and dark/light review", async ({
  browser,
}) => {
  test.setTimeout(180_000);
  const outputDir = ".artifacts/verification/screenshots";
  fs.mkdirSync(outputDir, { recursive: true });
  const shots: Array<{
    name: string;
    route: string;
    width: number;
    height: number;
    colorScheme: "dark" | "light";
  }> = [
    { name: "home-desktop-dark.png", route: "/", width: 1280, height: 900, colorScheme: "dark" },
    { name: "home-desktop-light.png", route: "/", width: 1280, height: 900, colorScheme: "light" },
    { name: "home-mobile-dark.png", route: "/", width: 390, height: 844, colorScheme: "dark" },
    { name: "home-mobile-light.png", route: "/", width: 390, height: 844, colorScheme: "light" },
    { name: "welcome-desktop-dark.png", route: "/welcome", width: 1280, height: 900, colorScheme: "dark" },
    { name: "welcome-mobile-light.png", route: "/welcome", width: 390, height: 844, colorScheme: "light" },
    { name: "work-desktop-dark.png", route: "/work", width: 1280, height: 900, colorScheme: "dark" },
    { name: "work-mobile-light.png", route: "/work", width: 390, height: 844, colorScheme: "light" },
    { name: "case-desktop-dark.png", route: "/work/afritrade-os", width: 1280, height: 900, colorScheme: "dark" },
    { name: "case-discovery-mobile-light.png", route: "/work/d2i-school-management-system", width: 390, height: 844, colorScheme: "light" },
    { name: "repo-fork-mobile-light.png", route: "/work/blockchain-development-resources", width: 390, height: 844, colorScheme: "light" },
  ];
  for (const shot of shots) {
    const context = await browser.newContext({
      viewport: { width: shot.width, height: shot.height },
      deviceScaleFactor: 1,
      colorScheme: shot.colorScheme,
    });
    const page = await context.newPage();
    try {
      await markWelcomeSeen(context);
      await forceFastNetwork(page);
      await page.goto(`${BASE_URL}${shot.route}`, { waitUntil: "networkidle" });
      if (shot.route === "/") {
        await expect(page.locator(".spatial-scene")).toHaveAttribute(
          "data-scene-state",
          "ready",
          { timeout: 30_000 },
        );
      }
      await page.waitForTimeout(400);
      const path = `${outputDir}/${shot.name}`;
      await page.screenshot({ path });
      expect(fs.statSync(path).size).toBeGreaterThan(1_000);
    } finally {
      await context.close();
    }
  }
});

test("4x CPU mobile trace records LCP/INP/CLS and rAF frame-interval p95", async ({
  browser,
}) => {
  test.setTimeout(240_000);
  const pkg = JSON.parse(fs.readFileSync("package.json", "utf8")) as {
    dependencies: Record<string, string>;
    devDependencies: Record<string, string>;
  };

  type PerfAttempt = {
    renderer: string;
    backend: string | null;
    dpr: number | null;
    gotoMs: number;
    lcp: { startTime: number; size: number } | null;
    lcpElement: {
      tag: string;
      className: string;
      text: string;
      inHeroCopy: boolean;
      visibility: string;
      opacity: string;
      transform: string;
      clipPath: string;
    } | null;
    cls: number;
    inpMs: number;
    interactions: Array<{ id: number; maxDuration: number; names: string[] }>;
    frames: {
      count: number;
      p50: number;
      p95: number;
      max: number;
      avg: number;
    };
    baseline: { p50: number; p95: number };
    controlInteractionMs: number;
    loadAverage1m: number;
    loadPerCore: number;
    cpuCount: number;
    softwareRenderer: boolean;
    environmentHealthy: boolean;
    targets: {
      lcp: boolean;
      cls: boolean;
      inp: boolean;
      frameP95: boolean;
    };
    targetsMet: boolean;
  };

  const measureOnce = async (): Promise<PerfAttempt> => {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 1,
      colorScheme: "dark",
    });
    const page = await context.newPage();
    try {
      await markWelcomeSeen(context);
      await forceFastNetwork(page);
      await page.addInitScript(() => {
        type Lcp = { startTime: number; size: number };
        type LcpElement = {
          tag: string;
          className: string;
          text: string;
          inHeroCopy: boolean;
          visibility: string;
          opacity: string;
          transform: string;
          clipPath: string;
        };
        type EventRecord = {
          name: string;
          duration: number;
          startTime: number;
          interactionId: number;
        };
        const perf = {
          lcp: null as Lcp | null,
          lcpElement: null as LcpElement | null,
          cls: 0,
          events: [] as EventRecord[],
        };
        (window as unknown as { __perf: typeof perf }).__perf = perf;
        try {
          new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) {
              const paint = entry as PerformanceEntry & {
                element?: Element | null;
                size?: number;
              };
              if (!perf.lcp || paint.startTime > perf.lcp.startTime) {
                perf.lcp = {
                  startTime: Math.round(paint.startTime),
                  size: Math.round(paint.size ?? 0),
                };
                const element = paint.element ?? null;
                const styles = element ? getComputedStyle(element) : null;
                perf.lcpElement =
                  element && styles
                    ? {
                        tag: element.tagName,
                        className:
                          typeof element.className === "string"
                            ? element.className
                            : "",
                        text: (element.textContent ?? "")
                          .trim()
                          .replace(/\s+/g, " ")
                          .slice(0, 60),
                        inHeroCopy: Boolean(element.closest(".hero-copy")),
                        visibility: styles.visibility,
                        opacity: styles.opacity,
                        transform: styles.transform,
                        clipPath: styles.clipPath,
                      }
                    : null;
              }
            }
          }).observe({ type: "largest-contentful-paint", buffered: true });
          new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) {
              const shift = entry as PerformanceEntry & {
                hadRecentInput?: boolean;
                value?: number;
              };
              if (!shift.hadRecentInput) perf.cls += shift.value ?? 0;
            }
          }).observe({ type: "layout-shift", buffered: true });
          new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) {
              const event = entry as PerformanceEntry & {
                interactionId?: number;
              };
              if (event.interactionId) {
                perf.events.push({
                  name: event.name,
                  duration: event.duration,
                  startTime: Math.round(event.startTime),
                  interactionId: event.interactionId,
                });
              }
            }
          }).observe({
            type: "event",
            buffered: true,
            durationThreshold: 16,
          } as PerformanceObserverInit);
        } catch {
          // PerformanceObserver types may be unavailable; metrics stay empty.
        }
      });
      const cdp = await context.newCDPSession(page);
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
      const start = Date.now();
      await page.goto(`${BASE_URL}/`, { waitUntil: "networkidle", timeout: 90_000 });
      const gotoMs = Date.now() - start;
      await waitForExperienceReady(page);
      await page.waitForTimeout(900);
      const renderer = await page.evaluate(() => {
        const probe = document.createElement("canvas");
        const gl = probe.getContext("webgl2");
        if (!gl) return "no-webgl2";
        const extension = gl.getExtension("WEBGL_debug_renderer_info");
        return extension
          ? String(gl.getParameter(extension.UNMASKED_RENDERER_WEBGL))
          : String(gl.getParameter(gl.RENDERER));
      });

      await page.locator(".theme-toggle").click();
      await page.waitForTimeout(250);
      await page.keyboard.press("Control+k");
      await page.waitForTimeout(200);
      await page.keyboard.press("Escape");
      await page.waitForTimeout(200);
      await page.getByRole("button", { name: "Pause visual effects" }).click();
      await page.waitForTimeout(200);
      await page.getByRole("button", { name: "Resume visual effects" }).click();
      await page.waitForTimeout(400);

      const frames = await page.evaluate(async () => {
        const band = document.querySelector(".experience-band");
        const bandTop = band ? band.getBoundingClientRect().top + window.scrollY : 0;
        const bandHeight = band ? band.getBoundingClientRect().height : 1;
        const maxScroll = Math.max(1, bandHeight - window.innerHeight);
        window.scrollTo(0, 0);
        await new Promise<void>((resolve) =>
          requestAnimationFrame(() => resolve()),
        );
        const intervals: number[] = [];
        let last = 0;
        const start = performance.now();
        await new Promise<void>((resolve) => {
          function step(timestamp: number) {
            if (last > 0) intervals.push(timestamp - last);
            last = timestamp;
            const elapsed = timestamp - start;
            window.scrollTo(
              0,
              bandTop + Math.min(1, elapsed / 3000) * maxScroll,
            );
            if (elapsed < 3000) requestAnimationFrame(step);
            else resolve();
          }
          requestAnimationFrame(step);
        });
        const sorted = [...intervals].sort((a, b) => a - b);
        const pick = (p: number): number =>
          sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))] ??
          0;
        return {
          count: intervals.length,
          p50: Number(pick(0.5).toFixed(1)),
          p95: Number(pick(0.95).toFixed(1)),
          max: Number((sorted[sorted.length - 1] ?? 0).toFixed(1)),
          avg: Number(
            (
              intervals.reduce((sum, value) => sum + value, 0) /
              Math.max(intervals.length, 1)
            ).toFixed(1),
          ),
        };
      });

      const data = await page.evaluate(() => {
        const perf = (
          window as unknown as {
            __perf: {
              lcp: { startTime: number; size: number } | null;
              lcpElement: {
                tag: string;
                className: string;
                text: string;
                inHeroCopy: boolean;
                visibility: string;
                opacity: string;
                transform: string;
                clipPath: string;
              } | null;
              cls: number;
              events: Array<{
                name: string;
                duration: number;
                startTime: number;
                interactionId: number;
              }>;
            };
          }
        ).__perf;
        const scene = document.querySelector(".spatial-scene");
        return {
          lcp: perf.lcp,
          lcpElement: perf.lcpElement,
          cls: Number(perf.cls.toFixed(5)),
          events: perf.events,
          backend: scene?.getAttribute("data-scene-backend") ?? null,
          dpr: Number(scene?.getAttribute("data-scene-dpr") ?? "NaN"),
        };
      });
      const byInteraction = new Map<
        number,
        { id: number; maxDuration: number; names: Set<string> }
      >();
      for (const event of data.events) {
        const current = byInteraction.get(event.interactionId) ?? {
          id: event.interactionId,
          maxDuration: 0,
          names: new Set<string>(),
        };
        current.maxDuration = Math.max(current.maxDuration, event.duration);
        current.names.add(event.name);
        byInteraction.set(event.interactionId, current);
      }
      const interactions = [...byInteraction.values()].map((entry) => ({
        id: entry.id,
        maxDuration: entry.maxDuration,
        names: [...entry.names],
      }));
      const inpMs = Math.max(
        0,
        ...interactions.map((entry) => entry.maxDuration),
      );

      // Baseline rAF cadence on a blank page under the same CPU throttling
      // shows whether host contention (not page work) is distorting timing.
      const controlContext = await browser.newContext({
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 1,
      });
      const controlPage = await controlContext.newPage();
      try {
        await controlPage.addInitScript(() => {
          const controlEvents: Array<{
            name: string;
            duration: number;
            id: number;
          }> = [];
          (
            window as unknown as { __controlEvents: typeof controlEvents }
          ).__controlEvents = controlEvents;
          try {
            new PerformanceObserver((list) => {
              for (const entry of list.getEntries()) {
                const event = entry as PerformanceEntry & {
                  interactionId?: number;
                };
                if (event.interactionId) {
                  controlEvents.push({
                    name: event.name,
                    duration: event.duration,
                    id: event.interactionId,
                  });
                }
              }
            }).observe({
              type: "event",
              buffered: true,
              durationThreshold: 8,
            } as PerformanceObserverInit);
          } catch {
            // Event Timing unavailable in control context.
          }
        });
        const controlCdp = await controlContext.newCDPSession(controlPage);
        await controlCdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
        await controlPage.goto("about:blank");
        await controlPage.setContent(
          '<button id="probe" style="width:120px;height:44px;margin:20px">Probe</button><div id="out"></div>',
        );
        const baseline = await controlPage.evaluate(async () => {
          const intervals: number[] = [];
          let last = 0;
          const start = performance.now();
          await new Promise<void>((resolve) => {
            function step(timestamp: number) {
              if (last > 0) intervals.push(timestamp - last);
              last = timestamp;
              if (timestamp - start < 1200) requestAnimationFrame(step);
              else resolve();
            }
            requestAnimationFrame(step);
          });
          const sorted = [...intervals].sort((a, b) => a - b);
          const pick = (p: number): number =>
            sorted[
              Math.min(sorted.length - 1, Math.floor(sorted.length * p))
            ] ?? 0;
          return {
            p50: Number(pick(0.5).toFixed(1)),
            p95: Number(pick(0.95).toFixed(1)),
          };
        });
        await controlPage.evaluate(() => {
          const button = document.getElementById("probe");
          const output = document.getElementById("out");
          button?.addEventListener("click", () => {
            if (output) output.textContent = `clicked-${Math.random()}`;
          });
        });
        const controlDurations: number[] = [];
        for (let index = 0; index < 3; index += 1) {
          await controlPage.evaluate(() => {
            const events =
              (
                window as unknown as {
                  __controlEvents: Array<{ duration: number; id: number }>;
                }
              ).__controlEvents ?? [];
            events.length = 0;
          });
          await controlPage.locator("#probe").click();
          await controlPage.waitForTimeout(150);
          const maxDuration = await controlPage.evaluate(() => {
            const events =
              (
                window as unknown as {
                  __controlEvents: Array<{ duration: number; id: number }>;
                }
              ).__controlEvents ?? [];
            const byId = new Map<number, number>();
            for (const event of events) {
              byId.set(
                event.id,
                Math.max(byId.get(event.id) ?? 0, event.duration),
              );
            }
            return Math.max(0, ...byId.values());
          });
          controlDurations.push(maxDuration);
        }
        controlDurations.sort((a, b) => a - b);
        const controlInteractionMs =
          controlDurations[Math.floor(controlDurations.length / 2)] ?? 0;
        const cpuCount = Math.max(1, os.cpus().length);
        const loadAverage1m = Number((os.loadavg()[0] ?? 0).toFixed(2));
        const loadPerCore = Number((loadAverage1m / cpuCount).toFixed(2));
        const softwareRenderer = /swiftshader|llvmpipe|software/i.test(renderer);
        const environmentHealthy =
          !softwareRenderer &&
          renderer !== "no-webgl2" &&
          baseline.p50 <= 18.5 &&
          baseline.p95 <= 21 &&
          controlInteractionMs <= 56 &&
          loadPerCore <= 0.75;
        const targets = {
          lcp: (data.lcp?.startTime ?? Infinity) <= 2000,
          cls: data.cls <= 0.05,
          inp: inpMs <= 150,
          frameP95: frames.p95 <= 33,
        };
        return {
          renderer,
          backend: data.backend,
          dpr: Number.isFinite(data.dpr) ? data.dpr : null,
          gotoMs,
          lcp: data.lcp,
          lcpElement: data.lcpElement,
          cls: data.cls,
          inpMs,
          interactions,
          frames,
          baseline,
          controlInteractionMs,
          loadAverage1m,
          loadPerCore,
          cpuCount,
          softwareRenderer,
          environmentHealthy,
          targets,
          targetsMet: Object.values(targets).every(Boolean),
        };
      } finally {
        await controlContext.close();
      }
    } finally {
      await context.close();
    }
  };

  const attempts: PerfAttempt[] = [];
  let healthyResult: PerfAttempt | null = null;
  let unhealthyResult: PerfAttempt | null = null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const result = await measureOnce();
    attempts.push(result);
    if (result.environmentHealthy) {
      // Keep the latest healthy run; a later unhealthy retry must never
      // replace a healthy result or suppress its budget assertions.
      healthyResult = result;
      if (result.targetsMet) break;
    } else {
      unhealthyResult = result;
      // An unhealthy host cannot certify budgets; record it once instead of
      // spending another full trace on the same contention.
      break;
    }
  }
  const chosen = healthyResult ?? unhealthyResult ?? attempts[0];
  if (!chosen) throw new Error("Web-vitals measurement did not run");

  fs.mkdirSync(".artifacts/verification", { recursive: true });
  fs.writeFileSync(
    ".artifacts/verification/web-vitals.json",
    JSON.stringify(
      {
        measuredAt: new Date().toISOString(),
        method:
          "Production build served with gzip; Playwright Chromium; CDP Emulation.setCPUThrottlingRate(4); 390x844 viewport, DPR 1; cold context; LCP/CLS via PerformanceObserver; INP approximation via Event Timing interactionId max duration; rAF intervals during 3s programmatic scroll across experience band.",
        versions: {
          next: pkg.dependencies.next,
          react: pkg.dependencies.react,
          three: pkg.dependencies.three,
          gsap: pkg.dependencies.gsap,
          lenis: pkg.dependencies.lenis,
        },
        budgets: { lcpMs: 2000, inpMs: 150, cls: 0.05, frameP95Ms: 33 },
        environmentGate: {
          requiresHardwareRenderer: true,
          rAFBaselineP50MaxMs: 18.5,
          rAFBaselineP95MaxMs: 21,
          controlClickMedianMaxMs: 56,
          loadAverage1mPerCpuMax: 0.75,
        },
        selected: chosen,
        attempts,
        note: chosen.softwareRenderer
          ? "Renderer is software WebGL (SwiftShader/llvmpipe); GPU fill cost is CPU-emulated and not representative of device GPU. Frame/INP budgets are recorded but environment-limited."
          : chosen.environmentHealthy
            ? "Hardware-path renderer with responsive rAF and blank-page click control baselines."
            : "Host contention distorted the blank-page rAF/click control baselines or 1-minute load per CPU exceeded 0.75; metrics recorded but environment-limited.",
      },
      null,
      2,
    ),
  );

  expect(["webgl2", "webgpu"]).toContain(chosen.backend);
  expect(chosen.dpr).not.toBeNull();
  expect(chosen.dpr ?? 0).toBeGreaterThanOrEqual(1);
  expect(chosen.dpr ?? 0).toBeLessThanOrEqual(1.5);
  // The measured mobile LCP candidate is the SSR hero lead paragraph inside
  // .hero-copy (the larger text block), not the h1. Require that exact SSR
  // text in its final state, never a canvas/image/poster.
  expect(chosen.lcpElement).not.toBeNull();
  const lcpElement = chosen.lcpElement;
  const classNameTokens = (lcpElement?.className ?? "").split(/\s+/);
  const isSsrHeroLead =
    Boolean(lcpElement?.inHeroCopy) &&
    lcpElement?.tag === "P" &&
    classNameTokens.includes("hero-lead") &&
    (lcpElement?.text ?? "").length > 0;
  const isFinalState =
    lcpElement?.visibility === "visible" &&
    lcpElement?.opacity === "1" &&
    lcpElement?.transform === "none" &&
    lcpElement?.clipPath === "none";
  expect(isSsrHeroLead).toBe(true);
  expect(isFinalState).toBe(true);
  expect(chosen.interactions.length).toBeGreaterThan(0);
  expect(chosen.frames.count).toBeGreaterThan(0);

  if (chosen.environmentHealthy) {
    expect(chosen.frames.count).toBeGreaterThan(30);
    expect(
      chosen.targets,
      `4x CPU mobile budgets missed: ${JSON.stringify({
        lcp: chosen.lcp,
        inpMs: chosen.inpMs,
        frames: chosen.frames,
        baseline: chosen.baseline,
        controlInteractionMs: chosen.controlInteractionMs,
        loadAverage1m: chosen.loadAverage1m,
        loadPerCore: chosen.loadPerCore,
        cpuCount: chosen.cpuCount,
      })}`,
    ).toEqual({ lcp: true, cls: true, inp: true, frameP95: true });
  }
});
