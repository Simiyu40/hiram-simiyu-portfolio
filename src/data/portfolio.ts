import githubSnapshot from "./github-snapshot.json";

export const GITHUB_CATEGORIES = [
  "Blockchain & Smart Contracts",
  "Systems & Infrastructure",
  "Web Design & Full-Stack",
] as const;

export type GithubCategory = (typeof GITHUB_CATEGORIES)[number];

export type ProofStatus =
  | "Live Prototype"
  | "Production Client"
  | "Simulated Rails"
  | "In Discovery"
  | "Private Deployment";

export type VerificationState = "verified-live" | "unreachable" | "private";

interface GithubLicenseSnapshot {
  readonly key: string;
  readonly name: string;
  readonly spdxId: string | null;
}

interface GithubRepositorySnapshot {
  readonly id: number;
  readonly name: string;
  readonly fullName: string;
  readonly description: string | null;
  readonly htmlUrl: string;
  readonly homepage: string | null;
  readonly language: string | null;
  readonly topics: string[];
  readonly stargazersCount: number;
  readonly forksCount: number;
  readonly openIssuesCount: number;
  readonly isFork: boolean;
  readonly isArchived: boolean;
  readonly visibility: string;
  readonly defaultBranch: string;
  readonly license: GithubLicenseSnapshot | null;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly pushedAt: string | null;
  readonly category: string;
  readonly languages: Record<string, number>;
  readonly languagesStatus: string;
  readonly languagesError: string | null;
}

export interface GithubReadmeSnapshot {
  readonly repository: string;
  readonly status: string;
  readonly path: string | null;
  readonly htmlUrl: string;
  readonly content: string | null;
  readonly truncated: boolean;
  readonly error: string | null;
}

export interface GithubSnapshot {
  readonly schemaVersion: number;
  readonly generatedAt: string;
  readonly source: {
    readonly username: string;
    readonly profileUrl: string;
    readonly repositoriesUrl: string;
    readonly authenticated: boolean;
    readonly readmeSelection: string;
  };
  readonly profile: {
    readonly login: string;
    readonly name: string | null;
    readonly bio: string | null;
    readonly company: string | null;
    readonly blog: string | null;
    readonly location: string | null;
    readonly publicRepos: number;
    readonly followers: number;
    readonly following: number;
    readonly createdAt: string;
    readonly updatedAt: string;
    readonly avatarUrl: string;
    readonly htmlUrl: string;
  };
  readonly completeness: {
    readonly repositoryCount: number;
    readonly languageBreakdownsVerified: number;
    readonly languageBreakdownsFailed: number;
    readonly readmesRequested: number;
    readonly readmesVerified: number;
    readonly readmesFailed: number;
    readonly categoryCounts: Record<string, number>;
    readonly notes: string[];
  };
  readonly rateLimit: {
    readonly limit: number;
    readonly remaining: number;
    readonly resetAt: string;
  };
  readonly repositories: GithubRepositorySnapshot[];
  readonly readmes: GithubReadmeSnapshot[];
}

export interface VerifiedGithubRepository
  extends Omit<GithubRepositorySnapshot, "category"> {
  readonly category: GithubCategory;
  readonly ownership: "original" | "fork-reference";
}

export interface LanguageShare {
  readonly name: string;
  readonly bytes: number;
  readonly share: number;
}

export interface RepositoryProject extends VerifiedGithubRepository {
  readonly slug: string;
  readonly detailPath: string;
  readonly readme: GithubReadmeSnapshot | null;
  readonly readmeTitle: string | null;
  readonly readmeSummary: string | null;
  readonly displaySummary: string;
  readonly summarySource: "github-description" | "readme" | "none";
  readonly languagesDetailed: readonly LanguageShare[];
  readonly curationNote: string | null;
}

export interface FlagshipPublicRepository {
  readonly name: string;
  readonly rationale: string;
}

export interface RepositoryCurationReview {
  readonly name: string;
  readonly rationale: string;
}

export interface VerifiedCaseStudy {
  readonly id: string;
  readonly slug: string;
  readonly caseStudyPath: string;
  readonly title: string;
  readonly summary: string;
  readonly proofStatus: ProofStatus;
  readonly verification: VerificationState;
  readonly liveUrl: string;
  readonly verifiedCapabilities: readonly string[];
  readonly simulationDisclosure: string | null;
  readonly auditCandidates: readonly string[];
  readonly measuredOutcome: null;
  readonly outcomeStatus: "Not Yet Measured";
  readonly evidenceDocument: "docs/site-audit.md";
}

