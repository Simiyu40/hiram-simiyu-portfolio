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
  for (const { file, text } of files) {
    const importSpecifiers = Array.from(
      text.matchAll(/\b(?:from|import|require)\s*\(?\s*["']([^"']+)["']/g),
      (match) => match[1] ?? "",
    );
    for (const specifier of importSpecifiers) {
      const isThreeSpecifier =
        specifier === "three" || specifier.startsWith("three/");
      const bannedEverywhere = isThreeSpecifier ||
        specifier === "gsap" ||
        specifier === "lenis";
      if (bannedEverywhere && !file.startsWith(spatialPathPrefix)) {
        bannedImports.push(`${file}: ${specifier}`);
      }
      if (
        !file.startsWith(spatialPathPrefix) &&
        specifier.includes("spatial") &&
        !specifier.endsWith("SpatialHeroMount")
      ) {
        spatialImporters.push(`${file}: ${specifier}`);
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

  expect(
    files
      .filter(({ text }) => /^\s*["']use client["']/m.test(text))
      .map(({ file }) => file)
      .sort(),
  ).toEqual([
    path.join("src", "components", "command-palette.tsx"),
    path.join("src", "components", "spatial", "SpatialHero.tsx"),
    path.join("src", "components", "spatial", "SpatialHeroMount.tsx"),
    path.join("src", "components", "spatial", "WebGLScene.tsx"),
    path.join("src", "components", "spatial", "WebGPUScene.tsx"),
    path.join("src", "components", "spatial", "spatial-scene.tsx"),
    path.join("src", "components", "theme-toggle.tsx"),
  ]);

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
