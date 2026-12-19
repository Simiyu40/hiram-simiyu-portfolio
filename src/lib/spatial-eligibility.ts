"use client";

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
const ADAPTER_PROBE_TIMEOUT_MS = 500;

export function isForcedZeroGpu(
  prefersReducedMotion: boolean,
  connection: SpatialEligibilityInput["connection"],
): boolean {
  return (
    prefersReducedMotion ||
    connection?.saveData === true ||
    SLOW_NETWORK_TYPES.includes(connection?.effectiveType ?? "")
  );
}

export function getSpatialTier(input: SpatialEligibilityInput): SpatialTier {
  if (isForcedZeroGpu(input.prefersReducedMotion, input.connection)) {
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
  if (typeof window === "undefined") return false;
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

function detectConnection(): SpatialEligibilityInput["connection"] {
  if (typeof navigator === "undefined") return undefined;
  try {
    const connection = (
      navigator as Navigator & {
        connection?: { saveData?: boolean; effectiveType?: string };
      }
    ).connection;
    if (!connection) return undefined;
    return {
      saveData: connection.saveData,
      effectiveType: connection.effectiveType,
    };
  } catch {
    return undefined;
  }
}

/**
 * WebGPU counts as available only when an adapter can actually be obtained.
 * Merely exposing `navigator.gpu` is not enough: a blocked or absent GPU can
 * still expose the API, and importing Three.js in that state would waste the
 * whole lazy-tier payload before the renderer fails. The probe is cached per
 * page so both islands share one adapter check.
 */
let webgpuProbe: Promise<boolean> | null = null;

async function probeWebgpuAdapter(): Promise<boolean> {
  if (typeof navigator === "undefined") return false;
  const gpu = (
    navigator as Navigator & {
      gpu?: { requestAdapter?: () => Promise<unknown> };
    }
  ).gpu;
  if (!gpu || typeof gpu.requestAdapter !== "function") return false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const adapter = await Promise.race([
      gpu.requestAdapter(),
      new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), ADAPTER_PROBE_TIMEOUT_MS);
      }),
    ]);
    return Boolean(adapter);
  } catch {
    return false;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function detectWebgpuAdapter(): Promise<boolean> {
  if (!webgpuProbe) webgpuProbe = probeWebgpuAdapter();
  return webgpuProbe;
}

/**
 * WebGL 2 support is probed once per page and the probe context is released
 * immediately so the spatial renderer can claim a graphics context slot.
 */
let webgl2Available: boolean | null = null;
let rendererFailedThisSession = false;

/**
 * Records a renderer failure for the rest of this page session so a later
 * remount does not re-import Three.js on an already-failed graphics stack.
 */
export function reportSpatialRendererFailure(): void {
  rendererFailedThisSession = true;
}

function detectWebgl2Available(): boolean {
  if (webgl2Available !== null) return webgl2Available;
  if (typeof document === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("webgl2");
    webgl2Available = Boolean(context);
    // Releasing the probe context is best effort and must never change the
    // availability result.
    try {
      context?.getExtension("WEBGL_lose_context")?.loseContext();
    } catch {
      // The probe context is released with the page anyway.
    }
  } catch {
    webgl2Available = false;
  }
  return webgl2Available;
}

/**
 * Resolves the tier with real capability checks. Force-zero conditions are
 * evaluated before any GPU probe, so the zero-GPU path never creates a
 * graphics context or downloads Three.js, GSAP, or Lenis.
 */
export async function resolveSpatialTier(): Promise<SpatialTier> {
  const prefersReducedMotion = detectPrefersReducedMotion();
  const connection = detectConnection();
  if (isForcedZeroGpu(prefersReducedMotion, connection) || rendererFailedThisSession) {
    return "zero-gpu";
  }
  if (await detectWebgpuAdapter()) {
    return "webgpu";
  }
  if (detectWebgl2Available()) {
    return "webgl2";
  }
  return "zero-gpu";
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
