import { expect, test } from "@playwright/test";
import fs from "node:fs";

import {
  createAdaptivePixelRatio,
  effectivePixelRatio,
  nextAdaptivePixelRatio,
} from "../src/lib/adaptive-pixel-ratio";
import {
  buildExperienceSceneSpec,
  type ExperienceSceneData,
} from "../src/lib/experience-scene-spec";
import {
  getGpuTierChain,
  getSpatialTier,
  isForcedZeroGpu,
} from "../src/lib/spatial-eligibility";
import {
  flagshipCaseStudies,
  projectsByCategory,
  repositoryProjects,
  workCounts,
} from "../src/data/portfolio";
import { categorySections } from "../src/lib/presentation";
import { markWelcomeSeen } from "./helpers";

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
  return (
    text.includes("WebGPURenderer") ||
    text.includes("RenderPipeline") ||
    text.includes("BloomNode") ||
    text.includes("InstancedMesh") ||
    text.includes("IcosahedronGeometry") ||
    text.includes("OctahedronGeometry")
  );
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

test("adaptive pixel ratio only steps down after a sustained breach and never below 1.0", () => {
  let state = createAdaptivePixelRatio({
    cap: 1.5,
    windowMs: 1000,
    maxFrameIntervalMs: 33,
    step: 0.25,
    minSamples: 6,
  });
  expect(state.ratio).toBe(1.5);

  // Brief spike: not enough elapsed time / samples for a sustained breach.
  for (let index = 0; index < 4; index += 1) {
    state = nextAdaptivePixelRatio(state, index * 16, 60);
  }
  expect(state.ratio).toBe(1.5);

  // Sustained breach over at least a 1s window with enough samples.
  let timestamp = 1000;
  for (let index = 0; index < 12; index += 1) {
    state = nextAdaptivePixelRatio(state, timestamp, 60);
    timestamp += 60;
  }
  expect(state.ratio).toBeLessThan(1.5);
  expect(state.ratio).toBeGreaterThanOrEqual(1);

  // Repeated sustained breaches stop at the hard floor of 1.0.
  for (let round = 0; round < 6; round += 1) {
    for (let index = 0; index < 24; index += 1) {
      state = nextAdaptivePixelRatio(state, timestamp, 60);
      timestamp += 60;
    }
  }
  expect(state.ratio).toBe(1);

  // Effective ratio respects the device pixel ratio and the tier cap.
  const capped = createAdaptivePixelRatio({ cap: 2, initialRatio: 2 });
  expect(effectivePixelRatio(capped, 1)).toBe(1);
  expect(effectivePixelRatio(capped, 1.5)).toBe(1.5);
  expect(effectivePixelRatio(capped, 3)).toBe(2);
});

