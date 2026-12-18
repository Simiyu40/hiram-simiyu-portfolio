import { expect, test } from "@playwright/test";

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
  const fs = require("node:fs");
  const text = fs.readFileSync(
    "src/components/spatial/spatial-fallback.tsx",
    "utf8",
  );
  expect(text).not.toMatch(/from\s+["']three/);
  expect(text).not.toMatch(/import\s+["']three/);
});
