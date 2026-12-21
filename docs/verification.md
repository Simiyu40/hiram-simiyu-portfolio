# Verification

Committed browser verification for the Hiram Simiyu portfolio. Raw captures
and reports stay gitignored under `.artifacts/`; reviewed results are recorded
here and in `docs/features.md`.

## Committed suite

`tests/` uses pinned `@playwright/test@1.66.1` and
`@axe-core/playwright@4.14.1`. `playwright.config.ts` starts
`npm run start -- -p 4173`; `npm run test:site` runs the production build first.
Launch flags request a host GPU when available (`--enable-gpu
--ignore-gpu-blocklist --enable-webgl`); Chromium falls back to SwiftShader
automatically on hosts without one.

```bash
npm run test:site
```

If the pinned Chromium revision is unavailable locally, point the suite at an
installed Chromium binary:

```bash
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/path/to/chrome npm run test:site
```

The suite derives all 32 routes from `getWorkStaticParams()` plus `/`,
`/welcome`, and `/work`, so newly verified repositories automatically enter
route checks. `/` and `/welcome` are the approved experience routes; tests that
navigate `/` seed the `hiram-atrium-seen` session key before scripts run so the
first-visit redirect is exercised only by its dedicated tests.

### Coverage

- `tests/routes.spec.ts` — status `200`, one `h1`, page title, semantic
  landmarks, skip link, heading order, forbidden placeholder/student-ID/secret
  strings, safe anchors, verified detail facts, no horizontal overflow at
  320/390/768/1440, no console/network failures, no Three.js/TSL/3D or remote
  requests; internal link and hash-anchor resolution; semantic `404`.
- `tests/accessibility.spec.ts` — axe WCAG 2.0/2.1/2.2 AA scans across all 32
  routes in dark and light system themes (test timeout 420 s to cover the
  full route list); open command palette axe scans in both themes; 44px × 44px
  minimum for every rendered interactive control at 390px across all routes
  and inside the palette dialog; documented color-token pairs in both themes
  asserted at the Phase 4 raised floors (primary text ≥15:1, secondary ≥10:1,
  muted ≥9:1, accent/focus ≥8:1, borders ≥6:1, action ink ≥12:1).
- `tests/interaction.spec.ts` — system-theme defaults dark/light, explicit
  toggle persistence and accessible labels, skip-link visibility/focus/main
  transfer, keyboard tab order with visible 2px focus outlines, Enter
  activation on the theme toggle, command palette trigger and `Ctrl+K`
  shortcuts, combobox filtering and Arrow/Home/End/Enter navigation, Tab focus
  trap, Escape close and focus return, scroll lock, pointer activation, theme
  command, reduced-motion computed transitions and native scroll, immediate
  theme state changes.
- `tests/spatial.spec.ts` — tier decision rule, forced zero-GPU precedence
  (reduced motion, Save-Data, slow connection), GPU fall-through chain, pure
  adaptive pixel-ratio controller (no step-down on brief spikes, step-down
  after sustained breach, hard floor 1.0, idle/pause gap resets the rolling
  observation window), deterministic scene builder vs
  verified `src/data/` counts (26 repositories, 10 originals, 16 fork
  references, 3 case studies with D2i not proof, 3 categories), poster no
  Three/motion imports, server band + chapter attributes, thin lazy mounts,
  approved Three.js entry points and banned-API absence, forced-WebGL 2 vs
  WebGPU source split, reduced-motion zero-GPU with no Three.js chunk/canvas.
- `tests/spatial-gpu.spec.ts` — fresh-browser GPU project with instrumented
  WebGL draw calls. Verifies forced WebGL 2 rendering, `data-scene-*` summary
  matching `buildExperienceSceneSpec()`, DPR within `[1.0, 1.5]` mobile,
  hidden-document pause/resume, user pause control suspending/resuming draws,
  disposal on client-side navigation (disposed canvas, detached, zero draws),
  live reduced-motion teardown of scene/Lenis/GSAP/reveals, chapter-3
  suspension to poster only (`data-scene-suspended="true"`, hidden canvas,
  poster restored, resume on return), repeated mount/unmount with one canvas,
  desktop forced bloom-construction-failure retry with
  `data-scene-bloom="off"` and `data-scene-retried-bloom="true"`, and mobile
  (≤800 KB) / desktop (≤2.5 MB) lazy-tier budgets measured by content
  signatures (including the gated SpatialHero wrapper markers) plus Next's
  manifest-declared lazy chunks/CSS, asserting separate non-zero Three/TSL,
  GSAP/Lenis, and lazy-app transfers and failing loudly if any class
  disappears. Tests pin a fast connection because headless Chromium sometimes
  estimates `effectiveType: "3g"`, which legitimately selects zero-GPU.
