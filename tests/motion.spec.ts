import { expect, test, type Page } from "@playwright/test";

import {
  BASE_URL,
  forceFastNetwork,
  lazyTierUrls,
  markWelcomeSeen,
  scriptContents,
} from "./helpers";

const GSAP_SIGNATURE = /ScrollTrigger|lagSmoothing|gsap\.ticker/;
const LENIS_SIGNATURE = /virtual-scroll|lenis-smooth|lenis-stopped/;

// Mobile viewport keeps the scene on its bloom-free quality tier, so these
// motion tests stay fast and deterministic under software WebGL.
test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });

test.beforeEach(async ({ page }) => {
  await forceFastNetwork(page);
  await markWelcomeSeen(page);
});

function trackRequests(page: Page): string[] {
  const urls: string[] = [];
  page.on("request", (request) => urls.push(request.url()));
  return urls;
}

async function waitForMotionReady(page: Page): Promise<void> {
  await expect(
    page.getByRole("button", { name: "Pause visual effects" }),
  ).toBeVisible({ timeout: 30_000 });
  await expect
    .poll(
      () =>
        page.evaluate(() =>
          document.documentElement.classList.contains("lenis"),
        ),
      { timeout: 20_000 },
    )
    .toBe(true);
}

test("home loads the motion tier lazily and reveals only below-fold non-interactive blocks", async ({
  page,
  request,
}) => {
  const urls = trackRequests(page);
  await page.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });

  await waitForMotionReady(page);

  // Hero LCP text and CTAs are never hidden, clipped, or translated by the
  // motion layer, and reveal targets exclude the hero and focusables.
  const heroState = await page.evaluate(() => {
    const h1 = document.querySelector("h1");
    const cta = document.querySelector(".hero .btn");
    const h1Style = h1 ? getComputedStyle(h1) : null;
    const ctaStyle = cta ? getComputedStyle(cta) : null;
    return {
      h1Opacity: h1Style?.opacity ?? null,
      h1Transform: h1Style?.transform ?? null,
      ctaOpacity: ctaStyle?.opacity ?? null,
      ctaTransform: ctaStyle?.transform ?? null,
      h1InlineStyle: h1?.getAttribute("style") ?? null,
    };
  });
  expect(heroState.h1Opacity).toBe("1");
  expect(heroState.h1Transform).toBe("none");
  expect(heroState.ctaOpacity).toBe("1");
  expect(heroState.ctaTransform).toBe("none");
  expect(heroState.h1InlineStyle).toBeNull();

  const revealAudit = await page.evaluate(() =>
    Array.from(document.querySelectorAll<HTMLElement>("[data-reveal]")).map(
      (element) => ({
        inHero: Boolean(element.closest(".hero")),
        hasFocusable: Boolean(
          element.matches(
            "a, button, input, select, textarea, summary, [tabindex]",
          ) ||
            element.querySelector(
              "a, button, input, select, textarea, summary, [tabindex]",
            ),
        ),
        state: element.dataset.reveal,
      }),
    ),
  );
  expect(revealAudit.length).toBeGreaterThan(0);
  expect(revealAudit.every((item) => !item.inHero)).toBe(true);
  expect(revealAudit.every((item) => !item.hasFocusable)).toBe(true);
  expect(revealAudit.some((item) => item.state === "pending")).toBe(true);
  await expect(
    page.locator("html"),
  ).toHaveAttribute("data-motion-ready", "true");

  // Reveal transitions on scroll and clears inline transforms afterwards.
  const firstReveal = page.locator("[data-reveal]").first();
  await page.locator("#case-studies").scrollIntoViewIfNeeded();
  await expect(firstReveal).toHaveAttribute("data-reveal", "in");
  await expect
    .poll(() =>
      firstReveal.evaluate((element) => {
        const style = getComputedStyle(element);
        return `${style.opacity}|${style.transform}`;
      }),
    )
    .toBe("1|none");

  // The lazy tier includes GSAP/ScrollTrigger and Lenis, never a Lenis CSS
  // asset, and no remote runtime requests.
  const scripts = await scriptContents(request, urls);
  const scriptTexts = Array.from(scripts.values());
  expect(scriptTexts.some((text) => GSAP_SIGNATURE.test(text))).toBe(true);
  expect(scriptTexts.some((text) => LENIS_SIGNATURE.test(text))).toBe(true);
  expect(
    urls.filter((url) => /lenis[^/]*\.css/i.test(new URL(url).pathname)),
  ).toEqual([]);
  expect((await lazyTierUrls(request, urls)).size).toBeGreaterThan(0);
});

