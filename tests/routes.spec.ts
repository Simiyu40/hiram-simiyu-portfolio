import { expect, test } from "@playwright/test";

import {
  getWorkEntryBySlug,
  type WorkEntry,
} from "../src/data/portfolio";
import { ownershipLabel, verificationLabel } from "../src/lib/presentation";
import { BASE_URL, isThreeAssetRequest, markWelcomeSeen, routes } from "./helpers";

test.beforeEach(async ({ page }) => {
  await markWelcomeSeen(page);
});

function expectedDetailFacts(route: string): readonly string[] {
  if (!route.startsWith("/work/")) return [];
  const slug = route.slice("/work/".length);
  const entry: WorkEntry | null = getWorkEntryBySlug(slug);
  if (!entry) return [];

  if (entry.kind === "case-study") {
    const facts = [
      entry.data.proofStatus,
      verificationLabel(entry.data.verification),
      entry.data.outcomeStatus,
    ];
    if (entry.data.simulationDisclosure) {
      facts.push(entry.data.simulationDisclosure);
    }
    if (entry.data.verifiedCapabilities.length === 0) {
      facts.push("No capabilities are verified");
    }
    return facts;
  }

  return [ownershipLabel(entry.data.isFork)];
}

for (const route of routes) {
  test(`route ${route} renders semantic verified SSR HTML`, async ({ page }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    const requestFailures: string[] = [];
    const requestUrls: string[] = [];

    page.on("console", (message) => {
      if (message.type() === "error") consoleErrors.push(message.text());
    });
    page.on("pageerror", (error) => pageErrors.push(error.message));
    page.on("request", (request) => requestUrls.push(request.url()));
    page.on("response", (response) => {
      if (response.status() >= 400) {
        requestFailures.push(`${response.status()} ${response.url()}`);
      }
    });
    page.on("requestfailed", (request) => {
      requestFailures.push(
        `REQFAIL ${request.url()} ${request.failure()?.errorText ?? ""}`,
      );
    });

    const response = await page.goto(`${BASE_URL}${route}`, {
      waitUntil: "networkidle",
    });
    expect(response?.status()).toBe(200);

    const snapshot = await page.evaluate(() => {
      const headings = Array.from(
        document.querySelectorAll("h1,h2,h3,h4,h5,h6"),
      ).map((element) => ({
        level: Number(element.tagName.slice(1)),
        text: (element.textContent ?? "").trim(),
      }));
      const headingJumps: string[] = [];
      for (let index = 1; index < headings.length; index += 1) {
        const previous = headings[index - 1];
        const current = headings[index];
        if (
          previous &&
          current &&
          current.level - previous.level > 1
        ) {
          headingJumps.push(
            `${previous.level}->${current.level} at "${current.text.slice(0, 80)}"`,
          );
        }
      }

      const unsafeAnchors: string[] = [];
      for (const anchor of Array.from(document.querySelectorAll("a[href]"))) {
        const href = (anchor.getAttribute("href") ?? "").trim();
        const target = anchor.getAttribute("target");
        const rel = (anchor.getAttribute("rel") ?? "").split(/\s+/);
        if (!href || /^javascript:/i.test(href)) {
          unsafeAnchors.push(`unsafe href "${href}"`);
        }
        if (
          target &&
          target !== "_self" &&
          (!rel.includes("noopener") || !rel.includes("noreferrer"))
        ) {
          unsafeAnchors.push(`external target missing rel for "${href}"`);
        }
      }

      const text = document.body.innerText;
      const html = document.documentElement.innerHTML;
      return {
        title: document.title,
        lang: document.documentElement.lang,
        h1Count: document.querySelectorAll("h1").length,
        h1Text: (document.querySelector("h1")?.textContent ?? "").trim(),
        headingJumps,
        hasMain: Boolean(document.querySelector("main#main-content")),
        hasHeader: Boolean(document.querySelector("header.site-header")),
        hasFooter: Boolean(document.querySelector("footer.site-footer")),
        hasSkipLink: Boolean(document.querySelector("a.skip-link")),
        unsafeAnchors,
        forbiddenText: [
          ...(text.match(/(^|\s)(0\+|0★|0m)(\s|$)/g) ?? []),
          ...(text.match(/\b(undefined|NaN|\[object Object\])\b/g) ?? []),
        ],
        studentIdMatches: html.match(/COM\/[0-9]/gi) ?? [],
        secretMatches: html.match(/ghp_|github_pat_/g) ?? [],
        text,
      };
    });

    expect(snapshot.lang).toBe("en");
    expect(snapshot.title).toContain("Hiram Simiyu");
    expect(snapshot.h1Count).toBe(1);
    expect(snapshot.h1Text.length).toBeGreaterThan(0);
    expect(snapshot.headingJumps).toEqual([]);
    expect(snapshot.hasMain).toBe(true);
    expect(snapshot.hasHeader).toBe(true);
    expect(snapshot.hasFooter).toBe(true);
    expect(snapshot.hasSkipLink).toBe(true);
    expect(snapshot.unsafeAnchors).toEqual([]);
    expect(snapshot.forbiddenText).toEqual([]);
    expect(snapshot.studentIdMatches).toEqual([]);
    expect(snapshot.secretMatches).toEqual([]);

    for (const fact of expectedDetailFacts(route)) {
      expect(snapshot.text).toContain(fact);
    }

    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      const dimensions = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        bodyScrollWidth: document.body.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      if (route === "/") {
        // Phase 6 owner-approved horizontal cinematic track.
        expect(
          dimensions.scrollWidth,
          `home horizontal track at ${width}px`,
        ).toBeGreaterThan(dimensions.clientWidth);
      } else {
        expect(
          dimensions.scrollWidth,
          `document overflow at ${width}px on ${route}`,
        ).toBeLessThanOrEqual(dimensions.clientWidth + 1);
        expect(
          dimensions.bodyScrollWidth,
          `body overflow at ${width}px on ${route}`,
        ).toBeLessThanOrEqual(dimensions.clientWidth + 1);
      }
    }

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(requestFailures).toEqual([]);
    expect(
      requestUrls.filter(isThreeAssetRequest),
      `${route} requested a Three.js/TSL or 3D asset`,
    ).toEqual([]);
    expect(
      requestUrls.filter((url) => {
        if (!url.startsWith("http")) return false;
        return new URL(url).origin !== new URL(BASE_URL).origin;
      }),
    ).toEqual([]);
  });
}

