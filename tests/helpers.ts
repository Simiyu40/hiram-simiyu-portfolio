import fs from "node:fs";
import path from "node:path";

import { getWorkStaticParams } from "../src/data/portfolio";

export const BASE_URL = "http://127.0.0.1:4173";

export const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"];

/**
 * Headless Chromium's Network Information API can intermittently estimate
 * `effectiveType: "3g"`, which legitimately forces the zero-GPU tier. Tests
 * that exercise GPU/motion behaviour pin a fast connection first so tier
 * selection depends only on the code under test.
 */
export async function forceFastNetwork(
  page: import("@playwright/test").Page,
): Promise<void> {
  await page.addInitScript(() => {
    const connection = {
      saveData: false,
      effectiveType: "4g",
      rtt: 50,
      downlink: 10,
    };
    Object.defineProperty(navigator, "connection", {
      configurable: true,
      get: () => connection,
    });
  });
}

export const detailRoutes = getWorkStaticParams()
  .map(({ slug }) => `/work/${slug}`)
  .sort();

/** Routes that may load the lazy spatial tier (`/` and Phase 4 `/welcome`). */
export const experienceRoutes = ["/", "/welcome"];

export const routes = ["/", "/welcome", "/work", ...detailRoutes];

export const WELCOME_SEEN_KEY = "hiram-atrium-seen";

/**
 * Marks the first-visit welcome as seen before page scripts run, so tests
 * exercising `/` directly are not redirected to `/welcome`. Tests for the
 * redirect itself create a fresh context without this init script.
 */
export async function markWelcomeSeen(
  target:
    | import("@playwright/test").Page
    | import("@playwright/test").BrowserContext,
): Promise<void> {
  await target.addInitScript((key: string) => {
    try {
      window.sessionStorage.setItem(key, "1");
    } catch {
      // Storage may be unavailable; these tests only need the redirect skipped.
    }
  }, WELCOME_SEEN_KEY);
}

export function hexToRgb(hex: string): readonly [number, number, number] {
  const match = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  const raw = match?.[1];
  if (!raw) {
    throw new Error(`Unsupported hex color: ${hex}`);
  }
  const value =
    raw.length === 3
      ? raw
          .split("")
          .map((character) => `${character}${character}`)
          .join("")
      : raw;
  return [
    Number.parseInt(value.slice(0, 2), 16),
    Number.parseInt(value.slice(2, 4), 16),
    Number.parseInt(value.slice(4, 6), 16),
  ];
}

