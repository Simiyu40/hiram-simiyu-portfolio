# Execution Plan — Home Cinematic Experience

Spec: `docs/superpowers/specs/2026-12-21-home-cinematic-delta.md`
Status: approved and executing.

## Gates after every slice

`npx tsc --noEmit` → `npm run lint` → `npm run build` → full `npm run test:site`.

## Slices

1. **Governance + tests** — amend AGENTS/docs and route/reflow tests for
   `/`-only horizontal scroll; keep all other routes strict.
2. **Horizontal shell** — restructure `src/app/page.tsx` into a horizontal
   chapter track with SSR identity/skills/languages/work/contact/GitHub panels
   and the Enter Portfolio CTA; add CSS for right-to-left movement.
3. **Cinematic islands** — mount the point-cloud portrait on the home hero
   via a sanctioned thin wrapper and add `HomeCinematicMotion` in `motion/**`
   for wheel mapping, chapter progress, reveal/cross-fade and pause.
4. **Certification** — budgets, axe/contrast/reflow, keyboard/scroll, zero-GPU,
   reduced motion, snapshots, docs, commit/push.

## Risks

- Horizontal scroll can break focus/anchor/skip paths → keyboard handlers and
  tests for every chapter; native Arrow/Home/End preserved.
- Home lazy tier 800 KB must still fit the binary + motion island → use the
  40k mobile tier (`portrait-points-40k.bin`) and measure.
- Critical shell 250 KB must fit the small critical portrait poster → measure.
