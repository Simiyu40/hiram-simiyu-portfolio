# Performance Budgets

Hard budgets for the Hiram Simiyu portfolio. A failing budget blocks merge; do
not weaken a gate or source check to make a change pass. The current build
contains semantic SSR project pages, the isolated lazy home experience (GPU
scene + GSAP/ScrollTrigger/Lenis motion layer), and the Phase 4 `/welcome`
depth-relief portrait experience, with no external 3D assets (only compressed
same-origin image derivatives).

## Budget summary

| Tier | Scope | Budget (compressed) |
| --- | --- | --- |
| Critical SSR shell | Initial HTML, critical CSS, core JS, same-origin fonts, and initial same-origin image bytes (e.g. the small 420px `/welcome` poster); no Three.js/TSL, GSAP/Lenis, island-loaded full portrait, or deferred banner art | **≤ 250 KB** |
| Deferred decorative art | Banner WebP loaded by `RouteBackdrop` only after the critical shell is idle on non-experience routes (never referenced by critical CSS/HTML) | **≤ 170 KB** |
| Mobile lazy immersive tier | Additional compressed assets after critical shell on mobile, **experience routes only (`/` and `/welcome`)**: Three.js + TSL + app code + `/welcome` full portrait art and cinematic point binaries; `/` and (Phase 5) `/welcome` also GSAP/ScrollTrigger + Lenis. Phase 5 amends the `/welcome` cap only to **≤ 1.2 MB**; `/` stays ≤800 KB | **≤ 800 KB (`/`) / ≤ 1.2 MB (`/welcome`)** |
| Desktop lazy immersive tier | Additional compressed assets after critical shell on desktop, **experience routes only (`/` and `/welcome`)** | **≤ 2.5 MB** |
| Zero-GPU fallback | No Three.js/TSL, GSAP, or Lenis JS/CSS download; SVG/CSS poster (plus the small critical portrait poster) only | **0 bytes** |

The approved experience-route family is `/` and `/welcome`. `/welcome` never
loads GSAP or Lenis (the motion island stays home-only). Non-experience routes
(`/work`, `/work/[slug]`, `/_not-found`) must load **0 bytes** of the lazy
immersive tier; their art direction, including the Phase 4 layered profile
backdrop, is CSS-only.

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
  prose must not import `three`, `three/webgpu`, `three/tsl`, GSAP, Lenis, GSAP
  scene code, or spatial assets. Only thin client mount wrappers dynamically
  import the islands.
- Only `src/components/spatial/**` may import `three/webgpu`, `three/tsl`, or
  approved `three/addons/tsl/*` display nodes. Only
  `src/components/motion/**` may import `gsap`, `gsap/*`, `lenis`, or
  `lenis/*`. Shared `src/lib/` modules import none of these libraries.
- The home experience is two isolated lazy client islands (GPU scene and
  motion); `/welcome` adds one isolated lazy GPU portrait island and never
  loads the motion island. Load island modules only after shell hydration,
  only on an experience route, only when the band approaches the viewport,
  and only when the unified runtime eligibility check passes. Non-experience
  routes never request them.
- All meaningful identity, project, case-study, and contact copy is semantic
  HTML in the server response. The server-rendered poster is outside the client
  island. No essential copy lives only in canvas, WebGL, SVG-only graphics, or
  client-only components.
- No Three.js/TSL, GSAP/Lenis JS/CSS, or lazy assets in initial HTML, critical
  CSS, or core JS. The critical CSS references only the small 420px
  `portrait-poster.webp` for `/welcome`; the full 1200px portrait is requested
  only by the lazy portrait island, and the banner WebP is applied by
  `RouteBackdrop` as a client inline style only after idle (critical CSS has
  no banner URL).

## Fallback decision tree

Both the home Evidence Lattice scene and the `/welcome` depth-relief portrait
island must choose one of three tiers and expose a stable state for tests and
accessibility (the portrait skips `RenderPipeline`/bloom and treats image
decode failures as asset errors that fall back to the poster without recording
a GPU renderer failure):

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

## Current baseline (Phase 3 "Evidence Lattice", Phase 4 "The Atrium", Phase 5 "Cinematic Atrium", and Phase 6 "Home Cinematic Experience")

- The home experience is two isolated lazy client islands (`spatial/**` scene
  using `three/webgpu` + `three/tsl` + `RenderPipeline`/`BloomNode`, and
  home-only `motion/**` using GSAP + ScrollTrigger + Lenis) inside the
  server-rendered `ExperienceBand`; `/welcome` adds one lazy depth-relief
  portrait island inside `spatial/**` (direct `WebGPURenderer` render, no
  post-processing) with its own SSR poster and mount gate; non-experience
  routes use CSS-only art direction including the layered `RouteBackdrop`.
- `npm run build` (Next.js 16.5.3, Turbopack) prerenders `/`, `/welcome`,
  `/_not-found`, `/icon.svg`, `/work`, and 29 `/work/[slug]` routes.
- The committed `tests/performance.spec.ts` measures cold-context gzip transfer
  across all 32 routes including same-origin fonts; content-identified
  Three/TSL, GSAP/ScrollTrigger, and Lenis chunks plus content-classified /
  manifest-declared lazy app wrapper chunks/CSS are excluded from the critical
  shell and budgeted as the home-only lazy tier. The suite writes
  `.artifacts/verification/critical-shell.json`.
