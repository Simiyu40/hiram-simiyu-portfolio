"use client";

import dynamic from "next/dynamic";

import type { ExperienceSceneSpec } from "@/lib/experience-scene-spec";

const SpatialHero = dynamic(
  () => import("./spatial/SpatialHero").then((module) => module.SpatialHero),
  { ssr: false },
);

export function ExperienceSceneMount({ spec }: { spec: ExperienceSceneSpec }) {
  return <SpatialHero spec={spec} />;
}
