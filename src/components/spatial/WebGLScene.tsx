"use client";

import { SpatialSceneView } from "./spatial-scene";
import type { SpatialSceneProps } from "./spatial-scene-runtime";

export function WebGLScene(props: SpatialSceneProps) {
  return <SpatialSceneView {...props} forceWebGL={true} label="webgl2" />;
}

export default WebGLScene;