- Phase 3 slice 2/3 verification: critical shell measured **≤221.3 KB gzipped**
  across all 31 routes (250 KB budget; home 210.4 KB, `/work` 212.5 KB); home lazy tier measured **≈284 KiB
  compressed transfer** (Three/TSL chunk + GSAP/ScrollTrigger/Lenis/motion
  chunk + lazy SpatialHero wrapper chunk), under the 800 KB mobile and
  2.5 MB desktop budgets; every
  non-home route loaded **0 bytes** of the lazy tier; zero-GPU/reduced-motion
  loaded no Three/GSAP/Lenis chunk. The GPU project verifies DPR within
  `[1.0, cap]`, semantics summary binding, pause/disposal, no-bloom retry, and
  the lazy budgets.
- Phase 3 slice 5 certifies accessibility/reflow/contrast/theme/pause/no-JS and
  records the 4× CPU mobile trace in `tests/experience.spec.ts` →
  `.artifacts/verification/web-vitals.json`. **Environment limitation:** the
  default Playwright headless browser on a host without a usable GPU falls back
  to SwiftShader software WebGL, where full-viewport canvas fill is
  CPU-emulated and frame/event next-paint latency is not representative.
  `playwright.config.ts` therefore requests host GPU acceleration
  (`--enable-gpu --ignore-gpu-blocklist --enable-webgl`) when available and
  Chromium falls back to SwiftShader otherwise. Even with the Mesa Intel UHD
  GPU on the shared 4-core development desktop, host load average 7–16 makes a
  blank-page control click take 64–112 ms under CDP 4× CPU throttling, so the
  trace records environment-limited runs instead of claiming a clean budget
  sign-off. The cleanest earlier hardware run observed LCP 660 ms, CLS 0.0044,
  INP 320 ms, and frame p95 50 ms; INP/frame budgets therefore remain missed
  or unverified under 4× CPU (4× CPU trace LCP element is SSR `.hero-lead`
  text inside `.hero-copy`, not an image/canvas). LCP/INP/CLS/frame caps
  strictly enforce only when the trace's hardware renderer + blank-page
  control baseline are healthy (rAF p50 ≤18.5 ms, p95 ≤21 ms, control click median ≤56 ms, 1-minute host load ≤0.75 per CPU),
  with a second attempt when a healthy run transiently misses; a healthy
  failing run is preserved for assertion and never replaced by an unhealthy
  retry, while an unhealthy host is recorded once. On a dedicated/uncontended hardware GPU host the same test asserts
  LCP ≤2.0 s, INP ≤150 ms, CLS ≤0.05, and frame p95 ≤33 ms without changing
  budgets.
- Frame-sampled contrast artifact `.artifacts/verification/contrast-frames.json`
  (4 frames × 2 themes × hero and case-study regions with live scene): lowest
  worst-case ratios 9.18 (dark) and 5.43 (light), both above 4.5:1.
- Phase 4 verification (2026-12-19, 106-test `npm run test:site` pass):
  critical shell (now including initial same-origin image bytes, excluding only
  the island-loaded full portrait and deferred banner art) measured
  **≤234.2 KB gzipped** across all 32 routes (home 215.0 KB, `/welcome`
  234.2 KB including the 420px critical poster, `/work` 217.3 KB; 250 KB
  budget; all gzip). `/welcome`'s lazy tier including `portrait.webp` is
  verified within the mobile 800 KB budget in `tests/welcome.spec.ts`; the
  deferred banner art is verified ≤170 KB and absent from critical CSS; every
  non-experience route loaded **0 bytes** of the lazy tier and never requested
  the full portrait art; reduced-motion `/welcome` loaded no Three/GSAP/Lenis
  chunk and rendered the small poster only; `/welcome`'s lazy portrait was
  verified with WebGL 2 in the headless fallback. Sizes in this bullet come
  from `.artifacts/verification/critical-shell.json`; rerun the suite after
  code changes rather than treating them as fixed.
- Refreshed frame-sampled contrast artifact after the Phase 4 contrast pass:
  lowest worst-case ratios **12.45:1 (dark)** and **8.75:1 (light)** across
  4 frames × both themes × hero and case-study regions with the live scene
  (previously 9.18/5.43), both far above 4.5:1.
- Phase 5 amendment: only the `/welcome` mobile lazy cap rises to 1.2 MB.
  Its point binaries are classified as lazy art (`isAtriumPointAsset`) and
  must fail the test if unclassified; they never enter the 250 KB critical
  shell. Re-measured critical shell after the six chapter sections and chapter
  nav: **≤237.3 KB gzipped** across all 32 routes (`/welcome` 237.3 KB, `/`
  218.4 KB, `/work` 218.5 KB). Point binaries are 60k mobile (434,742 B gzip)
  and 140k desktop (2,017,293 B gzip); the mobile lazy tier test passes under
  the amended cap with GSAP/ScrollTrigger + Lenis and Three/TSL included.

### Phase 6 home cinematic baseline (2026-12-21)

- `/` is a true horizontal, right-to-left track with the point-cloud portrait
  hero (40k mobile / 140k desktop), semantic identity/skills/languages/work/
  contact chapters, and Enter Portfolio → `/work`; only `/` may scroll
  horizontally. The home keeps the Phase 3 experience band behind the track.
- Critical shell across all 32 routes: home **238.6 KB**, `/welcome` **235.6
  KB**, `/work` **218.2 KB** gzipped (budget 250 KB).
- Home lazy immersive tier: **310,744 B** gzipped (Three/TSL chunk, GSAP/
  ScrollTrigger + Lenis, home motion island, 40k point binary, and lazy
  portrait tiers) — below the 800 KB mobile / 2.5 MB desktop budgets;
  `/welcome` lazy tier stays within the amended 1.2 MB cap; every
  non-experience route loads 0 bytes of the lazy tier. The 4x CPU Web Vitals
  trace remains environment-limited on this host (software WebGL /
  contention); LCP element is the SSR home lead (`home-lead`) in its final
  state.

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
