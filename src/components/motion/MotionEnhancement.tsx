"use client";

import gsap from "gsap";
import ScrollTrigger from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { useEffect } from "react";

import {
  getExperienceState,
  setExperienceChapter,
  setExperienceMotionEnabled,
  setExperiencePointer,
  setExperienceProgress,
  setExperienceTier,
  setExperienceUserPaused,
  subscribeExperienceState,
} from "@/lib/experience-state";

const BAND_SELECTOR = "[data-experience-band]";
const CHAPTER_SELECTOR = "[data-experience-chapter]";
const REVEAL_SELECTOR = "[data-reveal]";
const FOCUSABLE_SELECTOR =
  "a, button, input, select, textarea, summary, [tabindex]:not([tabindex='-1'])";

type TeardownReason = "pause" | "destroy";

/**
 * Home-only progressive motion layer. Loaded lazily after the band approaches
 * the viewport and only when the unified tier is not `zero-gpu`. GSAP and
 * Lenis are never imported by the route shell, editorial pages, or the GPU
 * island.
 *
 * Invariants:
 * - No scroll pinning, no document height/transform manipulation, no text
 *   splitting.
 * - CSS base state is fully visible; reveal states only activate after this
 *   layer initializes successfully and only for below-fold, non-focusable
 *   blocks.
 * - Pausing, scene failure, live reduced motion, or unmount reverts every
 *   GSAP transform and destroys Lenis so native scrolling is authoritative.
 */
