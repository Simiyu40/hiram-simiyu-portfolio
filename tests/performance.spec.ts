import fs from "node:fs";

import { expect, test } from "@playwright/test";

import {
  BASE_URL,
  isThreeAssetRequest,
  lazyTierTransferBytes,
  lazyTierUrls,
  readResourceSizes,
  routes,
} from "./helpers";

const CRITICAL_SHELL_BUDGET_BYTES = 250 * 1024;

/**
 * The critical SSR shell excludes the lazily loaded Three.js tier, which is
 * budgeted separately in the spatial-gpu project (a fresh browser where the
 * graphics process is guaranteed healthy).
 */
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
      fonts: number;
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

    const shell = await readResourceSizes(page);
    const spatialBytes = await lazyTierTransferBytes(
      request,
      requestUrls,
      shell.resources,
    );
    const lazyUrls = await lazyTierUrls(request, requestUrls);
    const criticalBytes =
      shell.document + shell.css + shell.js + shell.fonts - spatialBytes;

    measurements.push({
      route,
      criticalBytes,
      criticalKB: Math.round((criticalBytes / 1024) * 10) / 10,
      spatialBytes,
      encoding,
      breakdown: {
        document: shell.document,
        css: shell.css,
        js: shell.js,
        fonts: shell.fonts,
        other: shell.other,
      },
    });

    if (route !== "/") {
      expect(
        lazyUrls.size,
        `${route} must load zero bytes of the home-only lazy tier`,
      ).toBe(0);
    }

    expect(
      ["gzip", "br"],
      `${route} should be served with a compression codec`,
    ).toContain(encoding);
    expect(
      criticalBytes,
      `${route} critical shell is ${criticalBytes} bytes`,
    ).toBeLessThanOrEqual(CRITICAL_SHELL_BUDGET_BYTES);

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
