"use client";

import type { ComponentType } from "react";
import { useEffect, useState } from "react";

import type { ExperienceSceneSpec } from "@/lib/experience-scene-spec";
import { resolveSpatialTier } from "@/lib/spatial-eligibility";

type SceneComponent = ComponentType<{ spec: ExperienceSceneSpec }>;

const BAND_SELECTOR = "[data-experience-band]";
const NEAR_VIEWPORT_MARGIN_PX = 200;

/**
 * Thin client wrapper that gates the lazy spatial island behind the unified
 * eligibility decision and band proximity before importing SpatialHero, so
 * zero-GPU/reduced-motion routes never request even the scene wrapper chunk.
 */
export function ExperienceSceneMount({ spec }: { spec: ExperienceSceneSpec }) {
  const [eligible, setEligible] = useState(false);
  const [nearViewport, setNearViewport] = useState(false);
  const [loaded, setLoaded] = useState<{ component: SceneComponent } | null>(
    null,
  );

  useEffect(() => {
    let cancelled = false;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    resolveSpatialTier()
      .then((tier) => {
        if (cancelled) return;
        setEligible(tier !== "zero-gpu" && !reducedMotion.matches);
      })
      .catch(() => {
        if (!cancelled) setEligible(false);
      });
    const handleChange = () => {
      if (reducedMotion.matches) setEligible(false);
    };
    reducedMotion.addEventListener("change", handleChange);
    return () => {
      cancelled = true;
      reducedMotion.removeEventListener("change", handleChange);
    };
  }, []);

  useEffect(() => {
    if (!eligible) return;
    const band = document.querySelector<HTMLElement>(BAND_SELECTOR);
    if (!band) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setNearViewport(true);
        }
      },
      { rootMargin: `${NEAR_VIEWPORT_MARGIN_PX}px` },
    );
    observer.observe(band);
    return () => observer.disconnect();
  }, [eligible]);

  useEffect(() => {
    if (!eligible || !nearViewport) return;
    let cancelled = false;
    import("./spatial/SpatialHero")
      .then((module) => {
        if (!cancelled) setLoaded({ component: module.SpatialHero });
      })
      .catch(() => {
        if (!cancelled) setEligible(false);
      });
    return () => {
      cancelled = true;
    };
  }, [eligible, nearViewport]);

  if (!eligible || !nearViewport || !loaded) return null;
  const Scene = loaded.component;
  return <Scene spec={spec} />;
}
