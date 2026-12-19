import Link from "next/link";

import { Breadcrumbs } from "@/components/breadcrumbs";
import type { VerifiedCaseStudy } from "@/data/portfolio";
import { toSafeHttpUrl } from "@/lib/format";
import { verificationLabel } from "@/lib/presentation";

export interface CaseStudyDetailProps {
  readonly study: VerifiedCaseStudy;
}

export function CaseStudyDetail({ study }: CaseStudyDetailProps) {
  const liveHref = toSafeHttpUrl(study.liveUrl);
  const verifiedLive = study.verification === "verified-live";

  return (
    <div className="wrap detail-page">
      <header
        className="detail-header"
        data-proof-tier={verifiedLive ? "recorded" : "discovery"}
      >
        <Breadcrumbs current={study.title} />

        <div className="badge-row">
          <span className="badge badge-accent">{study.proofStatus}</span>
          <span className="badge">{verificationLabel(study.verification)}</span>
        </div>

        <h1 className="page-title">{study.title}</h1>
        <p className="detail-lead">{study.summary}</p>

        {verifiedLive && liveHref ? (
          <div className="actions">
            <a
              className="btn btn-primary"
              href={liveHref}
              rel="noopener noreferrer"
            >
              Open live site{" "}
              <span aria-hidden="true" className="external-mark">
                ↗
              </span>
            </a>
          </div>
        ) : null}
      </header>

      {study.simulationDisclosure ? (
        <aside
          aria-label="Scope and disclosure"
          className="notice notice-strong"
        >
          <p>
            <strong>Scope and disclosure.</strong> {study.simulationDisclosure}
          </p>
        </aside>
      ) : null}

      <section aria-labelledby="case-facts-heading" className="detail-section">
        <h2 className="section-title-sm" id="case-facts-heading">
          Case-study record
        </h2>
        <dl className="facts-grid">
          <div className="fact">
            <dt>Proof status</dt>
            <dd>{study.proofStatus}</dd>
          </div>
          <div className="fact">
            <dt>Verification</dt>
            <dd>{verificationLabel(study.verification)}</dd>
          </div>
          <div className="fact">
            <dt>Measured outcome</dt>
            <dd>{study.outcomeStatus}</dd>
          </div>
          <div className="fact">
            <dt>Evidence document</dt>
            <dd>
              <code className="inline-code">{study.evidenceDocument}</code>
            </dd>
          </div>
          <div className="fact fact-wide">
            <dt>Recorded URL</dt>
            <dd>
              {liveHref ? (
                <a
                  className="text-link"
                  href={liveHref}
                  rel="noopener noreferrer"
                >
                  {study.liveUrl}{" "}
                  <span aria-hidden="true" className="external-mark">
                    ↗
                  </span>
                </a>
              ) : (
                study.liveUrl
              )}
            </dd>
          </div>
        </dl>
      </section>

      <section
        aria-labelledby="capabilities-heading"
        className="detail-section"
      >
        <h2 className="section-title-sm" id="capabilities-heading">
          Verified capabilities
        </h2>
        {study.verifiedCapabilities.length > 0 ? (
          <ul className="detail-list">
            {study.verifiedCapabilities.map((capability) => (
              <li key={capability}>{capability}</li>
            ))}
          </ul>
        ) : (
          <p className="muted">
            No capabilities are verified from the public deployment in the
            current evidence.
          </p>
        )}
      </section>

      <section aria-labelledby="audit-notes-heading" className="detail-section">
        <h2 className="section-title-sm" id="audit-notes-heading">
          Audit notes and open findings
        </h2>
        <ul className="detail-list">
          {study.auditCandidates.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
        <p className="prose-note">
          Outcome status: <strong>{study.outcomeStatus}</strong>. No test
          methods, participants, findings, and resulting fixes are recorded, so
          no outcome claim is published.
        </p>
      </section>

      <div className="detail-back">
        <Link className="btn btn-secondary" href="/work">
          Back to all work
        </Link>
      </div>
    </div>
  );
}
