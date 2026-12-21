# Design — Phase 5 "Cinematic Atrium"

**Status:** IMPLEMENTED and certified (owner decisions 2026-12-21: full
cinematic `/welcome`; GSAP/Lenis allowed there; station snapping; precomputed
point binary; `/welcome` mobile lazy budget raised to **1.2 MB compressed**).
**Plan:** `docs/superpowers/plans/2026-12-20-cinematic-atrium.md`.
**Prior specs:** Phase 4 `2026-12-19-atrium-design.md` (this is a delta in a
new document, not a rewrite of the shipped Phase 4 spec).

## Research evidence (REA)

Observed with REA `capture_browser_scenario` (controlled Chromium replay,
`reduced_motion: "no-preference"`, 1440×900), `inspect_web_page` evidence views
and captured script/CSS bodies. Parent scenario Evidence:
`ev_ecb4406ba1d3b836426c783f8cda81aa86d9dc8b321388b3654cd95d2d7c5cb5`.
Key captured bodies: document `/` (request-1, 60,965 B), CSS
`3znq8kefjk3sm.css` (request-5, 43,270 B), scripts `00neutkwhtbl0.js`
(request-14, Lenis 1.3.26), `36a2ujhw4_ozm.js` (request-18, shader scenes),
`0_o2t6x9wk9fx.js` (dots portrait runtime). Out-of-band public fetches of the
same chunk URLs corroborated the shader code. These are controlled replay
observations; they do not prove all runtime paths or causality. Screenshots
were reviewed for the opening, chapters 1–2, and final contact state.

Findings:

- **Opening:** 8-dot spinner loader, then a device-selected 100k/140k/200k
  point cloud loaded from `portrait-dots-*.bin`; GLSL uniforms `uFade`,
  `uGather`, `uSpin`, `uBurst` animate "galaxy from darkness → gather → spin →
  burst into portrait", with a center flash, perspective grid room and
  extruded 3D letters landing on a circular platform.
- **Scroll:** sticky canvas over a track of `100svh + 120vh × chapters`; Lenis
  1.3.26 smooth scroll with station rounding; scroll progress morphs points
  between subjects via two `DataTexture`s (position/motion) plus per-point
  accent flags; responsive point culling `uKeep`; phone/tall/low/wide tiers.
- **Signature wipe:** cell shader (`uProgress`, `uCell`, diagonal sweep) flips
  the world between obsidian and warm paper; orange is reserved for active
  moving elements (taxis, keys, brush, coin, envelope).
- **HUD/micro:** fixed `mix-blend-mode: difference` HUD, draggable station
  rail with active stops, hover preview cards, `IntersectionObserver`-driven
  `data-in` clip-path/letter-rise reveals, reduced-motion static path.
- **Stack:** Next.js/Turbopack, React Three Fiber, custom GLSL
  `ShaderMaterial`, Lenis; GSAP appears in résumé text but was not confirmed
  as a runtime dependency.

We adapt these techniques with our pinned `three/webgpu` + TSL (no copied
source, model binaries, images, text or signature assets from the reference).

## Capability map (module ids, dependency order)

| id | Responsibility | Depends on |
| --- | --- | --- |
| `atrium-points` | Deterministic generator + quantized point binaries | — |
| `atrium-scene` | Point-cloud entrance, morphs, wipe shader inside `spatial/**` | `atrium-points` |
| `atrium-motion` | GSAP/Lenis station snapping, HUD, reveals inside `motion/**` | `atrium-scene` |
| `atrium-certify` | Tests, budgets, docs, visual snapshots | all |

Build order: `atrium-points` → `atrium-scene` → `atrium-motion` →
`atrium-certify`. Each module ships behind its own verifiable slice.

## Objective

Make `/welcome` a cinematic, interactive 3D identity threshold that greets a
visitor with a particle portrait assembled from their own art, then carries
them through verified identity, skills, language, repository and contact
chapters with scroll-linked 3D morphs and a dark↔paper wipe — without
fabricating facts, breaking accessibility, or exceeding the revised budget.

