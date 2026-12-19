# Design — Phase 4 "The Atrium"

**Status:** APPROVED for implementation (2026-12-19; owner answered the
open design questions and directed proceeding; slices 1–4 and the Phase 4
test suite are implemented, final full-suite certification pending).
**Owner:** Hiram Simiyu.
**Plan:** `docs/superpowers/plans/2026-12-19-atrium.md`.
**Supersedes:** nothing. Phase 3 ("The Evidence Lattice") is complete on `main`
at `acbdceb`; its budgets and module boundaries stay in force except where this
spec explicitly amends them.

## Problem and intent

The owner's Phase 4 brief:

1. Keep the current background visuals (`#07090D` dark / `#F4EEE2` warm-paper
   light) but optimize their palette for **maximum contrast** in both themes.
2. Add more 3D: use the supplied profile images to create the 3D visuals.
3. Show the **profile-background image in 3D on every page except the
   homepage**.
4. Use the **profile image as the 3D profile**, visible **first** to welcome
   visitors before the homepage; it introduces who Hiram is, his skills, and
   the languages he is strongest at, in a detailed, professional way.
5. Draw art direction from `andreysol.in`, `fuselabcreative.com`, and
   `artemiilebedev.com`.
6. Keep zero fabrication, semantic SSR content, accessibility (WCAG 2.2 AA),
   zero-GPU fallback, and every existing performance budget.

`img2threejs`'s textured path needs a Tripo MCP generator + bpy runtime that
this environment does not have. The approved approximation is **depth relief**
from the two supplied images (luminance-driven displacement plus layered
parallax); no external model files and no fabricated 3D claims.

## Confirmed owner decisions (2026-12-19)

| Decision | Choice |
| --- | --- |
| Welcome moment | Dedicated `/welcome` route, reached by a pre-paint first-visit redirect (once per session via `sessionStorage`). "Enter portfolio" returns to `/`. |
| 3D on non-home pages | CSS-only layered depth for the profile-background art on `/work`, `/work/[slug]`, and 404. WebGL only on `/welcome` (plus the existing home band). |
| Images to 3D | Depth relief from the images; no external conversion tool, no model files. |
| Budget | Critical shell stays **≤250 KB** gzip on every route; art compressed (WebP/AVIF), poster CSS-first, larger art lazy. |

## Concept — "The Atrium"

An editorial, light-filled threshold before the portfolio. The `/welcome`
route is a full-viewport stage where the square avatar is rendered as a lit
relief plane (the face/illustration standing proud of a dark or paper backdrop
by luminance displacement), framed by token-colored halo arcs and fine ledger
lines echoing the Evidence Lattice. Copy is large editorial serif over a
scrim, with the verified identity facts set as structured evidence rows.
Visitors click **Enter portfolio** to reach `/`. Inside the portfolio, the
wide banner becomes a quiet layered-depth backdrop behind route titles on
`/work`, `/work/[slug]`, and 404 — never behind body prose.

### Art direction rules

- Reuse the design tokens and self-hosted Instrument Serif / Space Grotesk.
- Oversized editorial type, generous space, monospace ledger labels.
- No text in canvas; no SVG-only essential copy; no LCP element hidden,
  clipped, or translated by JS.
- Motion is restrained and respects `prefers-reduced-motion`; the `/welcome`
  portrait pauses when the document is hidden or off-screen, integrates with
  the shared in-page "Pause visual effects" / "Resume visual effects" control
  via `experience-state`, and tears down to the poster live.
- No new dependencies. No Tailwind class proliferation; extend
  `src/app/globals.css` using established token/naming patterns.

## Contrast direction

Keep the existing backgrounds and hue families; raise foreground/surface/
border/accent contrast toward the maximum that preserves the visual identity.
Targets (final values chosen and measured in Slice 1; every pair must remain
≥ its documented WCAG threshold in `docs/design-tokens.md`):

- Primary text ≥ ~18:1 on `--color-bg` in dark; ≥ ~16:1 in light.
- Secondary/muted text ≥ 7:1 (AAA for normal text where achievable).
- Links/accent ≥ 7:1 on page and surface backgrounds.
- Control borders and focus rings ≥ 3:1, aim ≥ 4.5:1.
- Scene palette (lattice core, lines, points, semantic nodes, poster
  gradients) brightened/darkened to stay legible over the live scene.
