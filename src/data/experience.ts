import {
  flagshipCaseStudies,
  projectsByCategory,
  repositoryProjects,
} from "@/data/portfolio";
import {
  buildExperienceSceneSpec,
  type ExperienceSceneData,
} from "@/lib/experience-scene-spec";
import { categorySections } from "@/lib/presentation";

/**
 * Serializable public data props for the home-only experience scene. Every
 * repository, case-study marker, and category count comes from verified data.
 */
export const experienceSceneData: ExperienceSceneData = {
  repositories: repositoryProjects.map((repository) => ({
    id: String(repository.id),
    name: repository.name,
    category: repository.category,
    ownership: repository.ownership,
  })),
  caseStudies: flagshipCaseStudies.map((study) => ({
    id: study.id,
    slug: study.slug,
    title: study.title,
    proofStatus: study.proofStatus,
    verification: study.verification,
  })),
  categories: categorySections.map((section) => ({
    category: section.category,
    count: projectsByCategory[section.category].length,
  })),
};

/**
 * Verified scene descriptor built once from the typed portfolio data. The
 * builder throws at render time if declared category counts or category
 * membership ever disagree with the reviewed data.
 */
export const experienceSceneSpec = buildExperienceSceneSpec(experienceSceneData);
