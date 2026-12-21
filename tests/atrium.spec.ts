import fs from "node:fs";
import path from "node:path";

import { expect, test } from "@playwright/test";

import {
  BASE_URL,
  forceFastNetwork,
  isAtriumPointAsset,
  lazyTierUrls,
  markWelcomeSeen,
  scriptContents,
} from "./helpers";

const BINARY_DIR = path.join(process.cwd(), "public/atrium");
const TIERS = [
  { file: "portrait-points-40k.bin", count: 40_000, shapes: 2 },
  { file: "portrait-points-60k.bin", count: 60_000, shapes: 2 },
  { file: "portrait-points-140k.bin", count: 140_000, shapes: 4 },
];

test("point binaries have a valid, deterministic header and fixed body size", () => {
  const generator = fs.readFileSync(
    "scripts/generate-atrium-points.mjs",
    "utf8",
  );
  expect(generator).toContain("seededRandom");
  expect(generator).toContain("portrait.webp");
  expect(generator).toContain("github-snapshot.json");
  expect(generator).not.toMatch(/andreysol|img2threejs/);

  for (const tier of TIERS) {
    const buffer = fs.readFileSync(path.join(BINARY_DIR, tier.file));
    expect(buffer.subarray(0, 4).toString("ascii")).toBe("ATRB");
    expect(buffer.readUInt16LE(4)).toBe(1);
    expect(buffer.readUInt16LE(6)).toBe(tier.shapes);
    expect(buffer.readUInt32LE(8)).toBe(tier.count);
    expect(buffer.readUInt32LE(12)).toBeGreaterThan(0);
    expect(buffer.length).toBe(16 + tier.shapes * tier.count * 5);
  }
});

test("welcome renders six semantic chapters and chapter nav without JavaScript", async ({
  browser,
}) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 },
  });
  const page = await context.newPage();
  try {
    await page.goto(`${BASE_URL}/welcome`, { waitUntil: "load" });
    await expect(page.locator("[data-atrium-track]")).toHaveCount(1);
    await expect(page.locator("[data-atrium-station]")).toHaveCount(6);
    await expect(page.locator(".atrium-chapter-nav a")).toHaveCount(5);
    await expect(page.locator("canvas")).toHaveCount(0);
    await expect(page.locator(".atrium-hud")).toHaveCount(0);
  } finally {
    await context.close();
  }
});

test("cinematic point cloud renders with tier data and follows chapter state", async ({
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
    await expect(page.locator(".spatial-portrait")).toHaveAttribute(
      "data-portrait-ready",
      "true",
      { timeout: 30_000 },
    );
    const scene = page.locator(".spatial-portrait-scene");
    await expect(scene).toHaveAttribute("data-atrium-points", "60000");
    await expect(scene).toHaveAttribute("data-atrium-station", "0");
    await page.getByRole("link", { name: "Languages" }).click();
    await expect(scene).toHaveAttribute("data-atrium-station", "3", {
      timeout: 15_000,
    });
  } finally {
    await context.close();
  }
});

test("cinematic motion loads only on /welcome and reduced motion stays static", async ({
  browser,
  request,
}) => {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    colorScheme: "dark",
  });
  await markWelcomeSeen(context);
  const page = await context.newPage();
  const urls: string[] = [];
  page.on("request", (request) => urls.push(request.url()));
  try {
    await forceFastNetwork(page);
    await page.goto(`${BASE_URL}/welcome`, { waitUntil: "networkidle" });
    await expect(page.locator(".atrium-hud")).toBeVisible({ timeout: 20_000 });
    await expect(page.locator(".atrium-hud-stop")).toHaveCount(6);
    const scripts = await scriptContents(request, urls);
    const texts = [...scripts.values()];
    expect(texts.some((text) => text.includes("ScrollTrigger"))).toBe(true);
    expect(texts.some((text) => text.includes("lenis-smooth"))).toBe(true);
    expect(urls.some(isAtriumPointAsset)).toBe(true);
    expect((await lazyTierUrls(request, urls)).size).toBeGreaterThan(0);

    await page.goto(`${BASE_URL}/work`, { waitUntil: "networkidle" });
    const workUrls: string[] = [];
    page.on("request", (request) => workUrls.push(request.url()));
    await page.waitForTimeout(300);
    expect((await lazyTierUrls(request, workUrls)).size).toBe(0);
  } finally {
    await context.close();
  }

  const reduced = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    reducedMotion: "reduce",
    colorScheme: "dark",
  });
  const reducedPage = await reduced.newPage();
  try {
    await reducedPage.goto(`${BASE_URL}/welcome`, { waitUntil: "networkidle" });
    await expect(reducedPage.locator(".atrium-hud")).toHaveCount(0);
    await expect(reducedPage.locator("canvas")).toHaveCount(0);
    await expect(reducedPage.locator(".atrium-portrait-art")).toBeVisible();
  } finally {
    await reduced.close();
  }
});