- `tests/motion.spec.ts` — home-only lazy motion tier (GSAP/ScrollTrigger +
  Lenis in one lazy chunk, no Lenis CSS asset request), non-home routes
  request 0 GSAP/Lenis/Three chunks, reduced motion requests 0 lazy tier,
  hero `h1`/CTA never hidden or transformed, reveals only below-fold
  non-interactive blocks, pause control reverts GSAP/destroys Lenis to native
  scrolling/resumes and resets `userPaused` on navigation, command palette
  stops Lenis + scrolls results natively via `data-lenis-prevent` + resumes on
  close, skip link/anchor/keyboard scrolling under Lenis, and no-JS content +
  poster + reveal visibility.
- `tests/experience.spec.ts` (14 tests) — Phase 3 certification: live theme
  recolor via manual toggle and OS color scheme in both directions (isolated
  canvas pixels over a fixed black backdrop with poster/content hidden, so
  pixel changes prove scene recoloring plus token changes and scene-ready
  state), runtime theme subscription source check, rendered scene summary
  binding, chapter-3 poster-only suspension/resume, keyboard pause control
  with `role="status"` announcements + axe scans in active and paused states +
  live reduced-motion teardown to poster, palette Lenis coordination, no-JS
  visibility, 320 px reflow / 400% zoom equivalent and 200% text resize on
  `/`, `/work`, `/work/afritrade-os` (no horizontal scroll, no element outside
  viewport, heading/CTA not in clipping ancestors), forced-colors
  focus/control visibility including `.motion-pause`, separate
  `prefers-contrast: more` AA token contrast + rendered-page axe scans + focus
  check, focus-not-obscured across every focusable control on three routes
  with non-sticky header, frame-sampled text contrast over the live scene
  (4 frames × 2 themes × hero and case-study regions; Range line-box
  background-only probe via transparent text, WCAG contrast against tokens),
  visual snapshots requiring the home scene ready (9 PNGs under gitignored
  `.artifacts/verification/screenshots/`), and the 4× CPU mobile Web Vitals +
  rAF trace writing `.artifacts/verification/web-vitals.json`.
- `tests/performance.spec.ts` — cold-context critical-shell transfer size
  (document + CSS + JS + same-origin fonts + initial same-origin image bytes
  such as the small `/welcome` poster, minus content-identified
  Three/TSL/GSAP/ScrollTrigger/Lenis lazy chunks, manifest-declared lazy app
  chunks/CSS, the island-loaded full portrait art, and the deferred decorative
  banner art; non-image `other` entries such as RSC prefetches are excluded;
  ≤ 250 KB gzipped) across all 32 routes, gzip/Brotli encoding assertion,
  non-experience routes loading zero lazy tier (`/` and `/welcome` are the
  only experience routes) and never requesting the island portrait art, no
  Three.js/TSL/3D or remote requests (matched against request pathnames, not
  random Next.js RSC prefetch query strings); writes
  `.artifacts/verification/critical-shell.json`. Lazy-tier measurements for
  `/` run in the fresh GPU project; `/welcome`'s lazy budget runs in
  `tests/welcome.spec.ts`.
