# Design — Phase 3 immersive 3D/4D experience

**Status:** APPROVED for implementation (2026-12-19). Owner decisions:
existing budgets unchanged (shell ≤250 KB incl. fonts; mobile lazy tier
≤800 KB; desktop lazy tier ≤2.5 MB; zero-GPU 0 bytes); self-host Instrument
Serif + Space Grotesk (OFL); full-viewport band on `/`; system-first theme with
dark showcase; implement slices 1–5 on a feature branch.
Source code and governance amendments are being applied on
`phase3-immersive-experience`.

## Problem and intent

The delivered Phase 2 increment is intentionally conservative: an editorial SSR
portfolio with one 384×192 px lazy torus-knot island. The owner's design target
is a professional, interactive 3D/4D portfolio experience inspired by
`andreysol.in`, `fuselabcreative.com`, and `artemiilebedev.com`.

Raw HTML fetched from those sites on 2026-12-19 referenced OGL/WebGL, GSAP, and
Lenis (not a formal audit capture). Their experiences are full-viewport and
scroll-choreographed, which exceeds current governance limits ("calm
editorial", 800 KB mobile lazy tier, no GSAP/Lenis).

This spec proposes an approved Phase 3 increment that closes that gap **without
weakening accessibility, zero-fabrication rules, the SSR content model, or any
existing performance budget.**

## Experience concept — "The Evidence Lattice"

**Concept.** Verified public records are rendered as a luminous spatial
constellation: a node field around an organic core form, moving in depth on
pointer parallax and choreographed by scroll time (the 4th dimension). Each
chapter of the opening is a camera position and scene state. Typography is
large, editorial, and kinetic; all copy stays semantic SSR HTML.

### Art direction

- Cinematic obsidian showcase in the dark theme; reciprocal ink-on-paper depth
  in the light theme. Theme stays system-first with manual persistence (no
  forced theme).
- Oversized display headline and generous negative space in the opening;
  long-form prose, evidence tables, and repository content stay quiet and
  readable in normal document flow.
- **No LCP or focusable element is ever hidden, clipped, or translated.** The
  SSR `h1` and all hero copy/CTAs paint in their final state on first paint;
  no JS-added hidden state applies to them. Reveal motion applies only to
  below-the-fold, non-interactive blocks (masked clip/translate) and to
  non-clipped, non-masked interactive cards (base state visible).
- Interactive cards are never inside an `overflow: hidden`/clip mask; masked
  prose/heading blocks use `line-height ≥1.1` plus padding so descenders and
  focus rings are never cut, and never contain focusable descendants.
- Monospace "ledger" annotations, fine grid hairlines, restrained amber accent
  drawn from existing tokens. No text splitting of any kind (no SplitText).

### Story structure (scroll time = 4th dimension)

The GPU scene lives **only on `/`**, inside one bounded **experience band**
wrapping: hero → selected case studies → repositories by area. Private
deployments and contact follow outside the band as quiet editorial sections.
All other routes use CSS-only art direction; they load **no** GSAP/Lenis/Three
JS or assets (see Budgets and Route art direction).

| # | Section | Scene state | Interaction |
| --- | --- | --- | --- |
| 0 | Hero — identity, roles, CTAs | Full-viewport lattice core; slow orbit | Pointer parallax (rAF-coalesced, non-essential) |
| 1 | Selected case studies | Three case-study markers styled by recorded `proofStatus`; D2i renders in its distinct `In Discovery`/unreachable treatment and is never presented as proof | Card hover/focus emphasis only; no content in canvas |
| 2 | Repositories by area | One semantic node per public repository — original (`original`) vs fork reference (`fork-reference`) visually distinct — grouped in the three verified category clusters | Scroll progress drives clustering |
| 3 | Private deployments (outside band) | Scene is suspended: no rAF, no GPU work, poster only | None |
| 4 | Contact (outside band) | No canvas; CSS editorial only | None |

**Server-rendered poster.** The static hero poster/composition is a pure
server-rendered element in the page outside the client island (no `"use
client"`, no JS required). The client island overlays a transparent canvas on
it only after init and cross-fades without layout shift; zero-GPU/no-JS leaves
the SSR poster visible. It is not an LCP candidate (no image element; the
SSR hero copy is the LCP).

**No scroll pinning.** The visual layer is a `position: sticky` canvas
container at the top of the band; the document keeps its native height, scroll
position, focus scrolling, skip link, and anchors. ScrollTrigger is **not**
configured with `pin`, no pin-spacer is created, and no document height or
transform is manipulated. Content sections scroll over the canvas on
solid/scrim surfaces. Rendering suspends when the band leaves the viewport.

**Hero layout and reflow.** The hero has `min-height: 100svh` and auto height
(never fixed). Hero copy (eyebrow, `h1`, roles, lead, CTAs, contact line) sits
in the first viewport; the evidence snapshot panel follows immediately below in
normal flow. Nothing is clipped at 320 px width, 200% text, or 400%
zoom/reflow: the hero grows, the sticky layer stays behind `pointer-events:
none` content, and at narrow zoom widths (`max-width: 40rem`) the scene layer
becomes a normal-flow backdrop at the top of the band (CSS only — it does not
switch the GPU tier or poster). The header remains **non-sticky**, opaque, and
in normal flow (as today); no scroll-based transform.

### Page-level art direction (no JS motion libraries)

- **`/`:** the experience band above; header nav, theme, pause control, and the
  command palette keep their functions.
- **`/work`:** expressive editorial header (CSS gradient/grid) and CSS-only
  hover/focus/reveal transitions (progressive CSS, disabled under reduced
  motion).
- **`/work/[slug]`:** cinematic SSR title block (display title, proof badges,
  CSS-only section progress accent); prose and README areas keep the `44rem`
  measure with minimal CSS motion. No GPU scene, no GSAP/Lenis.
- **Header:** non-sticky, always opaque on its own token surface; no translucent
  glass over the canvas. Dialog and palette surfaces stay opaque.

**Pause control (WCAG 2.2.2).** A visible, keyboard-operable "Pause visual
effects" / "Resume visual effects" control (44 px target, state announced)
renders in the header action group **only on `/` when motion is active**.
Pausing cancels the scene rAF loop, reverts GSAP-transformed elements to their
CSS base state, and switches Lenis to native scrolling without unloading
libraries. `userPaused` resets on route change/unmount. The control is absent
when no motion is active (zero-GPU / reduced motion / other routes).

## Technical architecture

### Module boundaries

- `src/components/spatial/**` — only module allowed to import `three/webgpu`,
  `three/tsl`, or approved `three/addons/tsl/*` display nodes. Must not import
  GSAP or Lenis.
- `src/components/motion/**` — only module allowed to import `gsap`, `gsap/*`,
  `lenis`, or `lenis/*`. Must not import Three.js or spatial scene modules.
- `src/lib/spatial-eligibility.ts` — pure tier decision moved out of the
  spatial directory (imports no library, but is browser-only and marked
  `"use client"`; server components never import it). Existing module-level
  probe cache stays client-only.
- `src/lib/experience-state.ts` — framework-free typed client state store
  (marked `"use client"`; imports no React/Three/GSAP/Lenis): `tier`,
  `motionEnabled`, `userPaused`, `overlayOpen` (modal counter), `chapter`,
  `progress`, `pointer`, `theme`, `sceneFailed`. Both islands subscribe/read;
  no server module imports it.
- `src/lib/experience-scene-spec.ts` — pure isomorphic builder (no mutable
  state, no DOM): turns serialized public data props into semantic scene node
  descriptors. Unit-tested in Playwright's Node context and consumed by both
  the SSR page prop serialization and the scene runtime.
- Page-level chapter signals are **server-rendered data attributes**
  (`data-experience-chapter="0..2"`) on the band sections; the motion layer
  observes them. Pages never import the client state store.
- Route shell, editorial pages, prose, and layout may reference only thin
  client mount wrappers that dynamically import `spatial/**` and `motion/**`;
  they never statically import Three, GSAP, or Lenis.
- **Old island retired in slice 2, atomically.** The Phase 2 `SpatialHero` /
  torus-knot island and its `.spatial-mount`/`.spatial-stage` CSS are replaced
  by the experience band in the same slice that migrates the GPU tests;
  there is never more than one canvas on `/`. Slice 1 is additive and does
  not remove or break the old island.

### Unified eligibility and failure states

One resolver in `src/lib/spatial-eligibility.ts` produces
`"webgpu" | "webgl2" | "zero-gpu"`:

`zero-gpu` (and neither the scene nor motion layer is loaded) when:
`prefers-reduced-motion: reduce`, `navigator.connection.saveData`, effective
connection type `slow-2g`/`2g`/`3g`, no WebGPU adapter **and** no WebGL 2
context, or (for the motion layer only, non-home route where it is not used).
With JavaScript disabled the resolver never runs; the server-rendered poster
and all SSR content are the default. Both islands load from this single
decision, so **zero-GPU always means 0 bytes of Three.js, GSAP, Lenis, or
their CSS/JS chunks**.

Runtime states coordinated through `experience-state.ts`:

| Event | Scene | Motion layer |
| --- | --- | --- |
| Scene init/context/render error (after no-bloom retry) | Poster replaces canvas; scene fully disposed | `motionEnabled = false`: GSAP reverted, Lenis destroyed, native scroll |
| Motion chunk/style fails | Scene continues (pointer/core idle; chapter fixed at 0) | Reveals never hide content (CSS base state visible) |
| Live `prefers-reduced-motion: reduce` | Dispose scene; poster visible | Revert + destroy Lenis; no further download |
| User pause control | Cancel rAF; tier retained | `ctx.revert()` states + Lenis → native; resume on unpause |
| Modal open (`overlayOpen > 0`) | Unaffected | Lenis paused (`lenis.stop()`); native scroll inside overlay; resume on close |
| Theme change | Re-read tokens, update colour uniforms | CSS only |

### Scene design (procedural, no external 3D assets)

- `WebGPURenderer` preferred; `forceWebGL: true` fallback; zero-GPU poster last
  (existing tier chain, init timeout, DPR caps and disposal contract retained).
- TSL node materials: instanced semantic + decorative particles, procedural
  line lattice, one procedural core form. No textures, fonts, or remote assets
  in the scene.
  - **WebGL 2 instancing spike (first task of slice 2):** verify in the GPU
    project how the installed r187 build handles TSL `instancedArray`/
    `instanceIndex` under forced WebGL 2. If storage-buffer emulation is
    missing or too slow, use the verified non-storage instancing path
    (`InstancedMesh` / instance attributes with TSL materials) for the WebGL 2
    tier. Record the verified symbols in `docs/architecture.md`.
- Post-processing via `RenderPipeline` + TSL `pass()`. Verified r187 addon:
  `bloom` from `three/addons/tsl/display/BloomNode.js`. No chromatic
  aberration.
  - **No-bloom retry:** if constructing the bloom pipeline or rendering its
    first frame throws (e.g., HalfFloat render targets unsupported under
    WebGL 2), release the post nodes and rebuild one plain
    `RenderPipeline(renderer, pass(scene, camera))` without bloom, keeping the
    renderer/scene, and render again. Only if that retry also fails does the
    tier call `onError`. Subsequent frame errors tear down as today. A GPU test
    forces the bloom failure path and asserts the no-bloom scene renders.
  - **Disposal:** `RenderPipeline.dispose()` does not dispose a `BloomNode`;
    teardown explicitly disposes the `BloomNode` (and its render targets/
    materials), the pipeline, materials, geometry, textures, and renderer.
- Output is clamped (no full-screen luminance flashes, no strobe; slow
  rotation/parallax only). Bloom is bounded and disabled on the mobile quality
  tier before any frame-time risk.
- Colours are read from computed CSS custom properties on init and refreshed
  through the scene's theme subscription: a `MutationObserver` on
  `document.documentElement[data-theme]`, the `hiram-theme-change` event, and
  `matchMedia("(prefers-color-scheme: light)")` change. No cross-tab `storage`
  handling (the existing ThemeToggle does not apply storage changes to the
  document); test manual toggle and OS scheme change in both directions.
- Quality tiers: mobile DPR cap 1.5, fewer decorative particles, no/short
  bloom; desktop DPR cap 2.0. Semantic nodes are never reduced by tier.
  Adaptive pixel ratio is a pure controller (`nextAdaptivePixelRatio`): it
  steps down only after a sustained breach (rolling p95 frame interval over a
  ≥1 s window above budget) and never below 1.0; GPU tests assert DPR is within
  `[1.0, cap]` and the controller is deterministically unit-tested (no
  step-down on brief spikes; step-down after sustained breach).
- Suspension: pause rAF when the band leaves the viewport
  (`IntersectionObserver`), document hidden, chapter 3 (private deployments)
  active, user paused, or no-bloom retry not needed. Resume on re-entry.
- Disposal on unmount/teardown: cancel rAF, disconnect observers, remove
  listeners, dispose post node(s), pipeline, materials, geometry, textures,
  renderer; remove canvas. Verify no resource growth across repeated
  mount/unmount; migrate GPU test selectors to the new band/scene attributes.

### Scene data binding (zero fabrication, observable contract)

- `experience-scene-spec.ts` builds semantic node descriptors solely from
  serialized public props derived from `src/data/portfolio.ts` &
  `src/data/github-snapshot.json`: repository nodes (one per public repo, with
  `ownership: "original" | "fork-reference"`), case-study markers (with
  recorded `proofStatus` and evidence/unreachable flag), and category clusters
  (verified membership counts).
- The client scene builds geometry strictly from that spec and publishes a
  deterministic, `aria-hidden` test summary on the scene layer for the exact
  spec it rendered (for example `data-scene-repositories`,
  `data-scene-originals`, `data-scene-forks`, `data-scene-case-studies`,
  `data-scene-categories`, and case-study proof-state tokens). The canvas
  itself contains no text, numbers, or labels. Zero-GPU poster has no scene
  nodes (data binding applies to GPU tiers).
- Original vs fork-reference nodes receive distinct geometry/opacity/motion
  treatment. D2i's marker uses the distinct `In Discovery`/unreachable token
  (dim/unlit), never a proof/verified treatment, and has no canvas label.
- Automated tests: (a) Playwright Node test imports `experience-scene-spec.ts`
  and compares counts/flags/statuses to `src/data/` and the snapshot (26
  repositories, 10 originals, 16 fork references, 3 case studies with D2i
  flagged not-proof, 3 categories); (b) GPU DOM test compares rendered
  `data-scene-*` summary with the builder output; (c) clients never hard-code
  counts (source check).

### Motion layer (`src/components/motion/**`) — home only

- Loaded only on `/` after hydration when the resolved tier is not `zero-gpu`,
  through a dynamic import from a thin client mount. Non-home routes never
  request it. Its styling is hand-authored in `globals.css` (the ~10 Lenis
  class rules: `html.lenis`/`body` height auto, `.lenis-stopped` `overflow:
  clip`, `[data-lenis-prevent]` overscroll contain); **do not import
  `lenis/dist/lenis.css`** so no Lenis-named CSS asset is ever requested in
  zero-GPU mode.
- GSAP `3.15.1` + `ScrollTrigger` and Lenis `1.3.31` with explicit options:
  `autoRaf: false`, `syncTouch: false`, `anchors: false` (native anchor jumps),
  `prevent` matching `[data-lenis-prevent]`; `lenis.raf(time * 1000)` driven by
  `gsap.ticker` with `gsap.ticker.lagSmoothing(0)`.
- **Modal coordination:** the command palette publishes its open/close state to
  `experience-state.ts` (`overlayOpen` increment/decrement). While
  `overlayOpen > 0`, Lenis is stopped (`lenis.stop()`); native wheel/touch/key
  scrolling works inside `[data-lenis-prevent]` containers (`.palette-results`,
  scrollable tables); Lenis resumes on close. Tested with wheel + keyboard,
  including background scroll lock while the dialog is open.
- **No pinning:** no `pin`, no pin-spacer; ScrollTrigger animates
  progress/reveals only and never manipulates document flow/height/transform of
  page sections. Skip link, anchors, focus `scrollIntoView`, and keyboard
  scrolling behave natively. Refresh triggers after `document.fonts.ready` and
  breakpoint changes.
- **Reveals:** CSS base state is fully visible. Only after the motion layer
  initialises does it add a ready flag enabling hidden→revealed states for
  below-the-fold, non-interactive blocks; never on the `h1`, hero copy, CTAs,
  or any focusable/clipped element. On error, interruption, reduced motion, or
  cleanup all inline styles/ready flags are reverted. No JS-hidden state
  without the ready flag.
- **LCP protection:** the `h1`, lead, and CTAs have no entrance animation and
  no JS-added hidden state; hero motion is limited to the canvas fade-in and
  non-text decorative accents below/behind the copy.
- **Live reduced motion:** `matchMedia("(prefers-reduced-motion: reduce)")`
  change listener reverts the GSAP context, destroys Lenis, and notifies the
  store so the scene disposes to the poster.
- **Cleanup:** on unmount/navigation revert the GSAP context, kill
  ScrollTriggers, remove ticker callbacks, destroy Lenis, remove listeners and
  classes.
- **Input:** passive `pointermove` coalesced in rAF writing only
  uniforms/state; disabled on coarse pointers/touch and reduced motion; no
  React re-render per event.
- GSAP `SplitText` is not used; no per-character/word/line splitting.

### Typography

- Recommended: self-host two OFL families as pre-subset latin `.woff2` files
  with their OFL license files committed under `src/app/fonts/` (sourced from
  the upstream OFL release's official latin subset, verified to cover Latin
  text set in the repo; no build-time fetching and no subsetting toolchain
  added): **Instrument Serif** 400 (display) and **Space Grotesk** variable
  (sans); keep system mono.
- Load via `next/font/local` with `display: "swap"`, `adjustFontFallback`
  using metric-compatible fallbacks (`"Times New Roman"` for the serif,
  `"Arial"` for the sans; the API accepts only those two metrics or `false`)
  plus explicit fallback stacks; verify CLS ≤0.05. If the binaries do not fit
  the shell cap or licensing/sourcing cannot be verified, use the fallback:
  current system stacks.
- **LCP is SSR hero copy text in its final state** (no hero image above the
  fold; the CSS/SVG poster is not an LCP candidate). Preload only the display
  face that paints the LCP text; never hide/clip/translate hero copy from JS.
  Font bytes count toward the critical-shell budget.

### Loading and tier chain

1. SSR document paints full semantic hero (`h1`, roles, CTAs, evidence panel),
   SSR poster, and all page copy — LCP is text in its final state.
2. After hydration, the band's `IntersectionObserver` decides whether the
   experience is near the viewport. Deep links landing below the band do not
   download Three/GSAP/Lenis until it approaches.
3. `resolveSpatialTier()` (single decision) → if `zero-gpu`, ship poster only;
   no Three/GSAP/Lenis JS or CSS is requested.
4. Near viewport + eligible: on `/`, dynamic import motion layer and GPU scene;
   WebGPU → WebGL 2 (with no-bloom retry) → poster fall-through; each tier can
   fail without breaking the page or hiding content. Other routes never import
   the motion layer.

## Proposed design-token additions (`docs/design-tokens.md`)

- Display scale: hero `clamp(3.25rem, 9vw, 8.5rem)`; chapter display
  `clamp(2.5rem, 6vw, 5rem)`, `line-height ≥1.1` for masked blocks,
  `overflow-wrap: anywhere` for headings at narrow widths. Existing
  body/small/eyebrow roles unchanged.
- Scrim/surface rule: all copy and controls sit on opaque token surfaces or a
  defined scrim token over the luminance-clamped scene. Header, dialogs, and
  inputs stay opaque; frosted glass remains overlay-only with opaque fallback.
  Worst-case contrast is verified against the composite (see acceptance).
- Decorative scene colours derive from existing accent/border tokens; no new
  semantic/status colours.
- Motion: keep 150 ms state / 240 ms reveal; narrative durations 480 ms
  (below-fold chapter cue) and 900 ms (canvas fade-in / decorative only).
  `cubic-bezier(0.22, 1, 0.36, 1)`; all scrubbed/transform motion disabled under
  reduced motion and the pause control.
- Font policy wording: a font is preloaded only when it paints the LCP text
  element, and its bytes count against the critical shell.
- Sticky-header rule: header remains non-sticky; any future sticky header
  requires a token amendment updating `scroll-margin-top` to header height plus
  gap.

## Budgets — existing caps retained (no weakening)

| Tier | Cap (unchanged) | Notes |
| --- | --- | --- |
| Critical SSR shell | **≤250 KB compressed** | Includes same-origin font files loaded for initial render; every route |
| Mobile lazy immersive tier | **≤800 KB compressed** | **Home only**: Three.js + TSL addons + GSAP/ScrollTrigger + Lenis + app code |
| Desktop lazy immersive tier | **≤2.5 MB compressed** | **Home only**, 1440×900 |
| Zero-GPU tier | **0 bytes** | No Three.js/TSL, GSAP, Lenis JS or CSS requests |

No cap is raised, and no cap will be chosen after seeing a measurement. If the
production spike cannot meet a cap, work stops and the owner decides between a
lighter effect (fewer passes/instances, no bloom on mobile) or an explicitly
approved, separately justified budget revision with a full payload inventory.

Measurement-harness updates are part of the work:
- count same-origin fonts used on initial render into the critical shell;
- extend `tests/helpers.ts` classification beyond `TorusKnotGeometry`/
  `WebGPURenderer` strings to identify the home-only lazy tier chunks by
  content signatures for Three/TSL, GSAP/ScrollTrigger, and Lenis/its CSS and
  fail loudly if a fetched script cannot be classified; verify no lazy-tier
  JS/CSS request on any other route or in zero-GPU/reduced-motion mode;
- keep lazy-tier measurement in the fresh-browser `spatial-gpu` project, record
  per-route breakdowns (document, CSS, JS, fonts, lazy tier).

Web Vitals under 4× CPU throttling remain required for Phase 3: LCP ≤2.0 s,
INP ≤150 ms, CLS ≤0.05. Because CPU throttling does not model GPU fill cost,
also record rAF frame-interval p95 during scroll (`≤33 ms` on the throttled
mobile trace with adaptive quality active) and document the headless
SwiftShader limitation in `docs/verification.md`.

## Accessibility and interaction invariants

Unchanged: WCAG 2.2 AA, one `h1`, landmarks, skip link, visible focus, 44 px
targets, keyboard paths, `44rem` measure, tabular numerals, reduced motion
honored live, zero fabrication.

New requirements for Phase 3:

- Canvas is `aria-hidden`, `pointer-events: none`, never contains essential
  copy/state; all controls stay clickable and keyboard reachable.
- **No scroll hijacking/pinning**: native flow, anchors, skip link, focus
  scrolling, keyboard scrolling work with or without the motion layer. Lenis
  is progressive and absent under reduced motion/no-JS; excluded from nested
  scroll containers and modal surfaces via `overlayOpen` + `data-lenis-prevent`.
- **Pause control** (2.2.2) for auto-starting motion >5 s, keyboard operable,
  home-only, state announced, resets on navigation.
- **Reduced motion live**: OS toggle tears down to SSR poster with no reload;
  once active, no Three/GSAP/Lenis JS or CSS is requested.
- **No-JS**: all content and the SSR poster are visible and usable (`h1`,
  CTAs, cards, contacts present, no hidden reveal state).
- **Contrast**: header/dialog opaque; text on opaque surfaces or scrim over a
  luminance-clamped scene. Verification decodes captured frames in the browser
  (no new dependency): pass Playwright screenshot buffers to
  `page.evaluate`, `createImageBitmap` → 2D canvas → sample pixels under
  defined text regions across N frames during motion, compute WCAG contrast
  against the text token; worst case must pass in both themes. Plus axe and
  manual review. No full-screen flashes/strobe.
- **Zoom/reflow**: 400% zoom at 1280 px (320 CSS px), 200% text resize, 320 px
  viewport — no clipping, no horizontal scroll, all content in normal flow;
  focus rings and descenders not clipped.
- **Forced colors** and **`prefers-contrast`** are verified as separate checks;
  focus indicators/controls remain visible under forced-colors.
- **Focus not obscured**: header is non-sticky; verify focused targets are
  never covered at any scroll position.
- Pointer parallax disabled on coarse pointers/touch and rAF-coalesced; no
  hover-only information.

## Governance amendments required (proposed, not yet applied)

1. **`AGENTS.md`** — record Phase 3 as approved scope; replace the absolute "no
   GSAP/Lenis enhancement" wording with the isolated-module boundary
   (`spatial/**` only Three; `motion/**` only GSAP/Lenis; `src/lib/*` shared
   client state imports neither); update "one isolated lazy client island" to
   the two-island architecture; budgets unchanged; 4× CPU Web Vitals +
   frame-time evidence required for Phase 3.
2. **`docs/architecture.md`** — add `src/components/motion/**`,
   `src/lib/spatial-eligibility.ts`, `src/lib/experience-state.ts`,
   `src/lib/experience-scene-spec.ts`, the experience-band lifecycle, verified
   `BloomNode`/TSL imports and disposal, WebGL 2 instancing verification, and
   clarify the critical-path isolation clause: route shell/editorial pages may
   reference only thin client mount wrappers that dynamically import the
   islands; shells/prose never statically import Three/GSAP/Lenis. Add
   `docs/superpowers/specs/` and `plans/` to the structure listing.
3. **`docs/design-tokens.md`** — display scale/line-height/reflow rules,
   scrim + contrast method, narrative motion durations, font preload/shell
   wording, pause-control alignment, non-sticky header/scroll-margin rule.
4. **`docs/perf-budgets.md`** — keep the four caps unchanged; add fonts to shell
   accounting, chunk-classifier requirements, frame-interval metric; make 4×
   CPU measurement a required Phase 3 gate.
5. **`docs/features.md`** — move the two overlapping unchecked Phase 2 items
   (GSAP/Lenis enhancement; 4× CPU budget measurement) into a new unchecked
   **Phase 3** section as single items (no duplicates); add the Phase 3
   checklist.
6. **`docs/verification.md`** — record production measurements, manual a11y
   results, pause/live-reduced-motion results, and the SwiftShader limitation;
   update the recorded "theme toggle does not recolor the live canvas"
   trade-off after verification.
7. **Boundary tests (scoped relaxation explicitly approved by the owner):**
   `tests/content-integrity.spec.ts` currently bans `gsap`/`lenis` everywhere;
   this increment deliberately relaxes that rule to allow them **only** under
   `src/components/motion/**`, while closing the subpath loophole
   (`gsap/*`, `lenis/*`), adding reverse-import checks (motion cannot import
   Three; spatial cannot import GSAP/Lenis), updating the exact `"use client"`
   and `dangerouslySetInnerHTML` allowlists, and updating the
   `spatialImporters` rule for the moved eligibility helper. The only relaxation
   is the approved `motion/**` exception; all other changes are stricter.
   `tests/helpers.ts` / `tests/performance.spec.ts` classifier + font
   accounting as above. `tests/spatial-gpu.spec.ts` selector migration, DPR
   range `[1.0, cap]`, bloom-failure no-bloom retry test, disposal checks.
   These test changes get an independent fresh-context review before merge.

## Implementation slices (after approval)

0. Apply governance amendments, write the executable plan, record owner
   decisions.
1. **Design language refresh (additive)** — fonts if approved (pre-subset OFL
   woff2 + licenses, fallback metric check), token updates, SSR poster
   composition, typography, opaque header, card/footer styling. No removal of
   the old spatial island/CSS and no GPU/motion behavior change. Gate: `tsc`,
   lint, build, existing suite, axe both themes, reflow/zoom, font-inclusive
   shell budget.
2. **Spatial scene v2 + atomic island replacement** — first run the forced-
   WebGL 2 instancing spike and record verified symbols; build the experience
   band, sticky canvas, SSR poster outside the island, data-bound semantic
   nodes via `experience-scene-spec.ts`, TSL materials + `BloomNode` post with
   no-bloom retry and full disposal, quality tiers + pure adaptive DPR
   controller, suspension on band exit/hidden/chapter 3, theme subscription,
   scaffold `experience-state.ts`; replace the old `SpatialHero`/CSS and
   migrate GPU tests in this same slice. Gate: GPU project + lazy-tier
   budgets ≤800 KB mobile / ≤2.5 MB desktop; no external assets.
3. **Motion layer (home only)** — `motion/**` GSAP/ScrollTrigger + Lenis with
   exact options, hand-authored CSS rules (no lenis.css import), chapter/
   progress via server `data-experience-chapter` attributes and the state
   store, reveals (no LCP/focusable hiding), modal `overlayOpen` coordination +
   `data-lenis-prevent`, pause control, live reduced motion, no-JS behavior,
   cleanup. Gate: interaction/a11y/perf tests + INP/frame trace.
4. **Route art direction (CSS only)** — `/work` and `/work/[slug]` editorial
   headers, CSS-only reveals/progress accents, reference states; no JS motion
   library on those routes; no prose motion. Gate: full suite + a11y.
5. **Certification** — 4× CPU Web Vitals + frame-interval measurement, budget
   records, docs updates, visual snapshots, independent review of source and
   test-boundary changes; merge only with evidence recorded.

## Acceptance evidence required

- `npx tsc --noEmit`, `npm run lint`, `npm run build`, `npm run test:site`.
- Production measurements: critical shell ≤250 KB incl. fonts on all 31 routes;
  home lazy tier ≤800 KB mobile / ≤2.5 MB desktop; every other route loads 0
  bytes of lazy tier; zero-GPU/reduced-motion requests 0 Three/GSAP/Lenis
  JS/CSS bytes.
- 4× CPU LCP ≤2.0 s (LCP element = SSR hero copy text: the `h1` or the
  `p.hero-lead` paragraph inside `.hero-copy`), INP ≤150 ms, CLS ≤0.05,
  frame-interval p95 ≤33 ms, recorded with versions/tooling; no remote runtime
  requests.
- Accessibility: axe zero violations both themes; keyboard path including
  palette results scroll + background lock; skip link/anchors under Lenis;
  pause control; live reduced-motion teardown; no-JS content + poster; live
  theme recolor (manual + OS scheme); frame-sampled worst-case contrast;
  400% zoom/200% text/320 px reflow; forced-colors and `prefers-contrast`
  separately; focus not obscured; 44 px targets; no flashes.
- Integrity/boundaries: boundary tests pass with the approved `motion/**`
  exception + subpath/reverse-import checks; scene builder test vs
  `src/data/` (counts, fork distinction, D2i not proof); rendered
  `data-scene-*` summary matches builder; clients contain no hard-coded
  counts; zero-fabrication/content tests pass; no placeholder metrics.
- Visual snapshots (desktop/mobile, dark/light) reviewed, stored as gitignored
  artifacts.

## Non-goals

- No content/data/metric/case-study claim changes; no fabricated proof; all
  `Not Yet Measured` / `In Discovery` / simulated-rail boundaries kept.
- No external 3D models, textures, remote fonts, or remote runtime assets.
- No backend, CMS, analytics, form submission, or sandbox.
- No dependency upgrades or additions; only pinned GSAP/Lenis/Three/TSL.
- No scroll pinning, no text splitting, no chromatic aberration, no sticky
  header, no motion-only information, no weakening of any budget.
- No GSAP/Lenis/GPU scene on non-home routes in this increment.

## Risks and trade-offs

- **Mobile GPU cost**: mitigated by SSR text LCP, lazy band-gated loading,
  fewer decorative particles, adaptive DPR, no/short bloom on mobile; 4× CPU +
  frame-interval evidence is the gate; if a cap cannot be met, the effect gets
  lighter before any budget discussion.
- **WebGL 2 instancing/post support**: verified early by the slice-2 spike and
  no-bloom retry; record verified symbols/limitations.
- **Sticky band + overlays**: layout tested at 320 px/zoom/reflow; sticky layer
  has `pointer-events: none`, never changes document height; at narrow widths
  it becomes normal-flow backdrop.
- **Contrast over scene**: opaque surfaces/scrim + luminance clamp +
  in-browser frame-sampled verification.
- **Lenis/modal conflict**: `overlayOpen` + `data-lenis-prevent` + tests; CSS
  rules live in `globals.css` so zero-GPU loads no Lenis asset.
- **Headless GPU variance**: first-run `spatial-gpu` project retained; DPR
  range test + deterministic adaptive controller test; SwiftShader limitation
  documented.
- **Font licensing/weight**: OFL binaries + license files + pre-subset woff2;
  shell cap enforced; system stacks remain the fallback.
- **Scope creep**: five gated slices.

## Open decisions for approval

1. **Scope and budgets** — approve Phase 3 with existing caps unchanged (shell
   ≤250 KB incl. fonts; mobile lazy ≤800 KB; desktop lazy ≤2.5 MB; zero-GPU
   0 bytes). Recommended.
2. **Fonts** — self-host pre-subset Instrument Serif + Space Grotesk (OFL)
   within the shell cap (recommended), or keep system stacks.
3. **Hero composition** — full-viewport opening on `/` with the sticky
   experience band covering hero/case studies/repositories; private + contact
   as quiet editorial (recommended).
4. **Theme** — keep system-preference default with manual persistence; dark is
   the cinematic showcase, light equally verified (recommended). Forcing dark
   requires a separate token-policy amendment.
5. **Approval to implement** — apply governance amendments and execute slices
   1–5 on a feature branch after approval.

---

### Appendix — Adversarial review reconciliation

Cycle 1 (perf-auditor + a11y-reviewer, 49 findings) produced v2: budgets kept
unchanged; all ScrollTrigger pinning removed; shared client state + moved
eligibility helper; unified tier (zero-GPU = 0 Three/GSAP/Lenis bytes); old
island retired atomically; pause control; no-JS visible base; no text
splitting; LCP = SSR hero copy text in its final state; opaque header/dialog;
frame-sampled contrast; zoom/reflow/forced-colors evidence;
Lenis options/prevent/modal handling;
semantic data binding; fork + D2i treatments; post-node disposal; no-bloom
retry; theme signal; boundary-test amendments; features reconciliation.

Cycle 2 (fresh general reviewer, 23 findings) produced v3: motion layer is
home-only with CSS-only art direction elsewhere (no GSAP/Lenis on other
routes); hero copy/h1/CTAs never hidden/clipped/translated and no entrance
animation on them; semantic data binding now has a pure builder + observable
`data-scene-*` test contract; SSR poster is a server element outside the
island; boundary-test change is stated as a deliberate, owner-approved
relaxation plus stricter subpath/reverse-import checks; `overlayOpen` modal
state added; cross-tab storage theme claim removed; Lenis CSS moved into
`globals.css` (no Lenis-named asset in zero-GPU); adaptive DPR controller
gated + GPU test range migrated; no-bloom retry path defined and tested;
forced-WebGL 2 instancing spike added as slice-2 gate; font sourcing and
`adjustFontFallback` limits stated; browser-side frame-sampling method
specified; slice 1 is additive (old island removed only in slice 2 with its
tests); sticky→poster-at-narrow claim corrected to CSS normal-flow backdrop;
instancing spike; client-only `"use client"` lib modules + server data
attributes; GSAP/Lenis/Three classifier signatures; zero-GPU scope wording;
JS-disabled removed from resolver; pause state home-scoped/reset; forced-colors
vs `prefers-contrast` separated; header stays non-sticky.
