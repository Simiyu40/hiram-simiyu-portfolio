"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import {
  getGpuTierChain,
  reportSpatialRendererFailure,
  resolveSpatialTier,
} from "@/lib/spatial-eligibility";
import type { GpuSpatialTier, SpatialTier } from "@/lib/spatial-eligibility";
import type { PortraitSceneProps } from "./portrait-scene";

type PortraitSceneComponent = (
  props: PortraitSceneProps,
) => React.ReactElement | null;

interface LoadedPortraitScene {
  readonly attempt: number;
  readonly component: PortraitSceneComponent;
}

export function WelcomePortrait({
  pointsSource: pointsSourceProp,
  src,
}: {
  pointsSource?: string;
  src: string;
}) {
  const [tier, setTier] = useState<SpatialTier | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<LoadedPortraitScene | null>(null);
  const [readyAttempt, setReadyAttempt] = useState<number | null>(null);
  // This island only mounts after hydration, so the tier can be chosen from
  // matchMedia without a synchronous setState-in-effect.
  const [pointsSource] = useState(
    () =>
      pointsSourceProp ??
      (typeof window !== "undefined" &&
      window.matchMedia("(min-width: 900px)").matches
        ? "/atrium/portrait-points-140k.bin"
        : "/atrium/portrait-points-60k.bin"),
  );
  const stageRef = useRef<HTMLDivElement>(null);

  const chain = tier ? getGpuTierChain(tier) : [];
  const candidate: GpuSpatialTier | undefined = chain[attempt];

  useEffect(() => {
    let cancelled = false;
    const reducedMotionQuery = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    );
    resolveSpatialTier()
      .then((resolved) => {
        if (cancelled) return;
        if (reducedMotionQuery.matches) {
          setTier("zero-gpu");
          return;
        }
        setTier(resolved);
      })
      .catch(() => {
        if (!cancelled) setTier("zero-gpu");
      });

    const handleChange = () => {
      if (reducedMotionQuery.matches) setTier("zero-gpu");
    };
    reducedMotionQuery.addEventListener("change", handleChange);
    return () => {
      cancelled = true;
      reducedMotionQuery.removeEventListener("change", handleChange);
    };
  }, []);

  const handleReady = useCallback(() => {
    setReadyAttempt(attempt);
  }, [attempt]);

  const handleError = useCallback(
    (error: unknown) => {
      console.warn(
        "Welcome portrait scene failed; advancing the fallback chain",
        error,
      );
      // A missing/corrupt image is not a GPU failure; keep the poster and do
      // not poison the session for the home experience.
      if (error instanceof Error && error.name === "PortraitAssetError") {
        setTier("zero-gpu");
        return;
      }
      const nextAttempt = attempt + 1;
      if (tier && nextAttempt >= getGpuTierChain(tier).length) {
        reportSpatialRendererFailure();
        setTier("zero-gpu");
        return;
      }
      setAttempt(nextAttempt);
    },
    [attempt, tier],
  );

  useEffect(() => {
    if (!candidate) return;
    let cancelled = false;
    import("./portrait-scene")
      .then((module) => {
        if (!cancelled) {
          setLoaded({ attempt, component: module.PortraitSceneView });
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) handleError(error);
      });
    return () => {
      cancelled = true;
    };
  }, [attempt, candidate, handleError]);

  useEffect(() => {
    if (!candidate || readyAttempt !== attempt) return;
    const band = stageRef.current?.closest<HTMLElement>("[data-welcome-band]");
    if (!band) return;
    band.setAttribute("data-portrait-active", "true");
    return () => {
      band.removeAttribute("data-portrait-active");
    };
  }, [candidate, readyAttempt, attempt]);

  if (!candidate) return null;
  const ActiveScene =
    loaded && loaded.attempt === attempt ? loaded.component : null;
  const isReady = readyAttempt === attempt;

  return (
    <div
      className="spatial-portrait"
      data-portrait-ready={isReady ? "true" : "false"}
      data-portrait-tier={candidate}
      ref={stageRef}
    >
      {ActiveScene ? (
        <ActiveScene
          forceWebGL={candidate === "webgl2"}
          key={attempt}
          onError={handleError}
          onReady={handleReady}
          pointsSource={pointsSource ?? undefined}
          src={src}
        />
      ) : null}
    </div>
  );
}
