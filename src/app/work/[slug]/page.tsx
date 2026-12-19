import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { CaseStudyDetail } from "@/components/case-study-detail";
import { RepositoryDetail } from "@/components/repository-detail";
import { RouteBackdrop } from "@/components/route-backdrop";
import {
  getWorkEntryBySlug,
  getWorkStaticParams,
} from "@/data/portfolio";

interface WorkDetailPageProps {
  readonly params: Promise<{ readonly slug: string }>;
}

export const dynamicParams = false;

export function generateStaticParams() {
  return [...getWorkStaticParams()];
}

export async function generateMetadata({
  params,
}: WorkDetailPageProps): Promise<Metadata> {
  const { slug } = await params;
  const entry = getWorkEntryBySlug(slug);
  if (!entry) return { title: "Not found" };

  if (entry.kind === "case-study") {
    return {
      title: entry.data.title,
      description: entry.data.summary,
    };
  }

  return {
    title: entry.data.name,
    description: entry.data.displaySummary,
  };
}

export default async function WorkDetailPage({ params }: WorkDetailPageProps) {
  const { slug } = await params;
  const entry = getWorkEntryBySlug(slug);
  if (!entry) notFound();

  return (
    <main className="page-shell" id="main-content" tabIndex={-1}>
      <RouteBackdrop />
      {entry.kind === "repository" ? (
        <RepositoryDetail project={entry.data} />
      ) : (
        <CaseStudyDetail study={entry.data} />
      )}
    </main>
  );
}