export function MotionEnhancement(): null {
  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);

    let disposed = false;
    let active = false;
    let context: gsap.Context | null = null;
    let lenis: Lenis | null = null;
    let lenisTicker: ((time: number) => void) | null = null;
    let triggers: ScrollTrigger[] = [];
    let pointerFrame = 0;
    let scrollFrame = 0;
    let pointerClientX = 0;
    let pointerClientY = 0;
    let bandTop = 0;
    let bandHeight = 0;
    let chapterMetrics: Array<{
      top: number;
      bottom: number;
      chapter: number;
    }> = [];

    const cleanups: Array<() => void> = [];
    const reducedMotionQuery = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    );
    const coarsePointerQuery = window.matchMedia("(pointer: coarse)");
    const breakpointQuery = window.matchMedia("(max-width: 900px)");
    const band = document.querySelector<HTMLElement>(BAND_SELECTOR);
    const chapterSections = Array.from(
      document.querySelectorAll<HTMLElement>(CHAPTER_SELECTOR),
    );
    const revealElements = Array.from(
      document.querySelectorAll<HTMLElement>(REVEAL_SELECTOR),
    );

    function measureLayout(): void {
      if (disposed || !band) return;
      const bandRect = band.getBoundingClientRect();
      bandTop = bandRect.top + window.scrollY;
      bandHeight = bandRect.height;
      chapterMetrics = chapterSections.map((section) => {
        const rect = section.getBoundingClientRect();
        return {
          top: rect.top + window.scrollY,
          bottom: rect.bottom + window.scrollY,
          chapter: Number(section.dataset.experienceChapter) || 0,
        };
      });
    }

    function updateScrollState(): void {
      scrollFrame = 0;
      if (disposed || !band) return;
      const scrollY = window.scrollY;
      const probe = scrollY + window.innerHeight * 0.45;
      let chapter = 0;
      if (bandTop + bandHeight <= probe) {
        chapter = 3;
      } else {
        for (const metric of chapterMetrics) {
          if (metric.top <= probe) {
            chapter = Math.max(chapter, Math.min(3, metric.chapter));
          }
        }
      }
      const span = Math.max(bandHeight - window.innerHeight, 1);
      const progress = Math.min(1, Math.max(0, (scrollY - bandTop) / span));
      setExperienceChapter(chapter);
      setExperienceProgress(progress);
    }

    function handleResize(): void {
      measureLayout();
      scheduleScrollUpdate();
    }

    function scheduleScrollUpdate(): void {
      if (scrollFrame) return;
      scrollFrame = requestAnimationFrame(updateScrollState);
    }

    function handlePointerMove(event: PointerEvent): void {
      if (coarsePointerQuery.matches || reducedMotionQuery.matches) return;
      pointerClientX = event.clientX;
      pointerClientY = event.clientY;
      if (pointerFrame) return;
      pointerFrame = requestAnimationFrame(() => {
        pointerFrame = 0;
        const width = window.innerWidth || 1;
        const height = window.innerHeight || 1;
        setExperiencePointer(
          (pointerClientX / width) * 2 - 1,
          (pointerClientY / height) * 2 - 1,
        );
      });
    }

    function resetPointer(): void {
      if (pointerFrame) {
        cancelAnimationFrame(pointerFrame);
        pointerFrame = 0;
      }
      setExperiencePointer(0, 0);
    }

    function teardown(reason: TeardownReason): void {
      active = false;
      if (pointerFrame) {
        cancelAnimationFrame(pointerFrame);
        pointerFrame = 0;
      }
      if (scrollFrame) {
        cancelAnimationFrame(scrollFrame);
        scrollFrame = 0;
      }
      for (const cleanup of cleanups.splice(0)) cleanup();
      for (const trigger of triggers) trigger.kill();
      triggers = [];
      if (context) {
        context.revert();
        context = null;
      }
      if (lenisTicker) {
        gsap.ticker.remove(lenisTicker);
        lenisTicker = null;
      }
      gsap.ticker.lagSmoothing(500, 33);
      if (lenis) {
        lenis.destroy();
        lenis = null;
      }
      document.documentElement.removeAttribute("data-motion-ready");
      for (const element of revealElements) {
        element.dataset.reveal = "in";
        element.style.removeProperty("opacity");
        element.style.removeProperty("transform");
      }
      setExperiencePointer(0, 0);
      setExperienceProgress(0);
      if (reason === "destroy") setExperienceChapter(0);
    }

    function start(): void {
      if (disposed || active || reducedMotionQuery.matches) return;
      const state = getExperienceState();
      if (
        !state.motionEnabled ||
        state.userPaused ||
        state.sceneFailed ||
        state.tier === "zero-gpu"
      ) {
        return;
      }
      try {
        active = true;

        window.addEventListener("scroll", scheduleScrollUpdate, {
          passive: true,
        });
        window.addEventListener("resize", handleResize, { passive: true });
        cleanups.push(() => {
          window.removeEventListener("scroll", scheduleScrollUpdate);
          window.removeEventListener("resize", handleResize);
        });

        window.addEventListener("pointermove", handlePointerMove, {
          passive: true,
        });
        document.documentElement.addEventListener(
          "pointerleave",
          resetPointer,
        );
        window.addEventListener("blur", resetPointer);
        cleanups.push(() => {
          window.removeEventListener("pointermove", handlePointerMove);
          document.documentElement.removeEventListener(
            "pointerleave",
            resetPointer,
          );
          window.removeEventListener("blur", resetPointer);
        });

        // Reveals: only below-fold, non-interactive blocks. Base CSS stays
        // visible unless every setup step below succeeds.
        document.documentElement.removeAttribute("data-motion-ready");
        const viewportCutoff = window.innerHeight * 0.9;
        const belowFold = revealElements.filter((element) => {
          if (element.closest(".hero")) return false;
          if (
            element.matches(FOCUSABLE_SELECTOR) ||
            element.querySelector(FOCUSABLE_SELECTOR)
          ) {
            return false;
          }
          return element.getBoundingClientRect().top > viewportCutoff;
        });
        const belowFoldSet = new Set(belowFold);
        for (const element of revealElements) {
          element.dataset.reveal = belowFoldSet.has(element) ? "pending" : "in";
        }

        context = gsap.context(() => {
          for (const element of belowFold) {
            const tween = gsap.fromTo(
              element,
              { opacity: 0, y: 16 },
              {
                opacity: 1,
                y: 0,
                duration: 0.48,
                ease: "power2.out",
                clearProps: "opacity,transform",
                paused: true,
              },
            );
            const trigger = ScrollTrigger.create({
              trigger: element,
              start: "top 90%",
              once: true,
              onEnter: () => {
                element.dataset.reveal = "in";
                tween.play();
              },
            });
            triggers.push(trigger);
          }
        });
        if (belowFold.length > 0) {
          document.documentElement.dataset.motionReady = "true";
        }

        const activeLenis = new Lenis({
          autoRaf: false,
          syncTouch: false,
          anchors: false,
          prevent: (node) =>
            node instanceof Element &&
            node.closest("[data-lenis-prevent]") !== null,
        });
        lenis = activeLenis;
        lenisTicker = (time: number) => {
          activeLenis.raf(time * 1000);
        };
        gsap.ticker.add(lenisTicker);
        gsap.ticker.lagSmoothing(0);
        activeLenis.on("scroll", () => {
          ScrollTrigger.update();
        });
        if (getExperienceState().overlayOpen > 0) {
          activeLenis.stop();
        }

        const fonts = document.fonts;
        if (fonts?.ready) {
          fonts.ready
            .then(() => {
              if (disposed || !active) return;
              measureLayout();
              ScrollTrigger.refresh();
            })
            .catch(() => undefined);
        }

        measureLayout();
        updateScrollState();
        ScrollTrigger.refresh();
      } catch {
        teardown("destroy");
      }
    }

    function syncWithExperienceState(): void {
      if (disposed) return;
      const state = getExperienceState();
      const shouldRun =
        state.motionEnabled &&
        !state.userPaused &&
        !state.sceneFailed &&
        state.tier !== "zero-gpu" &&
        !reducedMotionQuery.matches;
      if (shouldRun) {
        if (!active) start();
        if (active && lenis) {
          if (state.overlayOpen > 0) {
            lenis.stop();
          } else {
            lenis.start();
          }
        }
      } else if (active) {
        const destroy =
          reducedMotionQuery.matches ||
          state.tier === "zero-gpu" ||
          state.sceneFailed ||
          !state.motionEnabled;
        teardown(destroy ? "destroy" : "pause");
      }
    }

    function handleReducedMotionChange(): void {
      if (!reducedMotionQuery.matches) return;
      if (active) teardown("destroy");
      setExperiencePointer(0, 0);
      setExperienceProgress(0);
      setExperienceChapter(0);
      setExperienceTier("zero-gpu");
      setExperienceUserPaused(false);
      setExperienceMotionEnabled(false);
    }

    function handleBreakpointChange(): void {
      if (!active) return;
      measureLayout();
      scheduleScrollUpdate();
      ScrollTrigger.refresh();
    }

    reducedMotionQuery.addEventListener("change", handleReducedMotionChange);
    breakpointQuery.addEventListener("change", handleBreakpointChange);
    const unsubscribe = subscribeExperienceState(syncWithExperienceState);
    syncWithExperienceState();

    return () => {
      disposed = true;
      unsubscribe();
      reducedMotionQuery.removeEventListener(
        "change",
        handleReducedMotionChange,
      );
      breakpointQuery.removeEventListener("change", handleBreakpointChange);
      teardown("destroy");
    };
  }, []);

  return null;
}
