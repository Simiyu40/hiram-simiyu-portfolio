import fs from "node:fs";

import { expect, test } from "@playwright/test";

import type { BrowserContext, Page } from "@playwright/test";

import {
  BASE_URL,
  forceFastNetwork,
  isAtriumPointAsset,
  isDeferredArtRequest,
  isLazyArtRequest,
  lazyTierUrls,
  markWelcomeSeen,
  scriptContents,
} from "./helpers";

const MOBILE_LAZY_3D_BUDGET_BYTES = 1200 * 1024; // Phase 5 amendment for /welcome only
const DEFERRED_BANNER_BUDGET_BYTES = 170 * 1024;

function trackRequests(page: Page): string[] {
  const urls: string[] = [];
  page.on("request", (request) => urls.push(request.url()));
  return urls;
}

async function assertNoLazyLibraries(
  request: import("@playwright/test").APIRequestContext,
  urls: readonly string[],
): Promise<void> {
  const scripts = await scriptContents(request, urls);
  for (const text of scripts.values()) {
    expect(text).not.toContain("WebGPURenderer");
    expect(text).not.toMatch(/ScrollTrigger|lagSmoothing|gsap\.ticker/);
    expect(text).not.toMatch(/virtual-scroll|lenis-smooth|lenis-stopped/);
  }
}

async function waitForPortraitReady(page: Page): Promise<void> {
  await expect(page.locator(".spatial-portrait")).toHaveAttribute(
    "data-portrait-ready",
    "true",
    { timeout: 30_000 },
  );
  await expect(page.locator(".spatial-portrait-scene")).toHaveAttribute(
    "data-portrait-state",
    "ready",
  );
}

test("welcome renders verified SSR identity, skills, language evidence, and poster without JavaScript", async ({
  browser,
  request,
}) => {
  const response = await request.get(`${BASE_URL}/welcome`);
  expect(response.status()).toBe(200);
  const html = await response.text();
  expect(html).toContain("Hiram Simiyu");
  expect(html).toContain("Blockchain &amp; Smart Contract Developer");
  expect(html).toContain("Enter portfolio");
  expect(html).toContain("TypeScript");
  expect(html).toContain("Rust");
  expect(html).toContain("Verified");

  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 },
    colorScheme: "dark",
  });
  const page = await context.newPage();
  try {
    await page.goto(`${BASE_URL}/welcome`, { waitUntil: "load" });
    await expect(page.locator("h1")).toHaveText("Hiram Simiyu");
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator(".atrium-portrait-art")).toBeVisible();
    const posterBackground = await page
      .locator(".atrium-portrait-art")
      .evaluate((element) => getComputedStyle(element).backgroundImage);
    expect(posterBackground).toContain("/atrium/portrait-poster.webp");
    await expect(page.locator("canvas")).toHaveCount(0);
    const cta = page.getByRole("link", { name: "Enter portfolio" }).first();
    await expect(cta).toBeVisible();
    expect(await cta.getAttribute("href")).toBe("/");
    await expect(
      page.getByText("Strongest languages by verified share"),
    ).toBeVisible();
  } finally {
    await context.close();
  }
});

test("first visit to / redirects to /welcome once per session; Enter portfolio reaches home", async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    colorScheme: "dark",
  });
  const page = await context.newPage();
  try {
    await forceFastNetwork(page);
    await page.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
    await page.waitForURL("**/welcome", { timeout: 15_000 });
    expect(new URL(page.url()).pathname).toBe("/welcome");
    await expect(page.locator("h1")).toContainText("Hiram Simiyu");

    await page.getByRole("link", { name: "Enter portfolio" }).first().click();
    await page.waitForURL(`${BASE_URL}/`, { timeout: 15_000 });
    await expect(page.locator("h1")).toContainText("Hiram Simiyu");
    expect(new URL(page.url()).pathname).toBe("/");

    // The session flag keeps later home visits from redirecting again.
    await page.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(400);
    expect(new URL(page.url()).pathname).toBe("/");
  } finally {
    await context.close();
  }
});

