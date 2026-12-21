"use client";

import { Pause, Play } from "lucide-react";
import { useSyncExternalStore } from "react";

import {
  getExperienceState,
  subscribeExperienceState,
  toggleExperienceUserPaused,
} from "@/lib/experience-state";

type PauseStatus = "inactive" | "active" | "paused";

function getPauseStatus(): PauseStatus {
  const state = getExperienceState();
  if (!state.motionEnabled) return "inactive";
  return state.userPaused ? "paused" : "active";
}

function getServerPauseStatus(): PauseStatus {
  return "inactive";
}

/**
 * WCAG 2.2.2 pause control. Renders only while motion is active on an
 * experience route (`/` scene or motion layer, or the `/welcome` portrait
 * island) and not in reduced-motion / zero-GPU mode. Pausing suspends the
 * scene/portrait rAF loop, reverts GSAP states, and returns Lenis to native
 * scrolling without unloading libraries.
 */
export function MotionPauseControl() {
  const status = useSyncExternalStore(
    subscribeExperienceState,
    getPauseStatus,
    getServerPauseStatus,
  );

  if (status === "inactive") return null;

  const paused = status === "paused";
  const label = paused ? "Resume visual effects" : "Pause visual effects";
  const announcement = paused
    ? "Visual effects paused."
    : "Visual effects active.";

  return (
    <>
      <button
        aria-label={label}
        className="motion-pause"
        onClick={() => {
          const next = !getExperienceState().userPaused;
          toggleExperienceUserPaused();
          window.dispatchEvent(
            new CustomEvent("hiram:pause-toggle", { detail: next }),
          );
        }}
        title={label}
        type="button"
      >
        {paused ? (
          <Play aria-hidden="true" size={16} strokeWidth={2} />
        ) : (
          <Pause aria-hidden="true" size={16} strokeWidth={2} />
        )}
        <span aria-hidden="true" className="motion-pause-label">
          {paused ? "Resume" : "Pause"}
        </span>
      </button>
      <span aria-live="polite" className="sr-only" role="status">
        {announcement}
      </span>
    </>
  );
}