test("adaptive pixel ratio resets its observation window after an idle gap", () => {
  let state = createAdaptivePixelRatio({
    cap: 1.5,
    windowMs: 1000,
    maxFrameIntervalMs: 33,
    step: 0.25,
    minSamples: 6,
  });
  // Brief early spikes do not step down.
  for (let index = 0; index < 4; index += 1) {
    state = nextAdaptivePixelRatio(state, index * 10, 60);
  }
  expect(state.ratio).toBe(1.5);
  // A long idle gap (tab hidden / paused) discards the old window.
  let timestamp = 5000;
  state = nextAdaptivePixelRatio(state, timestamp, 60);
  expect(state.ratio).toBe(1.5);
  expect(state.samples).toHaveLength(1);
  // A few resumed frames over <1s keep the ratio unchanged even though the
  // original windowStart was long ago.
  for (let index = 0; index < 5; index += 1) {
    timestamp += 10;
    state = nextAdaptivePixelRatio(state, timestamp, 60);
  }
  expect(state.ratio).toBe(1.5);
  // Only a full sustained observation window above budget steps the ratio.
  for (let index = 0; index < 100; index += 1) {
    timestamp += 20;
    state = nextAdaptivePixelRatio(state, timestamp, 60);
    if (state.ratio < 1.5) break;
  }
  expect(state.ratio).toBeLessThan(1.5);
  expect(state.ratio).toBeGreaterThanOrEqual(1);

  // Healthy reset (empty samples) followed by a long idle gap must also start
  // a fresh window: one resumed spike cannot step the ratio down.
  let healthy = createAdaptivePixelRatio({
    cap: 1.5,
    windowMs: 1000,
    maxFrameIntervalMs: 33,
    step: 0.25,
    minSamples: 6,
  });
  let time = 0;
  healthy = nextAdaptivePixelRatio(healthy, time, 16);
  for (let index = 0; index < 100; index += 1) {
    time += 16;
    healthy = nextAdaptivePixelRatio(healthy, time, 16);
    if (healthy.samples.length === 0) break;
  }
  expect(healthy.ratio).toBe(1.5);
  expect(healthy.samples).toHaveLength(0);
  const afterIdle = healthy.windowStart ?? time;
  let resumed = nextAdaptivePixelRatio(healthy, afterIdle + 3000, 60);
  expect(resumed.ratio).toBe(1.5);
  expect(resumed.samples).toHaveLength(1);
  for (let index = 0; index < 5; index += 1) {
    resumed = nextAdaptivePixelRatio(resumed, afterIdle + 3000 + (index + 1) * 10, 60);
  }
  expect(resumed.ratio).toBe(1.5);
});

test("scene builder derives the semantic lattice from verified portfolio data", () => {
  const data: ExperienceSceneData = {
    repositories: repositoryProjects.map((repository) => ({
      id: String(repository.id),
      name: repository.name,
      category: repository.category,
      ownership: repository.ownership,
    })),
    caseStudies: flagshipCaseStudies.map((study) => ({
      id: study.id,
      slug: study.slug,
      title: study.title,
      proofStatus: study.proofStatus,
      verification: study.verification,
    })),
    categories: categorySections.map((section) => ({
      category: section.category,
      count: projectsByCategory[section.category].length,
    })),
  };

  const spec = buildExperienceSceneSpec(data);
  const repeat = buildExperienceSceneSpec(data);
  expect(spec).toEqual(repeat);

  expect(spec.summary.repositories).toBe(workCounts.publicRepositories);
  expect(spec.summary.repositories).toBe(26);
  expect(spec.summary.originals).toBe(10);
  expect(spec.summary.forks).toBe(16);
  expect(spec.summary.originals + spec.summary.forks).toBe(
    spec.summary.repositories,
  );
  expect(spec.summary.caseStudies).toBe(3);
  expect(spec.summary.categories).toBe(categorySections.length);
  expect(spec.summary.categories).toBe(3);

  expect(spec.nodes.repositories).toHaveLength(26);
  expect(spec.nodes.caseStudies).toHaveLength(3);
  expect(spec.nodes.clusters).toHaveLength(3);

  const expectedCounts = categorySections.map(
    (section) => projectsByCategory[section.category].length,
  );
  expect(spec.nodes.clusters.map((cluster) => cluster.count)).toEqual(
    expectedCounts,
  );
  expect(spec.nodes.clusters.map((cluster) => cluster.category)).toEqual(
    categorySections.map((section) => section.category),
  );

  const originals = spec.nodes.repositories.filter(
    (node) => node.ownership === "original",
  );
  const forks = spec.nodes.repositories.filter(
    (node) => node.ownership === "fork-reference",
  );
  expect(originals).toHaveLength(10);
  expect(forks).toHaveLength(16);
  expect(originals.every((node) => node.scale === 1)).toBe(true);
  expect(forks.every((node) => node.scale === 0.72 && node.opacity < 0.6)).toBe(
    true,
  );
  expect(
    spec.nodes.repositories.every((node, index) =>
      index === 0 ? true : node.id !== spec.nodes.repositories[index - 1]?.id,
    ),
  ).toBe(true);

  const d2i = spec.nodes.caseStudies.find(
    (node) => node.slug === "d2i-school-management-system",
  );
  expect(d2i).toBeDefined();
  expect(d2i?.proofStatus).toBe("In Discovery");
  expect(d2i?.verification).toBe("unreachable");
  expect(d2i?.proofEligible).toBe(false);
  expect(d2i?.treatment).toBe("discovery-unlit");
  expect(spec.summary.d2iTreatment).toBe("discovery-unlit");
  expect(spec.summary.caseStudyStates).toContain(
    "d2i-school-management-system=in-discovery:unreachable:discovery-unlit",
  );

  const recorded = spec.nodes.caseStudies.filter(
    (node) => node.treatment === "recorded",
  );
  expect(recorded).toHaveLength(2);
  expect(recorded.every((node) => node.proofEligible)).toBe(true);

  // Mismatched counts must fail loudly instead of fabricating clusters.
  expect(() =>
    buildExperienceSceneSpec({
      ...data,
      categories: data.categories.map((category, index) =>
        index === 0 ? { ...category, count: category.count + 1 } : category,
      ),
    }),
  ).toThrow(/Category count mismatch/);
});