test("client-side arrival at /welcome marks the session so reloading / never redirects", async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    colorScheme: "dark",
  });
  const page = await context.newPage();
  try {
    await forceFastNetwork(page);
    await page.goto(`${BASE_URL}/work`, { waitUntil: "networkidle" });
    await page
      .locator("header")
      .getByRole("link", { name: "Welcome", exact: true })
      .click();
    await page.waitForURL("**/welcome", { timeout: 15_000 });
    await expect(page.locator("h1")).toContainText("Hiram Simiyu");
    await expect
      .poll(
        () =>
          page.evaluate(() => window.sessionStorage.getItem("hiram-atrium-seen")),
        { timeout: 5_000 },
      )
      .toBe("1");

    await page.getByRole("link", { name: "Enter portfolio" }).first().click();
    await page.waitForURL(`${BASE_URL}/`, { timeout: 15_000 });
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForTimeout(400);
    expect(new URL(page.url()).pathname).toBe("/");
  } finally {
    await context.close();
  }
});

test("no-JS visitors stay on / and never redirect", async ({ browser }) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 },
  });
  const page = await context.newPage();
  try {
    await page.goto(`${BASE_URL}/`, { waitUntil: "load" });
    expect(new URL(page.url()).pathname).toBe("/");
    await expect(page.locator("h1")).toContainText("Hiram Simiyu");
    await expect(page.locator(".hero")).toBeVisible();
  } finally {
    await context.close();
  }
});

test("welcome portrait renders lazily, caps mobile DPR, exposes pause, and tears down live for reduced motion", async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    colorScheme: "dark",
  });
  await markWelcomeSeen(context);
  const page = await context.newPage();
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  try {
    await forceFastNetwork(page);
    await page.goto(`${BASE_URL}/welcome`, { waitUntil: "networkidle" });
    await waitForPortraitReady(page);
    const scene = page.locator(".spatial-portrait-scene");
    const backend = await scene.getAttribute("data-portrait-backend");
    expect(["webgl2", "webgpu"]).toContain(backend);
    expect(await scene.getAttribute("data-portrait-model")).toBe("depth-relief");
    const dpr = Number(await scene.getAttribute("data-portrait-dpr"));
    expect(dpr).toBeGreaterThanOrEqual(1);
    expect(dpr).toBeLessThanOrEqual(1.5);
    await expect(page.locator(".atrium-hero")).toHaveAttribute(
      "data-portrait-active",
      "true",
    );
    await expect(page.locator(".spatial-portrait canvas")).toHaveCount(1);

    // The WCAG 2.2.2 pause control covers the welcome portrait too.
    const pauseButton = page.getByRole("button", {
      name: "Pause visual effects",
    });
    await expect(pauseButton).toBeVisible();
    await pauseButton.click();
    await expect(
      page.getByRole("button", { name: "Resume visual effects" }),
    ).toBeVisible();
    await expect(scene).toHaveAttribute("data-portrait-paused", "true");
    await page.getByRole("button", { name: "Resume visual effects" }).click();
    await expect(pauseButton).toBeVisible();
    await expect(scene).not.toHaveAttribute("data-portrait-paused", "true");

    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(page.locator(".spatial-portrait canvas")).toHaveCount(0);
    await expect(page.locator(".spatial-portrait")).toHaveCount(0);
    await expect(page.locator(".atrium-hero")).not.toHaveAttribute(
      "data-portrait-active",
      "true",
    );
    await expect
      .poll(() =>
        page
          .locator(".atrium-portrait-art")
          .evaluate((element) => getComputedStyle(element).opacity),
      )
      .toBe("1");
    await expect(page.locator(".motion-pause")).toHaveCount(0);
    expect(pageErrors).toEqual([]);
  } finally {
    await context.close();
  }
});

