import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { Octokit } from "@octokit/rest";

const USERNAME = "Simiyu40";
const OUTPUT_PATH = path.join(process.cwd(), "src", "data", "github-snapshot.json");
const README_CHARACTER_LIMIT = 50_000;

/**
 * READMEs are public source material, but the portfolio's published artifacts
 * must not carry student registration identifiers or unrelated personal data.
 * Redact known registration-ID patterns before serializing snapshot content.
 */
function sanitizeReadme(content) {
  return content.replace(/\bCOM\/\d{3,5}\/\d{2}\b/g, "[student registration ID redacted]");
}

const CATEGORY = Object.freeze({
  blockchain: "Blockchain & Smart Contracts",
  systems: "Systems & Infrastructure",
  web: "Web Design & Full-Stack",
});

/**
 * Repository classification is intentionally explicit. Names alone are not
 * enough to promote a repository into a flagship claim, but they are enough
 * to group public evidence without inventing capabilities.
 */
const CATEGORY_BY_REPOSITORY = Object.freeze({
  "Blockchain-Development-Resources": CATEGORY.blockchain,
  "DEX-Arbitrage": CATEGORY.blockchain,
  "MyOrFeed": CATEGORY.blockchain,
  "OrFeed": CATEGORY.blockchain,
  "crypto-terminal": CATEGORY.blockchain,
  "eth-arbitrage": CATEGORY.blockchain,
  "flashloans": CATEGORY.blockchain,
  "hashlips_art_engine": CATEGORY.blockchain,
  "mev-researchSimm": CATEGORY.blockchain,
  "remix-desktop": CATEGORY.blockchain,
  "simple-arbitrage": CATEGORY.blockchain,
  "solana-defi-dashboard": CATEGORY.blockchain,
  "Simiyu40": CATEGORY.systems,
  "automaton": CATEGORY.systems,
  "g3": CATEGORY.systems,
  "ma3pay": CATEGORY.systems,
  "marktrace": CATEGORY.systems,
  "sim1": CATEGORY.systems,
  "YouTube-channel-source-code": CATEGORY.web,
  "github-slideshow": CATEGORY.web,
  "luxe-premium-shoes-store": CATEGORY.web,
  "macho": CATEGORY.web,
  "premium-shoes-store": CATEGORY.web,
  "reverse-engineer-marketing": CATEGORY.web,
  "simple-learning-website": CATEGORY.web,
  "yt-tutorial": CATEGORY.web,
});

function makeClient() {
  const token =
    process.env.GITHUB_TOKEN?.trim() || process.env.GITHUB_ACCESS_TOKEN?.trim() || null;
  return {
    authenticated: Boolean(token),
    octokit: new Octokit({
      ...(token ? { auth: token } : {}),
      userAgent: "hiram-portfolio-phase1/0.1.0",
    }),
  };
}

function errorMessage(error) {
  if (error instanceof Error) return error.message;
  return String(error);
}

function repositoryCategory(name) {
  const category = CATEGORY_BY_REPOSITORY[name];
  if (!category) {
    throw new Error(
      `No reviewed category exists for repository "${name}". Add an explicit classification before publishing the snapshot.`,
    );
  }
  return category;
}

function selectReadmeCandidates(repositories) {
  return [...repositories]
    .sort((a, b) => {
      const originalDifference = Number(a.fork) - Number(b.fork);
      if (originalDifference !== 0) return originalDifference;

      const starDifference = b.stargazers_count - a.stargazers_count;
      if (starDifference !== 0) return starDifference;

      return new Date(b.pushed_at ?? b.updated_at).getTime() - new Date(a.pushed_at ?? a.updated_at).getTime();
    })
    .map((repository) => repository);
}

function mapRepository(repository) {
  return {
    id: repository.id,
    name: repository.name,
    fullName: repository.full_name,
    description: repository.description,
    htmlUrl: repository.html_url,
    homepage: repository.homepage || null,
    language: repository.language,
    topics: repository.topics ?? [],
    stargazersCount: repository.stargazers_count,
    forksCount: repository.forks_count,
    openIssuesCount: repository.open_issues_count,
    isFork: repository.fork,
    isArchived: repository.archived,
    visibility: repository.visibility,
    defaultBranch: repository.default_branch,
    license: repository.license
      ? {
          key: repository.license.key,
          name: repository.license.name,
          spdxId: repository.license.spdx_id,
        }
      : null,
    createdAt: repository.created_at,
    updatedAt: repository.updated_at,
    pushedAt: repository.pushed_at,
    category: repositoryCategory(repository.name),
  };
}

async function mapWithConcurrency(items, concurrency, mapper) {
  const results = new Array(items.length);
  let nextIndex = 0;

  async function worker() {
    while (nextIndex < items.length) {
      const index = nextIndex;
      nextIndex += 1;
      results[index] = await mapper(items[index], index);
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, () => worker()));
  return results;
}

