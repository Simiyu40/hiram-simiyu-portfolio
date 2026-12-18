"use client";

import { useEffect, useRef } from "react";
import {
  BoxGeometry,
  Mesh,
  MeshStandardNodeMaterial,
  PerspectiveCamera,
  Scene,
  WebGPURenderer,
} from "three/webgpu";

interface WebGPUSceneProps {
  onReady?: (renderer: WebGPURenderer) => void;
  onError?: (error: unknown) => void;
}

export function WebGPUScene({ onReady, onError }: WebGPUSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new Scene();
    const aspect =
      (container.clientWidth || 1) / (container.clientHeight || 1 || 1);
    const camera = new PerspectiveCamera(50, aspect, 0.1, 1000);
    const geometry = new BoxGeometry(1, 1, 1);
    const material = new MeshStandardNodeMaterial({
      color: 0xe6b45c,
      roughness: 0.6,
      metalness: 0.2,
    });
    const mesh = new Mesh(geometry, material);
    scene.add(mesh);

    const renderer = new WebGPURenderer({
      alpha: false,
      powerPreference: "high-performance",
    });
    let animationFrame = 0;

    const loop = () => {
      if (document.visibilityState === "visible") {
        renderer.render(scene, camera);
      }
      animationFrame = requestAnimationFrame(loop);
    };

    const setup = async () => {
      await renderer.init();
      container.appendChild(renderer.domElement);
      onReady?.(renderer);
      animationFrame = requestAnimationFrame(loop);
    };

    setup().catch((error: unknown) => {
      onError?.(error);
    });

    return () => {
      cancelAnimationFrame(animationFrame);
      geometry.dispose();
      material.dispose();
      void renderer.dispose();
    };
  }, [containerRef, onReady, onError]);

  return <div className="webgpu-scene" ref={containerRef} />;
}