test("welcome portrait caps desktop DPR and clamps to the mobile cap after resize", async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 2,
    colorScheme: "dark",
  });
  await markWelcomeSeen(context);
  const page = await context.newPage();
  try {
    await forceFastNetwork(page);
    await page.goto(`${BASE_URL}/welcome`, { waitUntil: "networkidle" });
    await waitForPortraitReady(page);
    const scene = page.locator(".spatial-portrait-scene");
    const desktopDpr = Number(await scene.getAttribute("data-portrait-dpr"));
    expect(desktopDpr).toBeGreaterThan(1.5);
    expect(desktopDpr).toBeLessThanOrEqual(2);

    await page.setViewportSize({ width: 390, height: 844 });
    await expect
      .poll(async () => Number(await scene.getAttribute("data-portrait-dpr")), {
        timeout: 10_000,
      })
      .toBeLessThanOrEqual(1.5);
    expect(Number(await scene.getAttribute("data-portrait-dpr"))).toBeGreaterThanOrEqual(1);
  } finally {
    await context.close();
  }
});

test("welcome portrait pauses off-screen and while hidden, and disposes on navigation", async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    colorScheme: "dark",
  });
  await markWelcomeSeen(context);
  const page = await context.newPage();
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  try {
    await forceFastNetwork(page);
    await page.goto(`${BASE_URL}/welcome`, { waitUntil: "networkidle" });
    await waitForPortraitReady(page);
    const scene = page.locator(".spatial-portrait-scene");

    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expect(scene).toHaveAttribute("data-portrait-suspended", "true");
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(scene).not.toHaveAttribute("data-portrait-suspended", "true");

    await page.evaluate(() => {
      Object.defineProperty(document, "visibilityState", {
        configurable: true,
        get: () => "hidden",
      });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await expect(scene).toHaveAttribute("data-portrait-suspended", "true");
    await page.evaluate(() => {
      Object.defineProperty(document, "visibilityState", {
        configurable: true,
        get: () => "visible",
      });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await expect(scene).not.toHaveAttribute("data-portrait-suspended", "true");

    await page
      .locator("main")
      .getByRole("link", { name: "View selected work" })
      .first()
      .click();
    await page.waitForURL("**/work", { timeout: 15_000 });
    await expect(page.locator(".spatial-portrait")).toHaveCount(0);
    await expect(page.locator(".spatial-portrait canvas")).toHaveCount(0);
    await expect(page.locator(".motion-pause")).toHaveCount(0);
    await expect(page.locator(".atrium-hero")).toHaveCount(0);
    expect(pageErrors).toEqual([]);
  } finally {
    await context.close();
  }
});

test("post-ready portrait context loss restores the poster and clears active state", async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    colorScheme: "dark",
  });
  await markWelcomeSeen(context);
  const page = await context.newPage();
  try {
    await forceFastNetwork(page);
    await page.goto(`${BASE_URL}/welcome`, { waitUntil: "networkidle" });
    await waitForPortraitReady(page);
    const hero = page.locator(".atrium-hero");
    await expect(hero).toHaveAttribute("data-portrait-active", "true");

    await page.locator(".spatial-portrait canvas").evaluate((canvas) => {
      canvas.dispatchEvent(new Event("webglcontextlost", { cancelable: true }));
    });

    await expect(page.locator(".spatial-portrait")).toHaveCount(0);
    await expect(hero).not.toHaveAttribute("data-portrait-active", "true");
    await expect
      .poll(() =>
        page
          .locator(".atrium-portrait-art")
          .evaluate((element) => getComputedStyle(element).opacity),
      )
      .toBe("1");
    await expect(page.locator(".motion-pause")).toHaveCount(0);
  } finally {
    await context.close();
  }
});

test("missing portrait art falls back to the poster without poisoning the home GPU scene", async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    colorScheme: "dark",
  });
  await markWelcomeSeen(context);
  const page = await context.newPage();
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  try {
    await page.route("**/atrium/portrait.webp", (route) =>
      route.fulfill({ status: 404, body: "" }),
    );
    await forceFastNetwork(page);
    await page.goto(`${BASE_URL}/welcome`, { waitUntil: "networkidle" });
    await expect(page.locator(".spatial-portrait")).toHaveCount(0, {
      timeout: 15_000,
    });
    await expect(page.locator(".atrium-hero")).not.toHaveAttribute(
      "data-portrait-active",
      "true",
    );
    await expect(page.locator(".atrium-portrait-art")).toBeVisible();
    await expect(page.locator(".motion-pause")).toHaveCount(0);

    // Client-side navigation keeps module state: the home scene must still
    // initialize with its GPU tier instead of inheriting a renderer failure.
    await page.getByRole("link", { name: "Enter portfolio" }).first().click();
    await page.waitForURL(`${BASE_URL}/`, { timeout: 15_000 });
    await expect(page.locator(".spatial-scene")).toHaveAttribute(
      "data-scene-state",
      "ready",
      { timeout: 30_000 },
    );
    expect(pageErrors).toEqual([]);
  } finally {
    await context.close();
  }
});