- Record every computed ratio in `docs/design-tokens.md`; update tests that
  assert documented ratios. Axe AA both themes stays mandatory.

## Routes and behavior

### `/welcome` (new, static)

- One logical `h1`, semantic landmarks, skip link inherited from layout.
- SSR content:
  - Identity: name, roles, education, location from `src/data/contact.ts`.
  - Skills: grounded in verified repository categories and case-study/
    repository evidence from `src/data/portfolio.ts`; no invented skill
    levels or proficiency meters.
  - Languages: aggregate the verified per-repository language bytes from the
    GitHub snapshot, label the snapshot date and that it reflects the 26
    public repositories, and show the top languages with their share (tabular
    numerals). No fabricated "best at" ranking beyond this data.
  - Primary CTA **Enter portfolio** → `/` (44 px target).
- Server-rendered zero-GPU/no-JS poster (`aria-hidden` decorative layers,
  semantic content remains readable).
- The experience is lazy-loaded only when eligible; see "Experience-route
  family".

### First-visit redirect on `/`

- A tiny inline pre-paint script in the root layout `<head>` checks
  `location.pathname === "/"` and `sessionStorage` for `hiram-atrium-seen`; if
  absent it sets the key and calls `location.replace("/welcome")`. Putting it
  in the head guarantees it runs before first paint; the pathname guard means
  only `/` redirects.
- `/welcome` sets the same key in `WelcomePortraitMount` on mount (a client
  effect, so it also runs on client-side arrivals where the head script does
  not re-execute) so direct visits, client-side visits, and the "Enter
  portfolio" link never bounce back.
- No-JS, crawlers, and prerendered HTML never redirect. `/` remains static
  and fully readable; the script does not block first paint of content.
- Reduced-motion visitors still see `/welcome` (its poster/reduced tier), not
  an animated scene.
- The redirect is navigational only and never blocks a keyboard user: the
  skip link and links remain reachable after arrival.

### Experience-route family (budget/boundary amendment)

Phase 3 defined only `/` as an experience route. Phase 4 adds `/welcome`:

- `/` and `/welcome` may load the lazy spatial island (Three/TSL) after the
  critical shell and when eligible.
- `/welcome` does **not** load the GSAP/Lenis motion island (`motion/**`
  remains home-only).
- All other routes (`/work`, `/work/[slug]`, 404) still load **0 bytes** of
  the lazy tier and use CSS-only art direction, including the new non-home
  background.
- `src/components/spatial/**` remains the only module that may import
  `three/webgpu`, `three/tsl`, or approved TSL addons; shared `src/lib/**`
  imports none of these.
- Critical-shell budget stays ≤250 KB gzip on every route including
  `/welcome`; the `/welcome` lazy tier must fit the mobile ≤800 KB budget.

## `/welcome` WebGL portrait (Slice 3)

- Location: `src/components/spatial/**` (e.g. `WelcomePortrait.tsx` +
  depth-relief scene module) behind a thin client mount wrapper, dynamically
  imported only after the shell hydrates, only on `/welcome`, and only when
  the unified eligibility check passes (not reduced motion, not Save-Data,
  not slow network, GPU tier available).
- Geometry: segmented plane (`PlaneGeometry` with a bounded segment count)
  whose vertices are displaced once along Z from a decoded luminance grid of
  the full compressed avatar art (loaded only by this lazy island), shaded
  with TSL normal-based lighting; theme-token halo rings and particles. No
  `Clock`, `EffectComposer`, `renderAsync`, or legacy `three` entry. Use
  `WebGPURenderer` with the established WebGPU → forced-WebGL 2 → zero-GPU
  chain, direct `renderer.render` without bloom, and the shared pause state
  (`experience-state`) for the WCAG 2.2.2 Pause/Resume control.
