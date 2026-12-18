import fs from "node:fs";

import { expect, test } from "@playwright/test";

import { BASE_URL, routes } from "./helpers";

const CRITICAL_SHELL_BUDGET_BYTES = 250 * 1024;

test("critical shell stays within 250 KB gzipped on every route with no 3D or remote requests", async ({
  browser,
}) => {
  test.setTimeout(240_000);
  const measurements: Array<{
    route: string;
    criticalBytes: number;
    criticalKB: number;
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
    page.on("request", (request) => requestUrls.push(request.url()));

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
      };
    });

    const criticalBytes = perf.document + perf.css + perf.js;
    measurements.push({
      route,
      criticalBytes,
      criticalKB: Math.round((criticalBytes / 1024) * 10) / 10,
      encoding,
      breakdown: perf,
    });

    expect(encoding, `${route} should be served with gzip`).toBe("gzip");
    expect(
      criticalBytes,
      `${route} critical shell is ${criticalBytes} bytes`,
    ).toBeLessThanOrEqual(CRITICAL_SHELL_BUDGET_BYTES);

    expect(
      requestUrls.filter((url) =>
        /three|tsl|webgpu|\.glb|\.gltf|\.hdr|\.exr/i.test(url),
      ),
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
