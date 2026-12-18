import { expect, test } from "@playwright/test";
import fs from "node:fs";

import {
  getGpuTierChain,
  getSpatialTier,
  isForcedZeroGpu,
} from "../src/components/spatial/spatial-eligibility";

/**
 * Turbopack chunk names are hashed, so Three.js chunks are identified by
 * content instead of by path. Each unique script URL is downloaded once, and
 * a failed download fails the test rather than silently matching nothing.
 */
const scriptContentCache = new Map<string, string>();

async function scriptRequests(
  request: import("@playwright/test").APIRequestContext,
  urls: readonly string[],
): Promise<Array<{ url: string; text: string }>> {
  const scripts = urls.filter((url) => new URL(url).pathname.endsWith(".js"));
  const result: Array<{ url: string; text: string }> = [];
  for (const url of new Set(scripts)) {
    let text = scriptContentCache.get(url);
    if (text === undefined) {
      const response = await request.get(url);
      expect(response.ok(), `script ${url} is fetchable`).toBe(true);
      text = await response.text();
      scriptContentCache.set(url, text);
    }
    result.push({ url, text });
  }
  return result;
}

function isSpatialScript(text: string): boolean {
  return text.includes("WebGPURenderer") || text.includes("TorusKnotGeometry");
}

const BASE_URL = "http://127.0.0.1:4173";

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

test("forced zero-GPU conditions take precedence over GPU availability", () => {
  expect(isForcedZeroGpu(true, { saveData: false })).toBe(true);
  expect(isForcedZeroGpu(false, { saveData: true })).toBe(true);
  expect(isForcedZeroGpu(false, { effectiveType: "3g" })).toBe(true);
  expect(isForcedZeroGpu(false, { effectiveType: "4g" })).toBe(false);
  expect(isForcedZeroGpu(false, undefined)).toBe(false);
});

test("GPU tier fall-through chain ends in the zero-GPU experience", () => {
  expect(getGpuTierChain("webgpu")).toEqual(["webgpu", "webgl2"]);
  expect(getGpuTierChain("webgl2")).toEqual(["webgl2"]);
  expect(getGpuTierChain("zero-gpu")).toEqual([]);
});

test("zero-gpu fallback source contains no Three.js imports", () => {
  const text = fs.readFileSync(
    "src/components/spatial/SpatialFallback.tsx",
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
  expect(webglText).toContain("forceWebGL={true}");
  expect(webgpuText).not.toContain("forceWebGL={true}");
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

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("zero-GPU tier downloads no Three.js chunk", async ({
    page,
    request,
  }) => {
    const requestUrls: string[] = [];
    page.on("request", (req) => requestUrls.push(req.url()));

    await page.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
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
