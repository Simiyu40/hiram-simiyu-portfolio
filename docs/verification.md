# Verification

Committed browser verification for the Hiram Simiyu portfolio. Raw captures
and reports stay gitignored under `.artifacts/`; reviewed results are recorded
here and in `docs/features.md`.

## Committed suite

`tests/` uses pinned `@playwright/test@1.66.1` and
`@axe-core/playwright@4.14.1`. `playwright.config.ts` starts
`npm run start -- -p 4173`; `npm run test:site` runs the production build first.

```bash
npm run test:site
```

If the pinned Chromium revision is unavailable locally, point the suite at an
installed Chromium binary:

```bash
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/path/to/chrome npm run test:site
```

The suite derives all 31 routes from `getWorkStaticParams()` plus `/` and
`/work`, so newly verified repositories automatically enter route checks.

### Coverage

- `tests/routes.spec.ts` — status `200`, one `h1`, page title, semantic
  landmarks, skip link, heading order, forbidden placeholder/student-ID/secret
  strings, safe anchors, verified detail facts, no horizontal overflow at
  320/390/768/1440, no console/network failures, no Three.js/TSL/3D or remote
  requests; internal link and hash-anchor resolution; semantic `404`.
- `tests/accessibility.spec.ts` — axe WCAG 2.0/2.1/2.2 AA scans across all 31
  routes in dark and light system themes; open command palette axe scans in
  both themes; 44px × 44px minimum for every rendered interactive control at
  390px across all routes and inside the palette dialog; WCAG contrast ratios
  for documented color-token pairs in both themes.
- `tests/interaction.spec.ts` — system-theme defaults dark/light, explicit
  toggle persistence and accessible labels, skip-link visibility/focus/main
  transfer, keyboard tab order with visible 2px focus outlines, Enter
  activation on the theme toggle, command palette trigger and `Ctrl+K`
  shortcuts, combobox filtering and Arrow/Home/End/Enter navigation, Tab focus
  trap, Escape close and focus return, scroll lock, pointer activation, theme
  command, reduced-motion computed transitions and native scroll, immediate
  theme state changes.
- `tests/spatial.spec.ts` and `tests/spatial-gpu.spec.ts` — tier decision rule
  and forced zero-GPU precedence, GPU fall-through chain, zero-GPU fallback
  with no Three.js imports, lazy island wiring, approved Three.js entry points
  and banned-API absence, forced-WebGL 2 vs WebGPU source split, home stage
  mounting without page errors, and reduced-motion zero-GPU mode with no
  Three.js chunk request or canvas. The GPU project runs first in its own
  browser instance and, in a forced WebGL 2 environment with instrumented
  WebGL draw calls, verifies `data-spatial-tier`/`data-spatial-backend`
  honesty, the 1.5 mobile DPR cap at `deviceScaleFactor: 2`, pause while the
  document is hidden, resume on visibility, disposal on client-side navigation
  (`disposed` state, detached canvas, zero further draws), immediate disposal
  when reduced motion is enabled at runtime, and the mobile (≤800 KB) and
  desktop (≤2.5 MB) lazy 3D tiers with non-zero Three.js transfer whenever a
  canvas rendered.
- `tests/performance.spec.ts` — cold-context critical-shell transfer size
  (document + CSS + JS minus the content-identified Three.js lazy tier, ≤ 250 KB
  gzipped) across all 31 routes, gzip/Brotli encoding assertion, and no
  Three.js/TSL/3D or remote requests (matched against request pathnames, not
  random Next.js RSC prefetch query strings); writes
  `.artifacts/verification/critical-shell.json`. The lazy 3D tier is measured
  in the GPU project so the measurement never runs in a degraded graphics
  process.
- `tests/content-integrity.spec.ts` — snapshot completeness and authenticated
  provenance, modeled counts, ownership, outcome/discovery/private boundaries,
  banned GPU/animation imports and APIs (with `three/webgpu`/`three/tsl`
  confined to `src/components/spatial/`), `use client` isolation, single
  sanctioned theme-init inline script, and no student IDs or secrets in source
  or snapshot.

