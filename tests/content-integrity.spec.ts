import fs from "node:fs";
import path from "node:path";

import { expect, test } from "@playwright/test";

import { identity } from "../src/data/contact";
import {
  flagshipCaseStudies,
  forkReferenceProjects,
  forkReferenceRepositories,
  getWorkStaticParams,
  githubSnapshotData,
  githubSnapshotMeta,
  languageEvidence,
  languageEvidenceByCategory,
  languageEvidenceSummary,
  originalRepositories,
  privateEngagements,
  repositoryProjects,
  workCounts,
} from "../src/data/portfolio";

function sourceFiles(directory: string): string[] {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(directory, entry.name);
    return entry.isDirectory() ? sourceFiles(fullPath) : [fullPath];
  });
}

test("verified snapshot completeness and modeled counts stay consistent", () => {
  expect(githubSnapshotData.source.username).toBe(identity.githubUsername);
  expect(githubSnapshotMeta.authenticated).toBe(true);
  expect(githubSnapshotData.completeness.languageBreakdownsFailed).toBe(0);
  expect(githubSnapshotData.completeness.readmesFailed).toBe(0);
  expect(githubSnapshotData.completeness.languageBreakdownsVerified).toBe(
    githubSnapshotData.completeness.repositoryCount,
  );
  expect(githubSnapshotData.completeness.readmesVerified).toBe(
    githubSnapshotData.completeness.readmesRequested,
  );
  expect(
    githubSnapshotData.repositories.every(
      (repository) => repository.languagesStatus === "verified",
    ),
  ).toBe(true);
  expect(
    githubSnapshotData.readmes.every((readme) => readme.status === "verified"),
  ).toBe(true);

  expect(workCounts.publicRepositories).toBe(
    githubSnapshotData.repositories.length,
  );
  expect(originalRepositories.length + forkReferenceRepositories.length).toBe(
    githubSnapshotData.repositories.length,
  );
  expect(originalRepositories.length + forkReferenceRepositories.length).toBe(
    repositoryProjects.length,
  );
  expect(forkReferenceProjects.every((project) => project.ownership === "fork-reference")).toBe(
    true,
  );
  expect(
    Object.values(githubSnapshotData.completeness.categoryCounts).reduce(
      (sum, count) => sum + count,
      0,
    ),
  ).toBe(githubSnapshotData.repositories.length);

  const slugs = getWorkStaticParams().map(({ slug }) => slug);
  expect(new Set(slugs).size).toBe(slugs.length);
  expect(slugs).toHaveLength(
    flagshipCaseStudies.length + repositoryProjects.length,
  );
});

test("welcome language evidence aggregates only verified snapshot bytes", () => {
  const verifiedByteTotal = githubSnapshotData.repositories
    .filter((repository) => repository.languagesStatus === "verified")
    .flatMap((repository) => Object.values(repository.languages))
    .filter((bytes) => Number.isFinite(bytes) && bytes > 0)
    .reduce((sum, bytes) => sum + bytes, 0);

  expect(languageEvidenceSummary.totalBytes).toBe(verifiedByteTotal);
  expect(
    languageEvidence.reduce((sum, entry) => sum + entry.bytes, 0),
  ).toBe(verifiedByteTotal);
  expect(
    languageEvidence.reduce((sum, entry) => sum + entry.share, 0),
  ).toBeCloseTo(1, 6);
  expect(languageEvidenceSummary.repositoriesVerified).toBe(
    githubSnapshotData.completeness.languageBreakdownsVerified,
  );
  expect(languageEvidenceSummary.repositoriesWithLanguages).toBeLessThanOrEqual(
    languageEvidenceSummary.repositoriesVerified,
  );
  for (let index = 1; index < languageEvidence.length; index += 1) {
    const previous = languageEvidence[index - 1];
    const current = languageEvidence[index];
    expect(previous?.bytes ?? 0).toBeGreaterThanOrEqual(current?.bytes ?? 0);
  }
  for (const entries of Object.values(languageEvidenceByCategory)) {
    expect(entries.length).toBeGreaterThan(0);
    expect(
      entries.reduce((sum, entry) => sum + entry.share, 0),
    ).toBeCloseTo(1, 6);
  }
});