test.describe("reduced motion welcome", () => {
  test.use({ reducedMotion: "reduce" });

  test("welcome serves poster-only with no Three.js, GSAP, or Lenis bytes", async ({
    page,
    request,
  }) => {
    await markWelcomeSeen(page);
    const urls = trackRequests(page);
    await page.goto(`${BASE_URL}/welcome`, { waitUntil: "networkidle" });
    await expect(page.locator(".atrium-portrait-art")).toBeVisible();
    await expect(page.locator(".spatial-portrait")).toHaveCount(0);
    await expect(page.locator("canvas")).toHaveCount(0);
    await assertNoLazyLibraries(request, urls);
    expect((await lazyTierUrls(request, urls)).size).toBe(0);
    expect(urls.some(isLazyArtRequest)).toBe(false);
  });
});

test("welcome lazy tier stays within the amended 1.2 MB mobile budget", async ({
  browser,
  request,
}) => {
  test.setTimeout(120_000);
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    colorScheme: "dark",
  });
  await markWelcomeSeen(context);
  const page = await context.newPage();
  try {
    await forceFastNetwork(page);
    const urls = trackRequests(page);
    await page.goto(`${BASE_URL}/welcome`, { waitUntil: "networkidle" });
    await waitForPortraitReady(page);
    const resources = await page.evaluate(() =>
      performance
        .getEntriesByType("resource")
        .map((entry) => ({
          url: entry.name,
          transferSize: (entry as PerformanceResourceTiming).transferSize,
        })),
    );
    const lazyUrls = await lazyTierUrls(request, urls);
    expect(lazyUrls.size).toBeGreaterThan(0);
    const lazyResources = resources.filter(
      (resource) =>
        lazyUrls.has(resource.url) ||
        isLazyArtRequest(resource.url) ||
        isAtriumPointAsset(resource.url),
    );
    expect(
      urls.some((url) => isAtriumPointAsset(url)),
      "the point binary must be part of the /welcome lazy tier",
    ).toBe(true);
    expect(
      lazyResources.some((resource) => isLazyArtRequest(resource.url)),
      "the full portrait art must load as part of the lazy tier",
    ).toBe(true);
    const total = lazyResources.reduce(
      (sum, resource) => sum + resource.transferSize,
      0,
    );
    expect(total).toBeGreaterThan(0);
    expect(total).toBeLessThanOrEqual(MOBILE_LAZY_3D_BUDGET_BYTES);
  } finally {
    await context.close();
  }
});

