"use client";

export type ExperienceTier = "webgpu" | "webgl2" | "zero-gpu" | null;
export type ExperienceTheme = "dark" | "light" | null;

export interface ExperiencePointer {
  readonly x: number;
  readonly y: number;
}

export interface ExperienceState {
  readonly tier: ExperienceTier;
  readonly motionEnabled: boolean;
  readonly userPaused: boolean;
  readonly overlayOpen: number;
  readonly chapter: number;
  readonly progress: number;
  readonly atriumStation: number;
  readonly atriumProgress: number;
  readonly pointer: ExperiencePointer;
  readonly theme: ExperienceTheme;
  readonly sceneFailed: boolean;
}

const INITIAL_STATE: ExperienceState = {
  tier: null,
  motionEnabled: false,
  userPaused: false,
  overlayOpen: 0,
  chapter: 0,
  progress: 0,
  atriumStation: 0,
  atriumProgress: 0,
  pointer: { x: 0, y: 0 },
  theme: null,
  sceneFailed: false,
};

let currentState: ExperienceState = INITIAL_STATE;
const listeners = new Set<() => void>();

function publish(patch: Partial<ExperienceState>): void {
  currentState = { ...currentState, ...patch };
  for (const listener of Array.from(listeners)) {
    listener();
  }
}

export function getExperienceState(): ExperienceState {
  return currentState;
}

export function subscribeExperienceState(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function setExperienceTier(tier: ExperienceTier): void {
  if (currentState.tier === tier) return;
  publish({ tier });
}

export function setExperienceMotionEnabled(motionEnabled: boolean): void {
  if (currentState.motionEnabled === motionEnabled) return;
  publish({ motionEnabled });
}

export function setExperienceUserPaused(userPaused: boolean): void {
  if (currentState.userPaused === userPaused) return;
  publish({ userPaused });
}

export function toggleExperienceUserPaused(): void {
  publish({ userPaused: !currentState.userPaused });
}

export function incrementExperienceOverlay(): void {
  publish({ overlayOpen: currentState.overlayOpen + 1 });
}

export function decrementExperienceOverlay(): void {
  publish({ overlayOpen: Math.max(0, currentState.overlayOpen - 1) });
}

export function setExperienceChapter(chapter: number): void {
  const next = Math.max(0, Math.min(3, Math.round(chapter)));
  if (currentState.chapter === next) return;
  publish({ chapter: next });
}

export function setExperienceProgress(progress: number): void {
  const next = Number.isFinite(progress)
    ? Math.max(0, Math.min(1, progress))
    : 0;
  if (Math.abs(currentState.progress - next) < 0.002) return;
  publish({ progress: next });
}

export function setAtriumStation(index: number): void {
  const next = Number.isFinite(index)
    ? Math.max(0, Math.min(5, Math.round(index)))
    : 0;
  if (currentState.atriumStation === next) return;
  publish({ atriumStation: next });
}

export function setAtriumProgress(progress: number): void {
  const next = Number.isFinite(progress)
    ? Math.max(0, Math.min(1, progress))
    : 0;
  if (Math.abs(currentState.atriumProgress - next) < 0.002) return;
  publish({ atriumProgress: next });
}

export function setExperiencePointer(x: number, y: number): void {
  const nextX = Number.isFinite(x) ? Math.max(-1, Math.min(1, x)) : 0;
  const nextY = Number.isFinite(y) ? Math.max(-1, Math.min(1, y)) : 0;
  if (
    Math.abs(currentState.pointer.x - nextX) < 0.003 &&
    Math.abs(currentState.pointer.y - nextY) < 0.003
  ) {
    return;
  }
  publish({ pointer: { x: nextX, y: nextY } });
}

export function setExperienceTheme(theme: ExperienceTheme): void {
  if (currentState.theme === theme) return;
  publish({ theme });
}

export function setExperienceSceneFailed(sceneFailed: boolean): void {
  if (currentState.sceneFailed === sceneFailed) return;
  publish({ sceneFailed });
}

/**
 * Resets home-only transient state when the experience band unmounts or the
 * route changes. Global overlay/theme state is owned by their own controls.
 */
export function resetExperienceRuntime(): void {
  publish({
    tier: null,
    motionEnabled: false,
    userPaused: false,
    chapter: 0,
    progress: 0,
    atriumStation: 0,
    atriumProgress: 0,
    pointer: { x: 0, y: 0 },
    sceneFailed: false,
  });
}