## Decisions and boundaries

- Only `/welcome` gains the cinematic treatment; `/` keeps the Phase 3
  experience band and `/work`, details, 404 stay CSS-only.
- GSAP (`gsap`, `gsap/ScrollTrigger`) and Lenis (`lenis`) may be imported only
  inside `src/components/motion/**` and mounted on `/welcome` through a thin
  client wrapper. Three/TSL only inside `src/components/spatial/**`. Shared
  `src/lib/**` imports none of them.
- No new dependencies; no pinned-version upgrades. No `Clock`,
  `EffectComposer`, `renderAsync`, legacy `three` entry, `SplitText`, pinning,
  or Lenis CSS import.
- Station snapping is progressive enhancement: native scroll and document
  height stay authoritative; no pinned document, no hijacked focus/scroll.
  `lenis.scrollTo` may run **only** from an explicit user affordance (timeline
  stop, Next/Back control, keyboard station key) or after native scrolling has
  fully settled with no in-flight wheel/touch/key input; it must never override
  an active native scroll. Nested/modal surfaces use `[data-lenis-prevent]`,
  and `overlayOpen` coordination plus skip-link/anchor/focus paths are tested.
- Critical shell stays **≤250 KB** compressed on all routes. `/welcome` is
  already at 234.2 KB after Phase 4, so the cinematic HUD/chapter markup must
  reuse existing SSR content, add no new critical image or font, and be
  re-measured at Slice 0 and Slice 3. If it exceeds 250 KB, decorative HUD
  markup moves behind hydration or is cut; essential SSR copy stays. No budget
  is weakened. `/welcome` mobile lazy tier cap is **1.2 MB compressed**
  (amendment); desktop cap stays **2.5 MB**; non-experience routes still load
  **0 bytes** of the lazy tier.
- The 3D name/plinth uses a canvas texture rasterized at runtime from the
  already self-hosted `InstrumentSerif` font (stacked/billboard planes for the
  extruded look); no new font, model, or `TextGeometry` addon/dependency.
- The HUD (including its rail) is pointer-only and `aria-hidden`; the keyboard
  path is the SSR chapter navigation rendered in `/welcome`. HUD labels sit on
  an opaque token surface or ≥88% scrim with verified AA contrast; forced
  colors fall back to system colors.
- Reduced motion, Save-Data, slow network, blocked/failed GPU and no-JS
  visitors get a static SSR poster of every chapter and no Three/GSAP/Lenis
  download. In-page pause control covers both `/welcome` islands.
- Every fact on screen traces to `src/data/contact.ts`, `src/data/portfolio.ts`
  or the recorded GitHub snapshot. No invented skill levels, metrics, awards,
  testimonials, or outcomes. Accent and paper/ink colors come from design
  tokens, not the reference palette.

## Project structure

```text
scripts/
  generate-atrium-points.mjs      # deterministic quantized point generator
public/atrium/
  portrait-points-60k.bin         # mobile tier (budget-capped)
  portrait-points-140k.bin        # desktop tier
  portrait-points-200k.bin        # large desktop tier
  portrait-poster.webp            # existing SSR poster derivative
src/components/spatial/
  atrium-points-runtime.ts        # loading + DataTexture upload + TSL scene
  atrium-points.tsx               # thin client view over runtime
  WelcomePortrait.tsx             # entrance/tier wrapper (existing, extended)
src/components/motion/
  AtriumMotion.tsx                # GSAP/ScrollTrigger + Lenis station snapping
src/components/
  welcome-motion-mount.tsx        # sanctioned thin gate: eligibility + proximity -> ./motion/AtriumMotion
  welcome-atrium.tsx              # server chapter data attributes + HUD shell
  welcome-atrium-poster.tsx       # SSR static chapter poster
src/app/welcome/page.tsx          # SSR chapters bound to verified data
tests/
  atrium.spec.ts                  # entrance, morphs, snapping, HUD, budgets
docs/superpowers/specs/…           # this spec
docs/superpowers/plans/…           # implementation plan
```

