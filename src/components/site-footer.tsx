import Link from "next/link";

import { contactChannels, identity } from "@/data/contact";
import { githubSnapshotMeta, workCounts } from "@/data/portfolio";
import { formatIsoDateTime } from "@/lib/format";

function safeExternalAttributes(href: string): { rel?: string } {
  return href.startsWith("http") ? { rel: "noopener noreferrer" } : {};
}

export function SiteFooter() {
  const completeness = githubSnapshotMeta.completeness;
  const languagesVerified = `${completeness.languageBreakdownsVerified}/${
    completeness.languageBreakdownsVerified + completeness.languageBreakdownsFailed
  }`;
  const readmesVerified = `${completeness.readmesVerified}/${completeness.readmesRequested}`;

  return (
    <footer className="site-footer">
      <div className="wrap footer-grid">
        <div className="footer-brand">
          <p className="footer-name">{identity.name}</p>
          <p className="footer-roles">{identity.roles.join(" · ")}</p>
          <p className="footer-note">
            {identity.education.degree} {identity.education.status},{" "}
            {identity.education.institution}. Based in {identity.location.display}.
          </p>
        </div>

        <nav aria-label="Footer" className="footer-nav">
          <p className="eyebrow">Explore</p>
          <ul className="footer-link-list">
            <li>
              <Link href="/">Home</Link>
            </li>
            <li>
              <Link href="/work">Work index</Link>
            </li>
            <li>
              <Link href="/#case-studies">Case studies</Link>
            </li>
            <li>
              <Link href="/#contact">Contact</Link>
            </li>
          </ul>
        </nav>

        <div className="footer-contact">
          <p className="eyebrow">Contact</p>
          <ul className="footer-link-list">
            {contactChannels.map((channel) => (
              <li key={channel.id}>
                <a
                  href={channel.href}
                  {...safeExternalAttributes(channel.href)}
                >
                  {channel.label}: {channel.display}
                </a>
              </li>
            ))}
          </ul>
        </div>

        <div className="footer-provenance">
          <p className="eyebrow">Evidence snapshot</p>
          <p className="footer-note">
            GitHub REST API record generated{" "}
            <time dateTime={githubSnapshotMeta.generatedAt}>
              {formatIsoDateTime(githubSnapshotMeta.generatedAt)}
            </time>
            .
          </p>
          <p className="footer-note">
            {workCounts.publicRepositories} public repositories ·{" "}
            {workCounts.originalRepositories} original ·{" "}
            {workCounts.forkReferenceRepositories} fork references · language
            breakdowns {languagesVerified} verified · READMEs {readmesVerified}{" "}
            verified.
          </p>
        </div>
      </div>
      <div className="wrap footer-base">
        <p>
          Public repository content is recorded from GitHub. Forked
          repositories are labeled as references, not original work.
        </p>
        <p>
          Case-study outcomes are marked <strong>Not Yet Measured</strong> until
          evidence is available.
        </p>
      </div>
    </footer>
  );
}
