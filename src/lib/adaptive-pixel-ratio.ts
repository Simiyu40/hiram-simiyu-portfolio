export interface AdaptivePixelRatioOptions {
  /** Device-pixel-ratio cap for the active quality tier. */
  readonly cap: number;
  /** Optional starting ratio; defaults to the cap. Never below 1.0. */
  readonly initialRatio?: number;
  /** Lowest ratio the controller may step down to. Hard floor is 1.0. */
  readonly floor?: number;
  /** Rolling observation window in milliseconds. */
  readonly windowMs?: number;
  /** Sustained p95 frame interval above this is a breach. */
  readonly maxFrameIntervalMs?: number;
  /** Ratio decrement applied after a sustained breach. */
  readonly step?: number;
  /** Minimum samples before evaluating a window. */
  readonly minSamples?: number;
}

interface ResolvedOptions {
  readonly cap: number;
  readonly floor: number;
  readonly windowMs: number;
  readonly maxFrameIntervalMs: number;
  readonly step: number;
  readonly minSamples: number;
}

export interface AdaptivePixelRatioSample {
  readonly timestamp: number;
  readonly frameIntervalMs: number;
}

export interface AdaptivePixelRatioState {
  readonly options: ResolvedOptions;
  readonly ratio: number;
  readonly samples: readonly AdaptivePixelRatioSample[];
  readonly windowStart: number | null;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function createAdaptivePixelRatio(
  options: AdaptivePixelRatioOptions,
): AdaptivePixelRatioState {
  const cap = Math.max(1, options.cap);
  const floor = clamp(options.floor ?? 1, 1, cap);
  const ratio = clamp(options.initialRatio ?? cap, floor, cap);
  return {
    options: {
      cap,
      floor,
      windowMs: Math.max(100, options.windowMs ?? 1000),
      maxFrameIntervalMs: Math.max(1, options.maxFrameIntervalMs ?? 33),
      step: Math.max(0.05, options.step ?? 0.25),
      minSamples: Math.max(2, Math.round(options.minSamples ?? 10)),
    },
    ratio,
    samples: [],
    windowStart: null,
  };
}

function percentile95(samples: readonly AdaptivePixelRatioSample[]): number {
  const sorted = samples
    .map((sample) => sample.frameIntervalMs)
    .sort((a, b) => a - b);
  const index = Math.max(0, Math.ceil(sorted.length * 0.95) - 1);
  return sorted[index] ?? 0;
}

/**
 * Pure adaptive-DPR step. Brief spikes inside a shorter window never change
 * the ratio. Only a sustained breach (rolling p95 over at least one full
 * observation window) steps the ratio down, never below the floor (1.0).
 */
export function nextAdaptivePixelRatio(
  state: AdaptivePixelRatioState,
  timestampMs: number,
  frameIntervalMs: number,
): AdaptivePixelRatioState {
  if (
    !Number.isFinite(timestampMs) ||
    !Number.isFinite(frameIntervalMs) ||
    frameIntervalMs <= 0
  ) {
    return state;
  }

  const { options } = state;
  const previousSample = state.samples[state.samples.length - 1];
  // A gap longer than the observation window (tab hidden, pause, idle) starts
  // a fresh window so a single resumed spike cannot step the ratio down. When
  // a healthy window just reset (samples empty), windowStart is the last
  // observed timestamp reference for detecting that gap.
  const gapReset = previousSample
    ? timestampMs - previousSample.timestamp > options.windowMs
    : state.windowStart !== null &&
      timestampMs - state.windowStart > options.windowMs;
  const windowStart = gapReset
    ? timestampMs
    : (state.windowStart ?? timestampMs);
  const baseSamples = gapReset
    ? []
    : state.samples.filter((sample) => sample.timestamp >= windowStart);
  const samples = [
    ...baseSamples,
    { timestamp: timestampMs, frameIntervalMs },
  ];

  if (
    samples.length < options.minSamples ||
    timestampMs - windowStart < options.windowMs
  ) {
    return { ...state, samples, windowStart };
  }

  const p95 = percentile95(samples);
  if (p95 <= options.maxFrameIntervalMs || state.ratio <= options.floor) {
    // Healthy window: start the next full observation window.
    return { ...state, samples: [], windowStart: timestampMs };
  }

  const nextRatio =
    Math.round(
      Math.max(options.floor, state.ratio - options.step) * 100,
    ) / 100;
  return {
    ...state,
    ratio: nextRatio,
    samples: [],
    windowStart: timestampMs,
  };
}

export function effectivePixelRatio(
  state: AdaptivePixelRatioState,
  devicePixelRatio: number,
): number {
  const device = Number.isFinite(devicePixelRatio)
    ? Math.max(1, devicePixelRatio)
    : 1;
  return clamp(
    Math.min(state.ratio, device),
    state.options.floor,
    state.options.cap,
  );
}
