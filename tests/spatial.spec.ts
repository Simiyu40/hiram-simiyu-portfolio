import { expect, test } from "@playwright/test";
import fs from "node:fs";

import { getGpuTierChain, getSpatialTier } from "../src/components/spatial/spatial-eligibility";

/**
 * Turbopack chunk names are hashed, so Three.js chunks are identified by
 * content instead of by path. Each unique script URL is downloaded once.
 */
const scriptContentCache = new Map<string, string>();

async function scriptRequests(
  request: import("@playwright/test").APIRequestContext,
  urls: readonly string[],
): Promise<Array<{ url: string; text: string }>> {
  const scripts = urls.filter((url) => new URL(url).pathname.endsWith(".js"));
  const unique = Array.from(new Set(scripts));
  const result: Array<{ url: string; text: string }> = [];
  for (const url of unique) {
    let text = scriptContentCache.get(url);
    if (text === undefined) {
      const response = await request.get(url);
      text = response.ok() ? await response.text() : "";
      scriptContentCache.set(url, text);
    }
    result.push({ url, text });
  }
  return result;
}

function isSpatialScript(text: string): boolean {
  return text.includes("WebGPURenderer") || text.includes("TorusKnotGeometry");
}

test("spatial tier selection applies the documented decision rule", () => {
  expect(
    getSpatialTier({
      prefersReducedMotion: true,
      connection: {},
      webgpuAvailable: true,
      webgl2Available: true,
    }),
  ).toBe("zero-gpu");
  expect(
    getSpatialTier({
      prefersReducedMotion: false,
      connection: { saveData: true },
      webgpuAvailable: true,
      webgl2Available: true,
    }),
  ).toBe("zero-gpu");
  expect(
    getSpatialTier({
      prefersReducedMotion: false,
      connection: { effectiveType: "2g" },
      webgpuAvailable: true,
      webgl2Available: true,
    }),
  ).toBe("zero-gpu");
  expect(
    getSpatialTier({
      prefersReducedMotion: false,
      connection: {},
      webgpuAvailable: true,
      webgl2Available: true,
    }),
  ).toBe("webgpu");
  expect(
    getSpatialTier({
      prefersReducedMotion: false,
      connection: {},
      webgpuAvailable: false,
      webgl2Available: true,
    }),
  ).toBe("webgl2");
  expect(
    getSpatialTier({
      prefersReducedMotion: false,
      connection: {},
      webgpuAvailable: false,
      webgl2Available: false,
    }),
  ).toBe("zero-gpu");
});

test("GPU tier fall-through chain ends in the zero-GPU experience", () => {
  expect(getGpuTierChain("webgpu")).toEqual(["webgpu", "webgl2"]);
  expect(getGpuTierChain("webgl2")).toEqual(["webgl2"]);
  expect(getGpuTierChain("zero-gpu")).toEqual([]);
});

test("zero-gpu fallback source contains no Three.js imports", () => {
  const text = fs.readFileSync(
    "src/components/spatial/spatial-fallback.tsx",
    "utf8",
  );
  expect(text).not.toMatch(/from\s+["']three/);
  expect(text).not.toMatch(/import\s+["']three/);
});

test("home dynamically imports the spatial hero island after shell hydration", () => {
  const pageText = fs.readFileSync("src/app/page.tsx", "utf8");
  expect(pageText).toContain("SpatialHeroMount");
  const mountText = fs.readFileSync(
    "src/components/spatial/SpatialHeroMount.tsx",
    "utf8",
  );
  expect(mountText).toContain("ssr: false");
  expect(mountText).not.toContain("three");
});

test("shared spatial runtime uses only approved Three.js entry points", () => {
  const text = fs.readFileSync(
    "src/components/spatial/spatial-scene-runtime.ts",
    "utf8",
  );
  expect(text).toContain('from "three/webgpu"');
  expect(text).toContain('from "three/tsl"');
  expect(text).toContain("new RenderPipeline(");
  expect(text).not.toMatch(/from\s+["']three["']/);
  expect(text).not.toMatch(/\bEffectComposer\b|\bClock\b|\brenderAsync\b/);
});

test("WebGL scene forces the WebGL 2 backend while WebGPU does not", () => {
  const webglText = fs.readFileSync(
    "src/components/spatial/WebGLScene.tsx",
    "utf8",
  );
  const webgpuText = fs.readFileSync(
    "src/components/spatial/WebGPUScene.tsx",
    "utf8",
  );
  expect(webglText).toContain("forceWebGL: true");
  expect(webgpuText).not.toContain("forceWebGL: true");
  for (const text of [webglText, webgpuText]) {
    expect(text).not.toMatch(/from\s+["']three["']/);
    expect(text).not.toMatch(/\bEffectComposer\b|\bClock\b|\brenderAsync\b/);
  }
});

test("spatial hero dynamically imports the selected GPU scene", () => {
  const text = fs.readFileSync(
    "src/components/spatial/SpatialHero.tsx",
    "utf8",
  );
  expect(text).toContain('import("./WebGPUScene")');
  expect(text).toContain('import("./WebGLScene")');
});

test("home mounts a spatial tier without page errors", async ({ page }) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });

  // Either the GPU stage mounts, or the zero-GPU composition renders alone.
  await expect
    .poll(
      async () => {
        const stage = await page.locator(".spatial-stage").count();
        const fallback = await page.locator(".spatial-fallback").count();
        return { stage, fallback };
      },
      {
        message: `spatial hero never mounted. pageErrors=${JSON.stringify(pageErrors)}`,
        timeout: 20_000,
      },
    )
    .not.toEqual({ stage: 0, fallback: 0 });

  const stageCount = await page.locator(".spatial-stage").count();
  if (stageCount > 0) {
    const tier = await page
      .locator(".spatial-stage")
      .getAttribute("data-spatial-tier");
    expect(["webgpu", "webgl2"]).toContain(tier);
  }
  expect(pageErrors).toEqual([]);
});

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("zero-GPU tier downloads no Three.js chunk", async ({
    page,
    request,
  }) => {
    const requestUrls: string[] = [];
    page.on("request", (req) => requestUrls.push(req.url()));

    await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
    await expect(page.locator(".spatial-fallback")).toBeVisible();
    await expect(page.locator(".spatial-stage")).toHaveCount(0);
    await expect(page.locator("canvas")).toHaveCount(0);

    const scripts = await scriptRequests(request, requestUrls);
    const spatialScripts = scripts.filter((script) =>
      isSpatialScript(script.text),
    );
    expect(spatialScripts.map((script) => script.url)).toEqual([]);
  });
});

test("leaving the home route disposes the spatial canvas", async ({ page }) => {
  await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });

  const canvas = page.locator(".spatial-scene canvas");
  await canvas
    .waitFor({ state: "visible", timeout: 20_000 })
    .catch(() => undefined);
  if ((await canvas.count()) === 0) {
    // The runtime fell back to the zero-GPU experience; there is no GPU
    // resource to dispose on this browser.
    return;
  }

  await page.locator('header a[href="/work"]').first().click();
  await page.waitForURL("**/work");
  await expect(page.locator(".spatial-scene canvas")).toHaveCount(0);
});
