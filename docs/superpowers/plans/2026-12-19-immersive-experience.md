# Execution Plan — Phase 3 immersive 3D/4D experience ("The Evidence Lattice")

Spec: `docs/superpowers/specs/2026-12-19-immersive-experience-design.md`
(approved 2026-12-19; budgets unchanged; fonts approved; full-viewport home
band; system-first theme; branch `phase3-immersive-experience`).

## Gates (run after every slice)

```bash
npx tsc --noEmit
npm run lint
npm run build
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/home/hiram/.cache/ms-playwright/chromium-1228/chrome-linux64/chrome npm run test:site
```

## Slice 0 — Governance + plan

- Amend `AGENTS.md`, `docs/architecture.md`, `docs/design-tokens.md`,
  `docs/perf-budgets.md`, `docs/features.md`, `docs/verification.md`; write
  this plan. Approved relaxation: GSAP/Lenis allowed only under
  `src/components/motion/**`; Three/TSL only under `src/components/spatial/**`.

## Slice 1 — Design language refresh (additive)

- Commit pre-subset OFL woff2 fonts + licenses under `src/app/fonts/`
  (Instrument Serif 400, Space Grotesk 300–700); wire `next/font/local` in
  `src/app/layout.tsx` with CSS variables, `display: "swap"`,
  `adjustFontFallback` and preload only the display face.
- Token/CSS refresh: display scale, `--color-scrim`, opaque header, editorial
  card/section/footer styling, route header/progress accents (CSS-only),
  hand-authored Lenis class rules in `globals.css`.
- Add SSR poster component (`experience-poster.tsx`) and optional below-fold
  `data-reveal` hooks; keep the Phase 2 island untouched and functional.
- Update performance helper to count same-origin fonts in the critical shell
  and classify GSAP/Lenis/Three lazy chunks by content.
- Evidence: `tsc`, lint, build, existing suite, axe both themes, 400% zoom /
  200% text / 320 px reflow, font-inclusive shell budget.

## Slice 2 — Spatial scene v2 + atomic island replacement

- First verify forced-WebGL 2 `InstancedMesh` + TSL node material rendering in
  `spatial-gpu.spec.ts` (or fallback to individual meshes); record verified
  symbols.
- Add `src/lib/spatial-eligibility.ts` (moved, `"use client"`),
  `src/lib/experience-state.ts` (`"use client"` store),
  `src/lib/experience-scene-spec.ts` (pure builder), and
  `src/lib/adaptive-pixel-ratio.ts` (pure controller).
- Add `src/components/experience-band.tsx` (server band with
  `data-experience-chapter` sections), page wiring for scene props derived from
  `src/data/portfolio.ts`, and `experience-scene-mount.tsx` thin client wrapper.
- Rewrite `spatial/**` for the experience scene: data-bound semantic nodes
  (26 repositories: originals vs fork references distinct; 3 case-study markers
  with D2i `In Discovery` unlit; 3 category clusters), decorative lattice/core,
  TSL node materials, `BloomNode` post with no-bloom retry and disposal,
  bounded luminance, mobile/desktop quality tiers, adaptive DPR, theme
  subscription (manual toggle + OS scheme), suspension on band exit/hidden/
  private chapter/pause, `data-scene-*` observable summary.
- Replace old `SpatialHero`/`.spatial-mount` CSS atomically; migrate GPU tests.
- Evidence: GPU project (WebGL 2 forced renders, DPR in `[1.0, cap]`, pause/
  visibility/disposal/reduced-motion, bloom failure retry, `data-scene-*`
  matches builder), mobile ≤800 KB / desktop ≤2.5 MB lazy tier, other routes
  0 bytes, scene-builder unit test vs `src/data/`.

## Slice 3 — Motion layer (home only)

- Add `src/components/motion/**` (`MotionEnhancement.tsx`,
  `MotionEnhancementMount.tsx`): GSAP + ScrollTrigger + Lenis with
  `autoRaf: false`, `syncTouch: false`, `anchors: false`, `prevent` matching
  `[data-lenis-prevent]`; `gsap.ticker` drives `lenis.raf`; `lagSmoothing(0)`.
- Chapter/progress state bridge from server `data-experience-chapter`
  attributes to `experience-state.ts`; no pinning/no pin-spacer.
- Below-fold non-interactive block reveals only (no h1/hero/CTAs/focusables);
  CSS base visible; ready flag only after init; cleanup/revert on error,
  reduced motion, pause, unmount; modal `overlayOpen` coordination +
  `data-lenis-prevent` on `.palette-results`/tables; live reduced-motion
  teardown; pause control in header (home + motion active only) toggling
  scene rAF, GSAP revert, Lenis stop/destroy, reset on navigation.
- Pointer parallax rAF-coalesced in motion layer writing state; coarse pointers
  disabled.
- Evidence: lazy motion loads on `/` eligible only, zero GSAP/Lenis requests
  under reduced motion or on other routes; pause/resume; palette scroll lock +
  results scroll; skip link/anchors/keyboard scroll; no-JS content visible;
  INP/frame trace; boundaries source tests updated with approved motion
  exception + subpath/reverse-import checks.

## Slice 4 — Route art direction (CSS only)

- `/work` editorial header (CSS gradient/grid, CSS-only hover/focus/reveal),
  `/work/[slug]` cinematic title block and CSS-only proof/progress accents;
  prose/README measure unchanged; no JS motion libraries.
- Evidence: full suite + axe both themes + reflow/zoom + snapshot screenshots.

## Slice 5 — Certification

- Add `tests/experience.spec.ts`: live theme recolor, pause control, live
  reduced motion, no-JS, zoom/reflow, forced-colors/prefers-contrast, focus not
  obscured, frame-sampled worst-case contrast, palette + Lenis scroll,
  scene summary binding.
- 4× CPU mobile trace (LCP/INP/CLS + frame-interval p95) with CDP or comparable
  method; record results + SwiftShader limitation in `docs/verification.md`,
  `docs/perf-budgets.md`, `docs/features.md`; visual snapshots under
  `.artifacts/` (gitignored).
- Fresh-context review of source and test-boundary changes; merge after green.