## Latest reviewed run

2026-12-18 — `npm run test:site` with local Chromium: **65 passed, 0 failed**.
Critical-shell transfer across all 31 routes was **158.7–175.9 KB gzipped**
(`/` 164.2 KB, `/work` 167.0 KB), all served with gzip. The home lazy 3D tier
measured **227.3 KB gzipped**; all other routes loaded 0 bytes of it. The
reduced-motion path requested no Three.js chunk and rendered no canvas. No
route made a Three.js/TSL/3D asset request by pathname or a remote runtime
request.

## Manual and assistive checks

- **Keyboard** — skip link is the first tab stop with a visible 2px focus
  outline; Enter moves focus to `main#main-content`; header, navigation,
  content, and theme toggle follow a logical tab order; Enter toggles the
  theme and updates the accessible name. The command palette trigger is in the
  header tab order, `Ctrl`/`Cmd`+`K` opens it from the page, focus starts in
  the search combobox, Arrow keys and Home/End move the active option, Enter
  runs it, Tab cycles inside the dialog, and Escape returns focus to the
  invoking control.
- **Screen reader** — Orca 50.2 with `speech-dispatcher` under isolated
  Xvfb/D-Bus audited representative templates on 2026-12-18:
  - `/` announces the page title, 12 landmarks, 16 headings, and 43 unvisited
    links; skip link moves to main content; banner and navigation (`Primary`
    list with Work, Contact, GitHub) are named; theme toggle announces
    "Current theme: dark. Switch to light theme." and after Enter "Current
    theme: light. Switch to dark theme."
  - Command palette opens as "Command palette", exposes the search combobox
    label/instructions, announces "38 commands available" and the named
    "Commands" list with 38 items, and Escape returns focus to the previous
    control.
  - `/work` announces 12 landmarks, 38 headings, 105 unvisited links, and
    heading 1 "Work".
  - `/work/afritrade-os` announces 10 landmarks, 4 headings, and 19 unvisited
    links.
  - `/work/blockchain-development-resources` announces 15 landmarks, 14
    headings, 5 tables, and 85 unvisited links.
  - Raw speech output stays in ignored
    `.artifacts/verification/orca-speech.txt` and
    `.artifacts/verification/orca-palette-speech.txt`.
- **Contrast** — computed CSS token pairs pass WCAG AA in both themes; axe
  color-contrast scans pass all 31 routes and the open command palette in both
  themes; rendered dark and light surfaces (including palette screenshots at
  desktop, 390px, and 320px) were visually reviewed.
- **Reduced motion** — `prefers-reduced-motion: reduce` yields near-zero
  transition durations and `scroll-behavior: auto`; theme changes complete
  immediately and native scrolling remains usable.

## Deferred verification

- 4× CPU mobile LCP/INP/CLS measurement of the spatial hero remains pending;
  the committed suite measures compressed transfer sizes only.
- Any additional modal/dialog surface added later needs its own focus-trap,
  Escape-close, and focus-return verification; the command palette is the only
  modal surface currently implemented.

## Documented spatial trade-offs

- Three.js chunks are identified by content because Turbopack hashes chunk
  filenames. The home assertion requires a non-zero Three.js transfer whenever
  a canvas rendered, so a renamed identifier fails loudly instead of passing
  vacuously.
- A lost rendering context is disposed and reported; restoration
  (`webglcontextrestored`) is not attempted, and the next tier or the zero-GPU
  experience takes over.
- Scene colors read the active theme's CSS tokens at scene start; toggling the
  theme while the scene is mounted does not recolor the live canvas.
- The rotating canvas has no in-page pause control. The OS reduced-motion
  preference is honored live (the scene is disposed as soon as it changes),
  which is the documented mechanism for stopping the motion.