test("content integrity boundaries remain enforced in verified data", () => {
  expect(identity.primaryAction).toMatchObject({
    label: "View selected work",
    href: "/work",
  });
  expect(identity.education.institution).toBe("University of Eldoret");

  for (const study of flagshipCaseStudies) {
    expect(study.outcomeStatus).toBe("Not Yet Measured");
    expect(study.measuredOutcome).toBeNull();
  }

  const d2i = flagshipCaseStudies.find(
    (study) => study.slug === "d2i-school-management-system",
  );
  expect(d2i?.proofStatus).toBe("In Discovery");
  expect(d2i?.verifiedCapabilities).toEqual([]);
  expect(d2i?.verification).toBe("unreachable");

  const afritrade = flagshipCaseStudies.find(
    (study) => study.slug === "afritrade-os",
  );
  expect(afritrade?.simulationDisclosure).toContain("simulators");
  expect(afritrade?.proofStatus).toBe("Live Prototype");

  expect(privateEngagements).toHaveLength(2);
  for (const engagement of privateEngagements) {
    expect(engagement.proofStatus).toBe("Private Deployment");
    expect(engagement.measuredOutcome).toBeNull();
    expect(engagement.disclosure).toContain("withheld");
  }
});

test("application source respects banned API, rendering, and privacy boundaries", () => {
  const files = sourceFiles("src")
    .filter((file) => /\.(?:ts|tsx)$/.test(file))
    .map((file) => ({
      file,
      text: fs.readFileSync(file, "utf8"),
    }));

  const bannedImports: string[] = [];
  const bannedApis: string[] = [];
  const privacyMatches: string[] = [];
  const spatialImporters: string[] = [];
  const spatialPathPrefix = "src/components/spatial/";
  const motionPathPrefix = "src/components/motion/";
  const serverEligibilityImporters: string[] = [];
  const serverStateImporters: string[] = [];

  const isThreeSpecifier = (specifier: string): boolean =>
    specifier === "three" || specifier.startsWith("three/");
  const isApprovedThreeSpecifier = (specifier: string): boolean =>
    specifier === "three/webgpu" ||
    specifier === "three/tsl" ||
    specifier === "three/addons/tsl/display/BloomNode.js";
  const isGsapSpecifier = (specifier: string): boolean =>
    specifier === "gsap" || specifier.startsWith("gsap/");
  const isLenisSpecifier = (specifier: string): boolean =>
    specifier === "lenis" || specifier.startsWith("lenis/");

  for (const { file, text } of files) {
    const importSpecifiers = Array.from(
      text.matchAll(/\b(?:from|import|require)\s*\(?\s*["']([^"']+)["']/g),
      (match) => match[1] ?? "",
    );
    const isClientModule = /^\s*["']use client["']/m.test(text);
    for (const specifier of importSpecifiers) {
      // Three.js/TSL is allowed only inside src/components/spatial/**, and
      // even there only the approved webgpu/tsl/BloomNode entry points (never
      // legacy bare "three" or arbitrary addons).
      if (isThreeSpecifier(specifier)) {
        if (!isApprovedThreeSpecifier(specifier)) {
          bannedImports.push(`${file}: unapproved Three entry ${specifier}`);
        }
        if (!file.startsWith(spatialPathPrefix)) {
          bannedImports.push(`${file}: ${specifier}`);
        }
      }
      // GSAP/Lenis (including subpaths) is allowed only inside
      // src/components/motion/**.
      if (
        (isGsapSpecifier(specifier) || isLenisSpecifier(specifier)) &&
        !file.startsWith(motionPathPrefix)
      ) {
        bannedImports.push(`${file}: ${specifier}`);
      }
      // Reverse-import guards: the motion layer must not reach into the GPU
      // island, and the spatial island must not reach into motion libraries.
      if (
        file.startsWith(motionPathPrefix) &&
        (isThreeSpecifier(specifier) || specifier.includes("components/spatial"))
      ) {
        bannedImports.push(`${file}: reverse import ${specifier}`);
      }

      if (specifier.includes("spatial")) {
        const allowedEligibility =
          specifier === "@/lib/spatial-eligibility";
        const allowedMount =
          file === "src/components/experience-scene-mount.tsx" &&
          specifier === "./spatial/SpatialHero";
        const allowedWelcomeMount =
          file === "src/components/welcome-portrait-mount.tsx" &&
          specifier === "./spatial/WelcomePortrait";
        const allowedWelcomeMotionMount =
          file === "src/components/welcome-motion-mount.tsx" &&
          specifier === "./motion/AtriumMotion";
        const allowedHomeMotionMount =
          file === "src/components/home-cinematic-mount.tsx" &&
          specifier === "./motion/HomeCinematicMotion";
        if (
          !file.startsWith(spatialPathPrefix) &&
          !allowedEligibility &&
          !allowedMount &&
          !allowedWelcomeMount &&
          !allowedWelcomeMotionMount &&
          !allowedHomeMotionMount
        ) {
          spatialImporters.push(`${file}: ${specifier}`);
        }
        if (allowedEligibility && !isClientModule) {
          serverEligibilityImporters.push(`${file}: ${specifier}`);
        }
      }
      if (
        (specifier === "@/lib/experience-state" ||
          /(?:^|\/)experience-state(?:\.ts)?$/.test(specifier)) &&
        !isClientModule
      ) {
        serverStateImporters.push(`${file}: ${specifier}`);
      }
    }
    const apiMatches = text.match(/\b(?:EffectComposer|Clock|renderAsync)\b/g);
    if (apiMatches) {
      bannedApis.push(`${file}: ${apiMatches.join(", ")}`);
    }
    const leaked = text.match(/COM\/[0-9]|ghp_|github_pat_/g);
    if (leaked) {
      privacyMatches.push(`${file}: ${leaked.join(", ")}`);
    }
  }

  expect(bannedImports).toEqual([]);
  expect(bannedApis).toEqual([]);
  expect(privacyMatches).toEqual([]);
  expect(spatialImporters).toEqual([]);
  expect(serverEligibilityImporters).toEqual([]);
  expect(serverStateImporters).toEqual([]);

  // No source module outside the spatial island imports Three.js/TSL, and
  // none outside the motion island imports GSAP/Lenis.
  const threeImporters = files
    .filter(({ text }) =>
      /from\s+["']three(?:\/|["'])/.test(text),
    )
    .map(({ file }) => file);
  expect(
    threeImporters.every((file) => file.startsWith(spatialPathPrefix)),
  ).toBe(true);

  const motionImporters = files
    .filter(({ text }) => /from\s+["'](?:gsap|lenis)(?:\/|["'])/.test(text))
    .map(({ file }) => file);
  expect(
    motionImporters.every((file) => file.startsWith(motionPathPrefix)),
  ).toBe(true);

  // Clients render scene summary attributes exclusively from the verified
  // scene descriptor, never hard-coded counts.
  const runtimeSource = fs.readFileSync(
    "src/components/spatial/spatial-scene-runtime.ts",
    "utf8",
  );
  for (const key of [
    "repositories",
    "originals",
    "forks",
    "caseStudies",
    "categories",
  ] as const) {
    expect(runtimeSource).toContain(`spec.summary.${key}`);
  }
  expect(runtimeSource).toContain("spec.summary.caseStudyStates");
  expect(runtimeSource).toContain("spec.summary.d2iTreatment");
  expect(runtimeSource).not.toMatch(
    /dataset\.scene(?:Repositories|Originals|Forks|CaseStudies|Categories)\s*=\s*["'`]?\d/,
  );

  // `/work` and `/work/[slug]` are CSS-only art direction: no client motion
  // or GPU imports in their route/detail modules.
  for (const workFile of [
    path.join("src", "app", "work", "page.tsx"),
    path.join("src", "app", "work", "[slug]", "page.tsx"),
    path.join("src", "components", "case-study-detail.tsx"),
    path.join("src", "components", "repository-detail.tsx"),
  ]) {
    const text = fs.readFileSync(workFile, "utf8");
    expect(text, `${workFile} must stay CSS-only`).not.toMatch(
      /from\s+["'](?:three|gsap|lenis)|SpatialHero|MotionEnhancement|spatial\/|motion\//,
    );
  }

  // Shared client state/scene modules are framework-free and never import
  // rendering or motion libraries.
  for (const shared of [
    "src/lib/spatial-eligibility.ts",
    "src/lib/experience-state.ts",
    "src/lib/experience-scene-spec.ts",
    "src/lib/adaptive-pixel-ratio.ts",
  ]) {
    const text = fs.readFileSync(shared, "utf8");
    expect(text, `${shared} imports no library`).not.toMatch(
      /from\s+["'](?:three|gsap|lenis)/,
    );
  }
  expect(
    /^\s*["']use client["']/m.test(
      fs.readFileSync("src/lib/spatial-eligibility.ts", "utf8"),
    ),
  ).toBe(true);
  expect(
    /^\s*["']use client["']/m.test(
      fs.readFileSync("src/lib/experience-state.ts", "utf8"),
    ),
  ).toBe(true);

  expect(
    files
      .filter(({ text }) => /^\s*["']use client["']/m.test(text))
      .map(({ file }) => file)
      .sort(),
  ).toEqual([
    path.join("src", "components", "command-palette.tsx"),
    path.join("src", "components", "experience-scene-mount.tsx"),
    path.join("src", "components", "home-cinematic-mount.tsx"),
    path.join("src", "components", "motion-pause-control.tsx"),
    path.join("src", "components", "motion", "AtriumMotion.tsx"),
    path.join("src", "components", "motion", "HomeCinematicMotion.tsx"),
    path.join("src", "components", "motion", "MotionEnhancement.tsx"),
    path.join("src", "components", "motion", "MotionEnhancementMount.tsx"),
    path.join("src", "components", "route-backdrop.tsx"),
    path.join("src", "components", "spatial", "SpatialHero.tsx"),
    path.join("src", "components", "spatial", "WebGLScene.tsx"),
    path.join("src", "components", "spatial", "WebGPUScene.tsx"),
    path.join("src", "components", "spatial", "WelcomePortrait.tsx"),
    path.join("src", "components", "spatial", "atrium-points-runtime.ts"),
    path.join("src", "components", "spatial", "portrait-scene-runtime.ts"),
    path.join("src", "components", "spatial", "portrait-scene.tsx"),
    path.join("src", "components", "spatial", "spatial-scene-runtime.ts"),
    path.join("src", "components", "spatial", "spatial-scene.tsx"),
    path.join("src", "components", "theme-toggle.tsx"),
    path.join("src", "components", "welcome-motion-mount.tsx"),
    path.join("src", "components", "welcome-portrait-mount.tsx"),
    path.join("src", "lib", "experience-state.ts"),
    path.join("src", "lib", "spatial-eligibility.ts"),
  ]);

  // The motion island must stay lazy, non-pinning, and free of text
  // splitting or Lenis CSS imports (hand-authored rules live in globals.css).
  const motionDir = path.join("src", "components", "motion");
  const motionFiles = sourceFiles(motionDir);
  expect(motionFiles.length).toBeGreaterThanOrEqual(2);
  for (const file of motionFiles) {
    const text = fs.readFileSync(file, "utf8");
    expect(text, `${file} must not split text`).not.toMatch(/\bSplitText\b/);
    expect(text, `${file} must not pin or create pin-spacers`).not.toMatch(
      /\bpin\s*:|\bpinSpacer\b|\bpin-spacer\b/,
    );
    expect(text, `${file} must not import Lenis CSS`).not.toContain(
      "lenis/dist/lenis.css",
    );
  }
  const motionMountText = fs.readFileSync(
    path.join(motionDir, "MotionEnhancementMount.tsx"),
    "utf8",
  );
  expect(motionMountText).toContain("resolveSpatialTier");
  expect(motionMountText).toContain('import("./MotionEnhancement")');
  expect(motionMountText).not.toMatch(/from\s+["'](?:gsap|lenis)/);
  const motionSource = fs.readFileSync(
    path.join(motionDir, "MotionEnhancement.tsx"),
    "utf8",
  );
  expect(motionSource).toContain('from "gsap"');
  expect(motionSource).toContain('from "gsap/ScrollTrigger"');
  expect(motionSource).toContain('from "lenis"');
  expect(motionSource).toContain("autoRaf: false");
  expect(motionSource).toContain("syncTouch: false");
  expect(motionSource).toContain("anchors: false");
  expect(motionSource).toContain('closest("[data-lenis-prevent]")');
  expect(motionSource).toContain("gsap.ticker.lagSmoothing(0)");

  // The home band wires the GPU mount only (Phase 6 moved the home motion
  // island to the sanctioned home-cinematic-mount thin wrapper), and the
  // header hosts the home-only pause control.
  const bandText = fs.readFileSync(
    path.join("src", "components", "experience-band.tsx"),
    "utf8",
  );
  expect(bandText).not.toContain("MotionEnhancementMount");
  const homeCinematicMountText = fs.readFileSync(
    path.join("src", "components", "home-cinematic-mount.tsx"),
    "utf8",
  );
  expect(homeCinematicMountText).toContain('import("./motion/HomeCinematicMotion")');
  const headerText = fs.readFileSync(
    path.join("src", "components", "site-header.tsx"),
    "utf8",
  );
  expect(headerText).toContain("MotionPauseControl");

  expect(
    files
      .filter(({ text }) => text.includes("dangerouslySetInnerHTML"))
      .map(({ file }) => file)
      .sort(),
  ).toEqual([path.join("src", "app", "layout.tsx")]);

  const snapshotText = fs.readFileSync(
    "src/data/github-snapshot.json",
    "utf8",
  );
  expect(snapshotText).not.toMatch(/COM\/[0-9]/);
  expect(snapshotText).not.toMatch(/ghp_|github_pat_/);
  expect(snapshotText).not.toMatch(/GITHUB_(?:TOKEN|ACCESS_TOKEN)/);
});
