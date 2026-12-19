import Link from "next/link";

import { CommandPalette, type CommandPaletteItem } from "@/components/command-palette";
import { MotionPauseControl } from "@/components/motion-pause-control";
import { contactChannels, githubUrl, identity } from "@/data/contact";
import { flagshipCaseStudies, repositoryProjects } from "@/data/portfolio";
import { ownershipLabel } from "@/lib/presentation";
import { ThemeToggle } from "@/components/theme-toggle";

const commandPaletteItems: readonly CommandPaletteItem[] = [
  {
    id: "page-welcome",
    group: "Page",
    label: "Welcome",
    description: "The Atrium: 3D identity welcome, skills, and languages",
    href: "/welcome",
  },
  {
    id: "page-home",
    group: "Page",
    label: "Home",
    description: "Identity, public evidence snapshot, and contact",
    href: "/",
  },
  {
    id: "page-work",
    group: "Page",
    label: "Work",
    description: "Case studies and verified repository records",
    href: "/work",
  },
  {
    id: "page-contact",
    group: "Page",
    label: "Contact",
    description: "Email, phone, WhatsApp, GitHub, and X",
    href: "/#contact",
  },
  ...flagshipCaseStudies.map((study) => ({
    id: `case-study-${study.slug}`,
    group: "Case study",
    label: study.title,
    description: `${study.proofStatus} · Outcome: ${study.outcomeStatus}`,
    href: study.caseStudyPath,
  })),
  ...repositoryProjects.map((project) => ({
    id: `repository-${project.slug}`,
    group: "Repository",
    label: project.name,
    description: `${project.category} · ${ownershipLabel(project.isFork)}`,
    href: project.detailPath,
  })),
  ...contactChannels.map((channel) => ({
    id: `contact-${channel.id}`,
    group: "Contact",
    label: `${channel.label}${channel.primary ? " · preferred" : ""}`,
    description: channel.display,
    href: channel.href,
  })),
  {
    id: "action-toggle-theme",
    group: "Action",
    label: "Toggle color theme",
    description: "Switch between light and dark themes",
    action: "toggle-theme",
  },
];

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
              <Link className="nav-link" href="/welcome">
                Welcome
              </Link>
            </li>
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

        <CommandPalette items={commandPaletteItems} />
        <ThemeToggle />
        <MotionPauseControl />
      </div>
    </header>
  );
}

