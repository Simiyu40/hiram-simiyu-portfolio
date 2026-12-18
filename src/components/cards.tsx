import Link from "next/link";

import type { RepositoryProject, VerifiedCaseStudy } from "@/data/portfolio";
import { formatIsoDate, formatSharePercent } from "@/lib/format";
import {
  ownershipLabel,
  verificationLabel,
} from "@/lib/presentation";

export interface CaseStudyCardProps {
  readonly study: VerifiedCaseStudy;
}

export function CaseStudyCard({ study }: CaseStudyCardProps) {
  return (
    <article className="card case-card">
      <div className="badge-row">
        <span className="badge badge-accent">{study.proofStatus}</span>
        <span className="badge">{verificationLabel(study.verification)}</span>
      </div>
      <h3 className="card-title">
        <Link className="card-title-link" href={study.caseStudyPath}>
          {study.title}
        </Link>
      </h3>
      <p className="card-copy">{study.summary}</p>
      <div className="card-footer">
        <span className="card-meta">Outcome: {study.outcomeStatus}</span>
        <Link
          aria-label={`Read the ${study.title} case study`}
          className="text-link"
          href={study.caseStudyPath}
        >
          Read case study <span aria-hidden="true">→</span>
        </Link>
      </div>
    </article>
  );
}

export interface RepositoryCardProps {
  readonly project: RepositoryProject;
  readonly headingAs?: "h3" | "h4";
  readonly showCategory?: boolean;
}

export function RepositoryCard({
  project,
  headingAs = "h3",
  showCategory = false,
}: RepositoryCardProps) {
  const Heading = headingAs;
  const primaryLanguage = project.languagesDetailed[0];
  const languageText = project.language
    ? primaryLanguage
      ? `${project.language} (${formatSharePercent(primaryLanguage.share)})`
      : project.language
    : "Language not reported";
  const hasStars = project.stargazersCount > 0;

  return (
    <article className="card repo-card">
      <div className="badge-row">
        <span
          className={`badge ${project.isFork ? "" : "badge-accent"}`}
        >
          {ownershipLabel(project.isFork)}
        </span>
        {showCategory ? (
          <span className="badge">{project.category}</span>
        ) : null}
        {project.isArchived ? <span className="badge">Archived</span> : null}
      </div>

      <Heading className="card-title">
        <Link className="card-title-link" href={project.detailPath}>
          {project.name}
        </Link>
      </Heading>

      <p className="card-copy">{project.displaySummary}</p>

      <dl className="card-facts">
        <div>
          <dt>Language</dt>
          <dd>{languageText}</dd>
        </div>
        <div>
          <dt>Last push</dt>
          <dd>{formatIsoDate(project.pushedAt)}</dd>
        </div>
        {hasStars ? (
          <div>
            <dt>Stars</dt>
            <dd>
              {project.stargazersCount}{" "}
              {project.stargazersCount === 1 ? "star" : "stars"}
            </dd>
          </div>
        ) : null}
      </dl>

      {project.curationNote ? (
        <p className="card-review-note">
          <strong>Curation note:</strong> {project.curationNote}
        </p>
      ) : null}

      <div className="card-footer">
        <span className="card-meta">
          {project.summarySource === "github-description"
            ? "Summary from GitHub description"
            : project.summarySource === "readme"
              ? "Summary from README"
              : project.displaySummary}
        </span>
        <span className="card-actions">
          <Link
            aria-label={`Read repository details for ${project.name}`}
            className="text-link"
            href={project.detailPath}
          >
            Details <span aria-hidden="true">→</span>
          </Link>
          <a
            aria-label={`Open ${project.name} on GitHub`}
            className="text-link"
            href={project.htmlUrl}
            rel="noopener noreferrer"
          >
            GitHub <span aria-hidden="true">↗</span>
          </a>
        </span>
      </div>
    </article>
  );
}