test("non-home routes defer the CSS-only profile backdrop art and load zero lazy-tier bytes", async ({
  browser,
  request,
}) => {
  for (const route of ["/work", "/work/afritrade-os", "/work/does-not-exist"]) {
    const context: BrowserContext = await browser.newContext({
      viewport: { width: 1280, height: 900 },
      colorScheme: "dark",
    });
    await markWelcomeSeen(context);
    const page = await context.newPage();
    const urls = trackRequests(page);
    try {
      await page.goto(`${BASE_URL}${route}`, { waitUntil: "networkidle" });
      await expect(page.locator("[data-route-backdrop]")).toHaveAttribute(
        "aria-hidden",
        "true",
      );
      await expect(page.locator(".route-backdrop-mid")).toBeVisible();
      await expect(page.locator(".route-backdrop-far")).toBeVisible();
      expect(await page.locator(".route-backdrop-layer").count()).toBe(2);

      // Critical CSS must not reference the deferred banner art.
      const stylesheetHref = await page
        .locator('link[rel="stylesheet"]')
        .first()
        .getAttribute("href");
      expect(stylesheetHref).toBeTruthy();
      const stylesheet = await (
        await request.get(
          stylesheetHref?.startsWith("http")
            ? stylesheetHref
            : `${BASE_URL}${stylesheetHref ?? ""}`,
        )
      ).text();
      expect(stylesheet).not.toContain("/atrium/banner-");
      expect(stylesheet).not.toContain("/atrium/portrait.webp");

      await expect(page.locator("[data-route-backdrop]")).toHaveAttribute(
        "data-art-loaded",
        "true",
        { timeout: 10_000 },
      );
      const midBackground = await page
        .locator(".route-backdrop-mid")
        .evaluate((element) => getComputedStyle(element).backgroundImage);
      expect(midBackground).toContain("/atrium/banner-");
      await expect
        .poll(
          () =>
            page.evaluate(
              () =>
                performance
                  .getEntriesByType("resource")
                  .filter((entry) => entry.name.includes("/atrium/banner-"))
                  .reduce(
                    (sum, entry) =>
                      sum +
                      (entry as PerformanceResourceTiming).transferSize,
                    0,
                  ),
            ),
          { timeout: 10_000 },
        )
        .toBeGreaterThan(0);
      const backdropAnimations = await page.evaluate(() => ({
        far: getComputedStyle(
          document.querySelector<HTMLElement>(".route-backdrop-far")!,
        ).animationName,
        mid: getComputedStyle(
          document.querySelector<HTMLElement>(".route-backdrop-mid")!,
        ).animationName,
      }));
      expect(backdropAnimations).toEqual({ far: "none", mid: "none" });

      const resources = await page.evaluate(() =>
        performance
          .getEntriesByType("resource")
          .map((entry) => ({
            url: entry.name,
            transferSize: (entry as PerformanceResourceTiming).transferSize,
          })),
      );
      const deferredArtBytes = resources
        .filter((resource) => isDeferredArtRequest(resource.url))
        .reduce((sum, resource) => sum + resource.transferSize, 0);
      expect(deferredArtBytes).toBeGreaterThan(0);
      expect(deferredArtBytes).toBeLessThanOrEqual(
        DEFERRED_BANNER_BUDGET_BYTES,
      );

      expect((await lazyTierUrls(request, urls)).size).toBe(0);
      await assertNoLazyLibraries(request, urls);
      await page.setViewportSize({ width: 320, height: 800 });
      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      );
      expect(overflow, `${route} horizontal overflow at 320px`).toBeLessThanOrEqual(1);
    } finally {
      await context.close();
    }
  }
});

test.describe("reduced motion route backdrop", () => {
  test.use({ reducedMotion: "reduce" });

  test("route backdrop layers stay static under reduced motion", async ({
    page,
  }) => {
    await markWelcomeSeen(page);
    await page.goto(`${BASE_URL}/work`, { waitUntil: "networkidle" });
    const animationNames = await page.evaluate(() => {
      const far = document.querySelector<HTMLElement>(".route-backdrop-far");
      const mid = document.querySelector<HTMLElement>(".route-backdrop-mid");
      return {
        far: far ? getComputedStyle(far).animationName : null,
        mid: mid ? getComputedStyle(mid).animationName : null,
      };
    });
    expect(animationNames).toEqual({ far: "none", mid: "none" });
  });
});

test("portrait island stays inside the spatial module and uses approved Three entry points", () => {
  const runtime = fs.readFileSync(
    "src/components/spatial/portrait-scene-runtime.ts",
    "utf8",
  );
  expect(runtime).toContain('from "three/webgpu"');
  expect(runtime).toContain('from "three/tsl"');
  expect(runtime).not.toMatch(/from\s+["']three["']/);
  expect(runtime).not.toMatch(/\bEffectComposer\b|\bClock\b|\brenderAsync\b/);
  expect(runtime).not.toMatch(/from\s+["'](?:gsap|lenis)/);

  const mount = fs.readFileSync(
    "src/components/welcome-portrait-mount.tsx",
    "utf8",
  );
  expect(mount).toContain("resolveSpatialTier");
  expect(mount).toContain('import("./spatial/WelcomePortrait")');
  expect(mount).toContain("[data-welcome-band]");
  expect(mount).not.toMatch(/from\s+["']three/);
});