test("non-home routes request no GSAP, Lenis, or Three lazy tier", async ({
  page,
  request,
}) => {
  for (const route of ["/work", "/work/afritrade-os"]) {
    const urls = trackRequests(page);
    await page.goto(`${BASE_URL}${route}`, { waitUntil: "networkidle" });
    await expect(page.locator(".motion-pause")).toHaveCount(0);
    await expect
      .poll(() =>
        page.evaluate(() =>
          document.documentElement.classList.contains("lenis"),
        ),
      )
      .toBe(false);
    expect(
      await lazyTierUrls(request, urls).then((set) => set.size),
      `${route} must not load the home-only lazy tier`,
    ).toBe(0);
    const scripts = await scriptContents(request, urls);
    const texts = Array.from(scripts.values());
    expect(
      texts.some(
        (text) =>
          GSAP_SIGNATURE.test(text) || LENIS_SIGNATURE.test(text),
      ),
      `${route} must not fetch GSAP or Lenis chunks`,
    ).toBe(false);
  }
});

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("zero-GPU motion tier requests no GSAP or Lenis and keeps content usable", async ({
    page,
    request,
  }) => {
    const urls = trackRequests(page);
    await page.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });

    await expect(page.locator(".experience-poster")).toBeVisible();
    await expect(page.locator("canvas")).toHaveCount(0);
    await expect(page.locator(".motion-pause")).toHaveCount(0);
    await expect(page.locator("h1")).toBeVisible();
    await expect(
      page.locator("html"),
    ).not.toHaveAttribute("data-motion-ready", "true");
    expect(
      await page.evaluate(() =>
        document.documentElement.classList.contains("lenis"),
      ),
    ).toBe(false);

    const lazyUrls = await lazyTierUrls(request, urls);
    expect(Array.from(lazyUrls)).toEqual([]);

    const scripts = await scriptContents(request, urls);
    const texts = Array.from(scripts.values());
    expect(
      texts.some(
        (text) =>
          GSAP_SIGNATURE.test(text) || LENIS_SIGNATURE.test(text),
      ),
    ).toBe(false);

    await page.evaluate(() => window.scrollTo(0, 600));
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  });
});

test("pause control reverts GSAP, returns Lenis to native scrolling, resumes, and resets on navigation", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
  await waitForMotionReady(page);

  const pauseButton = page.getByRole("button", {
    name: "Pause visual effects",
  });
  await expect(pauseButton).toHaveAttribute(
    "title",
    "Pause visual effects",
  );
  await pauseButton.click();

  const resumeButton = page.getByRole("button", {
    name: "Resume visual effects",
  });
  await expect(resumeButton).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(() =>
        document.documentElement.classList.contains("lenis"),
      ),
    )
    .toBe(false);
  await expect(page.locator("html")).not.toHaveAttribute(
    "data-motion-ready",
    "true",
  );
  const pausedState = await page.evaluate(() =>
    Array.from(document.querySelectorAll<HTMLElement>("[data-reveal]")).map(
      (element) => {
        const style = getComputedStyle(element);
        return {
          state: element.dataset.reveal,
          opacity: style.opacity,
          transform: style.transform,
        };
      },
    ),
  );
  expect(pausedState.length).toBeGreaterThan(0);
  expect(
    pausedState.every(
      (item) => item.state === "in" && item.opacity === "1",
    ),
  ).toBe(true);
  expect(
    pausedState.every(
      (item) => item.transform === "none" || item.transform === "matrix(1, 0, 0, 1, 0, 0)",
    ),
  ).toBe(true);

  // Native wheel scrolling is authoritative while paused.
  const viewport = page.viewportSize();
  await page.mouse.move(
    (viewport?.width ?? 390) / 2,
    (viewport?.height ?? 844) / 2,
  );
  // Phase 6: native horizontal scrolling stays authoritative while paused.
  await page.mouse.wheel(400, 0);
  await expect
    .poll(() => page.evaluate(() => window.scrollX))
    .toBeGreaterThan(0);

  await resumeButton.click();
  await expect(pauseButton).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(() =>
        document.documentElement.classList.contains("lenis"),
      ),
    )
    .toBe(true);
  await expect(page.locator("html")).toHaveAttribute(
    "data-motion-ready",
    "true",
  );

  // userPaused resets when leaving and returning to the home route.
  await pauseButton.click();
  await expect(resumeButton).toBeVisible();
  await page.locator('header a[href="/work"]').first().click();
  await page.waitForURL("**/work");
  await expect(page.locator(".motion-pause")).toHaveCount(0);
  await page.locator('header a[href="/"]').first().click();
  await page.waitForURL(`${BASE_URL}/`);
  await expect(
    page.getByRole("button", { name: "Pause visual effects" }),
  ).toBeVisible({ timeout: 30_000 });
});

