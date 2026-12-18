export type SpatialTier = "webgpu" | "webgl2" | "zero-gpu";

export interface SpatialEligibilityInput {
  readonly prefersReducedMotion: boolean;
  readonly connection?: {
    readonly saveData?: boolean;
    readonly effectiveType?: string;
  };
  readonly webgpuAvailable: boolean;
  readonly webgl2Available: boolean;
}

const SLOW_NETWORK_TYPES: readonly string[] = ["slow-2g", "2g", "3g"];

export function getSpatialTier(input: SpatialEligibilityInput): SpatialTier {
  if (
    input.prefersReducedMotion ||
    input.connection?.saveData ||
    SLOW_NETWORK_TYPES.includes(input.connection?.effectiveType ?? "")
  ) {
    return "zero-gpu";
  }
  if (input.webgpuAvailable) {
    return "webgpu";
  }
  if (input.webgl2Available) {
    return "webgl2";
  }
  return "zero-gpu";
}

function detectPrefersReducedMotion(): boolean {
  return typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function detectConnection(): SpatialEligibilityInput["connection"] {
  if (typeof navigator === "undefined") return undefined;
  const connection = (
    navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string };
    }
  ).connection;
  if (!connection) return undefined;
  return { saveData: connection.saveData, effectiveType: connection.effectiveType };
}

function detectWebgpuAvailable(): boolean {
  if (typeof navigator === "undefined") return false;
  const gpu = (navigator as Navigator & { gpu?: { requestAdapter?: unknown } })
    .gpu;
  return Boolean(gpu && typeof gpu.requestAdapter === "function");
}

/**
 * WebGL 2 support is probed once per page and the probe context is released
 * immediately so the spatial renderer can claim a graphics context slot.
 */
let webgl2Available: boolean | null = null;

function detectWebgl2Available(): boolean {
  if (webgl2Available !== null) return webgl2Available;
  if (typeof document === "undefined") return false;
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("webgl2");
  webgl2Available = Boolean(context);
  context?.getExtension("WEBGL_lose_context")?.loseContext();
  return webgl2Available;
}

export function getSpatialTierFromEnvironment(): SpatialTier {
  return getSpatialTier({
    prefersReducedMotion: detectPrefersReducedMotion(),
    connection: detectConnection(),
    webgpuAvailable: detectWebgpuAvailable(),
    webgl2Available: detectWebgl2Available(),
  });
}

export function isSpatialFallbackRequired(): boolean {
  return getSpatialTierFromEnvironment() === "zero-gpu";
}

export type GpuSpatialTier = Extract<SpatialTier, "webgpu" | "webgl2">;

/**
 * Ordered fall-through chain per starting tier. A WebGPU start that fails to
 * initialize continues on the forced WebGL 2 path; both GPU paths end in the
 * zero-GPU composition when every GPU tier fails.
 */
const GPU_TIER_CHAIN: Record<GpuSpatialTier, readonly GpuSpatialTier[]> = {
  webgpu: ["webgpu", "webgl2"],
  webgl2: ["webgl2"],
};

export function getGpuTierChain(tier: SpatialTier): readonly GpuSpatialTier[] {
  return tier === "zero-gpu" ? [] : GPU_TIER_CHAIN[tier];
}
