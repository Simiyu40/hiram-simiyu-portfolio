# Spec Delta: Home Cinematic Experience

Status: approved (owner clarified 2026-12-21: the cinematic identity treatment
belongs on `/`, not only `/welcome`).
Original: `docs/superpowers/specs/2026-12-19-immersive-experience-design.md`;
Phase 5: `docs/superpowers/specs/2026-12-20-cinematic-atrium-design.md`.

## Objective

Make the homepage itself behave like the owner's reference: the visitor enters
a 3D identity moment with a point-cloud portrait of Hiram Simiyu and his name
as graphical text, then scrolls **horizontally, right-to-left**, through
semantic chapters — who he is, skills, work, languages, contact, GitHub — and
finishes with **Enter Portfolio → `/work`**. The existing cinematic `/welcome`
first-visit gate stays; verified facts, tokens, budgets and module boundaries
still govern.

## Current behavior

`/` is a vertical Phase 3 experience band (hero → case studies → repositories)
with a CSS/SVG poster, the lattice GPU island and the GSAP/Lenis motion island.
Phase 5 added a cinematic point-cloud entrance only to `/welcome`.

## New behavior

- `/` becomes a horizontal cinematic track: sections are laid out side by side
  and the document scrolls on the X axis. Wheel/trackpad `deltaY` is progressively
  mapped to horizontal scroll when motion is allowed; keyboard Arrow/Home/End
  and native touch/trackpad horizontal scrolling stay available.
- The hero uses the existing 3D portrait/depth relief plus a quantized point
  cloud: **40k mobile / 140k desktop** (`portrait-points-40k.bin` /
  `portrait-points-140k.bin`) so the home mobile lazy tier stays ≤800 KB;
  `/welcome` keeps its 60k/140k tiers. A graphical SSR name/roles treatment
  remains the LCP text. The identity, skills, languages, work,
  contact and GitHub content stays semantic SSR HTML from `src/data/`.
- Chapter panels translate right-to-left with scroll progress and cross-fade;
  one authored focal entrance (galaxy → gather → portrait burst) on load.
- Final CTA: **Enter Portfolio → `/work`**; contact remains secondary.
- Reduced motion / Save-Data / zero-GPU / no-JS: static horizontal poster
  panels with all copy visible and native horizontal scrolling; no Three/GSAP/
  Lenis downloads on the reduced tier beyond existing home islands.
- `/welcome` stays cinematic and keeps the first-visit redirect.

## Success criteria

1. `/` has one `h1`, semantic chapters, all verified facts and the CTA.
2. Document on `/` scrolls horizontally (scrollWidth > clientWidth) and chapter
   order is visually right-to-left; other routes keep no horizontal overflow.
3. Point-cloud portrait and GSAP/Lenis islands remain confined to `spatial/**`
   and `motion/**`; a sanctioned `home-cinematic-mount.tsx` may import them.
4. Home critical shell ≤250 KB; home lazy tier ≤800 KB mobile / ≤2.5 MB desktop
   including the point binary and motion island; non-experience routes 0 bytes.
5. Reduced motion, zero-GPU, no-JS, keyboard focus, anchors, skip link, modal
   coordination, pause, DPR caps and disposal all pass; axe AA both themes.

## Boundaries (deltas only)

- The "no horizontal scroll" assertion in `tests/routes.spec.ts` and reflow
  checks are amended to exempt `/` only; they remain strict elsewhere.
- True horizontal scroll is an explicit owner override of the "native vertical
  scroll authoritative" default; no other route or behavior changes.
- No new dependencies, no copied reference assets/code, no new claims.

## Out of scope

Horizontal scroll on `/welcome` or work pages; new point binaries; dependency
upgrades; 4× CPU hardware sign-off.

## Plan

`docs/superpowers/plans/2026-12-21-home-cinematic.md`.