test("command palette stops Lenis, scrolls results natively, and resumes after close", async ({
  page,
}) => {
  await page.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
  await waitForMotionReady(page);

  await page.keyboard.press("Control+k");
  await expect(
    page.getByRole("dialog", { name: "Command palette" }),
  ).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(() =>
        document.documentElement.classList.contains("lenis-stopped"),
      ),
    )
    .toBe(true);
  expect(await page.evaluate(() => document.body.style.overflow)).toBe(
    "hidden",
  );

  const results = page.locator(".palette-results");
  await expect(results).toHaveAttribute("data-lenis-prevent", "");
  const box = await results.boundingBox();
  expect(box).not.toBeNull();
  if (box) {
    await page.mouse.move(box.x + box.width / 2, box.y + 100);
    const before = await results.evaluate((element) => element.scrollTop);
    await page.mouse.wheel(0, 300);
    await expect
      .poll(() => results.evaluate((element) => element.scrollTop))
      .toBeGreaterThan(before);
  }
  expect(await page.evaluate(() => window.scrollY)).toBe(0);

  await page.keyboard.press("Escape");
  await expect(page.locator(".command-palette")).toHaveCount(0);
  await expect
    .poll(() =>
      page.evaluate(() =>
        document.documentElement.classList.contains("lenis-stopped"),
      ),
    )
    .toBe(false);
  expect(
    await page.evaluate(() =>
      document.documentElement.classList.contains("lenis"),
    ),
  ).toBe(true);
  expect(await page.evaluate(() => document.body.style.overflow)).toBe("");
});

test("skip link, anchor navigation, and keyboard scrolling work under Lenis", async ({
  page,
}) => {
  await page.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
  await waitForMotionReady(page);

  await page.keyboard.press("Tab");
  await expect(page.locator(".skip-link")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#main-content$/);
  expect(await page.evaluate(() => document.activeElement?.id)).toBe(
    "main-content",
  );

  await page.locator('header a[href="/#contact"]').click();
  await expect(page).toHaveURL(/#contact$/);
  await expect
    .poll(() =>
      page.evaluate(() => {
        const target = document.querySelector("#contact");
        if (!target) return 99999;
        // Phase 6 home is a true horizontal track; measure the X offset.
        return Math.abs(target.getBoundingClientRect().left);
      }),
    )
    .toBeLessThan(200);

  await page.evaluate(() => window.scrollTo(0, 0));
  await page.keyboard.press("PageDown");
  await expect
    .poll(() => page.evaluate(() => window.scrollX))
    .toBeGreaterThan(0);
});

test("no-JS leaves all content, reveals, and the SSR poster visible", async ({
  browser,
}) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 },
    colorScheme: "dark",
  });
  const page = await context.newPage();
  try {
    await page.goto(`${BASE_URL}/`, { waitUntil: "load" });
    await expect(page.locator("h1")).toBeVisible();
    await expect(page.locator(".hero .btn-primary")).toBeVisible();
    await expect(page.locator(".experience-poster")).toBeVisible();
    await expect(page.locator(".motion-pause")).toHaveCount(0);
    await expect(page.locator("canvas")).toHaveCount(0);
    await expect(page.locator("#case-studies")).toBeVisible();
    await expect(page.locator(".section-head").first()).toBeVisible();
    const revealOpacity = await page.evaluate(() => {
      const element = document.querySelector<HTMLElement>("[data-reveal]");
      return {
        ready: document.documentElement.hasAttribute("data-motion-ready"),
        opacity: element ? getComputedStyle(element).opacity : null,
      };
    });
    expect(revealOpacity.ready).toBe(false);
    expect(revealOpacity.opacity).toBe("1");
  } finally {
    await context.close();
  }
});
