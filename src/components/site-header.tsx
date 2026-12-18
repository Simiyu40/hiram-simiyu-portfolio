import Link from "next/link";

import { githubUrl, identity } from "@/data/contact";
import { ThemeToggle } from "@/components/theme-toggle";

export function SiteHeader() {
  return (
    <header className="site-header">
      <div className="wrap header-inner">
        <Link className="brand" href="/">
          <span aria-hidden="true" className="brand-mark">
            HS
          </span>
          <span className="brand-name">{identity.name}</span>
        </Link>

        <nav aria-label="Primary" className="primary-nav">
          <ul className="nav-list">
            <li>
              <Link className="nav-link" href="/work">
                Work
              </Link>
            </li>
            <li>
              <Link className="nav-link" href="/#contact">
                Contact
              </Link>
            </li>
            <li>
              <a
                className="nav-link"
                href={githubUrl}
                rel="noopener noreferrer"
              >
                GitHub
                <span aria-hidden="true" className="external-mark">
                  ↗
                </span>
              </a>
            </li>
          </ul>
        </nav>

        <ThemeToggle />
      </div>
    </header>
  );
}