function relativeLuminance(hex: string): number {
  const [red, green, blue] = hexToRgb(hex).map((channel) => {
    const normalized = channel / 255;
    return normalized <= 0.03928
      ? normalized / 12.92
      : ((normalized + 0.055) / 1.055) ** 2.4;
  });
  if (red === undefined || green === undefined || blue === undefined) {
    throw new Error(`Invalid RGB conversion for ${hex}`);
  }
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

export function contrastRatio(foreground: string, background: string): number {
  const foregroundLuminance = relativeLuminance(foreground);
  const backgroundLuminance = relativeLuminance(background);
  const lighter = Math.max(foregroundLuminance, backgroundLuminance);
  const darker = Math.min(foregroundLuminance, backgroundLuminance);
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Island-loaded full portrait art (Phase 4 lazy tier) and deferred decorative
 * banner art (loaded only after the critical shell is idle) are excluded from
 * the critical-shell calculation and budgeted separately.
 */
export function isLazyArtRequest(url: string): boolean {
  try {
    return new URL(url).pathname === "/atrium/portrait.webp";
  } catch {
    return false;
  }
}

export function isDeferredArtRequest(url: string): boolean {
  try {
    return /^\/atrium\/banner-(?:960|1920)\.webp$/.test(new URL(url).pathname);
  } catch {
    return false;
  }
}

/** Phase 5 cinematic point binaries are lazy-tier assets, not critical shell. */
export function isAtriumPointAsset(url: string): boolean {
  try {
    return /^\/atrium\/portrait-points-(?:40k|60k|100k|140k|200k)\.bin$/.test(
      new URL(url).pathname,
    );
  } catch {
    return false;
  }
}

/**
 * Match only the request pathname, not query strings. Next.js RSC prefetch
 * hashes can contain arbitrary substrings such as "tsl".
 */
export function isThreeAssetRequest(url: string): boolean {
  try {
    return /three|tsl|webgpu|\.glb|\.gltf|\.hdr|\.exr/i.test(
      new URL(url).pathname,
    );
  } catch {
    return false;
  }
}

/**
 * Turbopack chunk names are hashed, so Three.js chunks are identified by
 * content. Each unique script URL is downloaded once. A failed download
 * throws: it must never be treated as "not a Three.js chunk".
 */
const scriptContentCache = new Map<string, string>();

export async function scriptContents(
  request: import("@playwright/test").APIRequestContext,
  urls: readonly string[],
): Promise<Map<string, string>> {
  const scripts = new Map<string, string>();
  for (const url of new Set(urls)) {
    if (!new URL(url).pathname.endsWith(".js")) continue;
    let text = scriptContentCache.get(url);
    if (text === undefined) {
      const response = await request.get(url);
      if (!response.ok()) {
        throw new Error(`Script ${url} could not be fetched for classification`);
      }
      text = await response.text();
      scriptContentCache.set(url, text);
    }
    scripts.set(url, text);
  }
  return scripts;
}

export type LazyLibrary = "three" | "gsap" | "lenis";
export type ScriptClassification = LazyLibrary | "lazy-app" | "application";

/**
 * Content signatures for the home-only lazy libraries. Multiple signatures
 * can match one bundled chunk (for example GSAP + Lenis + motion app code).
 */
export function classifyScriptKinds(text: string): LazyLibrary[] {
  const kinds: LazyLibrary[] = [];
  if (
    text.includes("WebGPURenderer") ||
    text.includes("RenderPipeline") ||
    text.includes("BloomNode") ||
    text.includes("MeshStandardNodeMaterial") ||
    text.includes("PointsNodeMaterial") ||
    text.includes("LineBasicNodeMaterial") ||
    text.includes("InstancedMesh") ||
    text.includes("IcosahedronGeometry") ||
    text.includes("OctahedronGeometry") ||
    text.includes("TorusKnotGeometry")
  ) {
    kinds.push("three");
  }
  if (
    text.includes("ScrollTrigger") ||
    (text.includes("gsap") && text.includes("lagSmoothing")) ||
    text.includes("gsap.ticker")
  ) {
    kinds.push("gsap");
  }
  if (
    text.includes("virtual-scroll") ||
    text.includes("lenis-smooth") ||
    text.includes("lenis-stopped")
  ) {
    kinds.push("lenis");
  }
  return kinds;
}

/**
 * Home-only lazy app wrapper chunks (for example the gated SpatialHero
 * wrapper) carry no library signature but contain unique app markers. They
 * are counted in the lazy tier, never the critical shell, and a lost marker
 * fails the per-library lazy-app assertion loudly.
 */
export function isLazyAppScript(text: string): boolean {
  const isHomeScene =
    text.includes("spatial-stage") &&
    text.includes("data-scene-ready") &&
    text.includes("SpatialHero");
  const isWelcomePortraitWrapper =
    text.includes("spatial-portrait") &&
    text.includes("data-portrait-ready") &&
    text.includes("WelcomePortrait");
  const isWelcomePortraitScene =
    text.includes("welcome-portrait-relief") &&
    text.includes("PortraitSceneView");
  return isHomeScene || isWelcomePortraitWrapper || isWelcomePortraitScene;
}

export function classifyScript(text: string): ScriptClassification {
  return classifyScriptKinds(text)[0] ?? (isLazyAppScript(text) ? "lazy-app" : "application");
}

export function isSpatialScript(text: string): boolean {
  return classifyScriptKinds(text).includes("three");
}

export function isLazyTierScript(text: string): boolean {
  return classifyScriptKinds(text).length > 0 || isLazyAppScript(text);
}

/**
 * Next declares dynamically imported app chunks per route in this manifest
 * (for example the lazy SpatialHero wrapper, which has no library signature).
 * Reading it keeps app-only lazy code inside the lazy-tier budget instead of
 * silently counting it as critical shell, and fails loudly if the production
 * build output is missing.
 */
let declaredLazyChunks: Set<string> | null = null;

function readDeclaredLazyChunks(): Set<string> {
  if (declaredLazyChunks) return declaredLazyChunks;
  const manifestPath = ".next/server/app/page/react-loadable-manifest.json";
  if (!fs.existsSync(manifestPath)) {
    throw new Error(
      `Missing ${manifestPath}; run npm run build before lazy-tier classification`,
    );
  }
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8")) as Record<
    string,
    { files?: string[] }
  >;
  const names = new Set<string>();
  for (const entry of Object.values(manifest)) {
    for (const file of entry.files ?? []) {
      names.add(path.basename(file));
    }
  }
  declaredLazyChunks = names;
  return names;
}

function requestBasename(url: string): string | null {
  try {
    return new URL(url).pathname.split("/").pop() || null;
  } catch {
    return null;
  }
}

export async function lazyTierUrls(
  request: import("@playwright/test").APIRequestContext,
  requestUrls: readonly string[],
): Promise<Set<string>> {
  const scripts = await scriptContents(request, requestUrls);
  const declared = readDeclaredLazyChunks();
  const urls = new Set<string>();
  for (const url of new Set(requestUrls)) {
    if (isAtriumPointAsset(url)) {
      urls.add(url);
      continue;
    }
    const basename = requestBasename(url);
    if (basename && declared.has(basename)) {
      urls.add(url);
      continue;
    }
    const text = scripts.get(url);
    if (text && isLazyTierScript(text)) urls.add(url);
  }
  return urls;
}

export interface ResourceSize {
  readonly url: string;
  readonly transferSize: number;
}

export interface LazyTierBreakdown {
  readonly totalBytes: number;
  readonly threeBytes: number;
  readonly motionBytes: number;
  readonly gsapBytes: number;
  readonly lenisBytes: number;
  readonly lazyAppBytes: number;
  readonly urls: string[];
}

/**
 * Measures every home-only lazy asset (Three/TSL, GSAP/ScrollTrigger, Lenis,
 * and manifest-declared lazy app chunks/CSS) by content and manifest, and
 * returns per-library totals so tests fail loudly if a library signature or
 * app chunk disappears.
 */
export async function measureLazyTierTransfer(
  request: import("@playwright/test").APIRequestContext,
  requestUrls: readonly string[],
  resources: readonly ResourceSize[],
): Promise<LazyTierBreakdown> {
  const scripts = await scriptContents(request, requestUrls);
  const declared = readDeclaredLazyChunks();
  const sizes = new Map(resources.map((resource) => [resource.url, resource.transferSize]));
  let totalBytes = 0;
  let threeBytes = 0;
  let motionBytes = 0;
  let gsapBytes = 0;
  let lenisBytes = 0;
  let lazyAppBytes = 0;
  const urls: string[] = [];
  for (const url of new Set(requestUrls)) {
    const basename = requestBasename(url);
    const text = scripts.get(url);
    const kinds = text ? classifyScriptKinds(text) : [];
    const isDeclared = Boolean(basename && declared.has(basename));
    const isLazyApp = text ? isLazyAppScript(text) : false;
    if (!isDeclared && kinds.length === 0 && !isLazyApp) continue;
    const size = sizes.get(url) ?? 0;
    urls.push(url);
    totalBytes += size;
    if (kinds.includes("three")) threeBytes += size;
    if (kinds.includes("gsap")) gsapBytes += size;
    if (kinds.includes("lenis")) lenisBytes += size;
    if (kinds.includes("gsap") || kinds.includes("lenis")) motionBytes += size;
    if (kinds.length === 0) lazyAppBytes += size;
  }
  return {
    totalBytes,
    threeBytes,
    motionBytes,
    gsapBytes,
    lenisBytes,
    lazyAppBytes,
    urls,
  };
}

export async function spatialTransferBytes(
  request: import("@playwright/test").APIRequestContext,
  requestUrls: readonly string[],
  resources: readonly ResourceSize[],
): Promise<number> {
  const breakdown = await measureLazyTierTransfer(request, requestUrls, resources);
  return breakdown.totalBytes;
}

export const lazyTierTransferBytes = spatialTransferBytes;

export async function readResourceSizes(
  page: import("@playwright/test").Page,
): Promise<{
  document: number;
  css: number;
  js: number;
  fonts: number;
  other: number;
  resources: ResourceSize[];
}> {
  return page.evaluate(() => {
    const navigation = performance.getEntriesByType(
      "navigation",
    )[0] as PerformanceNavigationTiming | undefined;
    const resources = performance.getEntriesByType(
      "resource",
    ) as PerformanceResourceTiming[];
    let css = 0;
    let js = 0;
    let fonts = 0;
    let other = 0;

    for (const resource of resources) {
      const pathname = new URL(resource.name).pathname;
      if (resource.initiatorType === "script" || pathname.endsWith(".js")) {
        js += resource.transferSize;
      } else if (pathname.endsWith(".css")) {
        css += resource.transferSize;
      } else if (/\.(?:woff2?|ttf|otf)$/i.test(pathname)) {
        fonts += resource.transferSize;
      } else {
        other += resource.transferSize;
      }
    }

    return {
      document: navigation?.transferSize ?? 0,
      css,
      js,
      fonts,
      other,
      resources: resources.map((resource) => ({
        url: resource.name,
        transferSize: resource.transferSize,
      })),
    };
  });
}
