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

export const routes = ["/", "/work", ...detailRoutes];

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

export type ScriptClassification = "three" | "gsap" | "lenis" | "application";

export function classifyScript(text: string): ScriptClassification {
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
    return "three";
  }
  if (
    text.includes("ScrollTrigger") ||
    (text.includes("gsap") && text.includes("lagSmoothing")) ||
    text.includes("gsap.ticker")
  ) {
    return "gsap";
  }
  if (
    text.includes("virtual-scroll") ||
    text.includes("lenis-smooth") ||
    text.includes("lenis-stopped")
  ) {
    return "lenis";
  }
  return "application";
}

export function isSpatialScript(text: string): boolean {
  return classifyScript(text) === "three";
}

export function isLazyTierScript(text: string): boolean {
  return classifyScript(text) !== "application";
}

export async function lazyTierUrls(
  request: import("@playwright/test").APIRequestContext,
  requestUrls: readonly string[],
): Promise<Set<string>> {
  const scripts = await scriptContents(request, requestUrls);
  return new Set(
    Array.from(scripts.entries())
      .filter(([, text]) => isLazyTierScript(text))
      .map(([url]) => url),
  );
}

export interface ResourceSize {
  readonly url: string;
  readonly transferSize: number;
}

export async function spatialTransferBytes(
  request: import("@playwright/test").APIRequestContext,
  requestUrls: readonly string[],
  resources: readonly ResourceSize[],
): Promise<number> {
  const spatialUrls = await lazyTierUrls(request, requestUrls);
  return resources
    .filter((resource) => spatialUrls.has(resource.url))
    .reduce((sum, resource) => sum + resource.transferSize, 0);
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
