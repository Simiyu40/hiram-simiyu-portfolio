"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import {
  resetExperienceRuntime,
  setExperienceMotionEnabled,
  setExperienceSceneFailed,
  setExperienceTier,
} from "@/lib/experience-state";
import type { ExperienceSceneSpec } from "@/lib/experience-scene-spec";
import { getGpuTierChain, resolveSpatialTier } from "@/lib/spatial-eligibility";
import type { GpuSpatialTier, SpatialTier } from "@/lib/spatial-eligibility";
import type { SpatialSceneProps } from "./spatial-scene-runtime";

type SceneComponent = (props: SpatialSceneProps) => React.ReactElement | null;

interface LoadedScene {
  readonly attempt: number;
  readonly component: SceneComponent;
}

export function SpatialHero({ spec }: { spec: ExperienceSceneSpec }) {
  const [tier, setTier] = useState<SpatialTier | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<LoadedScene | null>(null);
  const [readyAttempt, setReadyAttempt] = useState<number | null>(null);
  const [isNearViewport, setIsNearViewport] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);

  const chain = tier ? getGpuTierChain(tier) : [];
  const candidate: GpuSpatialTier | undefined = chain[attempt];

  // Resolve the tier from real capabilities, and re-evaluate when the
  // reduced-motion preference changes: the scene is torn down immediately
  // rather than waiting for a reload.
  useEffect(() => {
    let cancelled = false;
    resolveSpatialTier()
      .then((resolved) => {
        if (cancelled) return;
        setExperienceTier(resolved);
        if (resolved === "zero-gpu") {
          setExperienceMotionEnabled(false);
        }
        setTier(resolved);
      })
      .catch(() => {
        if (cancelled) return;
        setExperienceTier("zero-gpu");
        setExperienceMotionEnabled(false);
        setTier("zero-gpu");
      });

    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const handleChange = () => {
      if (!query.matches) return;
      setExperienceTier("zero-gpu");
      setExperienceMotionEnabled(false);
      setTier("zero-gpu");
    };
    query.addEventListener("change", handleChange);
    return () => {
      cancelled = true;
      query.removeEventListener("change", handleChange);
      resetExperienceRuntime();
    };
  }, []);

  // Gate the Three.js import on the experience band approaching the viewport,
  // so deep links landing below the band do not download the lazy tier.
  useEffect(() => {
    const node = stageRef.current;
    if (!node || isNearViewport) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsNearViewport(true);
        }
      },
      { rootMargin: "200px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [candidate, isNearViewport]);

  const handleReady = useCallback(() => {
    setReadyAttempt(attempt);
  }, [attempt]);

  const handleError = useCallback((error: unknown) => {
    console.warn(
      "Experience scene failed; advancing the fallback chain",
      error,
    );
    setExperienceSceneFailed(true);
    setAttempt((current) => current + 1);
  }, []);

  useEffect(() => {
    if (!candidate || !isNearViewport) return;

    let cancelled = false;

    const loader =
      candidate === "webgpu"
        ? import("./WebGPUScene").then((module) => module.WebGPUScene)
        : import("./WebGLScene").then((module) => module.WebGLScene);

    loader
      .then((component) => {
        if (cancelled) return;
        // Store the component itself. Passing it directly would let React
        // treat it as a state updater and invoke its hooks out of order.
        setLoaded({ attempt, component: component as SceneComponent });
      })
      .catch((error: unknown) => {
        if (!cancelled) handleError(error);
      });

    return () => {
      cancelled = true;
    };
  }, [attempt, candidate, handleError, isNearViewport]);

  if (!candidate) {
    return null;
  }

  const ActiveScene =
    loaded && loaded.attempt === attempt ? loaded.component : null;
  const isReady = readyAttempt === attempt;

  return (
    <div
      className="spatial-stage"
      data-scene-ready={isReady ? "true" : "false"}
      data-scene-tier={candidate}
      ref={stageRef}
    >
      {ActiveScene ? (
        <ActiveScene
          key={attempt}
          onError={handleError}
          onReady={handleReady}
          spec={spec}
        />
      ) : null}
    </div>
  );
}
