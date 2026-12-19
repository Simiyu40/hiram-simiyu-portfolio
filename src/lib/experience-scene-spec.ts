export type SceneOwnership = "original" | "fork-reference";

export type SceneCaseTreatment = "recorded" | "discovery-unlit";

export interface SceneRepositoryInput {
  readonly id: string;
  readonly name: string;
  readonly category: string;
  readonly ownership: SceneOwnership;
}

export interface SceneCaseStudyInput {
  readonly id: string;
  readonly slug: string;
  readonly title: string;
  readonly proofStatus: string;
  readonly verification: "verified-live" | "unreachable" | "private";
}

export interface SceneCategoryInput {
  readonly category: string;
  readonly count: number;
}

/**
 * Serialized public data props derived from `src/data/portfolio.ts`. This is
 * the only input the pure scene builder receives.
 */
export interface ExperienceSceneData {
  readonly repositories: readonly SceneRepositoryInput[];
  readonly caseStudies: readonly SceneCaseStudyInput[];
  readonly categories: readonly SceneCategoryInput[];
}

export interface ScenePosition {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface SceneRepositoryNode {
  readonly id: string;
  readonly name: string;
  readonly category: string;
  readonly ownership: SceneOwnership;
  readonly clusterIndex: number;
  readonly position: ScenePosition;
  readonly scale: number;
  readonly opacity: number;
  readonly phase: number;
}

export interface SceneCaseStudyMarker {
  readonly id: string;
  readonly slug: string;
  readonly title: string;
  readonly proofStatus: string;
  readonly verification: SceneCaseStudyInput["verification"];
  readonly proofEligible: boolean;
  readonly treatment: SceneCaseTreatment;
  readonly position: ScenePosition;
}

export interface SceneCategoryCluster {
  readonly category: string;
  readonly count: number;
  readonly index: number;
  readonly position: ScenePosition;
  readonly rotation: number;
}

export interface SceneSpecSummary {
  readonly repositories: number;
  readonly originals: number;
  readonly forks: number;
  readonly caseStudies: number;
  readonly categories: number;
  readonly caseStudyStates: string;
  readonly d2iTreatment: SceneCaseTreatment | "none";
}

export interface ExperienceSceneSpec {
  readonly nodes: {
    readonly repositories: readonly SceneRepositoryNode[];
    readonly caseStudies: readonly SceneCaseStudyMarker[];
    readonly clusters: readonly SceneCategoryCluster[];
  };
  readonly summary: SceneSpecSummary;
}

const CLUSTER_RADIUS = 1.52;
const ORIGINAL_RING = 0.46;
const FORK_RING = 0.72;

function tokenize(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function clusterSlot(index: number, total: number): ScenePosition {
  if (total <= 0) return { x: 0, y: 0, z: -0.15 };
  const angle = -Math.PI / 2 + (index / total) * Math.PI * 2;
  return {
    x: Math.round(Math.cos(angle) * CLUSTER_RADIUS * 1000) / 1000,
    y: Math.round(Math.sin(angle) * CLUSTER_RADIUS * 1000) / 1000,
    z: index % 2 === 0 ? 0 : -0.2,
  };
}

function caseStudySlot(
  index: number,
  treatment: SceneCaseTreatment,
): ScenePosition {
  if (treatment === "discovery-unlit") {
    return { x: 0, y: -1.32 - index * 0.06, z: -0.15 };
  }
  const recordedIndex = index % 2;
  const sign = recordedIndex === 0 ? -1 : 1;
  return {
    x: sign * (1.05 + (index % 3) * 0.04),
    y: 1.16 - (index % 2) * 0.04,
    z: 0.42,
  };
}

function treatmentFor(input: SceneCaseStudyInput): SceneCaseTreatment {
  const proofEligible =
    input.verification === "verified-live" &&
    input.proofStatus.trim().toLowerCase() !== "in discovery";
  return proofEligible ? "recorded" : "discovery-unlit";
}

/**
 * Pure, deterministic builder for the semantic lattice. No DOM, mutable state,
 * or library imports: the SSR page serializes verified data props and the
 * client runtime renders strictly from this descriptor.
 */
export function buildExperienceSceneSpec(
  data: ExperienceSceneData,
): ExperienceSceneSpec {
  const categoryNames = data.categories.map((category) => category.category);
  if (new Set(categoryNames).size !== categoryNames.length) {
    throw new Error("Experience scene categories must be unique");
  }

  const declaredCounts = new Map(
    data.categories.map((category) => [category.category, category.count]),
  );
  const actualCounts = new Map<string, number>();
  const seenRepositoryIds = new Set<string>();
  for (const repository of data.repositories) {
    if (seenRepositoryIds.has(repository.id)) {
      throw new Error(`Duplicate repository node: ${repository.id}`);
    }
    seenRepositoryIds.add(repository.id);
    if (!declaredCounts.has(repository.category)) {
      throw new Error(
        `Repository ${repository.name} references an unverified category: ${repository.category}`,
      );
    }
    actualCounts.set(
      repository.category,
      (actualCounts.get(repository.category) ?? 0) + 1,
    );
  }
  for (const category of data.categories) {
    if ((actualCounts.get(category.category) ?? 0) !== category.count) {
      throw new Error(
        `Category count mismatch for ${category.category}: declared ${category.count}, found ${actualCounts.get(category.category) ?? 0}`,
      );
    }
  }

  const categoryIndex = new Map(
    categoryNames.map((category, index) => [category, index]),
  );
  const perClusterIndex = new Map<string, number>();
  const repositories: SceneRepositoryNode[] = data.repositories.map(
    (repository, index) => {
      const clusterIndex = categoryIndex.get(repository.category);
      if (clusterIndex === undefined) {
        throw new Error(`Missing cluster for ${repository.category}`);
      }
      const cluster = clusterSlot(clusterIndex, categoryNames.length);
      const localIndex = perClusterIndex.get(repository.category) ?? 0;
      perClusterIndex.set(repository.category, localIndex + 1);
      const clusterCount = declaredCounts.get(repository.category) ?? 1;
      const angle =
        (localIndex / Math.max(clusterCount, 1)) * Math.PI * 2 +
        (repository.ownership === "fork-reference" ? 0.28 : 0);
      const ring =
        repository.ownership === "fork-reference" ? FORK_RING : ORIGINAL_RING;
      const isFork = repository.ownership === "fork-reference";
      return {
        id: repository.id,
        name: repository.name,
        category: repository.category,
        ownership: repository.ownership,
        clusterIndex,
        position: {
          x: Math.round((cluster.x + Math.cos(angle) * ring) * 1000) / 1000,
          y: Math.round((cluster.y + Math.sin(angle) * ring) * 1000) / 1000,
          z: Math.round((cluster.z + (isFork ? -0.28 : 0.34)) * 1000) / 1000,
        },
        scale: isFork ? 0.72 : 1,
        opacity: isFork ? 0.48 : 0.96,
        phase: Math.round(((index * 0.37) % (Math.PI * 2)) * 1000) / 1000,
      };
    },
  );

  const caseStudies: SceneCaseStudyMarker[] = data.caseStudies.map(
    (study, index) => {
      const treatment = treatmentFor(study);
      return {
        id: study.id,
        slug: study.slug,
        title: study.title,
        proofStatus: study.proofStatus,
        verification: study.verification,
        proofEligible: treatment === "recorded",
        treatment,
        position: caseStudySlot(index, treatment),
      };
    },
  );

  const clusters: SceneCategoryCluster[] = data.categories.map(
    (category, index) => ({
      category: category.category,
      count: category.count,
      index,
      position: clusterSlot(index, data.categories.length),
      rotation: Math.round(Math.cos(index * 1.3) * 0.4 * 1000) / 1000,
    }),
  );

  const discoveryMarker = caseStudies.find(
    (marker) => marker.treatment === "discovery-unlit",
  );
  const caseStudyStates = caseStudies
    .map(
      (marker) =>
        `${tokenize(marker.slug)}=${tokenize(marker.proofStatus)}:${marker.verification}:${marker.treatment}`,
    )
    .join(";");

  return {
    nodes: {
      repositories,
      caseStudies,
      clusters,
    },
    summary: {
      repositories: repositories.length,
      originals: repositories.filter(
        (node) => node.ownership === "original",
      ).length,
      forks: repositories.filter(
        (node) => node.ownership === "fork-reference",
      ).length,
      caseStudies: caseStudies.length,
      categories: clusters.length,
      caseStudyStates,
      d2iTreatment: discoveryMarker?.treatment ?? "none",
    },
  };
}