export interface PrivateEngagement {
  readonly id: string;
  readonly title: string;
  readonly proofStatus: "Private Deployment";
  readonly verification: "private";
  readonly publicDetails: string;
  readonly disclosure: string;
  readonly measuredOutcome: null;
}

type UnknownRecord = { readonly [key: string]: unknown };

function decodeLanguages(rawLanguages: UnknownRecord): Record<string, number> {
  const numericEntries = Object.entries(rawLanguages).filter(
    (entry): entry is [string, number] =>
      typeof entry[1] === "number" && Number.isFinite(entry[1]),
  );
  return Object.fromEntries(numericEntries);
}

/**
 * Normalizes the generated JSON into the strict contract consumed by the site.
 * JSON import inference widens optional object keys, so language counts are
 * explicitly verified as finite numbers rather than cast through `unknown`.
 */
const normalizedGithubSnapshot: GithubSnapshot = {
  ...githubSnapshot,
  repositories: githubSnapshot.repositories.map((repository) => ({
    ...repository,
    languages: decodeLanguages(repository.languages),
  })),
};

export const githubSnapshotData: GithubSnapshot = normalizedGithubSnapshot;

export const githubSnapshotMeta = {
  generatedAt: githubSnapshotData.generatedAt,
  authenticated: githubSnapshotData.source.authenticated,
  completeness: githubSnapshotData.completeness,
  profileUrl: githubSnapshotData.profile.htmlUrl,
} as const;

function toGithubCategory(value: string): GithubCategory {
  const category = GITHUB_CATEGORIES.find((candidate) => candidate === value);
  if (!category) {
    throw new Error(`Unsupported GitHub category in verified snapshot: ${value}`);
  }
  return category;
}

export const verifiedGithubRepositories: readonly VerifiedGithubRepository[] =
  githubSnapshotData.repositories.map((repository) => ({
    ...repository,
    category: toGithubCategory(repository.category),
    ownership: repository.isFork ? "fork-reference" : "original",
  }));

export const repositoriesByCategory = {
  "Blockchain & Smart Contracts": verifiedGithubRepositories.filter(
    (repository) => repository.category === "Blockchain & Smart Contracts",
  ),
  "Systems & Infrastructure": verifiedGithubRepositories.filter(
    (repository) => repository.category === "Systems & Infrastructure",
  ),
  "Web Design & Full-Stack": verifiedGithubRepositories.filter(
    (repository) => repository.category === "Web Design & Full-Stack",
  ),
} as const satisfies Record<GithubCategory, readonly VerifiedGithubRepository[]>;

export const originalRepositories = verifiedGithubRepositories.filter(
  (repository) => repository.ownership === "original",
);

export const forkReferenceRepositories = verifiedGithubRepositories.filter(
  (repository) => repository.ownership === "fork-reference",
);

export interface LanguageEvidence {
  readonly language: string;
  readonly bytes: number;
  readonly share: number;
  readonly repositoryCount: number;
}

/**
 * Aggregates verified per-repository language bytes from the recorded GitHub
 * snapshot. Unverified breakdowns are excluded rather than treated as empty,
 * and shares are computed over verified byte totals only.
 */
function buildLanguageEvidence(
  repositories: readonly VerifiedGithubRepository[],
): readonly LanguageEvidence[] {
  const totals = new Map<
    string,
    { bytes: number; repositories: Set<number> }
  >();
  let totalBytes = 0;
  for (const repository of repositories) {
    if (repository.languagesStatus !== "verified") continue;
    for (const [language, bytes] of Object.entries(repository.languages)) {
      if (!Number.isFinite(bytes) || bytes <= 0) continue;
      totalBytes += bytes;
      const entry = totals.get(language) ?? {
        bytes: 0,
        repositories: new Set<number>(),
      };
      entry.bytes += bytes;
      entry.repositories.add(repository.id);
      totals.set(language, entry);
    }
  }
  if (totalBytes === 0) return [];
  return Array.from(totals.entries())
    .map(([language, entry]) => ({
      language,
      bytes: entry.bytes,
      share: entry.bytes / totalBytes,
      repositoryCount: entry.repositories.size,
    }))
    .sort((a, b) => b.bytes - a.bytes || a.language.localeCompare(b.language));
}

export const languageEvidence = buildLanguageEvidence(verifiedGithubRepositories);

