import type { ReactNode } from "react";

import { ExperiencePoster } from "@/components/experience-poster";
import { ExperienceSceneMount } from "@/components/experience-scene-mount";
import { MotionEnhancementMount } from "@/components/motion/MotionEnhancementMount";
import type { ExperienceSceneSpec } from "@/lib/experience-scene-spec";

export interface ExperienceBandProps {
  readonly spec: ExperienceSceneSpec;
  readonly children: ReactNode;
}

/**
 * Server wrapper for the home-only experience band. The visual layer is
 * `pointer-events: none` and stays behind the semantic content sections; the
 * server-rendered poster is outside the client island.
 */
export function ExperienceBand({ spec, children }: ExperienceBandProps) {
  return (
    <div className="experience-band" data-experience-band="">
      <div className="experience-stage" data-experience-stage="">
        <ExperiencePoster />
        <div className="experience-scene-slot">
          <ExperienceSceneMount spec={spec} />
          <MotionEnhancementMount />
        </div>
      </div>
      <div className="experience-content">{children}</div>
    </div>
  );
}
