"use client";

import { useCallback, useEffect, useState } from "react";

import { SpatialFallback } from "./spatial-fallback";
import {
  getGpuTierChain,
  getSpatialTierFromEnvironment,
} from "./spatial-eligibility";
import type { GpuSpatialTier, SpatialTier } from "./spatial-eligibility";
import type { SpatialSceneProps } from "./spatial-scene-runtime";

type SceneComponent = (props: SpatialSceneProps) => React.ReactElement | null;

interface LoadedScene {
  readonly attempt: number;
  readonly component: SceneComponent;
}

export function SpatialHero() {
  const [tier] = useState<SpatialTier>(() => getSpatialTierFromEnvironment());
  const chain = getGpuTierChain(tier);
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<LoadedScene | null>(null);
  const [readyAttempt, setReadyAttempt] = useState<number | null>(null);

  const candidate: GpuSpatialTier | undefined = chain[attempt];

  const handleReady = useCallback(() => {
    setReadyAttempt(attempt);
  }, [attempt]);

  const handleError = useCallback(() => {
    setAttempt((current) => current + 1);
  }, []);

  useEffect(() => {
    if (!candidate) return;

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
      .catch(() => {
        if (!cancelled) handleError();
      });

    return () => {
      cancelled = true;
    };
  }, [attempt, candidate, handleError]);

  if (!candidate) {
    return <SpatialFallback />;
  }

  const ActiveScene =
    loaded && loaded.attempt === attempt ? loaded.component : null;
  const isReady = readyAttempt === attempt;

  return (
    <div className="spatial-stage" data-spatial-tier={candidate}>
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
