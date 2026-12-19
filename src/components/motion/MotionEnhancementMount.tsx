"use client";

import type { ComponentType } from "react";
import { useEffect, useState } from "react";

import { resolveSpatialTier } from "@/lib/spatial-eligibility";

type MotionComponent = ComponentType;

const BAND_SELECTOR = "[data-experience-band]";
const NEAR_VIEWPORT_MARGIN_PX = 200;

/**
 * Thin client wrapper around the home-only motion island. It performs the
 * unified eligibility check and band-proximity gate before dynamically
 * importing the module that imports GSAP/Lenis, so zero-GPU, reduced-motion,
 * and non-home routes request zero motion bytes.
 */
export function MotionEnhancementMount() {
  const [eligible, setEligible] = useState(false);
  const [nearViewport, setNearViewport] = useState(false);
  const [loaded, setLoaded] = useState<{ component: MotionComponent } | null>(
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
    import("./MotionEnhancement")
      .then((module) => {
        if (cancelled) return;
        setLoaded({ component: module.MotionEnhancement });
      })
      .catch(() => {
        if (!cancelled) setEligible(false);
      });
    return () => {
      cancelled = true;
    };
  }, [eligible, nearViewport]);

  if (!eligible || !nearViewport || !loaded) return null;
  const Motion = loaded.component;
  return <Motion />;
}
