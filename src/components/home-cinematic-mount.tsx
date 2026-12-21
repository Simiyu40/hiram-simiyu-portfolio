"use client";

import type { ComponentType } from "react";
import { useEffect, useState } from "react";

import { resolveSpatialTier } from "@/lib/spatial-eligibility";

type MotionComponent = ComponentType;

/** Sanctioned thin wrapper that lazy-loads the / cinematic motion island. */
export function HomeCinematicMount() {
  const [eligible, setEligible] = useState(false);
  const [loaded, setLoaded] = useState<{ component: MotionComponent } | null>(
    null,
  );

  useEffect(() => {
    let cancelled = false;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    resolveSpatialTier()
      .then((tier) => {
        if (!cancelled) setEligible(tier !== "zero-gpu" && !reducedMotion.matches);
      })
      .catch(() => {
        if (!cancelled) setEligible(false);
      });
    const onChange = () => {
      if (reducedMotion.matches) setEligible(false);
    };
    reducedMotion.addEventListener("change", onChange);
    return () => {
      cancelled = true;
      reducedMotion.removeEventListener("change", onChange);
    };
  }, []);

  useEffect(() => {
    if (!eligible) return;
    let cancelled = false;
    import("./motion/HomeCinematicMotion")
      .then((module) => {
        if (!cancelled) setLoaded({ component: module.HomeCinematicMotion });
      })
      .catch(() => {
        if (!cancelled) setEligible(false);
      });
    return () => {
      cancelled = true;
    };
  }, [eligible]);

  if (!eligible || !loaded) return null;
  const Motion = loaded.component;
  return <Motion />;
}