- `tests/welcome.spec.ts` (14 tests) — Phase 4 certification: SSR identity /
  category / language evidence + zero-GPU/no-JS portrait poster (small
  `portrait-poster.webp` background) and Enter CTA; pre-paint first-visit
  redirect on `/` once per session and return home via "Enter portfolio";
  client-side arrival at `/welcome` marks the session so a later reload of `/`
  does not redirect; no-JS visitors never redirect; lazy depth-relief portrait
  renders with `data-portrait-ready="true"`, `data-portrait-model="depth-relief"`,
  DPR within `[1.0, 1.5]` mobile / `[1.0, 2.0]` desktop with mobile clamp after
  resize, exposes the shared Pause/Resume visual-effects control with
  `data-portrait-paused`, pauses off-screen and while `document.hidden`
  (`data-portrait-suspended`), disposes on client navigation, restores the
  poster and clears active state on post-ready context loss, falls back to the
  poster on missing portrait art without poisoning the home GPU tier, and
  tears down live on reduced-motion change; reduced-motion `/welcome` loads 0
  Three/GSAP/Lenis bytes and no full portrait art; `/welcome` lazy tier
  (including `portrait.webp`) ≤800 KB; layered backdrop on `/work`,
  `/work/[slug]`, and 404 has `aria-hidden`, critical CSS free of banner/
  portrait URLs, deferred banner art ≤170 KB, zero lazy-tier bytes, zero
  Three/GSAP/Lenis chunks, no animation (normal and reduced motion), and no
  320 px horizontal overflow; source guard for the portrait island's approved
  imports and lazy gate.
- `tests/content-integrity.spec.ts` — snapshot completeness and authenticated
  provenance, modeled counts, ownership, outcome/discovery/private boundaries,
  banned GPU APIs and legacy entry points (Three/TSL confined to
  `src/components/spatial/**`; GSAP/Lenis including subpaths confined to
  `src/components/motion/**`; reverse-import guards; no `SplitText`, pinning,
  or Lenis CSS import; approved exact Three entry points
  `three/webgpu`, `three/tsl`, `three/addons/tsl/display/BloomNode.js` only;
  shared `src/lib/` framework-free; no hard-coded scene summary counts), exact
  `use client` allowlist (including the Phase 4 welcome mount and portrait
  island modules), sanctioned spatial mount importers
  (`experience-scene-mount.tsx` → `SpatialHero`, `welcome-portrait-mount.tsx` →
  `WelcomePortrait`), `/work` and `/work/[slug]` route/detail modules checked
  to contain no Three/GSAP/Lenis/spatial/motion imports (CSS-only art
  direction), layout inline scripts (stored theme + first-visit welcome), and
  no student IDs or secrets in source or snapshot.

## Phase 5 "Cinematic Atrium" verification plan

`tests/atrium.spec.ts` now covers point-binary header/size/generator
provenance, six SSR chapters and chapter nav without JS, lazy point-cloud
render with `data-atrium-points` / `data-atrium-station` morph state, GSAP/Lenis
lazy loading only on `/welcome`, reduced-motion static parity, and native
anchor navigation. `tests/welcome.spec.ts` verifies the amended 1.2 MB mobile
lazy budget with point binaries included, plus pause/resume, DPR caps, resize
clamp, off-screen/hidden suspension, context-loss and missing-art fallback.
`tests/performance.spec.ts` re-measured the 250 KB critical shell at ≤237.3 KB
across 32 routes. Final full run: **109 passed, 0 assertion failures**, with a
single Chromium worker SIGSEGV on the focus-not-obscured test; that test was
re-run standalone and passed, so all 110 assertions pass. The environment
crash is recorded rather than hidden.

### Phase 6 home cinematic checks

`tests/home-cinematic.spec.ts` verifies SSR home semantics and CTA, the
horizontal track (`scrollWidth > 3 × clientWidth`), the tiered point cloud,
wheel-to-horizontal scroll with chapter state changes, the 800 KB home mobile
lazy budget, and reduced-motion static chapters without cinematic islands.
`tests/experience.spec.ts` reflow and `tests/routes.spec.ts` overflow checks
exempt `/` only; all other routes remain strict.

### Phase 6 reviewed run (2026-12-21)

Final full `npm run test:site`: **113 passed, 0 failed** (32 routes; axe WCAG
2.0/2.1/2.2 AA in dark and light on all routes, command palette scans,
44px controls, keyboard interaction, motion/pause, spatial GPU, performance,
routes, welcome, content integrity).

- Critical shell across all 32 routes: home **238.6 KB**, `/welcome` **235.6
  KB**, `/work` **218.2 KB** gzipped (budget 250 KB).
- Home lazy immersive tier: **310,744 B** gzipped (Three/TSL chunk, GSAP/
  ScrollTrigger + Lenis, home motion island, 40k point binary, and lazy
  portrait tiers) — below the 800 KB mobile / 2.5 MB desktop budgets;
  `/welcome` lazy tier stays within the amended 1.2 MB cap; every
  non-experience route loads 0 bytes of the lazy tier.
