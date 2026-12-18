"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { SpatialFallback } from "./SpatialFallback";
import { getGpuTierChain, resolveSpatialTier } from "./spatial-eligibility";
import type { GpuSpatialTier, SpatialTier } from "./spatial-eligibility";
import type { SpatialSceneProps } from "./spatial-scene-runtime";

type SceneComponent = (props: SpatialSceneProps) => React.ReactElement | null;

interface LoadedScene {
  readonly attempt: number;
  readonly component: SceneComponent;
}

export function SpatialHero() {
  const [tier, setTier] = useState<SpatialTier | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<LoadedScene | null>(null);
  const [readyAttempt, setReadyAttempt] = useState<number | null>(null);
  const [isNearViewport, setIsNearViewport] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);

  const chain = tier ? getGpuTierChain(tier) : [];
  const candidate: GpuSpatialTier | undefined = chain[attempt];

  // Resolve the tier from real capabilities, and re-evaluate when the
  // reduced-motion preference changes: motion must stop immediately rather
  // than at the next navigation.
  useEffect(() => {
    let cancelled = false;
    resolveSpatialTier()
      .then((resolved) => {
        if (!cancelled) setTier(resolved);
      })
      .catch(() => {
        if (!cancelled) setTier("zero-gpu");
      });

    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const handleChange = () => {
      if (query.matches) setTier("zero-gpu");
    };
    query.addEventListener("change", handleChange);
    return () => {
      cancelled = true;
      query.removeEventListener("change", handleChange);
    };
  }, []);

  // Gate the Three.js import on the hero approaching the viewport, so the
  // lazy tier is never downloaded for users who never scroll to it.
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
    console.warn("Spatial hero scene failed; advancing the fallback chain", error);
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
    return <SpatialFallback />;
  }

  const ActiveScene =
    loaded && loaded.attempt === attempt ? loaded.component : null;
  const isReady = readyAttempt === attempt;

  return (
    <div className="spatial-stage" data-spatial-tier={candidate} ref={stageRef}>
      <div className="spatial-stage-fallback" hidden={isReady}>
        <SpatialFallback />
      </div>
      {ActiveScene ? (
        <ActiveScene
          key={attempt}
          onError={handleError}
          onReady={handleReady}
        />
      ) : null}
    </div>
  );
}
