import { expect, test } from "@playwright/test";

import { experienceSceneSpec } from "../src/data/experience";
import {
  forceFastNetwork,
  markWelcomeSeen,
  measureLazyTierTransfer,
  readResourceSizes,
  type LazyTierBreakdown,
} from "./helpers";

test.beforeEach(async ({ page }) => {
  await markWelcomeSeen(page);
});

/**
 * Real GPU-path behaviour. These tests run in a dedicated Playwright project
 * (see playwright.config.ts) so their browser instance is fresh: the
 * headless SwiftShader graphics process degrades after hundreds of page
 * loads in a single browser, which would make context creation depend on
 * suite history instead of on the code under test.
 */

const BASE_URL = "http://127.0.0.1:4173";

/**
 * Removes the WebGPU API (so the tier chain starts at WebGL 2) and counts
 * WebGL draw calls, which proves frames actually render, pause, and stop.
 */
async function instrumentGraphics(
  page: import("@playwright/test").Page,
): Promise<void> {
  await forceFastNetwork(page);
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "gpu", {
      configurable: true,
      get: () => undefined,
    });
    const counters = { draws: 0 };
    (window as unknown as { __spatialCounters: typeof counters }).__spatialCounters =
      counters;
    const originalGetContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      type: string,
      ...args: unknown[]
    ) {
      const context = originalGetContext.call(
        this,
        type,
        ...(args as []),
      ) as (Record<string, unknown> & { __spatialPatched?: boolean }) | null;
      if (
        (type === "webgl2" || type === "webgl") &&
        context &&
        !context.__spatialPatched
      ) {
        context.__spatialPatched = true;
        for (const method of [
          "drawElements",
          "drawArrays",
          "drawElementsInstanced",
          "drawArraysInstanced",
        ]) {
          const original = context[method];
          if (typeof original !== "function") continue;
          const draw = original as (...drawArgs: unknown[]) => unknown;
          context[method] = (...drawArgs: unknown[]) => {
            counters.draws += 1;
            return draw.apply(context, drawArgs);
          };
        }
      }
      return context;
    } as unknown as typeof HTMLCanvasElement.prototype.getContext;
  });
}

async function drawCount(page: import("@playwright/test").Page): Promise<number> {
  return page.evaluate(
    () =>
      (window as unknown as { __spatialCounters: { draws: number } })
        .__spatialCounters.draws,
  );
}

async function waitForSpatialStage(
  page: import("@playwright/test").Page,
  consoleMessages: readonly string[] = [],
): Promise<void> {
  const stage = page.locator(".spatial-stage");
  const outcome = await stage
    .waitFor({ state: "visible", timeout: 20_000 })
    .then(() => "stage" as const)
    .catch(async () => {
      const fallbackVisible = await page
        .locator(".experience-poster")
        .isVisible()
        .catch(() => false);
      return fallbackVisible ? ("fallback" as const) : ("none" as const);
    });
  if (outcome !== "stage") {
    const environment = await page.evaluate(() => {
      const probe = document.createElement("canvas");
      const context = probe.getContext("webgl2");
      const webgl2 = Boolean(context);
      context?.getExtension("WEBGL_lose_context")?.loseContext();
      return {
        gpuType: typeof (navigator as unknown as { gpu?: unknown }).gpu,
        webgl2,
        reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)")
          .matches,
        dpr: window.devicePixelRatio,
      };
    });
    throw new Error(
      `the WebGL 2 tier should mount its stage; outcome=${outcome} environment=${JSON.stringify(environment)} console=${JSON.stringify(consoleMessages)}`,
    );
  }
  await stage.scrollIntoViewIfNeeded();
}

test.use({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
});

