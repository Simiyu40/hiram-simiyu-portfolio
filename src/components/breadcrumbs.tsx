import Link from "next/link";

export interface BreadcrumbsProps {
  readonly current: string;
}

export function Breadcrumbs({ current }: BreadcrumbsProps) {
  return (
    <nav aria-label="Breadcrumb" className="breadcrumbs">
      <ol className="breadcrumb-list">
        <li>
          <Link className="breadcrumb-link" href="/">
            Home
          </Link>
        </li>
        <li>
          <Link className="breadcrumb-link" href="/work">
            Work
          </Link>
        </li>
        <li aria-current="page" className="breadcrumb-current">
          {current}
        </li>
      </ol>
    </nav>
  );
}
