import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

import { AXE_TAGS, BASE_URL, contrastRatio, markWelcomeSeen, routes } from "./helpers";

test.beforeEach(async ({ page }) => {
  await markWelcomeSeen(page);
});

for (const colorScheme of ["dark", "light"] as const) {
  test.describe(`axe WCAG AA (${colorScheme} system theme)`, () => {
    test.use({ colorScheme });

    test(`all ${routes.length} routes pass axe WCAG 2.0/2.1/2.2 AA in ${colorScheme} theme`, async ({
      page,
    }) => {
      test.setTimeout(420_000);
      const violations: Array<{
        route: string;
        id: string;
        impact: string | null | undefined;
        nodes: number;
        targets: unknown[];
      }> = [];

      for (const route of routes) {
        await page.goto(`${BASE_URL}${route}`, { waitUntil: "networkidle" });
        const result = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
        for (const violation of result.violations) {
          violations.push({
            route,
            id: violation.id,
            impact: violation.impact,
            nodes: violation.nodes.length,
            targets: violation.nodes.slice(0, 3).map((node) => node.target),
          });
        }
      }

      expect(violations).toEqual([]);
    });
  });
}

for (const colorScheme of ["dark", "light"] as const) {
  test.describe(`command palette axe WCAG AA (${colorScheme} system theme)`, () => {
    test.use({ colorScheme });

    test(`open command palette passes axe WCAG 2.0/2.1/2.2 AA in ${colorScheme} theme`, async ({
      page,
    }) => {
      await page.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
      await page
        .getByRole("button", { name: "Open command palette" })
        .click();
      await expect(
        page.getByRole("dialog", { name: "Command palette" }),
      ).toBeVisible();
      await expect(page.getByRole("option").first()).toBeVisible();
      const result = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
      expect(
        result.violations.map((violation) => ({
          id: violation.id,
          impact: violation.impact,
          targets: violation.nodes.slice(0, 3).map((node) => node.target),
        })),
      ).toEqual([]);
    });
  });
}

test("command palette controls meet 44px minimum in both dimensions", async ({
  page,
}) => {
  await page.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
  await page
    .getByRole("button", { name: "Open command palette" })
    .click();
  await expect(
    page.getByRole("dialog", { name: "Command palette" }),
  ).toBeVisible();
  await expect(page.getByRole("option").first()).toBeVisible();

  const smallTargets = await page.evaluate(() => {
    const dialog = document.querySelector(".command-palette");
    if (!dialog) return [{ element: "missing-dialog", width: 0, height: 0 }];
    const selector = 'button, input, [role="option"]';
    const bad: Array<{ element: string; width: number; height: number }> = [];
    for (const element of Array.from(dialog.querySelectorAll(selector))) {
      const rect = element.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) continue;
      if (rect.width < 44 || rect.height < 44) {
        bad.push({
          element: `${element.tagName.toLowerCase()}.${element.className}`,
          width: Math.round(rect.width),
          height: Math.round(rect.height),
        });
      }
    }
    return bad;
  });

  expect(smallTargets).toEqual([]);
});

test("interactive controls meet 44px minimum in both dimensions on all routes", async ({
  page,
}) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 390, height: 844 });
  const smallTargets: Array<{
    route: string;
    element: string;
    text: string;
    width: number;
    height: number;
  }> = [];

  for (const route of routes) {
    await page.goto(`${BASE_URL}${route}`, { waitUntil: "networkidle" });
    const items = await page.evaluate(() => {
      const selector =
        'a[href], button, input:not([type="hidden"]), select, textarea, summary, [role="button"], [tabindex]:not([tabindex="-1"])';
      const bad: Array<{
        element: string;
        text: string;
        width: number;
        height: number;
      }> = [];

      for (const element of Array.from(document.querySelectorAll(selector))) {
        const style = getComputedStyle(element);
        if (style.display === "none" || style.visibility === "hidden") continue;
        const rect = element.getBoundingClientRect();
        if (rect.width === 0 && rect.height === 0) continue;
        if (rect.width < 44 || rect.height < 44) {
          const className =
            typeof element.className === "string"
              ? element.className
                  .split(/\s+/)
                  .filter(Boolean)
                  .slice(0, 2)
                  .join(".")
              : "";
          bad.push({
            element: className
              ? `${element.tagName.toLowerCase()}.${className}`
              : element.tagName.toLowerCase(),
            text: (element.textContent ?? "")
              .trim()
              .replace(/\s+/g, " ")
              .slice(0, 40),
            width: Math.round(rect.width),
            height: Math.round(rect.height),
          });
        }
      }
      return bad;
    });
    for (const item of items) smallTargets.push({ route, ...item });
  }

  expect(smallTargets).toEqual([]);
});

