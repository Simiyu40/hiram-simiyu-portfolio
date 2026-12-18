"use client";

import { SpatialFallback } from "./spatial-fallback";
import { getSpatialTierFromEnvironment } from "./spatial-eligibility";

export function SpatialHero() {
  const tier = getSpatialTierFromEnvironment();
  if (tier === "zero-gpu") {
    return <SpatialFallback />;
  }
  return null;
}