export const languageEvidenceByCategory = {
  "Blockchain & Smart Contracts": buildLanguageEvidence(
    repositoriesByCategory["Blockchain & Smart Contracts"],
  ),
  "Systems & Infrastructure": buildLanguageEvidence(
    repositoriesByCategory["Systems & Infrastructure"],
  ),
  "Web Design & Full-Stack": buildLanguageEvidence(
    repositoriesByCategory["Web Design & Full-Stack"],
  ),
} as const satisfies Record<GithubCategory, readonly LanguageEvidence[]>;

const repositoriesWithVerifiedLanguages = verifiedGithubRepositories.filter(
  (repository) =>
    repository.languagesStatus === "verified" &&
    Object.values(repository.languages).some((bytes) => bytes > 0),
);

export const languageEvidenceSummary = {
  repositoriesVerified: verifiedGithubRepositories.filter(
    (repository) => repository.languagesStatus === "verified",
  ).length,
  repositoriesWithLanguages: repositoriesWithVerifiedLanguages.length,
  totalBytes: languageEvidence.reduce((sum, entry) => sum + entry.bytes, 0),
} as const;

const readmeByRepository = new Map(
  githubSnapshotData.readmes.map((readme) => [readme.repository, readme]),
);

export const repositoryCurationReviews: readonly RepositoryCurationReview[] = [
  {
    name: "MyOrFeed",
    rationale:
      "Original repository with Solidity and a substantial oracle README, but the README describes the existing OrFeed project. Ownership/provenance needs manual confirmation before it is promoted as personal flagship work.",
  },
  {
    name: "sim1",
    rationale:
      "Original Hardhat testing template with Solidity; useful as tooling evidence but not yet a distinctive public flagship without a verified outcome.",
  },
];

const curationNoteByRepository = new Map(
  repositoryCurationReviews.map((review) => [review.name, review.rationale]),
);

/**
 * Public GitHub flagships are presentation candidates only. Forks are excluded
 * because they are reference material, not ownership evidence.
 */
export const flagshipPublicRepositoryCandidates = [
  {
    name: "premium-shoes-store",
    rationale:
      "Original, non-fork repository with a project README, a declared homepage URL, and TypeScript web implementation evidence.",
  },
  {
    name: "crypto-terminal",
    rationale:
      "Original, non-fork repository with a detailed README describing a React/Vite/Tailwind cryptocurrency terminal and portfolio interface.",
  },
] as const satisfies readonly FlagshipPublicRepository[];

