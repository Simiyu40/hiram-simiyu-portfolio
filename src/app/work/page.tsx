import type { Metadata } from "next";
import Link from "next/link";

import { CaseStudyCard, RepositoryCard } from "@/components/cards";
import { RouteBackdrop } from "@/components/route-backdrop";
import {
  flagshipCaseStudies,
  githubSnapshotMeta,
  privateEngagements,
  projectsByCategory,
  workCounts,
} from "@/data/portfolio";
import { formatIsoDate, formatIsoDateTime } from "@/lib/format";
import { categorySections } from "@/lib/presentation";

export const metadata: Metadata = {
  title: "Work",
  description:
    "Verified case studies and public GitHub repository records for Hiram Simiyu, with fork references labeled separately.",
};

export default function WorkPage() {
  const completeness = githubSnapshotMeta.completeness;
  const snapshotDate = formatIsoDate(githubSnapshotMeta.generatedAt);
  const snapshotDateTime = formatIsoDateTime(githubSnapshotMeta.generatedAt);
  const failedRequests =
    completeness.languageBreakdownsFailed + completeness.readmesFailed;

  return (
    <main className="page-shell" id="main-content" tabIndex={-1}>
      <RouteBackdrop />
      <div className="wrap page-header work-header">
        <div className="work-header-grid">
          <div className="work-header-main">
            <p className="eyebrow">Case studies and repository evidence</p>
            <h1 className="page-title">Work</h1>
            <p className="page-lead">
              {workCounts.caseStudies} audited case-study records and{" "}
              {workCounts.publicRepositories} public GitHub repositories
              recorded on {snapshotDate}. Repository records are grouped by
              reviewed category; original repositories and fork references are
              labeled separately.
            </p>
          </div>
          <aside
            aria-label="Recorded evidence summary"
            className="work-header-side"
          >
            <dl className="work-ledger">
              <div>
                <dt>Snapshot recorded</dt>
                <dd>
                  <time dateTime={githubSnapshotMeta.generatedAt}>
                    {snapshotDateTime}
                  </time>
                </dd>
              </div>
              <div>
                <dt>Case-study records</dt>
                <dd>{workCounts.caseStudies}</dd>
              </div>
              <div>
                <dt>Public repositories</dt>
                <dd>{workCounts.publicRepositories}</dd>
              </div>
              <div>
                <dt>Original / fork references</dt>
                <dd>
                  {workCounts.originalRepositories} /{" "}
                  {workCounts.forkReferenceRepositories}
                </dd>
              </div>
            </dl>
          </aside>
        </div>
        <nav aria-label="On this page" className="jump-nav">
          <ul className="jump-list">
            <li>
              <a href="#case-studies">Case studies</a>
            </li>
            <li>
              <a href="#github-repositories">GitHub repositories</a>
            </li>
            {categorySections.map((section) => (
              <li key={section.anchor}>
                <a href={`#${section.anchor}`}>{section.category}</a>
              </li>
            ))}
            <li>
              <a href="#private-work">Private deployments</a>
            </li>
          </ul>
        </nav>
      </div>

      <section
        aria-labelledby="case-studies-heading"
        className="section"
        id="case-studies"
      >
        <div className="wrap">
          <div className="section-head">
            <p className="eyebrow">Live-site audits</p>
            <h2 id="case-studies-heading">Case studies</h2>
            <p className="section-lead">
              Verified observations from public deployments. Simulation
              disclosures and open audit findings stay attached to each record;
              no outcome is claimed without measurement.
            </p>
          </div>
          <div className="card-grid card-grid-3">
            {flagshipCaseStudies.map((study) => (
              <CaseStudyCard key={study.id} study={study} />
            ))}
          </div>
        </div>
      </section>

      <section
        aria-labelledby="repositories-heading"
        className="section-alt section"
        id="github-repositories"
      >
        <div className="wrap">
          <div className="section-head">
            <p className="eyebrow">GitHub REST API snapshot</p>
            <h2 id="repositories-heading">GitHub repositories</h2>
            <p className="section-lead">
              GitHub snapshot recorded on{" "}
              <time dateTime={githubSnapshotMeta.generatedAt}>
                {snapshotDateTime}
              </time>
              . {completeness.languageBreakdownsVerified}/
              {completeness.repositoryCount} language breakdowns verified and{" "}
              {completeness.readmesVerified}/{completeness.readmesRequested}{" "}
              READMEs verified, with {failedRequests} failed requests. Original
              repositories are listed before fork references in each category.
            </p>
          </div>

          <dl className="evidence-stats">
            <div>
              <dt>Public repositories</dt>
              <dd>{workCounts.publicRepositories}</dd>
            </div>
            <div>
              <dt>Original repositories</dt>
              <dd>{workCounts.originalRepositories}</dd>
            </div>
            <div>
              <dt>Fork references</dt>
              <dd>{workCounts.forkReferenceRepositories}</dd>
            </div>
            <div>
              <dt>READMEs verified</dt>
              <dd>
                {completeness.readmesVerified}/{completeness.readmesRequested}
              </dd>
            </div>
          </dl>

          {categorySections.map((section) => {
            const projects = [...projectsByCategory[section.category]].sort(
              (a, b) =>
                Number(a.ownership === "fork-reference") -
                Number(b.ownership === "fork-reference"),
            );

            return (
              <section
                aria-labelledby={`${section.anchor}-heading`}
                className="category-block"
                id={section.anchor}
                key={section.anchor}
              >
                <div className="category-head">
                  <h3 id={`${section.anchor}-heading`}>
                    {section.category}
                  </h3>
                  <span className="badge">
                    {projects.length} repositories
                  </span>
                </div>
                <p className="section-lead">{section.blurb}</p>
                <div className="card-grid card-grid-2">
                  {projects.map((project) => (
                    <RepositoryCard
                      headingAs="h4"
                      key={project.id}
                      project={project}
                    />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      </section>

      <section
        aria-labelledby="private-work-heading"
        className="section"
        id="private-work"
      >
        <div className="wrap">
          <div className="section-head">
            <p className="eyebrow">Disclosure boundary</p>
            <h2 id="private-work-heading">Private deployments</h2>
            <p className="section-lead">
              Private engagements are listed only as deployed private work.
              Implementation, strategy, metrics, and security-sensitive details
              are withheld.
            </p>
          </div>
          <div className="card-grid card-grid-2">
            {privateEngagements.map((engagement) => (
              <article className="card" key={engagement.id}>
                <div className="badge-row">
                  <span className="badge badge-accent">
                    {engagement.proofStatus}
                  </span>
                  <span className="badge">Outcome: Not Yet Measured</span>
                </div>
                <h3 className="card-title">{engagement.title}</h3>
                <p className="card-copy">{engagement.publicDetails}</p>
                <p className="card-copy muted">{engagement.disclosure}</p>
              </article>
            ))}
          </div>
          <p className="section-more">
            <Link className="text-link" href="/#contact">
              Contact Hiram <span aria-hidden="true">→</span>
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}