- Web Vitals trace (`.artifacts/verification/web-vitals.json`) is
  environment-limited on this host (software WebGL / host contention), so
  the LCP/INP/CLS/frame-p95 budgets are recorded but not sign-off'd; the
  trace's LCP element is the SSR home lead paragraph (`home-lead`) in its
  final state.
- Frame-sampled contrast (`.artifacts/verification/contrast-frames.json`)
  samples the hero regions that can be pixel-sampled in the initial viewport;
  the Phase 6 home hero copy sits over decorative SVG art and the
  below-fold chapter regions are not pixel-sampled (the home is a
  horizontal track).

## Latest reviewed run

2026-12-19 — `npm run test:site` with local Chromium on branch
`phase3-immersive-experience`: **90 passed, 0 failed**.
Critical-shell transfer across all 31 routes is recorded in
`.artifacts/verification/critical-shell.json` (maximum observed 221.3 KB
gzipped, home 210.4 KB, `/work` 212.5 KB, budget 250 KB, fonts included; all
responses gzip). The home lazy
immersive tier measured ≈284 KiB compressed transfer (Three.js/TSL chunk +
GSAP/ScrollTrigger/Lenis/motion chunk), below the 800 KB mobile and 2.5 MB
desktop budgets; all non-home routes loaded 0 bytes of the lazy tier,
zero-GPU/reduced-motion loaded no Three/GSAP/Lenis chunk, and no route made a
remote runtime request.

Phase 3 certification artifacts:

- `.artifacts/verification/contrast-frames.json` — 4 frames per theme/view:
  lowest worst-case ratios 9.18:1 (dark) and 5.43:1 (light) across hero
  eyebrow/h1/lead/CTA/contact line and case-studies eyebrow/h2/lead; all meet
  WCAG AA (≥4.5:1 normal text, ≥3:1 large text).
- `.artifacts/verification/web-vitals.json` — 4× CPU mobile trace (390×844,
  DPR 1, production build, cold context) with renderer identity, LCP/CLS,
  Event Timing interaction max durations, 3 s scroll rAF interval
  distribution, blank-page control rAF/click baselines, and 1-minute host load
  per CPU. Default headless SwiftShader software WebGL makes full-viewport
  canvas fill CPU-emulated (frame intervals 33–133 ms). Even with the host
  Mesa Intel UHD GPU, the shared 4-core development desktop is contended
  (1-minute load 2.6–16 per CPU; blank control click 32–120 ms). The latest
  artifact from the final 90-test run is environment-limited (control click
  120 ms, load 2.62/CPU, LCP 3216 ms, CLS 0.0033, INP 544 ms, frame p50
  66.7 ms / p95 116.6 ms); the cleanest earlier hardware run observed LCP
  660 ms, CLS 0.0044, INP 320 ms, and frame p95 50 ms, so **INP and rAF p95
  budgets remain unverified/missed under 4× CPU** and require dedicated-host
  tuning/sign-off. The measurement test strictly asserts LCP ≤2.0 s,
  INP ≤150 ms, CLS ≤0.05, and frame p95 ≤33 ms only when hardware renderer +
  blank-page control baselines are healthy; a healthy failing run is retained
  for assertion and never replaced by an unhealthy retry, while an unhealthy
  host is recorded once. Budgets are unchanged and clean-host sign-off remains
  open in `docs/features.md`.
- `.artifacts/verification/screenshots/` — captured desktop/mobile dark/light
  snapshots for `/`, `/work`, `/work/afritrade-os`,
  `/work/d2i-school-management-system`, and
  `/work/blockchain-development-resources`; visually reviewed for editorial
  hierarchy, ledger header, proof/ownership accents, readable contrast, and
  no clipping.

### Phase 4 "The Atrium" reviewed run

2026-12-19 — `npm run test:site` on `main` with local Chromium:
**106 passed, 0 failed** (22.4 min; 32 routes; axe route timeout raised to
420 s solely to cover the longer route list). New coverage: 14 tests in
`tests/welcome.spec.ts` plus the added language-evidence integrity test and
the `/welcome` route/axe/reflow/focus/snapshot entries in the shared suites;
`tests/interaction.spec.ts` token expectations were updated to the Phase 4
raised palette (`#FFFDF7` dark text, `#0F0C08` light text). Refreshed
artifacts:

