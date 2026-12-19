import Link from "next/link";

import { RouteBackdrop } from "@/components/route-backdrop";

export default function NotFound() {
  return (
    <main className="page-shell" id="main-content" tabIndex={-1}>
      <RouteBackdrop />
      <div className="wrap not-found">
        <p className="eyebrow">404</p>
        <h1 className="page-title">Page not found</h1>
        <p className="page-lead">
          The page you requested is not part of this portfolio. The work index
          lists every recorded case study and repository.
        </p>
        <div className="actions">
          <Link className="btn btn-primary" href="/work">
            View selected work
          </Link>
          <Link className="btn btn-secondary" href="/">
            Back to home
          </Link>
        </div>
      </div>
    </main>
  );
}