test("internal links and hash anchors resolve", async ({ page }) => {
  test.setTimeout(180_000);
  const internalLinks = new Set<string>();

  for (const route of routes) {
    await page.goto(`${BASE_URL}${route}`, { waitUntil: "networkidle" });
    const hrefs = await page.evaluate(() =>
      Array.from(document.querySelectorAll("a[href]"))
        .map((anchor) => anchor.getAttribute("href") ?? "")
        .filter((href) => href.startsWith("/")),
    );
    for (const href of hrefs) internalLinks.add(href);
  }

  expect(internalLinks.size).toBeGreaterThan(0);

  for (const href of internalLinks) {
    const target = new URL(href, BASE_URL);
    const response = await page.request.get(`${BASE_URL}${target.pathname}`);
    expect(response.status(), `link target ${href}`).toBe(200);

    if (target.hash) {
      await page.goto(`${BASE_URL}${target.pathname}`, {
        waitUntil: "domcontentloaded",
      });
      const anchorExists = await page.evaluate(
        (id) => Boolean(document.getElementById(id)),
        target.hash.slice(1),
      );
      expect(anchorExists, `hash anchor ${href}`).toBe(true);
    }
  }
});

test("unknown route returns semantic 404 with navigation recovery", async ({
  page,
}) => {
  const response = await page.goto(`${BASE_URL}/work/does-not-exist`, {
    waitUntil: "networkidle",
  });
  expect(response?.status()).toBe(404);
  await expect(page.locator("h1")).toHaveCount(1);
  expect(await page.title()).toContain("Hiram Simiyu");
  await expect(page.locator('a[href="/"]').first()).toBeVisible();
  await expect(page.locator('a[href="/work"]').first()).toBeVisible();
  await expect(page.locator("main#main-content")).toBeVisible();
});
