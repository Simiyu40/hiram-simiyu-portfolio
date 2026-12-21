"use client";

import { useEffect } from "react";
import gsap from "gsap";
import Lenis from "lenis";

import {
  setAtriumProgress,
  setAtriumStation,
  setExperienceMotionEnabled,
} from "@/lib/experience-state";

const STATIONS = 6;

/**
 * Horizontal cinematic motion for `/`. Owner-approved override: vertical wheel
 * input is progressively mapped to horizontal document scroll. Native touch,
 * trackpad-X, arrow keys, focus scrolling and reduced motion remain available.
 */
export function HomeCinematicMotion() {
  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reducedMotion.matches) return;

    const track = document.querySelector<HTMLElement>("[data-home-track]");
    if (!track) return;
    const panels = Array.from(
      document.querySelectorAll<HTMLElement>("[data-home-station]"),
    );

    const lenis = new Lenis({
      orientation: "horizontal",
      gestureOrientation: "both",
      autoRaf: false,
      syncTouch: false,
      anchors: false,
      lerp: 0.09,
    });
    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    setExperienceMotionEnabled(true);
    // The island lives in a lazy chunk; explicit DOM events avoid a duplicated
    // module instance of the shared store between it and the header controls.
    let paused = false;
    let overlayOpen = false;
    const applyMotionState = () => {
      const stopped = paused || overlayOpen;
      if (stopped) {
        lenis.stop();
        document.documentElement.classList.remove("lenis");
        document.documentElement.dataset.motionReady = "false";
        document
          .querySelectorAll<HTMLElement>('[data-reveal="pending"]')
          .forEach((element) => {
            element.dataset.reveal = "in";
          });
      } else {
        lenis.start();
        document.documentElement.classList.add("lenis");
        document.documentElement.dataset.motionReady = "true";
      }
    };
    const onPause = (event: Event) => {
      paused = Boolean((event as CustomEvent<boolean>).detail);
      applyMotionState();
    };
    const onOverlay = (event: Event) => {
      overlayOpen = Boolean((event as CustomEvent<boolean>).detail);
      applyMotionState();
    };
    window.addEventListener("hiram:pause-toggle", onPause);
    window.addEventListener("hiram:overlay", onOverlay);
    applyMotionState();

    const maxScroll = () => Math.max(document.documentElement.scrollWidth - window.innerWidth, 1);
    // Panel opacity is intentionally left untouched: dimming panels below
    // opacity 1 changes the composite background behind copy and breaks the
    // verified WCAG AA contrast pairs (design-tokens.md).
    const setters = panels.map((panel) => ({
      panel,
      x: gsap.quickSetter(panel, "x", "px"),
    }));

    let frame = 0;
    let lastStation = -1;
    const update = () => {
      frame = 0;
      const x = window.scrollX;
      const progress = Math.max(0, Math.min(1, x / maxScroll()));
      setAtriumProgress(progress);
      const station = Math.round(progress * (STATIONS - 1));
      setAtriumStation(station);
      if (station !== lastStation) {
        lastStation = station;
        window.dispatchEvent(
          new CustomEvent("hiram:chapter", { detail: station }),
        );
      }
      track.dataset.homeProgress = progress.toFixed(3);
      if (paused) return;
      for (const { panel, x: setX } of setters) {
        const center = panel.offsetLeft + panel.offsetWidth / 2;
        const distance = (center - x - window.innerWidth / 2) / window.innerWidth;
        setX(gsap.utils.clamp(-70, 70, distance * -70));
      }
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    const onWheel = (event: WheelEvent) => {
      if (overlayOpen || paused || event.ctrlKey) return;
      const target = event.target as Element | null;
      if (target?.closest("[data-lenis-prevent]")) return;
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
      event.preventDefault();
      window.scrollBy({ left: event.deltaY, behavior: "auto" });
    };
    // While paused, let the browser handle wheel natively (Lenis must not
    // swallow it), so horizontal native scrolling keeps working.
    const onWheelCapture = (event: WheelEvent) => {
      if (paused) event.stopPropagation();
    };
    window.addEventListener("wheel", onWheelCapture, {
      capture: true,
      passive: true,
    });

    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.isContentEditable ||
          ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
      ) {
        return;
      }
      const page = window.innerWidth * 0.8;
      if (overlayOpen) return;
      if (event.key === "ArrowRight") window.scrollBy({ left: 320 });
      else if (event.key === "ArrowLeft") window.scrollBy({ left: -320 });
      else if (event.key === "PageDown") window.scrollBy({ left: page });
      else if (event.key === "PageUp") window.scrollBy({ left: -page });
      else if (event.key === "Home") window.scrollTo({ left: 0 });
      else if (event.key === "End") window.scrollTo({ left: maxScroll() });
      else return;
      event.preventDefault();
    };

    const reveals = Array.from(
      document.querySelectorAll<HTMLElement>('[data-reveal="pending"]'),
    );
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          (entry.target as HTMLElement).dataset.reveal = "in";
          observer.unobserve(entry.target);
        }
      },
      { root: null, threshold: 0.15 },
    );
    reveals.forEach((element) => observer.observe(element));

    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", onKey);
    update();

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("wheel", onWheelCapture, { capture: true });
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("hiram:pause-toggle", onPause);
      window.removeEventListener("hiram:overlay", onOverlay);
      observer.disconnect();
      for (const { panel } of setters) gsap.set(panel, { clearProps: "transform,opacity" });
      document
        .querySelectorAll<HTMLElement>('[data-reveal="pending"]')
        .forEach((element) => {
          element.dataset.reveal = "in";
        });
      delete track.dataset.homeProgress;
      gsap.ticker.remove(tick);
      gsap.ticker.lagSmoothing(500, 33);
      lenis.destroy();
      delete document.documentElement.dataset.motionReady;
      setExperienceMotionEnabled(false);
    };
  }, []);

  return null;
}
