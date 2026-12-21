import type { Metadata } from "next";
import Link from "next/link";

import { AtriumPoster } from "@/components/atrium-poster";
import { CaseStudyCard } from "@/components/cards";
import { WelcomeMotionMount } from "@/components/welcome-motion-mount";
import { WelcomePortraitMount } from "@/components/welcome-portrait-mount";
import { identity, primaryEmail } from "@/data/contact";
import {
  flagshipCaseStudies,
  githubSnapshotMeta,
  languageEvidence,
  languageEvidenceByCategory,
  languageEvidenceSummary,
  projectsByCategory,
  workCounts,
} from "@/data/portfolio";
import {
  formatInteger,
  formatIsoDate,
  formatIsoDateTime,
  formatSharePercent,
} from "@/lib/format";
import { categorySections } from "@/lib/presentation";

export const metadata: Metadata = {
  title: "Welcome",
  description: `The Atrium: a 3D identity welcome for ${identity.name}, introducing verified roles, repository evidence, and languages before entering the portfolio.`,
};

const PORTRAIT_SRC = "/atrium/portrait.webp";
const TOP_LANGUAGES_COUNT = 8;
const CATEGORY_LANGUAGE_COUNT = 3;

export default function WelcomePage() {
  const snapshotDate = formatIsoDate(githubSnapshotMeta.generatedAt);
  const snapshotDateTime = formatIsoDateTime(githubSnapshotMeta.generatedAt);
  const languageBreakdownsRequested =
    githubSnapshotMeta.completeness.languageBreakdownsVerified +
    githubSnapshotMeta.completeness.languageBreakdownsFailed;
  const topLanguages = languageEvidence.slice(0, TOP_LANGUAGES_COUNT);
  const maxShare = topLanguages[0]?.share ?? 1;

  return (
    <main className="atrium" data-atrium-track="" id="main-content" tabIndex={-1}>
      <section
        aria-labelledby="welcome-heading"
        className="atrium-hero"
        data-atrium-station="0"
        data-welcome-band=""
        id="welcome-intro"
      >
        <div aria-hidden="true" className="atrium-hero-backdrop">
          <span className="atrium-halo atrium-halo-outer" />
          <span className="atrium-halo atrium-halo-inner" />
          <span className="atrium-hero-grid-glow" />
        </div>

        <div className="wrap atrium-hero-grid">
          <div className="atrium-copy">
            <p className="eyebrow">Welcome · The Atrium</p>
            <h1 className="atrium-title" id="welcome-heading">
              {identity.name}
            </h1>
            <p className="atrium-roles">{identity.roles.join(" · ")}</p>
            <p className="atrium-lead">
              An evidence-first portfolio built on verified public work:{" "}
              {workCounts.publicRepositories} public GitHub repositories,{" "}
              {workCounts.caseStudies} audited case-study records, and{" "}
              {workCounts.languagesVerified} verified language breakdowns
              recorded in the GitHub snapshot of {snapshotDate}. Enter the
              portfolio to inspect the evidence directly.
            </p>
            <div className="actions">
              <Link className="btn btn-primary" href="/">
                Enter portfolio
              </Link>
              <Link className="btn btn-secondary" href="/work">
                View selected work
              </Link>
            </div>
            <p className="atrium-location">
              {identity.location.display} · {identity.education.degree},{" "}
              {identity.education.institution} ({identity.education.status})
            </p>
            <nav aria-label="Welcome chapters" className="atrium-chapter-nav">
              <a href="#welcome-who">Who</a>
              <a href="#welcome-skills">Skills</a>
              <a href="#welcome-languages">Languages</a>
              <a href="#welcome-work">Work</a>
              <a href="#welcome-contact">Contact</a>
            </nav>
          </div>

          <div className="atrium-portrait-stage">
            <AtriumPoster />
            <WelcomePortraitMount src={PORTRAIT_SRC} />
          </div>
        </div>
      </section>

      <section
        aria-labelledby="who-heading"
        className="section atrium-section"
        data-atrium-station="1"
        id="welcome-who"
      >
        <div className="wrap">
          <div className="section-head" data-atrium-reveal="">
            <p className="eyebrow">Who I am</p>
            <h2 id="who-heading">A developer&apos;s work, shown through evidence</h2>
            <p className="section-lead">
              {identity.name} is a {identity.roles.join(", ")}, based in{" "}
              {identity.location.display}. Hiram holds a{" "}
              {identity.education.degree} from {identity.education.institution}{" "}
              ({identity.education.status}) and publishes projects with explicit
              proof status rather than unverified claims. Case-study outcomes
              remain <strong>Not Yet Measured</strong> until methods and
              evidence exist.
            </p>
          </div>

          <div className="card-grid card-grid-3">
            <article className="card atrium-fact-card">
              <p className="eyebrow">Identity</p>
              <h3 className="card-title">Roles and education</h3>
              <ul className="atrium-fact-list">
                {identity.roles.map((role) => (
                  <li key={role}>{role}</li>
                ))}
              </ul>
              <p className="card-copy muted">
                {identity.education.degree},{" "}
                {identity.education.institution} ·{" "}
                {identity.education.status}
              </p>
            </article>

            <article className="card atrium-fact-card">
              <p className="eyebrow">Public evidence</p>
              <h3 className="card-title">
                {workCounts.publicRepositories} repository records
              </h3>
              <dl className="atrium-mini-ledger">
                <div>
                  <dt>Original repositories</dt>
                  <dd>{workCounts.originalRepositories}</dd>
                </div>
                <div>
                  <dt>Fork references</dt>
                  <dd>{workCounts.forkReferenceRepositories}</dd>
                </div>
                <div>
                  <dt>Language breakdowns verified</dt>
                  <dd>
                    {workCounts.languagesVerified}/
                    {githubSnapshotMeta.completeness.languageBreakdownsVerified +
                      githubSnapshotMeta.completeness.languageBreakdownsFailed}
                  </dd>
                </div>
                <div>
                  <dt>READMEs verified</dt>
                  <dd>
                    {workCounts.readmesVerified}/
                    {githubSnapshotMeta.completeness.readmesRequested}
                  </dd>
                </div>
              </dl>
            </article>

            <article className="card atrium-fact-card">
              <p className="eyebrow">Proof boundaries</p>
              <h3 className="card-title">Labeled, never stretched</h3>
              <p className="card-copy">
                Fork references stay distinguished from original work, private
                deployments stay within their disclosure boundary, and every
                case-study outcome is recorded as{" "}
                <strong>Not Yet Measured</strong>.
              </p>
              <p className="card-copy muted">
                Snapshot recorded{" "}
                <time dateTime={githubSnapshotMeta.generatedAt}>
                  {snapshotDateTime}
                </time>
                .
              </p>
            </article>
          </div>
        </div>
      </section>

      <section
        aria-labelledby="skills-heading"
        className="section section-alt atrium-section"
        data-atrium-station="2"
        id="welcome-skills"
      >
        <div className="wrap">
          <div className="section-head" data-atrium-reveal="">
            <p className="eyebrow">Skills &amp; areas of work</p>
            <h2 id="skills-heading">What the repositories show</h2>
            <p className="section-lead">
              Reviewed GitHub categories from the recorded snapshot, with the
              leading languages inside each area by verified byte share.
            </p>
          </div>

          <div className="card-grid card-grid-3">
            {categorySections.map((section) => {
              const count = projectsByCategory[section.category].length;
              const languages = languageEvidenceByCategory[section.category].slice(
                0,
                CATEGORY_LANGUAGE_COUNT,
              );
              return (
                <article className="card atrium-skill-card" key={section.anchor}>
                  <p className="eyebrow">
                    {count} public {count === 1 ? "repository" : "repositories"}
                  </p>
                  <h3 className="card-title">{section.category}</h3>
                  <p className="card-copy">{section.blurb}</p>
                  {languages.length > 0 ? (
                    <ul className="atrium-chip-list">
                      {languages.map((entry) => (
                        <li className="atrium-chip" key={entry.language}>
                          <span>{entry.language}</span>
                          <span className="atrium-chip-share">
                            {formatSharePercent(entry.share)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section
        aria-labelledby="languages-heading"
        className="section atrium-section"
        data-atrium-station="3"
        id="welcome-languages"
      >
        <div className="wrap">
          <div className="section-head" data-atrium-reveal="">
            <p className="eyebrow">Language evidence</p>
            <h2 id="languages-heading">Strongest languages by verified share</h2>
            <p className="section-lead">
              Aggregate byte share across the verified GitHub language
              breakdowns in the recorded snapshot, ordered from largest share to
              smallest. Values are computed from recorded repository bytes, not
              self-reported estimates.
            </p>
          </div>

          <ol className="atrium-language-list">
            {topLanguages.map((entry, index) => (
              <li className="atrium-language-row" key={entry.language}>
                <span className="atrium-language-rank">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span className="atrium-language-name">{entry.language}</span>
                <span aria-hidden="true" className="atrium-language-bar">
                  <span
                    className="atrium-language-fill"
                    style={{
                      width: `${Math.max((entry.share / maxShare) * 100, 2)}%`,
                    }}
                  />
                </span>
                <span className="atrium-language-share">
                  {formatSharePercent(entry.share)}
                </span>
                <span className="atrium-language-repos">
                  {entry.repositoryCount}{" "}
                  {entry.repositoryCount === 1 ? "repository" : "repositories"}
                </span>
              </li>
            ))}
          </ol>

          <p className="atrium-language-note">
            Shares aggregate{" "}
            {formatInteger(languageEvidenceSummary.totalBytes)} verified
            language bytes across{" "}
            {languageEvidenceSummary.repositoriesWithLanguages} of{" "}
            {workCounts.publicRepositories} public repositories that reported
            language bytes.{" "}
            {githubSnapshotMeta.completeness.languageBreakdownsVerified} of{" "}
            {languageBreakdownsRequested} language breakdown requests were
            verified in the GitHub snapshot recorded on{" "}
            <time dateTime={githubSnapshotMeta.generatedAt}>
              {snapshotDateTime}
            </time>
            . Repositories without reported language bytes are excluded from
            the aggregate rather than treated as empty.
          </p>
        </div>
      </section>

      <section
        aria-labelledby="welcome-work-heading"
        className="section section-alt atrium-section"
        data-atrium-station="4"
        id="welcome-work"
      >
        <div className="wrap">
          <div className="section-head" data-atrium-reveal="">
            <p className="eyebrow">Selected case studies</p>
            <h2 id="welcome-work-heading">Start with the evidence</h2>
            <p className="section-lead">
              {flagshipCaseStudies.length} audited case-study records, each
              carrying its proof status, verification state, and explicit
              outcome status.
            </p>
          </div>
          <div className="card-grid card-grid-3">
            {flagshipCaseStudies.map((study) => (
              <CaseStudyCard key={study.id} study={study} />
            ))}
          </div>
          <p
            className="atrium-cta-row"
            data-atrium-station="5"
            id="welcome-contact"
          >
            <Link className="btn btn-primary" href="/">
              Enter portfolio
            </Link>
            <a className="text-link" href={`mailto:${primaryEmail}`}>
              {primaryEmail}
            </a>
          </p>
        </div>
      </section>

      <WelcomeMotionMount />
    </main>
  );
}
