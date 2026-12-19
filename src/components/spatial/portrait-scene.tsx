"use client";

import { useEffect, useRef } from "react";

import {
  cancelActivePortraitScene,
  startPortraitScene,
  type PortraitSceneHandle,
} from "./portrait-scene-runtime";

export interface PortraitSceneProps {
  readonly forceWebGL: boolean;
  readonly src: string;
  readonly onReady?: () => void;
  readonly onError?: (error: unknown) => void;
}

/**
 * Shared view for both renderer tiers of the welcome depth-relief portrait.
 * Latest callbacks and source live in refs so a parent re-render never
 * restarts an initialized renderer.
 */
export function PortraitSceneView({
  forceWebGL,
  src,
  onReady,
  onError,
}: PortraitSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const onReadyRef = useRef(onReady);
  const onErrorRef = useRef(onError);
  const srcRef = useRef(src);

  useEffect(() => {
    onReadyRef.current = onReady;
    onErrorRef.current = onError;
    srcRef.current = src;
  });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let handle: PortraitSceneHandle | null = null;
    let cancelled = false;

    startPortraitScene({
      container,
      forceWebGL,
      source: srcRef.current,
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
      cancelActivePortraitScene();
      handle?.dispose();
    };
  }, [forceWebGL]);

  return (
    <div
      className="spatial-portrait-scene"
      data-portrait-scene={forceWebGL ? "webgl2" : "webgpu"}
      ref={containerRef}
    />
  );
}
