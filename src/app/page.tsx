import Link from "next/link";

import { CaseStudyCard, RepositoryCard } from "@/components/cards";
import { ExperienceBand } from "@/components/experience-band";
import {
  contactChannels,
  identity,
  primaryEmail,
} from "@/data/contact";
import { experienceSceneSpec } from "@/data/experience";
import {
  featuredPublicRepositories,
  flagshipCaseStudies,
  githubSnapshotMeta,
  privateEngagements,
  projectsByCategory,
  workCounts,
} from "@/data/portfolio";
import {
  formatIsoDate,
  formatIsoDateTime,
} from "@/lib/format";
import { categorySections } from "@/lib/presentation";

export default function HomePage() {
  const completeness = githubSnapshotMeta.completeness;
  const snapshotDate = formatIsoDate(githubSnapshotMeta.generatedAt);
  const snapshotDateTime = formatIsoDateTime(githubSnapshotMeta.generatedAt);
  const languageVerified = `${completeness.languageBreakdownsVerified}/${
    completeness.languageBreakdownsVerified + completeness.languageBreakdownsFailed
  }`;
  const readmesVerified = `${completeness.readmesVerified}/${completeness.readmesRequested}`;

  return (
    <main id="main-content" tabIndex={-1}>
      <ExperienceBand spec={experienceSceneSpec}>
      <section
        aria-labelledby="home-heading"
        className="hero"
        data-experience-chapter="0"
      >
        <div className="wrap hero-grid">
          <div className="hero-copy">
            <p className="eyebrow">Portfolio · {identity.location.display}</p>
            <h1 className="hero-title" id="home-heading">
              {identity.name}
            </h1>
            <p className="hero-roles">{identity.roles.join(" · ")}</p>
            <p className="hero-lead">
              {identity.education.degree}{" "}
              {identity.education.status.toLowerCase()},{" "}
              {identity.education.institution}. This portfolio publishes
              verified public evidence: audited case studies,{" "}
              {workCounts.publicRepositories} GitHub repository records, and
              explicit labels wherever evidence is not yet available.
            </p>
            <div className="actions">
              <Link className="btn btn-primary" href={identity.primaryAction.href}>
                {identity.primaryAction.label}
              </Link>
              <a
                className="btn btn-secondary"
                href={`mailto:${primaryEmail}`}
              >
                Send an email
              </a>
            </div>
            <p className="hero-contact-line">
              <a href={`mailto:${primaryEmail}`}>{primaryEmail}</a>
              <span aria-hidden="true"> · </span>
              <span>{identity.location.display}</span>
            </p>
          </div>

          <aside aria-label="Recorded public evidence" className="hero-panel card">
            <p className="eyebrow">Public evidence snapshot</p>
            <dl className="hero-stats">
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
                <dt>Case-study records</dt>
                <dd>{workCounts.caseStudies}</dd>
              </div>
              <div>
                <dt>Language breakdowns verified</dt>
                <dd>{languageVerified}</dd>
              </div>
              <div>
                <dt>READMEs verified</dt>
                <dd>{readmesVerified}</dd>
              </div>
            </dl>
            <p className="hero-panel-note">
              GitHub API snapshot recorded on{" "}
              <time dateTime={githubSnapshotMeta.generatedAt}>
                {snapshotDateTime}
              </time>
              .
            </p>
            <Link className="text-link" href="/work#github-repositories">
              Browse repository records <span aria-hidden="true">→</span>
            </Link>
          </aside>
        </div>
      </section>

      <section
        aria-labelledby="case-studies-heading"
        className="section"
        data-experience-chapter="1"
        id="case-studies"
      >
        <div className="wrap">
          <div className="section-head" data-reveal="">
            <p className="eyebrow">Live-site audits</p>
            <h2 id="case-studies-heading">Selected case studies</h2>
            <p className="section-lead">
              Scope, proof status, simulation disclosures, and open audit
              findings are recorded for each project. Outcomes stay{" "}
              <strong>Not Yet Measured</strong> until evidence exists.
            </p>
          </div>
          <div className="card-grid card-grid-3">
            {flagshipCaseStudies.map((study) => (
              <CaseStudyCard key={study.id} study={study} />
            ))}
          </div>
          <p className="section-more">
            <Link className="text-link" href="/work#case-studies">
              See case-study records <span aria-hidden="true">→</span>
            </Link>
          </p>
        </div>
      </section>

      <section
        aria-labelledby="featured-heading"
        className="section section-alt"
        data-experience-chapter="2"
        id="featured-repositories"
      >
        <div className="wrap">
          <div className="section-head" data-reveal="">
            <p className="eyebrow">GitHub evidence</p>
            <h2 id="featured-heading">Featured repositories</h2>
            <p className="section-lead">
              Original, non-fork repositories selected for presentation. Every
              description, timestamp, and language share comes from the
              recorded GitHub snapshot generated on {snapshotDate}.
            </p>
          </div>
          <div className="card-grid card-grid-2">
            {featuredPublicRepositories.map((project) => (
              <RepositoryCard
                headingAs="h3"
                key={project.id}
                project={project}
                showCategory
              />
            ))}
          </div>
          <p className="section-more">
            <Link className="text-link" href="/work#github-repositories">
              Browse all {workCounts.publicRepositories} repository records{" "}
              <span aria-hidden="true">→</span>
            </Link>
          </p>
        </div>
      </section>

      <section
        aria-labelledby="areas-heading"
        className="section"
        data-experience-chapter="2"
        id="areas"
      >
        <div className="wrap">
          <div className="section-head" data-reveal="">
            <p className="eyebrow">Index</p>
            <h2 id="areas-heading">Repositories by area</h2>
            <p className="section-lead">
              Reviewed categories from the GitHub snapshot. Counts include both
              original repositories and fork references; originals are listed
              first on the work page.
            </p>
          </div>
          <div className="card-grid card-grid-3">
            {categorySections.map((section) => {
              const count = projectsByCategory[section.category].length;
              return (
                <article className="card area-card" key={section.anchor}>
                  <h3 className="card-title">
                    <Link
                      className="card-title-link"
                      href={`/work#${section.anchor}`}
                    >
                      {section.category}
                    </Link>
                  </h3>
                  <p className="area-count">
                    <strong>{count}</strong> public{" "}
                    {count === 1 ? "repository" : "repositories"}
                  </p>
                  <p className="card-copy">{section.blurb}</p>
                  <div className="card-footer">
                    <Link
                      aria-label={`View ${section.category} repositories`}
                      className="text-link"
                      href={`/work#${section.anchor}`}
                    >
                      View repositories <span aria-hidden="true">→</span>
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      </ExperienceBand>

      <section
        aria-labelledby="private-heading"
        className="section section-alt"
        id="private-work"
      >
        <div className="wrap">
          <div className="section-head" data-reveal="">
            <p className="eyebrow">Disclosure boundary</p>
            <h2 id="private-heading">Private deployments</h2>
            <p className="section-lead">
              Private projects are disclosed only at this boundary: existence
              and deployment status, without code, strategy, metrics, or
              security-sensitive details.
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
        </div>
      </section>

      <section aria-labelledby="contact-heading" className="section" id="contact">
        <div className="wrap contact-grid">
          <div className="section-head" data-reveal="">
            <p className="eyebrow">Get in touch</p>
            <h2 id="contact-heading">Contact</h2>
            <p className="section-lead">
              Email is the preferred channel. Phone and WhatsApp share one
              number.
            </p>
            <p className="contact-location">
              {identity.location.display} · {identity.education.degree},{" "}
              {identity.education.institution} ({identity.education.status})
            </p>
          </div>
          <ul className="contact-list">
            {contactChannels.map((channel) => {
              const isExternal = channel.href.startsWith("http");
              return (
                <li key={channel.id}>
                  <a
                    className="contact-card"
                    href={channel.href}
                    {...(isExternal
                      ? { rel: "noopener noreferrer" }
                      : {})}
                  >
                    <span className="contact-label">
                      {channel.label}
                      {channel.primary ? " · preferred" : ""}
                    </span>
                    <span className="contact-value">{channel.display}</span>
                    <span aria-hidden="true" className="contact-arrow">
                      {isExternal ? "↗" : "→"}
                    </span>
                  </a>
                </li>
              );
            })}
          </ul>
        </div>
      </section>
    </main>
  );
}