test("renders with a capped DPR, publishes the verified scene summary, pauses when hidden, and disposes on navigation", async ({
  page,
}) => {
  const pageErrors: string[] = [];
  const requestFailures: string[] = [];
  const consoleMessages: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message.slice(0, 300)));
  page.on("console", (message) =>
    consoleMessages.push(`${message.type()}: ${message.text().slice(0, 200)}`),
  );
  page.on("requestfailed", (request) =>
    requestFailures.push(`${request.url()} ${request.failure()?.errorText ?? ""}`),
  );

  await instrumentGraphics(page);
  await page.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });

  await waitForSpatialStage(page, consoleMessages);
  expect(
    { pageErrors, requestFailures },
    "no runtime errors before the scene mounts",
  ).toEqual({ pageErrors: [], requestFailures: [] });

  const stage = page.locator(".spatial-stage");
  const scene = page.locator(".spatial-scene");
  const canvas = page.locator(".spatial-scene canvas");
  await expect(canvas).toBeVisible({ timeout: 20_000 });
  await expect(stage).toHaveAttribute("data-scene-tier", "webgl2");
  await expect(stage).toHaveAttribute("data-scene-ready", "true");
  await expect(canvas).toHaveAttribute("data-scene-state", "ready");
  await expect(scene).toHaveAttribute("data-scene-state", "ready");
  await expect(scene).toHaveAttribute("data-scene-backend", "webgl2");
  await expect(scene).toHaveAttribute("data-scene-instancing", "instanced");
  // Mobile quality tier disables bloom before any frame-time risk.
  await expect(scene).toHaveAttribute("data-scene-bloom", "off");

  // The scene publishes the exact semantic summary produced by the pure
  // builder from verified portfolio data.
  await expect(scene).toHaveAttribute(
    "data-scene-repositories",
    String(experienceSceneSpec.summary.repositories),
  );
  await expect(scene).toHaveAttribute(
    "data-scene-originals",
    String(experienceSceneSpec.summary.originals),
  );
  await expect(scene).toHaveAttribute(
    "data-scene-forks",
    String(experienceSceneSpec.summary.forks),
  );
  await expect(scene).toHaveAttribute(
    "data-scene-case-studies",
    String(experienceSceneSpec.summary.caseStudies),
  );
  await expect(scene).toHaveAttribute(
    "data-scene-categories",
    String(experienceSceneSpec.summary.categories),
  );
  await expect(scene).toHaveAttribute(
    "data-scene-case-study-states",
    experienceSceneSpec.summary.caseStudyStates,
  );
  await expect(scene).toHaveAttribute(
    "data-scene-d2i-treatment",
    "discovery-unlit",
  );

  // The SSR poster stays outside the client island and cross-fades once the
  // canvas is ready.
  await expect.poll(async () =>
    page
      .locator(".experience-poster")
      .evaluate((element) => Number.parseFloat(getComputedStyle(element).opacity)),
  ).toBeLessThan(1);

  // deviceScaleFactor is 2 and the viewport is mobile: cap must be 1.5.
  const ratio = await page.evaluate(() => {
    const element = document.querySelector<HTMLCanvasElement>(
      ".spatial-scene canvas",
    );
    return element ? element.width / element.clientWidth : null;
  });
  expect(ratio).not.toBeNull();
  expect(ratio ?? 0).toBeGreaterThanOrEqual(1);
  expect(ratio ?? 0).toBeLessThanOrEqual(1.5);

  const drawsBefore = await drawCount(page);
  await page.waitForTimeout(500);
  const drawsVisible = await drawCount(page);
  expect(drawsVisible).toBeGreaterThan(drawsBefore);

  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => "hidden",
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.waitForTimeout(120);
  const drawsHiddenStart = await drawCount(page);
  await page.waitForTimeout(500);
  expect(await drawCount(page)).toBe(drawsHiddenStart);

  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => "visible",
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.waitForTimeout(300);
  expect(await drawCount(page)).toBeGreaterThan(drawsHiddenStart);

  // The WCAG 2.2.2 pause control suspends the scene rAF loop and resumes it.
  const pauseButton = page.getByRole("button", {
    name: "Pause visual effects",
  });
  await expect(pauseButton).toBeVisible();
  await pauseButton.click();
  await expect(
    page.getByRole("button", { name: "Resume visual effects" }),
  ).toBeVisible();
  await page.waitForTimeout(150);
  const drawsPausedStart = await drawCount(page);
  await page.waitForTimeout(500);
  expect(await drawCount(page)).toBe(drawsPausedStart);
  await page.getByRole("button", { name: "Resume visual effects" }).click();
  await expect(pauseButton).toBeVisible();
  await page.waitForTimeout(300);
  expect(await drawCount(page)).toBeGreaterThan(drawsPausedStart);

  // Chapter 3 (private deployments, outside the band) suspends to the
  // poster only: no rAF draws, canvas hidden, poster restored to full opacity.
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

  await page.evaluate(() => {
    (window as unknown as { __spatialCanvas: Element | null }).__spatialCanvas =
      document.querySelector(".spatial-scene canvas");
  });
  await page.locator('header a[href="/work"]').first().click();
  await page.waitForURL("**/work");

  const disposal = await page.evaluate(() => {
    const element = (
      window as unknown as { __spatialCanvas: HTMLCanvasElement | null }
    ).__spatialCanvas;
    return {
      state: element?.dataset.sceneState ?? null,
      connected: element?.isConnected ?? null,
    };
  });
  expect(disposal.state).toBe("disposed");
  expect(disposal.connected).toBe(false);
  await expect(page.locator("canvas")).toHaveCount(0);
  await expect(page.locator(".experience-band")).toHaveCount(0);

  const drawsAfterNavigation = await drawCount(page);
  await page.waitForTimeout(400);
  expect(await drawCount(page)).toBe(drawsAfterNavigation);

  // Repeated mount/unmount leaves exactly one canvas and rendering resumes.
  await page.locator('header a[href="/"]').first().click();
  await page.waitForURL(`${BASE_URL}/`);
  await expect(page.locator(".spatial-scene canvas")).toBeVisible({
    timeout: 30_000,
  });
  await expect(page.locator(".spatial-scene")).toHaveAttribute(
    "data-scene-state",
    "ready",
  );
  // Phase 6 home also hosts the point-cloud portrait hero; exactly one
  // canvas belongs to the spatial scene.
  await expect(page.locator(".spatial-scene canvas")).toHaveCount(1);
  await expect
    .poll(() => drawCount(page))
    .toBeGreaterThan(drawsAfterNavigation);

  expect(
    { pageErrors, requestFailures },
    "no runtime errors during the lifecycle",
  ).toEqual({ pageErrors: [], requestFailures: [] });
});

