# Execution Plan — Phase 5 "Cinematic Atrium"

Spec: `docs/superpowers/specs/2026-12-20-cinematic-atrium-design.md`
Status: complete (2026-12-21; owner approved full cinematic `/welcome`,
GSAP/Lenis there, station snapping, precomputed binaries, and the 1.2 MB
`/welcome` mobile lazy cap; all slices implemented and certified).

## Gates after every slice

```bash
npx tsc --noEmit
npm run lint
npm run build
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/home/hiram/.cache/ms-playwright/chromium-1228/chrome-linux64/chrome npm run test:site
```

## Slice 0 — Governance and tests baseline

- Amend `AGENTS.md`, `docs/architecture.md`, `docs/perf-budgets.md`,
  `docs/features.md`, `docs/verification.md` for the new motion island on
  `/welcome`, the 1.2 MB lazy cap, station snapping and precomputed art.
- Update `tests/helpers.ts`, `tests/content-integrity.spec.ts`,
  `tests/motion.spec.ts`, `tests/welcome.spec.ts`, new `tests/atrium.spec.ts`:
  allow `motion/**` + `welcome-motion-mount.tsx` imports on `/welcome`, classify
  the new lazy chunks and `portrait-points-*.bin` as lazy art, assert the
  1.2 MB cap, re-measure the 250 KB critical shell, and keep 0 lazy bytes on
  other non-experience routes.
- Acceptance: docs agree with code/budget; source-boundary tests pass; no
  budget weakened. Verify: full gates.

## Slice 1 — `atrium-points`

- Add `scripts/generate-atrium-points.mjs`: deterministic seeded quantization
  of the existing portrait art + `src/data/` categories/languages/repositories
  into 60k/140k `.bin` tiers (budget-capped), with provenance in docs and a source
  comment; no reference assets.
- Add `public/atrium/portrait-points-{60k,140k}.bin` and a generator
  integrity test (header/count/digest, deterministic rerun).
- Acceptance: binaries reproducible, served lazily, total compressed size
  fits the 1.2 MB `/welcome` mobile lazy budget; no critical-shell impact.
  Verify: targeted tests + budget measurement.

## Slice 2 — `atrium-scene`

- Extend `src/components/spatial/**` with point-cloud loading, TSL swirl /
  gather / burst / flash entrance, 3D name/plinth, morph targets, cell wipe,
  pointer pulse/flashlight, DPR caps, pause/offscreen/hidden suspension, full
  disposal, and static reduced-motion/zero-GPU poster parity.
- Acceptance: entrance and morph states exposed via `data-atrium-*`, poster
  visible without JS/GPU, no banned APIs/imports. Verify: `tests/atrium.spec.ts`
  RED→GREEN + GPU project + gates.

## Slice 3 — `atrium-motion`

- Add `src/components/motion/AtriumMotion.tsx` (GSAP/ScrollTrigger + Lenis,
  `autoRaf:false`, `syncTouch:false`, `anchors:false`, `data-lenis-prevent`,
  overlayOpen coordination, station snapping only from explicit affordances or
  settled native scroll, pointer HUD rail (SSR chapter nav is the keyboard
  path), preview cards, reveal flags)
  and the sanctioned `welcome-motion-mount.tsx` thin eligibility gate.
- Extend `/welcome` SSR page with six semantic chapters bound to verified
  data, HUD/timeline markup, and static chapter posters.
- Acceptance: native scroll/focus/anchors/skip link still work; snapping and
  pause are keyboard operable; reduced motion tears down; no GSAP/Lenis on
  other routes. Verify: new + existing tests, gates.

## Slice 4 — `atrium-certify`

- Refresh axe both themes, contrast/reflow/forced-colors, focus-not-obscured,
  snapshots including `/welcome` entrance/chapters, zero-GPU parity, disposal,
  station keyboard path, critical shell and new lazy budget artifacts.
- Reconcile docs and features checklist; final full `npm run test:site`.
- Acceptance: 0 failed tests, budgets green, artifacts reviewed.

## Checkpoints

- After Slice 0: boundary/budget model agreed by tests, docs consistent.
- After Slice 1: binaries deterministic and within cap.
- After Slice 2: entrance/morphs render with DPR/pause/disposal verified.
- After Slice 3: full cinematic flow keyboard/reduced-motion safe.
- After Slice 4: certification green; ready to commit/push.

## Task list

- [x] **P5.0** Governance + test baseline (Slice 0). Verify: gates.
- [x] **P5.1** Deterministic point generator + binaries (Slice 1). Verify:
      generator test, sizes, gates.
- [x] **P5.2** Point-cloud entrance + morph/wipe scene (Slice 2). Verify:
      atrium/GPU tests, gates.
- [x] **P5.3** Motion island + SSR chapters/HUD (Slice 3). Verify:
      interaction/accessibility/motion tests, gates.
- [x] **P5.4** Certification + docs + snapshots (Slice 4). Verify: full suite
      (109 passed, one browser-worker SIGSEGV; the same focus test re-run
      standalone passed) plus targeted reruns; budgets green.

## Risks

| Risk | Mitigation |
| --- | --- |
| Binary + GSAP/Lenis exceed 1.2 MB | Quantize harder / reduce counts / procedural secondary morphs; never weaken other budgets without approval. |
| Station snapping breaks focus/anchors | Keep native scroll authoritative; keyboard tests and `data-lenis-prevent`; snapping only after settle. |
| Contrast fails over difference-blend HUD | Opaque token surface fallback, scrim ≥88%, axe + frame-sampled contrast tests. |
| Home/GPU regressions from new islands | Isolated modules, thin wrappers, boundary tests, fresh GPU project. |

## Out of scope

Other routes, copied reference assets/code, new dependencies, 4× CPU hardware
sign-off, manual Orca pass.
