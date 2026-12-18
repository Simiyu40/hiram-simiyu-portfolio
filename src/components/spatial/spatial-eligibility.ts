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
  return typeof navigator !== "undefined" && "gpu" in navigator;
}

function detectWebgl2Available(): boolean {
  if (typeof document === "undefined") return false;
  const canvas = document.createElement("canvas");
  return Boolean(canvas.getContext("webgl2"));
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
