import type { Metadata } from "next";
import Link from "next/link";

import { AtriumPoster } from "@/components/atrium-poster";
import { CaseStudyCard } from "@/components/cards";
import { ExperienceBand } from "@/components/experience-band";
import { HomeCinematicMount } from "@/components/home-cinematic-mount";
import { WelcomePortraitMount } from "@/components/welcome-portrait-mount";
import {
  contactChannels,
  githubUrl,
  identity,
  primaryEmail,
} from "@/data/contact";
import { experienceSceneSpec } from "@/data/experience";
import {
  flagshipCaseStudies,
  githubSnapshotMeta,
  languageEvidence,
  privateEngagements,
  projectsByCategory,
  workCounts,
} from "@/data/portfolio";
import {
  formatIsoDate,
  formatIsoDateTime,
  formatSharePercent,
} from "@/lib/format";
import { categorySections } from "@/lib/presentation";

export const metadata: Metadata = {
  title: {
    default: `${identity.name} — ${identity.roles[0]}`,
    template: `%s — ${identity.name}`,
  },
  description: `${identity.name} is a ${identity.roles.join(", ")} based in ${identity.location.display}. Verified case studies and public GitHub repository records.`,
  authors: [{ name: identity.name }],
  applicationName: `${identity.name} Portfolio`,
};

const TOP_LANGUAGES = 6;

export default function HomePage() {
  const snapshotDate = formatIsoDate(githubSnapshotMeta.generatedAt);
  const snapshotDateTime = formatIsoDateTime(githubSnapshotMeta.generatedAt);
  const languages = languageEvidence.slice(0, TOP_LANGUAGES);
  const maxShare = languages[0]?.share ?? 1;

  return (
    <main
      className="home-cinematic"
      data-home-track=""
      id="main-content"
      tabIndex={-1}
    >
      <ExperienceBand spec={experienceSceneSpec}>
      <section
        aria-labelledby="home-heading"
        className="hero home-panel home-hero"
        data-experience-chapter="0"
        data-home-station="0"
        id="home-intro"
      >
        <div className="wrap home-hero-grid">
          <div className="home-copy">
            <h1 className="home-title" id="home-heading">
              {identity.name}
            </h1>
            <p className="home-roles">{identity.roles.join(" · ")}</p>
            <p className="home-lead">
              A developer whose work is shown through evidence:{" "}
              {workCounts.publicRepositories} public GitHub repositories,{" "}
              {workCounts.caseStudies} audited case-study records, and{" "}
              {workCounts.languagesVerified} verified language breakdowns
              recorded in the snapshot of {snapshotDate}.
            </p>
            <div className="actions">
              <Link className="btn btn-primary" href="/work">
                Enter Portfolio
              </Link>
              <a className="btn btn-secondary" href={`mailto:${primaryEmail}`}>
                Send an email
              </a>
            </div>
            <nav aria-label="Home chapters" className="home-chapter-nav">
              <a href="#home-who">Who</a>
              <a href="#home-skills">Skills</a>
              <a href="#home-languages">Languages</a>
              <a href="#case-studies">Work</a>
              <a href="#contact">Contact</a>
              <a href={githubUrl} rel="noopener noreferrer">
                GitHub ↗
              </a>
            </nav>
          </div>
          <div className="atrium-portrait-stage home-portrait-stage" data-home-portrait="">
            <AtriumPoster />
            <WelcomePortraitMount
              bandSelector="[data-home-portrait]"
              pointsSources={{
                mobile: "/atrium/portrait-points-40k.bin",
                desktop: "/atrium/portrait-points-140k.bin",
              }}
              src="/atrium/portrait.webp"
            />
          </div>
        </div>
      </section>

      <section
        aria-labelledby="home-who-heading"
        className="home-panel home-section"
        data-experience-chapter="1"
        data-home-station="1"
        id="home-who"
      >
        <div className="wrap">
          <h2 id="home-who-heading">Who I am</h2>
          <p className="home-section-lead">
            {identity.name} is a {identity.roles.join(", ")} based in{" "}
            {identity.location.display}. {identity.education.degree},{" "}
            {identity.education.institution} ({identity.education.status}).
          </p>
          <dl className="home-ledger">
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
            <div>
              <dt>Case-study records</dt>
              <dd>{workCounts.caseStudies}</dd>
            </div>
            <div>
              <dt>Snapshot</dt>
              <dd>
                <time dateTime={githubSnapshotMeta.generatedAt}>
                  {snapshotDateTime}
                </time>
              </dd>
            </div>
          </dl>
        </div>
      </section>

      <section
        aria-labelledby="home-skills-heading"
        className="home-panel home-section home-section-alt"
        data-experience-chapter="2"
        data-home-station="2"
        id="home-skills"
      >
        <div className="wrap">
          <h2 id="home-skills-heading">Skills &amp; areas of work</h2>
          <div className="card-grid card-grid-3">
            {categorySections.map((section) => (
              <article className="card" key={section.anchor}>
                <h3 className="card-title">{section.category}</h3>
                <p className="card-copy">
                  {projectsByCategory[section.category].length} public
                  repositories in the reviewed GitHub snapshot.
                </p>
                <p className="card-copy muted">{section.blurb}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section
        aria-labelledby="home-languages-heading"
        className="home-panel home-section"
        data-experience-chapter="3"
        data-home-station="3"
        id="home-languages"
      >
        <div className="wrap">
          <h2 id="home-languages-heading">Languages by verified byte share</h2>
          <ol className="atrium-language-list">
            {languages.map((entry, index) => (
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
              </li>
            ))}
          </ol>
          <p className="home-note">
            Shares aggregate recorded language bytes from the GitHub snapshot
            generated on {snapshotDate}. No self-reported proficiency values.
          </p>
        </div>
      </section>

      <section
        aria-labelledby="home-work-heading"
        className="home-panel home-section home-section-alt"
        data-home-station="4"
        id="case-studies"
      >
        <div className="wrap">
          <div className="section-head">
            <h2 id="home-work-heading" data-reveal="pending">Selected work</h2>
          </div>
          <div className="card-grid card-grid-3">
            {flagshipCaseStudies.map((study) => (
              <CaseStudyCard key={study.id} study={study} />
            ))}
          </div>
          <p className="home-note">
            Private deployments are disclosed only as existence and status;
            code, strategies, metrics and counterparties remain withheld.
          </p>
          <div id="private-work">
            {privateEngagements.map((engagement) => (
              <p className="home-note" key={engagement.id}>
                {engagement.title}: {engagement.proofStatus}. Outcome: Not Yet
                Measured.
              </p>
            ))}
          </div>
        </div>
      </section>

      <section
        aria-labelledby="home-contact-heading"
        className="home-panel home-section"
        data-home-station="5"
        id="contact"
      >
        <div className="wrap">
          <h2 id="home-contact-heading" data-reveal="pending">Contact &amp; GitHub</h2>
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
                  </a>
                </li>
              );
            })}
          </ul>
          <div className="actions home-final-cta">
            <Link className="btn btn-primary" href="/work">
              Enter Portfolio
            </Link>
          </div>
        </div>
      </section>
      </ExperienceBand>

      <HomeCinematicMount />
    </main>
  );
}