async function main() {
  const { authenticated, octokit } = makeClient();

  const profileResponse = await octokit.rest.users.getByUsername({ username: USERNAME });
  const repositories = await octokit.paginate(octokit.rest.repos.listForUser, {
    username: USERNAME,
    per_page: 100,
    sort: "updated",
    type: "owner",
  });

  const mappedRepositories = repositories.map(mapRepository);

  const languages = await mapWithConcurrency(mappedRepositories, 4, async (repository) => {
    try {
      const response = await octokit.rest.repos.listLanguages({
        owner: USERNAME,
        repo: repository.name,
      });
      return {
        repository: repository.name,
        status: "verified",
        languages: response.data,
        error: null,
      };
    } catch (error) {
      return {
        repository: repository.name,
        status: "error",
        languages: {},
        error: errorMessage(error),
      };
    }
  });

  const readmeCandidates = selectReadmeCandidates(repositories);
  const readmes = await mapWithConcurrency(readmeCandidates, 3, async (repository) => {
    try {
      const response = await octokit.rest.repos.getReadme({
        owner: USERNAME,
        repo: repository.name,
      });
      const rawContent = Buffer.from(response.data.content, response.data.encoding).toString("utf8");
      const sanitizedContent = sanitizeReadme(rawContent);
      const content = sanitizedContent.slice(0, README_CHARACTER_LIMIT);

      return {
        repository: repository.name,
        status: "verified",
        path: response.data.path ?? "README.md",
        htmlUrl: response.data.html_url ?? `${repository.html_url}#readme`,
        content,
        truncated: sanitizedContent.length > README_CHARACTER_LIMIT,
        error: null,
      };
    } catch (error) {
      return {
        repository: repository.name,
        status: "error",
        path: null,
        htmlUrl: `${repository.html_url}#readme`,
        content: null,
        truncated: false,
        error: errorMessage(error),
      };
    }
  });

  const rateLimitResponse = await octokit.rest.rateLimit.get();
  const languagesByRepository = new Map(languages.map((entry) => [entry.repository, entry]));
  const repositoriesWithLanguages = mappedRepositories.map((repository) => {
    const languageResult = languagesByRepository.get(repository.name);
    return {
      ...repository,
      languages: languageResult?.languages ?? {},
      languagesStatus: languageResult?.status ?? "error",
      languagesError: languageResult?.error ?? "Language request did not return a result.",
    };
  });

  const failedLanguages = languages.filter((entry) => entry.status !== "verified");
  const failedReadmes = readmes.filter((entry) => entry.status !== "verified");
  const categoryCounts = Object.fromEntries(
    Object.values(CATEGORY).map((category) => [
      category,
      repositoriesWithLanguages.filter((repository) => repository.category === category).length,
    ]),
  );

  const snapshot = {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    source: {
      username: USERNAME,
      profileUrl: `https://api.github.com/users/${USERNAME}`,
      repositoriesUrl: `https://api.github.com/users/${USERNAME}/repos?per_page=100&sort=updated`,
      authenticated,
      readmeSelection:
        "All public repositories, original repositories first, then stars and latest push.",
    },
    profile: {
      login: profileResponse.data.login,
      name: profileResponse.data.name,
      bio: profileResponse.data.bio,
      company: profileResponse.data.company,
      blog: profileResponse.data.blog || null,
      location: profileResponse.data.location,
      publicRepos: profileResponse.data.public_repos,
      followers: profileResponse.data.followers,
      following: profileResponse.data.following,
      createdAt: profileResponse.data.created_at,
      updatedAt: profileResponse.data.updated_at,
      avatarUrl: profileResponse.data.avatar_url,
      htmlUrl: profileResponse.data.html_url,
    },
    completeness: {
      repositoryCount: repositoriesWithLanguages.length,
      languageBreakdownsVerified: languages.length - failedLanguages.length,
      languageBreakdownsFailed: failedLanguages.length,
      readmesRequested: readmes.length,
      readmesVerified: readmes.length - failedReadmes.length,
      readmesFailed: failedReadmes.length,
      categoryCounts,
      notes: [
        ...failedLanguages.map(
          (entry) => `Languages for ${entry.repository}: ${entry.error ?? "unknown error"}`,
        ),
        ...failedReadmes.map(
          (entry) => `README for ${entry.repository}: ${entry.error ?? "unknown error"}`,
        ),
      ],
    },
    rateLimit: {
      limit: rateLimitResponse.data.rate.limit,
      remaining: rateLimitResponse.data.rate.remaining,
      resetAt: new Date(rateLimitResponse.data.rate.reset * 1000).toISOString(),
    },
    repositories: repositoriesWithLanguages,
    readmes,
  };

  await mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
  await writeFile(OUTPUT_PATH, `${JSON.stringify(snapshot, null, 2)}\n`, "utf8");

  console.log(
    `Saved ${repositoriesWithLanguages.length} repositories to ${path.relative(process.cwd(), OUTPUT_PATH)}`,
  );
  console.log(
    `Languages: ${snapshot.completeness.languageBreakdownsVerified}/${repositoriesWithLanguages.length} verified`,
  );
  console.log(
    `READMEs: ${snapshot.completeness.readmesVerified}/${snapshot.completeness.readmesRequested} verified`,
  );
  console.log(`Categories: ${JSON.stringify(categoryCounts)}`);

  if (failedLanguages.length > 0 || failedReadmes.length > 0) {
    console.warn("Some requests failed. Failures are recorded in the snapshot and must not be treated as empty data.");
  }
}

main().catch((error) => {
  console.error(errorMessage(error));
  process.exitCode = 1;
});