## Code style (representative)

```ts
// shared/lib modules stay framework-free; heavy libraries stay inside islands.
const stations = ["intro", "identity", "skills", "languages", "work", "contact"] as const;
type Station = (typeof stations)[number];

function clampStation(index: number): number {
  return Math.max(0, Math.min(stations.length - 1, Math.round(index)));
}
```

Prefer pure helpers, explicit types, typed dataset attributes for tests, and
the existing `data-*` naming (`data-atrium-ready`, `data-atrium-station`,
`data-atrium-paused`). No `@ts-ignore`/`eslint-disable` as a default fix.

## Testing strategy

- Playwright (`@playwright/test@1.66.1`) + axe (`@axe-core/playwright@4.14.1`),
  `npm run test:site`; unit-ish source checks in `tests/atrium.spec.ts` and
  content-integrity tests; GPU path in the fresh `spatial-gpu` project.
- TDD RED→GREEN per behavioral slice; new tests must fail before implementation.
- Required: SSR facts/no-JS poster, zero-GPU/reduced-motion parity, entrance
  and morph state attributes, station snapping keyboard path (including the
  no-hijack rule), pause control, DPR caps, disposal, contrast both themes,
  reflow 320/400%/200%, forced colors, critical shell re-measured at Slice 0
  and Slice 3, and the new `/welcome` lazy budget.
- `tests/helpers.ts` must classify `public/atrium/portrait-points-*.bin` as
  lazy art (`isAtriumPointAsset`), and `tests/atrium.spec.ts` must assert those
  bytes are counted in the `/welcome` lazy total (≤1.2 MB mobile) without
  entering the critical shell; missing classification is a test failure, not
  an excluded unknown.

## Boundaries

- **Always:** gates after every slice (`npx tsc --noEmit`, `npm run lint`,
  `npm run build`, `npm run test:site`); dispose all GPU/motion resources;
  update docs/tests with behavior; keep content verified.
- **Ask first:** any new dependency, pinned-version change, budget change
  beyond the approved 1.2 MB `/welcome` mobile cap, use of reference assets.
- **Never:** copy reference code/assets/copy, fabricate claims, weaken a gate,
  commit secrets, put essential copy in canvas or client-only code.

## Success criteria

1. `/welcome` opens with a point-cloud entrance (gather/spin/burst/flash),
   3D name/plinth, and a keyboard-operable pause control; SSR identity copy
   and CTA remain visible without JS/GPU.
2. Scroll snaps through 6 semantic chapters; point cloud morphs are bound to
   verified data; cell wipe transitions dark↔paper using theme tokens.
3. GSAP/Lenis load only on `/welcome` via `motion/**`; Three/TSL only via
   `spatial/**`; no other route requests either tier.
4. Precomputed binaries are deterministic, provenance-documented, and loaded
   lazily; mobile `/welcome` lazy tier ≤1.2 MB, desktop ≤2.5 MB, critical shell
   ≤250 KB, non-experience routes 0 lazy bytes.
5. Reduced motion, Save-Data, no-JS, and zero-GPU show static posters with no
   Three/GSAP/Lenis bytes; pause and disposal verified.
6. axe AA both themes, contrast, reflow, forced-colors, focus, keyboard station
   paths, and visual snapshots pass; full `npm run test:site` green.

## Out of scope (deferred)

- Cinematic chapters on `/` or `/work` (would require another spec/budget).
- Copying the reference's models, images, text, or shader source.
- Upgrading React Three Fiber/adding dependencies.
- 4× CPU Web Vitals hardware-GPU sign-off and manual Orca pass (already open).

## Open questions

- The 1.2 MB mobile cap assumes the quantized binaries + GSAP/Lenis + Three
  fit. If measurement exceeds it, reduce point counts/quantization before
  asking for any further budget change.
- Exact per-station morph targets and copy will use `src/data/` facts only; no
  new claims are introduced.
