import { expect, test } from "@playwright/test";

import {
  BASE_URL,
  forceFastNetwork,
  isAtriumPointAsset,
  lazyTierUrls,
  markWelcomeSeen,
} from "./helpers";

const HOME_LAZY_BUDGET_BYTES = 800 * 1024;

test("home is a semantic horizontal cinematic track with an Enter Portfolio CTA", async ({
  browser,
}) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 },
  });
  const page = await context.newPage();
  try {
    await page.goto(`${BASE_URL}/`, { waitUntil: "load" });
    expect(new URL(page.url()).pathname).toBe("/");
    await expect(page.locator("h1")).toContainText("Hiram Simiyu");
    await expect(page.locator("[data-home-station]")).toHaveCount(6);
    await expect(page.locator(".home-chapter-nav a")).toHaveCount(6);
    await expect(page.locator("canvas")).toHaveCount(0);
    const cta = page.getByRole("link", { name: "Enter Portfolio" }).first();
    expect(await cta.getAttribute("href")).toBe("/work");
  } finally {
    await context.close();
  }
});

test("home scrolls horizontally through chapters with the point portrait", async ({
  browser,
  request,
}) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    colorScheme: "dark",
  });
  await markWelcomeSeen(context);
  const page = await context.newPage();
  const urls: string[] = [];
  page.on("request", (request) => urls.push(request.url()));
  try {
    await forceFastNetwork(page);
    await page.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
    const metrics = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(metrics.scrollWidth).toBeGreaterThan(metrics.clientWidth * 3);

    await expect(page.locator(".spatial-portrait")).toHaveAttribute(
      "data-portrait-ready",
      "true",
      { timeout: 30_000 },
    );
    await expect(page.locator(".spatial-portrait-scene")).toHaveAttribute(
      "data-atrium-points",
      "40000",
    );
    await expect(page.locator("[data-home-track]")).toHaveAttribute(
      "data-home-progress",
      /.+/,
    );

    await page.mouse.move(195, 420);
    await page.mouse.wheel(0, 2600);
    await expect
      .poll(() => page.evaluate(() => window.scrollX), { timeout: 15_000 })
      .toBeGreaterThan(200);
    const stationAttr = await page
      .locator(".spatial-portrait-scene")
      .getAttribute("data-atrium-station");
    expect(Number(stationAttr)).toBeGreaterThan(0);

    const resources = await page.evaluate(() =>
      performance
        .getEntriesByType("resource")
        .map((entry) => ({
          url: entry.name,
          transferSize: (entry as PerformanceResourceTiming).transferSize,
        })),
    );
    const lazyUrls = await lazyTierUrls(request, urls);
    expect(urls.some(isAtriumPointAsset)).toBe(true);
    const total = resources
      .filter((resource) => lazyUrls.has(resource.url))
      .reduce((sum, resource) => sum + resource.transferSize, 0);
    expect(total).toBeGreaterThan(0);
    expect(total).toBeLessThanOrEqual(HOME_LAZY_BUDGET_BYTES);
  } finally {
    await context.close();
  }
});

test("reduced-motion home keeps semantic chapters without cinematic islands", async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    reducedMotion: "reduce",
    colorScheme: "dark",
  });
  await markWelcomeSeen(context);
  const page = await context.newPage();
  try {
    await page.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
    await expect(page.locator("h1")).toContainText("Hiram Simiyu");
    await expect(page.locator("[data-home-station]")).toHaveCount(6);
    await expect(page.locator(".spatial-portrait")).toHaveCount(0);
    await expect(page.locator("canvas")).toHaveCount(0);
  } finally {
    await context.close();
  }
});
