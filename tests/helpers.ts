import { getWorkStaticParams } from "../src/data/portfolio";

export const BASE_URL = "http://127.0.0.1:4173";

export const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"];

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