- Lifecycle: DPR caps ≤1.5 mobile / ≤2.0 desktop (recomputed on resize),
  pause when hidden/off-screen, dispose all geometry/materials/textures/
  observers/frames/renderer on unmount, live reduced-motion teardown to the
  poster; image decode failures fall back to the poster without marking a GPU
  renderer failure for the session.
- Semantic contract: `data-scene-ready` and summary attributes for tests; the
  SSR identity copy outside the canvas is the authoritative content.
- Undo/fallback: if the relief reads flat in the prototype check, fall back to
  layered billboards (still inside `spatial/**`).

## Non-home CSS 3D profile background (Slice 4)

- A server-rendered decorative component (`aria-hidden="true"`) built from
  the wide banner art as 2–3 depth layers in CSS perspective, positioned
  behind route headers/heroes and clipped so it never creates horizontal
  scroll.
- Layers, gradients, transforms, and scrim are CSS; the only client code is a
  tiny idle deferrer in `RouteBackdrop` that flips `data-art-loaded="true"`
  after the critical shell is idle so the banner WebP is never referenced by
  critical HTML/CSS. No Three/GSAP/Lenis and no layout/rendering library.
- Scrim/overlay keeps every text region ≥ AA contrast in both themes against
  the composite.
- Layers are intentionally static in normal and reduced motion (no ambient
  loop, no scroll-linked transforms).
- Applied to `/work`, `/work/[slug]`, and `not-found`; **not** on `/` (home
  keeps its current band) and not behind long-form prose surfaces.
- The deferred banner art is budgeted separately (≤170 KB) and asserted in
  `tests/welcome.spec.ts`; the critical CSS contains no banner URL.

## Assets

- Source images: `Profile.jpeg` (square avatar) and
  `profile-Backround.jpeg` (wide banner), supplied by the owner.
- Committed derivatives live under `public/atrium/` (compressed WebP, sized
  for their rendered boxes); raw originals are not served or committed:
  - `portrait-poster.webp` (420×420, ~21.6 KB) — the small critical poster
    referenced by the CSS; counted inside the ≤250 KB critical shell.
  - `portrait.webp` (1200×1200, ~134.1 KB) — loaded only by the lazy portrait
    island and counted inside the `/welcome` lazy-tier budget.
  - `banner-960.webp` (~62.7 KB) / `banner-1920.webp` (~158.7 KB) — deferred
    until idle by `RouteBackdrop`, budgeted separately (≤170 KB).
- The performance suite counts initial image/other bytes in the critical shell
  (excluding only the island-loaded full portrait and deferred banner art).

## Accessibility and content integrity

- All copy SSR semantic HTML; one `h1` per route; heading order logical.
- 44 px controls; 2 px focus ring; focus never obscured.
- `prefers-reduced-motion` disables all non-essential motion, including the
  CSS background and the WebGL portrait, with live teardown.
- No fabricated metrics, skill ratings, language percentages (tokened ratios
  must come from the snapshot), testimonials, or outcomes. Every welcome
  claim traces to `src/data/contact.ts`, `src/data/portfolio.ts`, or
  `src/data/github-snapshot.json`.
- Theme works in both light and dark; axe zero violations both themes.

## Verification

- Gates after every slice: `npx tsc --noEmit`, `npm run lint`,
  `npm run build`, `npm run test:site`.
- New Playwright specs: `/welcome` SSR content + no-JS poster + Enter CTA;
  first-visit redirect once per session and not without JS; theme + contrast +
  320 px/400%/200% reflow; palette/nav entries; `/welcome` lazy tier budgets
  and zero-GPU fallback; non-home background contrast and reduced-motion
  static behavior; GPU portrait lifecycle/DPR/disposal.
- Visual snapshots (light/dark) reviewed before merge; certify both themes.
- Docs reconciled: `AGENTS.md`, `docs/architecture.md`,
  `docs/design-tokens.md`, `docs/perf-budgets.md`, `docs/features.md`,
  `docs/verification.md`.

## Non-goals

- Three.js on every route; changing the home band's visuals beyond palette
  tuning; photoreal likeness claims; external 3D model generation; reopening
  the 4× CPU Web Vitals sign-off (still needs a dedicated uncontended
  hardware-GPU host).