test("zero-gpu poster source contains no Three.js or motion library imports", () => {
  const text = fs.readFileSync(
    "src/components/experience-poster.tsx",
    "utf8",
  );
  expect(text).not.toMatch(/from\s+["']three/);
  expect(text).not.toMatch(/import\s+["']three/);
  expect(text).not.toMatch(/from\s+["'](?:gsap|lenis)/);
  expect(text).not.toContain('"use client"');
});

test("home wraps the band in the server band and lazily mounts the scene island", () => {
  const pageText = fs.readFileSync("src/app/page.tsx", "utf8");
  expect(pageText).toContain("ExperienceBand");
  expect(pageText).toContain("experienceSceneSpec");
  expect(pageText).not.toContain("spatial-mount");
  expect(pageText.match(/data-experience-chapter=/g)).toHaveLength(4);

  const bandText = fs.readFileSync("src/components/experience-band.tsx", "utf8");
  expect(bandText).toContain("ExperiencePoster");
  expect(bandText).toContain("ExperienceSceneMount");
  expect(bandText).not.toContain('"use client"');

  const mountText = fs.readFileSync(
    "src/components/experience-scene-mount.tsx",
    "utf8",
  );
  expect(mountText).toContain("resolveSpatialTier");
  expect(mountText).toContain('import("./spatial/SpatialHero")');
  expect(mountText).toContain("[data-experience-band]");
  expect(mountText).not.toContain("three");
});

test("shared spatial runtime uses only approved Three.js entry points", () => {
  const text = fs.readFileSync(
    "src/components/spatial/spatial-scene-runtime.ts",
    "utf8",
  );
  expect(text).toContain('from "three/webgpu"');
  expect(text).toContain('from "three/tsl"');
  expect(text).toContain('from "three/addons/tsl/display/BloomNode.js"');
  expect(text).toContain("new RenderPipeline(");
  expect(text).not.toMatch(/from\s+["']three["']/);
  expect(text).not.toMatch(/\bEffectComposer\b|\bClock\b|\brenderAsync\b/);
  expect(text).not.toMatch(/from\s+["'](?:gsap|lenis)/);
  expect(text).not.toMatch(/lenis\/dist\/lenis\.css/);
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
    await markWelcomeSeen(page);
    const requestUrls: string[] = [];
    page.on("request", (req) => requestUrls.push(req.url()));

    await page.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
    await expect(page.locator(".experience-poster")).toBeVisible();
    await expect(page.locator(".spatial-stage")).toHaveCount(0);
    await expect(page.locator("canvas")).toHaveCount(0);

    const scripts = await scriptRequests(request, requestUrls);
    const spatialScripts = scripts.filter((script) =>
      isSpatialScript(script.text),
    );
    expect(spatialScripts.map((script) => script.url)).toEqual([]);
  });
});
