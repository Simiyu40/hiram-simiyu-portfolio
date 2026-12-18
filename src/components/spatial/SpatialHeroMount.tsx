"use client";

import dynamic from "next/dynamic";

const SpatialHero = dynamic(
  () => import("./SpatialHero").then((module) => module.SpatialHero),
  { ssr: false },
);

export function SpatialHeroMount() {
  return <SpatialHero />;
}