test("theme token contrast pairs meet WCAG AA in both themes", async ({
  page,
}) => {
  await page.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
  // Phase 4 contrast pass: lock in the raised "maximum contrast" floors
  // documented in docs/design-tokens.md (all above WCAG AA minimums).
  const tokenPairs = [
    { fg: "--color-text", bg: "--color-bg", min: 15, role: "primary text / page" },
    { fg: "--color-text", bg: "--color-surface", min: 15, role: "primary text / surface" },
    { fg: "--color-text", bg: "--color-surface-elevated", min: 15, role: "primary text / elevated" },
    { fg: "--color-text-secondary", bg: "--color-bg", min: 10, role: "secondary text / page" },
    { fg: "--color-text-secondary", bg: "--color-surface", min: 10, role: "secondary text / surface" },
    { fg: "--color-text-muted", bg: "--color-bg", min: 9, role: "muted text / page" },
    { fg: "--color-text-muted", bg: "--color-surface", min: 9, role: "muted text / surface" },
    { fg: "--color-text-muted", bg: "--color-surface-elevated", min: 9, role: "muted text / elevated" },
    { fg: "--color-accent", bg: "--color-bg", min: 8, role: "accent / page" },
    { fg: "--color-accent", bg: "--color-surface", min: 8, role: "accent / surface" },
    { fg: "--color-accent-ink", bg: "--color-accent", min: 9, role: "accent ink / accent" },
    { fg: "--color-action-ink", bg: "--color-action", min: 12, role: "action ink / action" },
    { fg: "--color-border", bg: "--color-bg", min: 6, role: "border / page" },
    { fg: "--color-border", bg: "--color-surface", min: 6, role: "border / surface" },
    { fg: "--color-border", bg: "--color-surface-elevated", min: 6, role: "border / elevated" },
    { fg: "--color-focus", bg: "--color-bg", min: 8, role: "focus / page" },
    { fg: "--color-focus", bg: "--color-surface", min: 8, role: "focus / surface" },
  ] as const;

  const tokenNames = Array.from(
    new Set(tokenPairs.flatMap((pair) => [pair.fg, pair.bg])),
  );
  const failures: string[] = [];

  for (const theme of ["dark", "light"] as const) {
    const tokens = await page.evaluate(
      ({ names, selectedTheme }) => {
        document.documentElement.setAttribute("data-theme", selectedTheme);
        const styles = getComputedStyle(document.documentElement);
        return Object.fromEntries(
          names.map((name) => [name, styles.getPropertyValue(name).trim()]),
        ) as Record<string, string>;
      },
      { names: tokenNames, selectedTheme: theme },
    );

    for (const pair of tokenPairs) {
      const foreground = tokens[pair.fg];
      const background = tokens[pair.bg];
      if (!foreground || !background) {
        failures.push(
          `${theme}: missing token for ${pair.role} (${pair.fg}=${foreground ?? "unset"}, ${pair.bg}=${background ?? "unset"})`,
        );
        continue;
      }
      const ratio = contrastRatio(foreground, background);
      if (ratio < pair.min) {
        failures.push(
          `${theme}: ${pair.role} is ${ratio.toFixed(2)}:1, needs ${pair.min}:1`,
        );
      }
    }
  }

  expect(failures).toEqual([]);
});
