import { expect, test } from "@playwright/test";
import fs from "node:fs";


import { getSpatialTier } from "../src/components/spatial/spatial-eligibility";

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

test("WebGPU scene source uses only three/webgpu imports", () => {
  const text = fs.readFileSync(
    "src/components/spatial/WebGPUScene.tsx",
    "utf8",
  );
  expect(text).toContain('from "three/webgpu"');
  expect(text).not.toMatch(/from\s+["']three["']/);
  expect(text).not.toMatch(/\bEffectComposer\b|\bClock\b|\brenderAsync\b/);
});