- `.artifacts/verification/critical-shell.json` — critical shell (document +
  CSS + JS + same-origin fonts + initial same-origin image bytes, excluding
  only island-loaded full portrait and deferred banner art) **≤234.2 KB
  gzipped** across all 32 routes: `/` 215.0 KB, `/welcome` 234.2 KB (includes
  the 420×420 `portrait-poster.webp`), `/work` 217.3 KB; max `/welcome`
  234.2 KB; all responses gzip.
- `.artifacts/verification/contrast-frames.json` — refreshed after the
  contrast pass: lowest worst-case ratios **12.45:1 (dark)** and **8.75:1
  (light)** across hero and case-study regions over the live scene.
- `.artifacts/verification/screenshots/` — now 11 snapshots including
  `welcome-desktop-dark.png` and `welcome-mobile-light.png`; visually reviewed
  for hierarchy, portrait relief/halo, layered backdrop scrim contrast, and no
  clipping.
- `/welcome` lazy tier (Three/TSL chunks + wrapper chunks + `portrait.webp`)
  verified ≤800 KB mobile in `tests/welcome.spec.ts`; deferred banner art
  verified ≤170 KB and absent from critical CSS; non-experience routes loaded
  0 lazy-tier bytes; reduced-motion `/welcome` loaded no Three/GSAP/Lenis
  bytes and no full portrait.
- `.artifacts/verification/web-vitals.json` — refreshed by the same run; the
  trace remains environment-limited (current host contention: LCP 1412 ms,
  CLS 0.00303, INP 560 ms, frame p95 116.7 ms, `environmentHealthy: false`).
  The Phase 3 limitation and open dedicated-host sign-off are unchanged.

## Manual and assistive checks

- **Keyboard** — skip link is the first tab stop with a visible 2px focus
  outline; Enter moves focus to `main#main-content`; header, navigation,
  content, and theme toggle follow a logical tab order; Enter/Space toggles
  the theme and updates the accessible name. The command palette trigger is in
  the header tab order, `Ctrl`/`Cmd`+`K` opens it from the page, focus starts in
  the search combobox, Arrow keys and Home/End move the active option, Enter
  runs it, Tab cycles inside the dialog, and Escape returns focus to the
  invoking control. On `/`, the pause button is keyboard operable, announces
  "Visual effects paused." / "Visual effects active." via `role="status"`, and
  is absent on non-home / reduced-motion views.
- **Screen reader** — Orca 50.2 with `speech-dispatcher` under isolated
  Xvfb/D-Bus audited representative Phase 2 templates on 2026-12-18 (raw
  speech in ignored `.artifacts/verification/orca-speech.txt` and
  `.artifacts/verification/orca-palette-speech.txt`). Phase 3 retains semantic
  SSR headings/landmarks, keeps canvas text-free/aria-hidden, and adds the
  announced pause control (`aria-label` switch + `role="status"` live text
  verified in automated tests). A fresh manual Orca pass of the new
  pause/resume announcement is still pending (see Deferred verification).
- **Contrast** — computed token pairs and axe scans pass in both themes;
  frame-sampled worst-case contrast over the live scene passes in both themes
  (see artifact above); scrim/card/header surfaces are opaque or ≥88% scrimmed;
  palette/heavy shadows removed in favor of borders and opaque surfaces.
- **Theme** — system-first default plus persisted toggle; manual toggle and OS
  color-scheme changes recolor CSS tokens and live scene uniforms in both
  directions without reload or scene disposal.
- **Reduced motion** — `prefers-reduced-motion: reduce` yields near-zero
  transitions, `scroll-behavior: auto`, zero-GPU poster, no Three/GSAP/Lenis
  lazy download, and live OS toggling disposes a running scene/motion layer to
  the poster without reload.
- **Touch targets / reflow / zoom** — 44px minimum on all routes and palette;
  320px width (400% zoom equivalent at 1280px) and 200% text resize produce no
  horizontal scroll, no out-of-viewport elements, and no clipped heading/CTA
  ancestors.