test("a reduced-motion change disposes the running scene to the poster", async ({
  page,
}) => {
  await instrumentGraphics(page);
  await page.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
  await waitForSpatialStage(page);
  await expect(page.locator(".spatial-scene canvas")).toBeVisible({
    timeout: 20_000,
  });

  await expect
    .poll(() =>
      page.evaluate(() =>
        document.documentElement.classList.contains("lenis"),
      ),
    )
    .toBe(true);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(".spatial-scene canvas")).toHaveCount(0);
  await expect(page.locator(".spatial-stage")).toHaveCount(0);
  await expect(page.locator(".experience-poster")).toBeVisible();
  await expect(page.locator(".motion-pause")).toHaveCount(0);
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

  const draws = await drawCount(page);
  await page.waitForTimeout(400);
  expect(await drawCount(page)).toBe(draws);
});

test.describe("desktop bloom tier", () => {
  test.use({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });

  test("a forced bloom construction failure retries once without bloom and keeps rendering", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    const consoleMessages: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(error.message.slice(0, 300)));
    page.on("console", (message) =>
      consoleMessages.push(`${message.type()}: ${message.text().slice(0, 200)}`),
    );

    await instrumentGraphics(page);
    await page.addInitScript(() => {
      (
        window as unknown as { __hiramForceBloomFailure?: string }
      ).__hiramForceBloomFailure = "construct";
    });
    await page.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });

    await waitForSpatialStage(page, consoleMessages);
    const scene = page.locator(".spatial-scene");
    const canvas = page.locator(".spatial-scene canvas");
    await expect(canvas).toBeVisible({ timeout: 20_000 });
    await expect(canvas).toHaveAttribute("data-scene-state", "ready");
    await expect(scene).toHaveAttribute("data-scene-state", "ready");
    await expect(scene).toHaveAttribute("data-scene-backend", "webgl2");
    await expect(scene).toHaveAttribute("data-scene-bloom", "off");
    await expect(scene).toHaveAttribute("data-scene-retried-bloom", "true");

    const drawsBefore = await drawCount(page);
    await page.waitForTimeout(500);
    expect(await drawCount(page)).toBeGreaterThan(drawsBefore);

    // Desktop deviceScaleFactor is 1: DPR stays within [1.0, 2.0].
    const ratio = await page.evaluate(() => {
      const element = document.querySelector<HTMLCanvasElement>(
        ".spatial-scene canvas",
      );
      return element ? element.width / element.clientWidth : null;
    });
    expect(ratio ?? 0).toBeGreaterThanOrEqual(1);
    expect(ratio ?? 0).toBeLessThanOrEqual(2);

    expect(pageErrors).toEqual([]);
  });
});

