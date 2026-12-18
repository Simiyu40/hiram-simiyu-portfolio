import type { GithubCategory, VerificationState } from "@/data/portfolio";

export interface CategoryPresentation {
  readonly category: GithubCategory;
  readonly anchor: string;
  readonly blurb: string;
}

export const categorySections: readonly CategoryPresentation[] = [
  {
    category: "Blockchain & Smart Contracts",
    anchor: "blockchain-smart-contracts",
    blurb:
      "Public repositories classified under blockchain and smart-contract work, including forks kept as reference material.",
  },
  {
    category: "Systems & Infrastructure",
    anchor: "systems-infrastructure",
    blurb:
      "Public repositories classified under systems, tooling, and infrastructure work, including forks kept as reference material.",
  },
  {
    category: "Web Design & Full-Stack",
    anchor: "web-design-full-stack",
    blurb:
      "Public repositories classified under web design and full-stack work, including forks kept as reference material.",
  },
];

export function getCategoryAnchor(category: GithubCategory): string {
  const match = categorySections.find((section) => section.category === category);
  if (!match) return "github-repositories";
  return match.anchor;
}

export function ownershipLabel(isFork: boolean): string {
  return isFork ? "Fork reference" : "Original repository";
}

export function summarySourceLabel(
  source: "github-description" | "readme" | "none",
): string {
  if (source === "github-description") return "GitHub repository description";
  if (source === "readme") return "First paragraph of the repository README";
  return "No description or README summary recorded";
}

export function verificationLabel(verification: VerificationState): string {
  if (verification === "verified-live") return "Verified reachable during audit";
  if (verification === "unreachable") return "Unreachable during audit";
  return "Private deployment";
}

export function slugifyAnchor(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
