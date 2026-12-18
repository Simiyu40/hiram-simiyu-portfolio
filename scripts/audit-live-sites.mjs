import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { chromium } from "@playwright/test";

const TARGETS = [
  {
    slug: "afritradeos",
    url: "https://afritradeos.website/",
    focus: "SSR completeness, visible product features, simulated-rail disclosure",
  },
  {
    slug: "kipririabreeze",
    url: "https://kipririabreeze.website/",
    focus: "SSR counters, contact-channel consistency, currency labels, rendered semantics",
  },
  {
    slug: "d2i-school-management-system",
    url: "https://d2i-school-management-system.vercel.app/",
    focus: "Deployment availability and verified feature inventory",
  },
];

const ARTIFACT_ROOT = path.join(process.cwd(), ".artifacts", "live-audit");
const OUTPUT_PATH = path.join(ARTIFACT_ROOT, "site-audit.json");

function errorMessage(error) {
  if (error instanceof Error) return error.message;
  return String(error);
}

function stripHtml(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&#x27;|&#39;/gi, "'")
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, " ")
    .trim();
}

function extractTitle(html) {
  return html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.trim() ?? null;
}

async function captureRaw(target) {
  const startedAt = new Date().toISOString();
  try {
    const response = await fetch(target.url, {
      redirect: "follow",
      headers: { "User-Agent": "hiram-portfolio-audit/0.1.0" },
      signal: AbortSignal.timeout(25_000),
    });
    const html = await response.text();
    const rawPath = path.join(ARTIFACT_ROOT, target.slug, "raw.html");
    await mkdir(path.dirname(rawPath), { recursive: true });
    await writeFile(rawPath, html, "utf8");

    return {
      status: "verified",
      startedAt,
      requestedUrl: target.url,
      finalUrl: response.url,
      httpStatus: response.status,
      contentType: response.headers.get("content-type"),
      title: extractTitle(html),
      htmlBytes: new TextEncoder().encode(html).length,
      text: stripHtml(html).slice(0, 30_000),
      rawHtmlPath: path.relative(process.cwd(), rawPath),
      error: null,
    };
  } catch (error) {
    return {
      status: "unreachable",
      startedAt,
      requestedUrl: target.url,
      finalUrl: null,
      httpStatus: null,
      contentType: null,
      title: null,
      htmlBytes: null,
      text: "",
      rawHtmlPath: null,
      error: errorMessage(error),
    };
  }
}

async function captureRendered(browser, target) {
  if (!browser) {
    return {
      status: "not-run",
      error: "Playwright Chromium was unavailable; raw HTML was still captured.",
    };
  }

  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    colorScheme: "dark",
  });
  const page = await context.newPage();
  const consoleErrors = [];
  const failedRequests = [];

  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });
  page.on("requestfailed", (request) => {
    failedRequests.push({
      url: request.url(),
      error: request.failure()?.errorText ?? "unknown request failure",
    });
  });

  try {
    const response = await page.goto(target.url, {
      waitUntil: "domcontentloaded",
      timeout: 30_000,
    });
    await page.waitForLoadState("load", { timeout: 20_000 }).catch(() => {});
    await page.waitForTimeout(3_000);

    const rendered = await page.evaluate(() => {
      const visibleText = document.body?.innerText ?? "";
      const links = [...document.querySelectorAll("a")].map((anchor) => ({
        text: (anchor.innerText || anchor.getAttribute("aria-label") || "").trim().replace(/\s+/g, " ").slice(0, 160),
        href: anchor.href,
      }));
      return {
        title: document.title,
        finalUrl: location.href,
        readyState: document.readyState,
        textLength: visibleText.length,
        text: visibleText.slice(0, 30_000),
        headings: [...document.querySelectorAll("h1,h2,h3")]
          .map((heading) => (heading.innerText || "").trim())
          .filter(Boolean)
          .slice(0, 100),
        links: links.slice(0, 250),
        phones: [...new Set(visibleText.match(/(?:\+?254|0)\s?\d[\d\s-]{7,}\d/g) ?? [])],
        currencies: [...new Set(visibleText.match(/\b(?:KES|KSh|Ksh|USD|EUR)\b/g) ?? [])],
        zeroCounters: [...new Set(visibleText.match(/\b0\s*(?:\+|★|m)\b[^\n]{0,80}/g) ?? [])],
        canvasCount: document.querySelectorAll("canvas").length,
        formCount: document.forms.length,
        imagesMissingAlt: [...document.images].filter((image) => !image.hasAttribute("alt")).length,
        htmlBytes: new TextEncoder().encode(document.documentElement.outerHTML).length,
      };
    });

    const renderedPath = path.join(ARTIFACT_ROOT, target.slug, "rendered.html");
    const screenshotPath = path.join(ARTIFACT_ROOT, target.slug, "desktop.png");
    await mkdir(path.dirname(renderedPath), { recursive: true });
    await writeFile(renderedPath, await page.content(), "utf8");
    await page.screenshot({ path: screenshotPath, fullPage: false });

    return {
      status: "verified",
      httpStatus: response?.status() ?? null,
      renderedHtmlPath: path.relative(process.cwd(), renderedPath),
      screenshotPath: path.relative(process.cwd(), screenshotPath),
      consoleErrors,
      failedRequests,
      ...rendered,
    };
  } catch (error) {
    return {
      status: "unreachable",
      error: errorMessage(error),
      consoleErrors,
      failedRequests,
    };
  } finally {
    await context.close();
  }
}

async function main() {
  await mkdir(ARTIFACT_ROOT, { recursive: true });

  let browser = null;
  let browserError = null;
  try {
    const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH?.trim();
    browser = await chromium.launch({
      headless: true,
      ...(executablePath ? { executablePath } : {}),
    });
  } catch (error) {
    browserError = errorMessage(error);
  }

  const results = [];
  for (const target of TARGETS) {
    const raw = await captureRaw(target);
    const rendered = await captureRendered(browser, target);
    results.push({ ...target, auditedAt: new Date().toISOString(), raw, rendered });
  }

  if (browser) await browser.close();

  const output = {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    browser: browser ? "chromium" : "unavailable",
    browserError,
    targets: results,
  };

  await writeFile(OUTPUT_PATH, `${JSON.stringify(output, null, 2)}\n`, "utf8");
  console.log(`Saved live-site audit to ${path.relative(process.cwd(), OUTPUT_PATH)}`);
  for (const result of results) {
    console.log(
      `${result.slug}: raw=${result.raw.status}/${result.raw.httpStatus ?? "no status"}, rendered=${result.rendered.status}`,
    );
  }
}

main().catch((error) => {
  console.error(errorMessage(error));
  process.exitCode = 1;
});