const MOBILE_LAZY_3D_BUDGET_BYTES = 800 * 1024;
const DESKTOP_LAZY_3D_BUDGET_BYTES = 2.5 * 1024 * 1024;

async function measureLazyTier(
  page: import("@playwright/test").Page,
  request: import("@playwright/test").APIRequestContext,
): Promise<LazyTierBreakdown> {
  const requestUrls: string[] = [];
  page.on("request", (req) => requestUrls.push(req.url()));

  await forceFastNetwork(page);
  await page.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
  await page.locator(".spatial-stage").scrollIntoViewIfNeeded();
  await expect(page.locator(".spatial-scene canvas")).toBeVisible({
    timeout: 20_000,
  });
  await expect(
    page.locator(".spatial-scene canvas"),
  ).toHaveAttribute("data-scene-state", "ready");

  const resources = await readResourceSizes(page);
  return measureLazyTierTransfer(
    request,
    requestUrls,
    resources.resources,
  );
}

function expectLazyTierComplete(breakdown: LazyTierBreakdown): void {
  expect(
    breakdown.threeBytes,
    `Three.js/TSL transfer missing from lazy tier: ${JSON.stringify(breakdown)}`,
  ).toBeGreaterThan(0);
  expect(
    breakdown.motionBytes,
    `GSAP/Lenis transfer missing from lazy tier: ${JSON.stringify(breakdown)}`,
  ).toBeGreaterThan(0);
  expect(
    breakdown.lazyAppBytes,
    `manifest-declared lazy app chunk missing: ${JSON.stringify(breakdown)}`,
  ).toBeGreaterThan(0);
}

test("mobile lazy 3D tier stays within 800 KB gzipped", async ({
  page,
  request,
}) => {
  const breakdown = await measureLazyTier(page, request);
  expectLazyTierComplete(breakdown);
  expect(
    breakdown.totalBytes,
    `mobile lazy 3D tier is ${breakdown.totalBytes} bytes: ${JSON.stringify(breakdown)}`,
  ).toBeLessThanOrEqual(MOBILE_LAZY_3D_BUDGET_BYTES);
});

test("desktop lazy 3D tier stays within 2.5 MB gzipped", async ({
  browser,
  request,
}) => {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });
  await markWelcomeSeen(context);
  const page = await context.newPage();
  try {
    const breakdown = await measureLazyTier(page, request);
    expectLazyTierComplete(breakdown);
    expect(
      breakdown.totalBytes,
      `desktop lazy 3D tier is ${breakdown.totalBytes} bytes: ${JSON.stringify(breakdown)}`,
    ).toBeLessThanOrEqual(DESKTOP_LAZY_3D_BUDGET_BYTES);
  } finally {
    await context.close();
  }
});