function stripInlineMarkdown(value: string): string {
  return value
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/(\*\*|__)(.*?)\1/g, "$2")
    .replace(/(\*|_)(.*?)\1/g, "$2")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function extractReadmeTitle(markdown: string): string | null {
  for (const rawLine of markdown.split(/\r?\n/)) {
    const match = rawLine.trim().match(/^#{1,6}\s+(.+?)\s*#*$/);
    if (match?.[1]) {
      const title = stripInlineMarkdown(match[1]);
      if (title) return title;
    }
  }
  return null;
}

function extractReadmeSummary(markdown: string): string | null {
  const lines = markdown.split(/\r?\n/);
  let inCodeFence = false;
  let paragraph: string[] = [];

  const flush = (): string | null => {
    if (paragraph.length === 0) return null;
    const summary = stripInlineMarkdown(paragraph.join(" "));
    paragraph = [];
    if (summary.length < 24) return null;
    return summary.length > 220 ? `${summary.slice(0, 217).trimEnd()}…` : summary;
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (/^(```|~~~)/.test(line)) {
      inCodeFence = !inCodeFence;
      continue;
    }
    if (inCodeFence) continue;
    if (!line) {
      const candidate = flush();
      if (candidate) return candidate;
      continue;
    }
    if (
      /^#{1,6}\s+/.test(line) ||
      /^([-*_])\1{2,}$/.test(line) ||
      /^\|/.test(line) ||
      /^>/.test(line) ||
      /^\s*([-*+]|\d+[.)])\s+/.test(rawLine) ||
      /^\s*(!\[|\[!\[|<)/.test(line)
    ) {
      const candidate = flush();
      if (candidate) return candidate;
      continue;
    }
    paragraph.push(line);
  }

  return flush();
}

function buildLanguageShares(
  languages: Record<string, number>,
): readonly LanguageShare[] {
  const entries = Object.entries(languages).filter(([, bytes]) => bytes > 0);
  const total = entries.reduce((sum, [, bytes]) => sum + bytes, 0);
  if (total === 0) return [];
  return entries
    .map(([name, bytes]) => ({ name, bytes, share: bytes / total }))
    .sort((a, b) => b.bytes - a.bytes || a.name.localeCompare(b.name));
}

export function repositorySlug(name: string): string {
  return name.toLowerCase();
}

export const repositoryProjects: readonly RepositoryProject[] =
  verifiedGithubRepositories.map((repository) => {
    const readme = readmeByRepository.get(repository.name) ?? null;
    const content = readme?.content ?? null;
    const readmeTitle = content ? extractReadmeTitle(content) : null;
    const readmeSummary = content ? extractReadmeSummary(content) : null;
    const description = repository.description?.trim() || null;
    const displaySummary =
      description ??
      readmeSummary ??
      "No repository description or README summary is available in the recorded snapshot.";

    return {
      ...repository,
      slug: repositorySlug(repository.name),
      detailPath: `/work/${repositorySlug(repository.name)}`,
      readme,
      readmeTitle,
      readmeSummary,
      displaySummary,
      summarySource: description ? "github-description" : readmeSummary ? "readme" : "none",
      languagesDetailed: buildLanguageShares(repository.languages),
      curationNote: curationNoteByRepository.get(repository.name) ?? null,
    };
  });

const projectBySlug = new Map(
  repositoryProjects.map((project) => [project.slug, project]),
);

export const projectsByCategory = {
  "Blockchain & Smart Contracts": repositoryProjects.filter(
    (project) => project.category === "Blockchain & Smart Contracts",
  ),
  "Systems & Infrastructure": repositoryProjects.filter(
    (project) => project.category === "Systems & Infrastructure",
  ),
  "Web Design & Full-Stack": repositoryProjects.filter(
    (project) => project.category === "Web Design & Full-Stack",
  ),
} as const satisfies Record<GithubCategory, readonly RepositoryProject[]>;

export const originalRepositoryProjects = repositoryProjects.filter(
  (project) => project.ownership === "original",
);

export const forkReferenceProjects = repositoryProjects.filter(
  (project) => project.ownership === "fork-reference",
);

export const featuredPublicRepositories: readonly RepositoryProject[] =
  flagshipPublicRepositoryCandidates.flatMap((candidate) => {
    const project = repositoryProjects.find((item) => item.name === candidate.name);
    return project && project.ownership === "original" ? [project] : [];
  });

export const privateEngagements: readonly PrivateEngagement[] = [
  {
    id: "mev-systems",
    title: "MEV systems",
    proofStatus: "Private Deployment",
    verification: "private",
    publicDetails: "Deployed private work.",
    disclosure:
      "Implementation, strategy, metrics, and security-sensitive details are intentionally withheld.",
    measuredOutcome: null,
  },
  {
    id: "quantbot",
    title: "Quantbot",
    proofStatus: "Private Deployment",
    verification: "private",
    publicDetails: "Deployed private work.",
    disclosure:
      "Implementation, strategy, metrics, and security-sensitive details are intentionally withheld.",
    measuredOutcome: null,
  },
];

export const flagshipCaseStudies: readonly VerifiedCaseStudy[] = [
  {
    id: "afritrade-os",
    slug: "afritrade-os",
    caseStudyPath: "/work/afritrade-os",
    title: "AfriTrade OS",
    summary:
      "A working agricultural trade prototype connecting four portals onto one shared record: offline sales, packhouse grading, buyer escrow, and corridor settlement.",
    proofStatus: "Live Prototype",
    verification: "verified-live",
    liveUrl: "https://afritradeos.website/",
    verifiedCapabilities: [
      "Four rendered portals: vendor edge, packhouse hub, buyer market, and corridor command.",
      "Offline-first outbox replay, GS1 batch provenance, cold-chain monitoring, and integer minor-unit escrow allocation shown in the live interface.",
      "85/10/2/3 escrow split explained on the site, reconciled to 100% through integer largest-remainder allocation.",
      "Ten-currency corridor and PAPSS settlement shown as a deterministic local simulation.",
      "Trust page explicitly states Rails are simulated and the product is a prototype, not a licensed settlement service.",
    ],
    simulationDisclosure:
      "External rails (M-Pesa, KRA eTIMS, PAPSS, customs, telemetry) are deterministic local simulators. Grading is rule-based, not a trained vision model. Photography is illustrative.",
    auditCandidates: [
      "Raw SSR HTML is small (~2.9 KB) and contains only the document title; main page copy appears only after client-side rendering.",
      "A clean runtime baseline cannot be claimed for the reported site: headless capture logged failed network requests and console errors.",
    ],
    measuredOutcome: null,
    outcomeStatus: "Not Yet Measured",
    evidenceDocument: "docs/site-audit.md",
  },
  {
    id: "kipriria-mountain-breeze",
    slug: "kipriria-mountain-breeze",
    caseStudyPath: "/work/kipriria-mountain-breeze",
    title: "Kipriria Mountain Breeze Hotel",
    summary:
      "Live hospitality website for Kipriria Mountain Breeze Hotel in Nandi Hills, Eldoret, with rooms, dining, wellness, conference facilities, booking, and contact flows.",
    proofStatus: "Production Client",
    verification: "verified-live",
    liveUrl: "https://kipririabreeze.website/",
    verifiedCapabilities: [
      "Live public hotel site with rendered rooms/suites, dining, sauna/wellness, conference, and location sections.",
      "Booking form and multiple contact paths, including email, phone, WhatsApp, and social profiles.",
      "Site lists room prices and conference facilities; raw loading shell attributes the build to Hiram (\"crafted by Hiram\").",
      "Guest testimonial section and link to Google reviews are present in the rendered site.",
    ],
    simulationDisclosure: null,
    auditCandidates: [
      "Raw SSR and rendered DOM exposed persistent zero-value placeholder counters for designed rooms, average guest rating, and elevation above sea level during the audit. These are recorded as audit findings only and are not published as project statistics.",
      "Contact paths list separate phone and WhatsApp numbers; confirm whether these are intentional separate channels before publishing a single canonical phone.",
      "Currency labels mix Ksh and KES across the rendered page.",
      "TikTok link is labeled pending and points to a search URL rather than a confirmed profile.",
    ],
    measuredOutcome: null,
    outcomeStatus: "Not Yet Measured",
    evidenceDocument: "docs/site-audit.md",
  },
  {
    id: "d2i-school-management-system",
    slug: "d2i-school-management-system",
    caseStudyPath: "/work/d2i-school-management-system",
    title: "D2i School Management System",
    summary:
      "School management system case study in discovery. Publication is approved in principle, with verified proof assets to be supplied.",
    proofStatus: "In Discovery",
    verification: "unreachable",
    liveUrl: "https://d2i-school-management-system.vercel.app/",
    verifiedCapabilities: [],
    simulationDisclosure:
      "No features are claimed from the deployment until it responds or approved proof assets are provided.",
    auditCandidates: [
      "The public Vercel URL timed out during the Phase 1 audit.",
      "No feature inventory, screenshots, or deployment status has been verified.",
    ],
    measuredOutcome: null,
    outcomeStatus: "Not Yet Measured",
    evidenceDocument: "docs/site-audit.md",
  },
];

const caseStudyBySlug = new Map(
  flagshipCaseStudies.map((caseStudy) => [caseStudy.slug, caseStudy]),
);

export type WorkEntry =
  | { readonly kind: "case-study"; readonly data: VerifiedCaseStudy }
  | { readonly kind: "repository"; readonly data: RepositoryProject };

export function getCaseStudyBySlug(slug: string): VerifiedCaseStudy | null {
  return caseStudyBySlug.get(slug) ?? null;
}

export function getRepositoryProjectBySlug(slug: string): RepositoryProject | null {
  return projectBySlug.get(slug) ?? null;
}

export function getWorkEntryBySlug(slug: string): WorkEntry | null {
  const caseStudy = getCaseStudyBySlug(slug);
  if (caseStudy) return { kind: "case-study", data: caseStudy };
  const repository = getRepositoryProjectBySlug(slug);
  if (repository) return { kind: "repository", data: repository };
  return null;
}

export function getWorkStaticParams(): ReadonlyArray<{ readonly slug: string }> {
  return [
    ...flagshipCaseStudies.map((caseStudy) => ({ slug: caseStudy.slug })),
    ...repositoryProjects.map((project) => ({ slug: project.slug })),
  ];
}

const seenWorkSlugs = new Set<string>();
for (const { slug } of getWorkStaticParams()) {
  if (seenWorkSlugs.has(slug)) {
    throw new Error(`Duplicate /work slug detected in verified data: ${slug}`);
  }
  seenWorkSlugs.add(slug);
}

export const workCounts = {
  publicRepositories: githubSnapshotData.completeness.repositoryCount,
  originalRepositories: originalRepositoryProjects.length,
  forkReferenceRepositories: forkReferenceProjects.length,
  caseStudies: flagshipCaseStudies.length,
  languagesVerified: githubSnapshotData.completeness.languageBreakdownsVerified,
  readmesVerified: githubSnapshotData.completeness.readmesVerified,
} as const;
