"use client";

import type { ComponentType } from "react";
import { useEffect, useState } from "react";

import { resolveSpatialTier } from "@/lib/spatial-eligibility";

type PortraitComponent = ComponentType<{
  pointsSource?: string;
  src: string;
}>;

const NEAR_VIEWPORT_MARGIN_PX = 200;

/**
 * Thin client wrapper that gates the lazy depth-relief island behind the
 * unified eligibility decision and welcome-band proximity before importing
 * WelcomePortrait, so zero-GPU/reduced-motion visits never request even the
 * portrait wrapper chunk.
 */
export function WelcomePortraitMount({
  bandSelector = "[data-welcome-band]",
  pointsSources,
  src,
}: {
  bandSelector?: string;
  pointsSources?: { readonly mobile: string; readonly desktop: string };
  src: string;
}) {
  const [eligible, setEligible] = useState(false);
  const [nearViewport, setNearViewport] = useState(false);
  const [pointsSource] = useState(() =>
    pointsSources
      ? typeof window !== "undefined" &&
        window.matchMedia("(min-width: 900px)").matches
        ? pointsSources.desktop
        : pointsSources.mobile
      : undefined,
  );
  const [loaded, setLoaded] = useState<{ component: PortraitComponent } | null>(
    null,
  );

  // Mark the first-visit welcome as seen on every arrival (including
  // client-side navigation, where the root layout's head script does not
  // re-run), so Enter portfolio and later `/` visits never redirect again.
  useEffect(() => {
    try {
      window.sessionStorage.setItem("hiram-atrium-seen", "1");
    } catch {
      // Session storage may be unavailable; the redirect script already fails
      // safe (no redirect) in that case.
    }
  }, []);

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
    const band = document.querySelector<HTMLElement>(bandSelector);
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
  }, [bandSelector, eligible]);

  useEffect(() => {
    if (!eligible || !nearViewport) return;
    let cancelled = false;
    import("./spatial/WelcomePortrait")
      .then((module) => {
        if (!cancelled) setLoaded({ component: module.WelcomePortrait });
      })
      .catch(() => {
        if (!cancelled) setEligible(false);
      });
    return () => {
      cancelled = true;
    };
  }, [eligible, nearViewport]);

  if (!eligible || !nearViewport || !loaded) return null;
  const Portrait = loaded.component;
  return <Portrait pointsSource={pointsSource} src={src} />;
}
