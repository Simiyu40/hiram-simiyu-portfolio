"use client";

import { useEffect, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";

import {
  getExperienceState,
  setAtriumProgress,
  setAtriumStation,
  subscribeExperienceState,
} from "@/lib/experience-state";

const STATIONS = [
  "intro",
  "identity",
  "skills",
  "languages",
  "work",
  "contact",
] as const;

type StationEvent = CustomEvent<number>;

/**
 * Phase 5 cinematic motion island for `/welcome`. GSAP/ScrollTrigger and
 * Lenis are confined to this module; native scroll remains authoritative and
 * station changes only occur from explicit controls or settled native scroll.
 */
export function AtriumMotion() {
  const [active, setActive] = useState(0);

  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reducedMotion.matches) return;

    gsap.registerPlugin(ScrollTrigger);
    const lenis = new Lenis({
      autoRaf: false,
      syncTouch: false,
      anchors: false,
      duration: 1.05,
      lerp: 0.1,
      smoothWheel: true,
    });
    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    const syncOverlay = () => {
      if (getExperienceState().overlayOpen > 0) lenis.stop();
      else lenis.start();
    };
    const unsubscribe = subscribeExperienceState(syncOverlay);
    syncOverlay();

    const track = document.querySelector<HTMLElement>("[data-atrium-track]");
    const triggers: ScrollTrigger[] = [];
    const tweens: gsap.core.Tween[] = [];

    if (track) {
      const maxIndex = STATIONS.length - 1;
      const trigger = ScrollTrigger.create({
        trigger: track,
        start: "top top",
        end: "bottom bottom",
        onUpdate: (self) => {
          setAtriumProgress(self.progress);
          setAtriumStation(Math.round(self.progress * maxIndex));
        },
      });
      triggers.push(trigger);

      const goToStation = (event: Event) => {
        const requested = Number((event as StationEvent).detail);
        if (!Number.isFinite(requested)) return;
        const index = Math.max(0, Math.min(maxIndex, Math.round(requested)));
        const top = track.offsetTop;
        const distance = Math.max(track.offsetHeight - window.innerHeight, 1);
        lenis.scrollTo(top + (index / maxIndex) * distance, {
          duration: 0.9,
        });
      };
      window.addEventListener("atrium:go-station", goToStation);

      const revealBlocks = gsap.utils.toArray<HTMLElement>(
        "[data-atrium-reveal]",
      );
      for (const block of revealBlocks) {
        tweens.push(
          gsap.fromTo(
            block,
            { opacity: 0, y: 24 },
            {
              opacity: 1,
              y: 0,
              duration: 0.6,
              ease: "power2.out",
              scrollTrigger: { trigger: block, start: "top 88%" },
            },
          ),
        );
      }

      return () => {
        window.removeEventListener("atrium:go-station", goToStation);
        for (const tween of tweens) tween.kill();
        for (const item of triggers) item.kill();
        unsubscribe();
        gsap.ticker.remove(tick);
        gsap.ticker.lagSmoothing(500, 33);
        lenis.destroy();
      };
    }

    return () => {
      unsubscribe();
      gsap.ticker.remove(tick);
      gsap.ticker.lagSmoothing(500, 33);
      lenis.destroy();
    };
  }, []);

  useEffect(() => {
    return subscribeExperienceState(() => {
      setActive(getExperienceState().atriumStation);
    });
  }, []);

  const go = (index: number) => {
    window.dispatchEvent(new CustomEvent<number>("atrium:go-station", { detail: index }));
  };

  return (
    <div aria-hidden="true" className="atrium-hud" data-atrium-hud="">
      <nav className="atrium-hud-rail" aria-label="Welcome chapters">
        {STATIONS.map((station, index) => (
          <span
            className="atrium-hud-stop"
            data-on={active === index ? "true" : undefined}
            key={station}
            onClick={() => go(index)}
          >
            <span className="atrium-hud-index">{String(index + 1).padStart(2, "0")}</span>
            <span>{station}</span>
          </span>
        ))}
      </nav>
      <span className="atrium-hud-next" onClick={() => go(active + 1)}>
        Next chapter ↓
      </span>
    </div>
  );
}
