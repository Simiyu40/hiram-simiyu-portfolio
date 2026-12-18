"use client";

import { SpatialSceneView } from "./spatial-scene";
import type { SpatialSceneProps } from "./spatial-scene-runtime";

export function WebGPUScene(props: SpatialSceneProps) {
  return <SpatialSceneView {...props} forceWebGL={false} label="webgpu" />;
}

export default WebGPUScene;
