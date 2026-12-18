"use client";

import { useEffect, useRef } from "react";

import {
  startSpatialScene,
  type SpatialSceneHandle,
  type SpatialSceneProps,
} from "./spatial-scene-runtime";

export type { SpatialSceneProps };

export function WebGPUScene({ onReady, onError }: SpatialSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let handle: SpatialSceneHandle | null = null;
    let cancelled = false;

    startSpatialScene({ container, forceWebGL: false })
      .then((started) => {
        if (cancelled) {
          started.dispose();
          return;
        }
        handle = started;
        onReady?.();
      })
      .catch((error: unknown) => {
        if (!cancelled) onError?.(error);
      });

    return () => {
      cancelled = true;
      handle?.dispose();
    };
  }, [onReady, onError]);

  return (
    <div
      className="spatial-scene"
      data-spatial-scene="webgpu"
      ref={containerRef}
    />
  );
}

export default WebGPUScene;