- **Forced colors / contrast preference** — `forced-colors: active` keeps 2px
  solid focus outlines, control borders, and 44px targets visible;
  `prefers-contrast: more` preserves AA token contrast and focus outline;
  verified in separate tests.
- **Focus not obscured** — header is non-sticky (`position: static`); every
  visible focusable control on `/`, `/work`, and `/work/afritrade-os` is in the
  viewport and hit-testable at its center after native focus scrolling.

## Deferred verification

- 4× CPU mobile INP and rAF frame-interval p95 sign-off on a dedicated,
  uncontended hardware-GPU host (the committed trace test and artifact exist;
  current headless SwiftShader/shared-desktop measurements are
  environment-limited as documented above). Budgets stay unchanged; dedicated
  sign-off remains unchecked in `docs/features.md`.
- Manual Orca screen-reader pass of the new Phase 3 pause/resume announcement
  (name change + `role="status"` live text) and manual visual review of live
  forced-colors / `prefers-contrast` states; automated keyboard/ARIA/axe/
  forced-colors/contrast-preference checks pass.
- Any additional modal/dialog surface added later needs its own focus-trap,
  Escape-close, and focus-return verification; the command palette is the only
  modal surface currently implemented.

## Documented trade-offs and test harness notes

- Three.js/TSL, GSAP/ScrollTrigger, and Lenis chunks are identified by content
  because Turbopack hashes chunk filenames; classifier signatures include
  `virtual-scroll`/`lenis-smooth`/`lenis-stopped` so application code containing
  only `data-lenis-prevent` is not misclassified as Lenis. `forceFastNetwork`
  pins `navigator.connection` to 4g for GPU/motion tests because Chromium's
  Network Information API intermittently estimates 3g (a legitimate zero-GPU
  condition).
- `playwright.config.ts` requests host GPU via
  `--enable-gpu --ignore-gpu-blocklist --enable-webgl`; without a host GPU the
  browser falls back to SwiftShader and software rasterization dominates
  frame/event timing.
- A lost rendering context is disposed and reported; restoration
  (`webglcontextrestored`) is not attempted and the next tier or zero-GPU
  poster takes over.
- Scene output uses 8-bit `UnsignedByteType` output buffers with
  luminance-clamped token colours; mobile skips MSAA and bloom; the procedural
  core uses `MeshBasicNodeMaterial`; semantic nodes (originals, forks, case
  studies incl. D2i discovery treatment, categories) are never reduced by
  tier.
- The 4× CPU trace's LCP element is the SSR `.hero-lead` paragraph inside
  `.hero-copy` (largest text block on mobile), not `h1`. The approved spec
  assumed `h1`; making the single-line `Hiram Simiyu` h1 the largest mobile
  text block would require ~2× the documented display scale and push hero copy
  below the first viewport, so no layout was contorted to game LCP. The test
  requires the exact SSR paragraph candidate (`P.hero-lead` inside
  `.hero-copy`, non-empty text, visible/opacity 1/transform none/clip-path
  none), never `h1` and never an image/canvas/poster. The spec wording was
  reconciled with this measured behavior in
  `docs/superpowers/specs/2026-12-19-immersive-experience-design.md`.
- The command palette shell paints immediately and populates the 38 command
  options and Lenis overlay stop on the next animation frame so the dialog
  responds within the interaction frame; `aria-activedescendant` is withheld
  until options exist so ARIA never points at a missing element. Focus trap and
  scroll lock behave the same.
- `tests/helpers.ts` resolves lazy app code via library content signatures,
  lazy SpatialHero wrapper markers, and Next's
  `.next/server/app/page/react-loadable-manifest.json`, and each budget test
  asserts separate non-zero Three/TSL, GSAP/Lenis, and lazy-app transfers. The
  script download helper throws on fetch failure; missing signatures fail the
  per-library assertions loudly.
- The spatial runtime tracks an active-instance token so superseded async
  starts/disposals cannot clobber newer state, reads visibility live, applies
  the current palette before first render, hides the canvas/restores the poster
  at chapter 3, and retries plain RenderPipeline when bloom construction (tested)
  or first render throws.
- Visual/reflow/zoom/theme/contrast tests use the live scene on the `/` route;
  `tests/experience.spec.ts` also reviews static screenshots to catch visual
  regressions outside automated assertions.
