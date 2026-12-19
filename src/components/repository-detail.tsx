import Link from "next/link";

import { LanguageBreakdown } from "@/components/language-breakdown";
import { MarkdownContent } from "@/components/markdown-content";
import { Breadcrumbs } from "@/components/breadcrumbs";
import {
  githubSnapshotMeta,
  type RepositoryProject,
} from "@/data/portfolio";
import {
  formatIsoDate,
  toSafeHttpUrl,
} from "@/lib/format";
import {
  getCategoryAnchor,
  ownershipLabel,
  summarySourceLabel,
} from "@/lib/presentation";

export interface RepositoryDetailProps {
  readonly project: RepositoryProject;
}

export function RepositoryDetail({ project }: RepositoryDetailProps) {
  const githubHref = toSafeHttpUrl(project.htmlUrl) ?? project.htmlUrl;
  const homepageHref = toSafeHttpUrl(project.homepage);
  const showHomepage =
    homepageHref !== null && homepageHref !== githubHref;
  const readme = project.readme;
  const readmeHref =
    toSafeHttpUrl(readme?.htmlUrl) ?? `${githubHref.replace(/\/$/, "")}#readme`;
  const snapshotDate = formatIsoDate(githubSnapshotMeta.generatedAt);
  const licenseText = project.license
    ? project.license.spdxId && project.license.spdxId !== "NOASSERTION"
      ? `${project.license.name} (${project.license.spdxId})`
      : project.license.name
    : "No license reported by GitHub";

  return (
    <div className="wrap detail-page">
      <header
        className="detail-header"
        data-ownership={project.isFork ? "fork-reference" : "original"}
      >
        <Breadcrumbs current={project.name} />

        <div className="badge-row">
          <span className={`badge ${project.isFork ? "" : "badge-accent"}`}>
            {ownershipLabel(project.isFork)}
          </span>
          <Link
            className="badge badge-link"
            href={`/work#${getCategoryAnchor(project.category)}`}
          >
            {project.category}
          </Link>
          {project.isArchived ? (
            <span className="badge">Archived on GitHub</span>
          ) : null}
        </div>

        <h1 className="page-title">{project.name}</h1>
        <p className="detail-lead">{project.displaySummary}</p>
        <p className="source-note">
          Summary source: {summarySourceLabel(project.summarySource)}. Repository
          record from the GitHub snapshot generated {snapshotDate}.
        </p>

        <div className="actions">
          <a
            className="btn btn-primary"
            href={githubHref}
            rel="noopener noreferrer"
          >
            Open repository on GitHub{" "}
            <span aria-hidden="true" className="external-mark">
              ↗
            </span>
          </a>
          {showHomepage ? (
            <a
              className="btn btn-secondary"
              href={homepageHref}
              rel="noopener noreferrer"
            >
              Homepage listed on GitHub{" "}
              <span aria-hidden="true" className="external-mark">
                ↗
              </span>
            </a>
          ) : null}
        </div>
      </header>

      {project.isFork ? (
        <aside aria-label="Fork reference note" className="notice">
          <p>
            <strong>Fork reference.</strong> This repository is a fork. The
            README and language breakdown below are recorded from GitHub as
            published there and are shown as reference material, not as
            evidence of original authorship.
          </p>
        </aside>
      ) : null}

      {project.curationNote ? (
        <aside aria-label="Curation review note" className="notice notice-review">
          <p>
            <strong>Curation review.</strong> {project.curationNote}
          </p>
        </aside>
      ) : null}

      <section aria-labelledby="repository-record-heading" className="detail-section">
        <h2 className="section-title-sm" id="repository-record-heading">
          Repository record
        </h2>
        <dl className="facts-grid">
          <div className="fact">
            <dt>Ownership</dt>
            <dd>
              {ownershipLabel(project.isFork)}
              {project.isFork
                ? " — forked from another project"
                : " — non-fork repository"}
            </dd>
          </div>
          <div className="fact">
            <dt>Category</dt>
            <dd>{project.category}</dd>
          </div>
          <div className="fact">
            <dt>Primary language</dt>
            <dd>{project.language ?? "Not reported by GitHub"}</dd>
          </div>
          <div className="fact">
            <dt>Last push</dt>
            <dd>
              {project.pushedAt ? (
                <time dateTime={project.pushedAt}>
                  {formatIsoDate(project.pushedAt)}
                </time>
              ) : (
                "Not reported by GitHub"
              )}
            </dd>
          </div>
          <div className="fact">
            <dt>Created</dt>
            <dd>
              <time dateTime={project.createdAt}>
                {formatIsoDate(project.createdAt)}
              </time>
            </dd>
          </div>
          <div className="fact">
            <dt>Default branch</dt>
            <dd>
              <code className="inline-code">{project.defaultBranch}</code>
            </dd>
          </div>
          <div className="fact">
            <dt>License</dt>
            <dd>{licenseText}</dd>
          </div>
          {project.stargazersCount > 0 ? (
            <div className="fact">
              <dt>Stars</dt>
              <dd>
                {project.stargazersCount}{" "}
                {project.stargazersCount === 1 ? "star" : "stars"}
              </dd>
            </div>
          ) : null}
          <div className="fact fact-wide">
            <dt>GitHub URL</dt>
            <dd>
              <a
                className="text-link"
                href={githubHref}
                rel="noopener noreferrer"
              >
                {project.htmlUrl}{" "}
                <span aria-hidden="true" className="external-mark">
                  ↗
                </span>
              </a>
            </dd>
          </div>
        </dl>
      </section>

      <section aria-labelledby="languages-heading" className="detail-section">
        <h2 className="section-title-sm" id="languages-heading">
          Languages
        </h2>
        <p className="prose-note">
          Byte shares from the GitHub language breakdown recorded on{" "}
          <time dateTime={githubSnapshotMeta.generatedAt}>{snapshotDate}</time>.
        </p>
        <LanguageBreakdown languages={project.languagesDetailed} />
      </section>

      <section aria-labelledby="readme-heading" className="detail-section">
        <div className="section-head-inline">
          <h2 className="section-title-sm" id="readme-heading">
            README
          </h2>
          <a
            className="text-link"
            href={readmeHref}
            rel="noopener noreferrer"
          >
            View on GitHub{" "}
            <span aria-hidden="true" className="external-mark">
              ↗
            </span>
          </a>
        </div>
        <p className="prose-note">
          Recorded from the repository README on {snapshotDate}. Links to
          http(s) destinations are kept; remote images, badges, and raw HTML are
          omitted.
        </p>

        {readme && readme.status === "verified" && readme.content ? (
          <>
            {readme.truncated ? (
              <p className="notice">
                The recorded README was truncated by the sync script. Open the
                original on GitHub for the complete file.
              </p>
            ) : null}
            <MarkdownContent
              content={readme.content}
              idPrefix={`readme-${project.slug}`}
            />
          </>
        ) : (
          <p className="notice" role="status">
            README not verified:{" "}
            {readme?.error ?? "no README record is present in the snapshot."}{" "}
            <a
              className="text-link"
              href={readmeHref}
              rel="noopener noreferrer"
            >
              Open the repository README on GitHub{" "}
              <span aria-hidden="true" className="external-mark">
                ↗
              </span>
            </a>
          </p>
        )}
      </section>

      <div className="detail-back">
        <Link className="btn btn-secondary" href="/work">
          Back to all work
        </Link>
      </div>
    </div>
  );
}
