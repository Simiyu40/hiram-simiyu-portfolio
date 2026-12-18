import fs from "node:fs";

import { expect, test } from "@playwright/test";

import { BASE_URL, isThreeAssetRequest, routes } from "./helpers";

const CRITICAL_SHELL_BUDGET_BYTES = 250 * 1024;
const MOBILE_LAZY_3D_BUDGET_BYTES = 800 * 1024;

/**
 * Turbopack chunk names are hashed, so Three.js chunks are identified by
 * content. Each unique script URL is downloaded once for the whole run.
 */
const scriptContentCache = new Map<string, string>();

async function scriptContents(
  request: import("@playwright/test").APIRequestContext,
  urls: readonly string[],
): Promise<Map<string, string>> {
  const scripts = new Map<string, string>();
  for (const url of new Set(urls)) {
    if (!new URL(url).pathname.endsWith(".js")) continue;
    let text = scriptContentCache.get(url);
    if (text === undefined) {
      const response = await request.get(url);
      text = response.ok() ? await response.text() : "";
      scriptContentCache.set(url, text);
    }
    scripts.set(url, text);
  }
  return scripts;
}

function isSpatialScript(text: string): boolean {
  return text.includes("WebGPURenderer") || text.includes("TorusKnotGeometry");
}

test("critical shell stays within 250 KB gzipped on every route with no 3D or remote requests", async ({
  browser,
  request,
}) => {
  test.setTimeout(240_000);
  const measurements: Array<{
    route: string;
    criticalBytes: number;
    criticalKB: number;
    spatialBytes: number;
    encoding: string;
    breakdown: {
      document: number;
      css: number;
      js: number;
      other: number;
    };
  }> = [];

  for (const route of routes) {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      colorScheme: "dark",
    });
    const page = await context.newPage();
    const requestUrls: string[] = [];
    page.on("request", (req) => requestUrls.push(req.url()));

    const response = await page.goto(`${BASE_URL}${route}`, {
      waitUntil: "networkidle",
    });
    expect(response?.status(), `navigation status for ${route}`).toBe(200);
    const encoding = response?.headers()["content-encoding"] ?? "identity";

    const perf = await page.evaluate(() => {
      const navigation = performance.getEntriesByType(
        "navigation",
      )[0] as PerformanceNavigationTiming | undefined;
      const resources = performance.getEntriesByType(
        "resource",
      ) as PerformanceResourceTiming[];
      const resourceSizes = resources.map((resource) => ({
        url: resource.name,
        transferSize: resource.transferSize,
      }));
      let css = 0;
      let js = 0;
      let other = 0;

      for (const resource of resources) {
        const pathname = new URL(resource.name).pathname;
        if (resource.initiatorType === "script" || pathname.endsWith(".js")) {
          js += resource.transferSize;
        } else if (pathname.endsWith(".css")) {
          css += resource.transferSize;
        } else {
          other += resource.transferSize;
        }
      }

      return {
        document: navigation?.transferSize ?? 0,
        css,
        js,
        other,
        resourceSizes,
      };
    });

    const scripts = await scriptContents(request, requestUrls);
    const spatialUrls = new Set(
      Array.from(scripts.entries())
        .filter(([, text]) => isSpatialScript(text))
        .map(([url]) => url),
    );
    const spatialBytes = perf.resourceSizes
      .filter((resource) => spatialUrls.has(resource.url))
      .reduce((sum, resource) => sum + resource.transferSize, 0);

    const criticalBytes = perf.document + perf.css + perf.js - spatialBytes;
    measurements.push({
      route,
      criticalBytes,
      criticalKB: Math.round((criticalBytes / 1024) * 10) / 10,
      spatialBytes,
      encoding,
      breakdown: {
        document: perf.document,
        css: perf.css,
        js: perf.js,
        other: perf.other,
      },
    });

    expect(encoding, `${route} should be served with gzip`).toBe("gzip");
    expect(
      criticalBytes,
      `${route} critical shell is ${criticalBytes} bytes`,
    ).toBeLessThanOrEqual(CRITICAL_SHELL_BUDGET_BYTES);

    if (route === "/") {
      // The home route may load the lazy 3D tier; it is budgeted separately.
      expect(
        spatialBytes,
        `home lazy 3D tier is ${spatialBytes} bytes`,
      ).toBeLessThanOrEqual(MOBILE_LAZY_3D_BUDGET_BYTES);
    } else {
      expect(
        spatialBytes,
        `${route} loaded the lazy 3D tier`,
      ).toBe(0);
    }

    expect(
      requestUrls.filter(isThreeAssetRequest),
      `${route} requested a Three.js/TSL or 3D asset`,
    ).toEqual([]);

    expect(
      requestUrls.filter((url) => {
        if (!url.startsWith("http")) return false;
        return new URL(url).origin !== new URL(BASE_URL).origin;
      }),
      `${route} made a remote runtime request`,
    ).toEqual([]);

    await context.close();
  }

  fs.mkdirSync(".artifacts/verification", { recursive: true });
  fs.writeFileSync(
    ".artifacts/verification/critical-shell.json",
    JSON.stringify(measurements, null, 2),
  );
});
