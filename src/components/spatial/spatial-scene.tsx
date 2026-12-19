"use client";

import { useEffect, useRef } from "react";

import { startSpatialScene } from "./spatial-scene-runtime";
import type {
  SpatialSceneHandle,
  SpatialSceneProps,
} from "./spatial-scene-runtime";

interface SpatialSceneViewProps extends SpatialSceneProps {
  readonly forceWebGL: boolean;
  readonly label: "webgpu" | "webgl2";
}

/**
 * Shared scene wrapper for both renderer tiers. The latest callbacks live in
 * refs so a parent re-render never restarts an initialized renderer.
 */
export function SpatialSceneView({
  forceWebGL,
  label,
  spec,
  onReady,
  onError,
}: SpatialSceneViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const onReadyRef = useRef(onReady);
  const onErrorRef = useRef(onError);
  const specRef = useRef(spec);

  useEffect(() => {
    onReadyRef.current = onReady;
    onErrorRef.current = onError;
    specRef.current = spec;
  });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let handle: SpatialSceneHandle | null = null;
    let cancelled = false;

    startSpatialScene({
      container,
      forceWebGL,
      spec: specRef.current,
      onReady: () => onReadyRef.current?.(),
      onError: (error) => onErrorRef.current?.(error),
    })
      .then((started) => {
        if (cancelled) {
          started.dispose();
          return;
        }
        handle = started;
      })
      .catch((error: unknown) => {
        if (!cancelled) onErrorRef.current?.(error);
      });

    return () => {
      cancelled = true;
      handle?.dispose();
    };
  }, [forceWebGL]);

  return (
    <div
      className="spatial-scene"
      data-scene-kind={label}
      ref={containerRef}
    />
  );
}
