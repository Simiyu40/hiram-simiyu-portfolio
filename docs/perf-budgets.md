# Performance Budgets

Hard budgets for the Hiram Simiyu portfolio. A failing budget blocks merge; do
not weaken a gate or source check to make a change pass. The current build
contains semantic SSR project pages and the isolated lazy spatial island, but
no GSAP, Lenis, or external 3D assets, so the lazy-3D budgets apply to the
spatial island's Three.js chunk.

## Budget summary

| Tier | Scope | Budget (compressed) |
| --- | --- | --- |
| Critical SSR shell | Initial HTML, critical CSS, and core JS for a route; no Three.js/TSL or lazy 3D assets | **≤ 250 KB** |
| Mobile lazy-3D tier | Additional compressed assets after critical shell on mobile | **≤ 800 KB** |
| Desktop lazy-3D tier | Additional compressed assets after critical shell on desktop | **≤ 2.5 MB** |
| Zero-GPU fallback | No Three.js/TSL/3D asset download; SVG/CSS experience only | **0 bytes** of Three.js/3D assets |

Compressed means the transfer size served over HTTP with gzip or Brotli. If
serving compression is disabled in a test environment, measure compressed
payloads with the same codec and record the method; never report raw bytes as
compressed.

## Core Web Vitals targets

Measured under **4× CPU mobile throttling** on a production build:

| Metric | Target |
| --- | --- |
| LCP | ≤ 2.0 s |
| INP | ≤ 150 ms |
| CLS | ≤ 0.05 |

Additional rendering caps:

- Device pixel ratio cap: **≤ 1.5 on mobile**, **≤ 2.0 on desktop**.
- Pause off-screen rendering with `IntersectionObserver`.
- Pause animation/render loops while `document.hidden` and resume on visibility.
- Dispose geometries, materials, textures, render targets, observers, event
  listeners, animation frames, and renderer resources when the spatial island
  unmounts.

## Critical-path isolation rules

- The root layout, route shell, editorial content, navigation, and case-study
  prose must not import `three`, `three/webgpu`, `three/tsl`, GSAP scene code,
  or spatial assets.
- The spatial hero is one isolated lazy client island. Load its module
  only after shell hydration and only when the runtime qualifies for the 3D
  tier.
- All meaningful identity, project, case-study, and contact copy is semantic
  HTML in the server response. No essential copy lives only in canvas, WebGL,
  SVG-only graphics, or client-only components.
- No Three.js/TSL or lazy 3D assets in initial HTML, critical CSS, or core JS.

## Fallback decision tree

The spatial island must choose one of three tiers and expose a stable
state for tests and accessibility:

1. **WebGPU tier (preferred):** probe support and attempt
   `WebGPURenderer`; initialize and await `renderer.init()`. If WebGPU is
   unavailable or initialization fails, fall through.
2. **WebGL 2 tier:** create `WebGPURenderer` with `forceWebGL: true` (verified
   in `@types/three@0.187.0` as `WebGPURendererParameters.forceWebGL?: boolean`).
   If context creation or initialization fails, fall through.
3. **Zero-GPU tier:** render the SVG/CSS composition and ship **no Three.js
   download at all**.

Force the Zero-GPU tier without importing Three.js when any of these apply:

- `prefers-reduced-motion: reduce`
- `navigator.connection?.saveData === true`
- Effective connection type indicates slow network (`slow-2g`, `2g`, or `3g`)
- The runtime lacks WebGPU and WebGL 2 after feature detection
- The server/client environment reports blocked graphics context or prior
  renderer failure

The fallback must not fetch the Three.js chunk and then hide a canvas. Gate
the dynamic import itself; do not render a hidden 3D component that downloads
the payload.

## Measurement protocol

Before Phase 2 sign-off:

1. Build production output with `npm run build` and serve with `npm run start`.
2. Use Playwright Chromium with a fresh context and CDP network/CPU emulation.
3. Measure the critical route with 4× CPU throttling, cold cache, and mobile
   viewport; record compressed transfer bytes by request category (document,
   CSS, JS, fonts, images, 3D assets) and total.
4. Verify WebGPU, WebGL 2 forced, and Zero-GPU paths separately. In Zero-GPU
   mode assert that no request matches Three.js/TSL chunks or 3D assets.
5. Measure LCP, INP (interaction script), and CLS with PerformanceObserver /
   CDP metrics; test at least one off-screen scroll and tab-hidden cycle to
   verify render pause and stop/resume behavior.
6. Record results with date, commit, Next.js/Three.js versions, device
   emulation, throttling, compression, and test script. Store reviewed results
   in a traceable doc or CI artifact; raw captures may remain gitignored.
7. Confirm no banned API (`EffectComposer`, `Clock`, `renderAsync`, deprecated
   WebGL post-processing) or legacy `three` entry point appears in application
   source.

## Current baseline (spatial hero implemented)

- The isolated spatial island is implemented under `src/components/spatial/`:
  eligibility gate before any Three.js import, lazy `WebGPU`/`WebGL 2` scene
  imports, shared `three/webgpu` + `three/tsl` runtime with `RenderPipeline`,
  zero-GPU SVG/CSS fallback, DPR caps (1.5 mobile / 2.0 desktop),
  IntersectionObserver and visibility pause, and full disposal.
- `npm run build` on 2026-12-18 (Next.js 16.5.3, Turbopack) prerendered `/`,
  `/_not-found`, `/icon.svg`, `/work`, and 29 `/work/[slug]` routes.
- Critical-shell and lazy-tier measurement on 2026-12-18 used the committed
  `tests/performance.spec.ts` suite against production `npm run start`, gzip, a
  390×844 viewport, and cold Playwright contexts on all 31 routes. Three.js
  chunks are identified by content (Turbopack hashes their filenames) and
  excluded from the critical shell, which measured **158.7–175.9 KB compressed**
  per route (`/` 164.2 KB; `/work` 167.0 KB), below the 250 KB budget. The home
  route's lazy 3D tier measured **227.3 KB compressed**, below the 800 KB
  mobile budget; every other route loaded **0 bytes** of the 3D tier.
- The reduced-motion test asserts zero-GPU selection with no Three.js chunk
  request and no canvas. No route made a remote runtime request.
- 4× CPU LCP/INP/CLS measurement remains deferred; the committed suite is a
  transfer-size check, not a full Web Vitals sign-off.

## Required quality gates

Run after every implementation increment:

```bash
npx tsc --noEmit
npm run lint
npm run build
npm run test:site
```

Plus, once relevant: `npm run audit:github` for evidence refreshes (check
`completeness` and `rateLimit`) and `npm run audit:sites` for reviewed live-site
evidence. Do not add `@ts-ignore`, `eslint-disable`, or budget exceptions
without explicit review and an alternative verification.
