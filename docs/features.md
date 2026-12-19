# Features and Delivery Checklist

Check a box only when its acceptance evidence exists. Phase 1 is complete.
The approved Phase 2 project-pages and design-system increment is implemented;
remaining Phase 2+ items stay unchecked until their evidence exists.

## Phase 1 — Governance, pinned stack, and verified data

- [x] **Canonical identity and contact module** — `src/data/contact.ts` holds
  Hiram Simiyu's roles, BSc Computer Science (University of Eldoret) graduate
  status, Eldoret City, Kenya location, email `hiramsimm40@gmail.com`,
  phone/WhatsApp `+254 728 323 196`, GitHub `@Simiyu40`, and X `@Hiramsimm`.
  Primary CTA decision recorded: **"View selected work" → `/work`** with
  evidence-first rationale.
- [x] **Exact pinned foundation** — `package.json`, `package-lock.json`,
  `.npmrc`, `.nvmrc`, and `engines` pin Next.js `16.5.3`, React/React DOM
  `19.3.1`, TypeScript `6.0.3`, Tailwind CSS `4.3.5`, Three.js `0.187.0`,
  `@types/three@0.187.0`, GSAP `3.15.1`, Lenis `1.3.31`, Playwright
  `1.66.1`, and supporting packages without ranges. Evidence: `npm ls
  --depth=0` clean; `package-lock.json` present.
- [x] **Strict project configuration** — `tsconfig.json` strict with
  `noUncheckedIndexedAccess`, `@/*` alias, Next plugin; Next config,
  Tailwind 4 PostCSS config, and flat ESLint config present. ESLint pinned to
  compatible 9.39.5 line for `eslint-config-next@16.5.3` plugins. A truncated
  `@next/swc-linux-x64-gnu` binary from the earlier interrupted install was
  reinstalled cleanly (`99 MB` valid ELF) so the production build could pass.
- [x] **Agent governance and subagents** — `AGENTS.md` documents canonical
  sources, scope discipline, pinned stack, rendering boundaries, zero
  fabrication, accessibility, performance budgets, and data workflows.
  `opencode.jsonc` references governance docs and pinned local Playwright MCP.
  `.opencode/agents/perf-auditor.md` and `.opencode/agents/a11y-reviewer.md`
  are read-only review agents with explicit safety limits.
- [x] **Architecture documentation with verified Three.js r187 API** —
  `docs/architecture.md` records package export map, verified installed
  symbols `WebGPURenderer`, `RenderPipeline`, node materials, TSL imports,
  `WebGPURendererParameters.forceWebGL`, lifecycle methods, deprecated aliases,
  banned APIs (`EffectComposer`, `Clock`, `renderAsync`, legacy `three` entry,
  deprecated post-processing), rendering boundaries, and module structure.
- [x] **Design tokens** — `docs/design-tokens.md` defines obsidian/off-white
  dark theme and warm-paper light theme with contrast-checked token pairs,
  typography stacks/roles, `44rem` reading measure, spacing, `44px` touch
  targets, focus rings, motion/reduced-motion rules, and translucent overlay
  constraints.
- [x] **Performance budgets** — `docs/perf-budgets.md` records critical shell
  ≤250 KB compressed, mobile lazy-3D ≤800 KB, desktop lazy-3D ≤2.5 MB,
  Zero-GPU fallback with zero Three.js download, 4× CPU targets (LCP ≤2.0s,
  INP ≤150ms, CLS ≤0.05), DPR caps, pause/disposal rules, fallback decision
  tree, and measurement protocol.
- [x] **GitHub evidence ingestion** — `scripts/sync-portfolio-data.mjs` with
  `npm run audit:github` writes `src/data/github-snapshot.json` (generated
  `2026-12-18T11:08:11.467Z` after authenticated refresh): 26 public
  repositories, language breakdowns 26/26 verified, all 26 public repository
  READMEs verified (the earlier top-12 cap was removed), and an explicit
  category map. Categories: Blockchain & Smart Contracts 12, Systems &
  Infrastructure 6, Web Design & Full-Stack 8. Provenance, completeness,
  per-item error states, and rate limit captured (`source.authenticated: true`;
  5,000 limit, 4,962 remaining, reset `2026-12-18T12:03:58.000Z`). Optional
  token is loaded from the environment or local gitignored `.env` via
  `GITHUB_TOKEN` or alias `GITHUB_ACCESS_TOKEN`; verified absent from the
  snapshot. README student registration IDs redacted
  (`[student registration ID redacted]`) before publishing.
- [x] **Typed portfolio data layer** — `src/data/portfolio.ts` validates and
  normalizes the snapshot at runtime, exposes repositories by category and
  explicit `original` vs `fork-reference` ownership, curates conservative
  flagship/review candidates (including excluded forks), models private
  MEV/Quantbot engagements with disclosure boundaries, and records flagship
  case studies: AfriTrade OS (`Live Prototype`, simulated external rails),
  Kipriria Mountain Breeze Hotel (`Production Client`), and D2i School
  Management System (`In Discovery`, unreachable). All outcomes are
  `Not Yet Measured`; measured outcome is `null`.
- [x] **Live-site evidence audit** — `scripts/audit-live-sites.mjs` with
  `npm run audit:sites` captures raw HTTP and rendered Chromium DOM/artifacts
  under gitignored `.artifacts/live-audit/`; `docs/site-audit.md` records
  reviewed findings. Verified on 2026-12-18: AfriTrade raw SSR 2,909 bytes
  title shell vs 10,275-char hydrated prototype with explicit simulated-rail
  disclosures; Kipriria raw 349,211 bytes and rendered persistent `0+`, `0★`,
  `0m` placeholders, conflicting phone vs WhatsApp numbers, mixed `KES`/`Ksh`
  labels, and pending TikTok link; D2i unreachable (fetch failure and 30s
  navigation timeout) with no feature claims.
- [x] **Zero-fabrication source review** — public artifacts contain no
  placeholder statistics, invented metrics/features, testimonial outcomes, or
  student registration IDs; private work discloses only approved existence and
  withholding. Canonical identity/contact values live only in
  `src/data/contact.ts`.
- [x] **Phase 1 semantic SSR baseline (extended by Phase 2)** — the Phase 1
  shell was limited to `src/app/layout.tsx`, `src/app/page.tsx`, and
  `src/app/globals.css`, with no page layout, component system, Three.js, TSL,
  GSAP, Lenis, client-only component, or 3D asset. Production prerender then
  contained semantic `<main>` with `<h1>Hiram Simiyu</h1>` and identity roles.
  The approved Phase 2 increment subsequently added the project pages and
  component system documented below.
- [x] **Required checks pass** — on 2026-12-18:
  - `npx tsc --noEmit` exit 0
  - `npm run lint` exit 0
  - `npm run build` exit 0 (Next.js `16.5.3` Turbopack; `/` and `/_not-found`
    static prerendered)
  - `npm run audit:sites` exit 0, raw captures for 3 targets and rendered
    captures for 2 live targets, D2i recorded unreachable
  - Three r187 runtime export verification via Node ESM against installed
    `three@0.187.0` (`three/webgpu` 637 exports, `three/tsl` 819 exports)

## Phase 2+ — Approved project pages and remaining items

- [x] **Project pages from verified data** — `/`, `/work`, and 29 statically
  generated `/work/[slug]` routes (3 case-study records + 26 public
  repositories) render semantic SSR HTML from `src/data/`. Repository pages
  label original vs fork-reference ownership, curation notes, summary source,
  GitHub description/timestamps, verified language byte shares, and recorded
  README content. README rendering strips raw HTML, badges, and images,
  permits only http(s)/mailto links, and never injects README HTML. Production
  build on 2026-12-18 prerendered `/`, `/_not-found`, `/icon.svg`, `/work`,
  and 29 `/work/[slug]` routes; `npx tsc --noEmit`, `npm run lint`, and
  `npm run build` exit 0.
- [x] **Design-token component system and accessible theme** —
  `src/app/globals.css` implements the documented obsidian/warm-paper tokens;
  system preference is the default, and `ThemeToggle` persists
  `data-theme`/localStorage with an accessible current-state label. Pages have
  one `h1`, semantic landmarks, skip link, visible focus, logical heading
  order, 44px controls (including category badge links and inline README
  links), `44rem` measure, tabular numerals, and reduced-motion CSS.
- [x] **Committed Playwright + axe suites and manual accessibility review** —
  `playwright.config.ts`, `tests/` (5 spec files, 52 tests), and
  `docs/verification.md` are tracked. `npm run test:site` passed on 2026-12-18
  with all 31 routes covered: semantic SSR/content checks, link/anchor and 404
  checks, 44px interactive controls, dark/light theme persistence and keyboard
  operation, reduced-motion behavior, WCAG AA axe scans in dark and light
  themes, token contrast checks, critical-shell gzip budget (156.5–173.6 KB),
  and source/content integrity. Manual keyboard, Orca 50.2 screen-reader
  (representative templates and the command palette), contrast, and
  reduced-motion checks were recorded in `docs/verification.md`. Raw captures
  remain gitignored.
- [x] **Accessible command palette** — the header trigger and `Ctrl`/`Cmd`+`K`
  open a native modal `<dialog>` with 38 commands derived from verified pages,
  case studies, repositories, contact channels, and the theme action.
  Combobox filtering, Arrow/Home/End/Enter keyboard operation, Tab focus trap,
  Escape/close/backdrop close, focus return to the invoking control, body
  scroll lock, no-results state, dark/light axe scans, 44px controls, and Orca
  speech output are verified in `tests/interaction.spec.ts`,
  `tests/accessibility.spec.ts`, and `docs/verification.md`. No other modal
  dialog surfaces exist yet.
- [x] **Isolated lazy spatial hero using `three/webgpu` + `three/tsl` and
  `RenderPipeline`, with WebGPU → WebGL 2 (`forceWebGL: true`) → Zero-GPU
  fallback and full resource disposal** — Phase 2 shipped the initial
  torus-knot island; Phase 3 slice 2 (`b71afd0`) atomically replaced it with
  the home experience band and data-bound "Evidence Lattice" scene
  (`src/components/spatial/**` remains the only Three.js/TSL importer). The
  tier chain (`webgpu → webgl2 → zero-gpu`) is unit-tested; the GPU project
  (`tests/spatial-gpu.spec.ts`) verifies forced WebGL 2 rendering,
  `data-scene-*` semantic summary matching `buildExperienceSceneSpec()`,
  DPR `[1.0, cap]`, pause on hidden/user-pause/offscreen, disposal on
  navigation, live reduced-motion teardown, desktop no-bloom retry, and the
  mobile ≤800 KB / desktop ≤2.5 MB lazy budgets; non-home routes load 0 bytes
  of the lazy tier.

## Phase 3 — Immersive experience ("The Evidence Lattice")

Approved per `docs/superpowers/specs/2026-12-19-immersive-experience-design.md`;
executed in gated slices on `phase3-immersive-experience`.

- [x] **Design language refresh and self-hosted fonts (slice 1)** — OFL
  Instrument Serif 400 and Space Grotesk variable woff2 files plus licenses in
  `src/app/fonts/`, loaded via `next/font/local` with `display: "swap"` and
  metric-compatible `adjustFontFallback`; display scale, scrim tokens, opaque
  header, editorial surfaces, hand-authored Lenis CSS (no `lenis.css` import),
  and reveal base rules. Commit `a761ce8`.
- [x] **Experience band, semantic scene v2, and isolated runtime (slice 2)** —
  `ExperienceBand` server wrapper with chapter data attributes, server-rendered
  `ExperiencePoster`, lazy spatial island and pure scene spec builder
  (`src/lib/experience-scene-spec.ts`), state store, adaptive DPR controller,
  moved client-only tier resolver, theme recolor subscription, borderless
  luminance clamp, `BloomNode` with explicit disposal/no-bloom retry, and
  migrated GPU/source tests. Commit `b71afd0`.
- [x] **Home-only motion layer (slice 3)** — `src/components/motion/**` is the
  only GSAP 3.15.1 (`ScrollTrigger`) + Lenis 1.3.31 importer, dynamically loaded
  only on `/` after the unified tier check and band proximity, with
  `autoRaf: false`, `syncTouch: false`, `anchors: false`, `[data-lenis-prevent]`,
  `gsap.ticker` driving `lenis.raf`, `lagSmoothing(0)`, no pinning, and no text
  splitting. Reveals apply only to below-fold non-interactive blocks (hero
  `h1`/copy/CTAs untouched); chapter/progress bridge server chapter attributes
  to the shared store; pointer parallax is rAF-coalesced and disabled for coarse
  pointers. Modal coordination increments/decrements `overlayOpen`
  (`.palette-results`, Markdown tables/pre use `data-lenis-prevent`); live
  reduced-motion tears down GSAP/Lenis; pause control in the header
  (`Pause visual effects` / `Resume visual effects`, 44 px, announced,
  home-only, resets on navigation) suspends scene rAF and restores native
  scrolling. `tests/motion.spec.ts` (7 tests) verifies lazy home-only loading,
  zero GSAP/Lenis bytes on other routes and reduced motion, pause/resume and
  cleanup, palette scroll lock/results scrolling, skip/anchors/keyboard scroll,
  and no-JS visibility; full `npm run test:site` passes 75 tests, including the
  GPU project and axe in both themes. Critical shell ≤222 KB gzipped across all
  31 routes (250 KB budget) and home lazy tier ~284 KB transfer (mobile 800 KB
  / desktop 2.5 MB budgets).
- [x] **Route art direction for `/work` and `/work/[slug]` (CSS only, slice 4)** —
  `/work` editorial header with CSS gradient/grid, verified evidence ledger
  (snapshot date, case-study/repository/original/fork counts from
  `src/data/`), jump navigation, and CSS-only hover/focus accent transitions
  on route cards; `/work/[slug]` cinematic SSR title slab with proof/ownership
  accent tokens (`data-proof-tier="recorded|discovery"`,
  `data-ownership="original|fork-reference"` using existing accent/border
  tokens only), CSS-only progress bar animation (disabled under reduced
  motion) and section-title markers. No JS motion libraries load on these
  routes; prose/README measure remains `44rem`. Full `npm run test:site`
  passes 75 tests; screenshots captured under gitignored
  `.artifacts/verification/screenshots/`.
- [x] **Certification suite, accessibility/reflow/contrast evidence, visual
  snapshots, docs reconciliation, and fresh-context review (slice 5)** —
  `tests/experience.spec.ts` (14 tests) verifies live theme recolor (manual +
  OS scheme both directions, isolated canvas pixels + tokens + scene stays
  ready), chapter-3 poster-only suspension/resume,
  theme subscription source, scene summary binding, keyboard pause control with
  live-region announcements + live reduced-motion teardown, palette + Lenis
  coordination, no-JS visibility, 320 px / 400% zoom-equivalent and 200% text
  reflow (no horizontal scroll/out-of-viewport/clipping ancestors), separate
  forced-colors and `prefers-contrast: more` checks, focus not obscured across
  all focusable controls on three routes with non-sticky header, frame-sampled
  worst-case text contrast over the live scene (lowest 9.18:1 dark / 5.43:1
  light across 4 frames × regions), 9 visual snapshots under gitignored
  `.artifacts/verification/screenshots/`, and the 4× CPU trace artifact.
  `tests/motion.spec.ts` (7 tests), updated GPU/source suites (bloom
  construction retry, chapter-3 poster-only, repeated mount/unmount,
  content/manifest-inclusive per-library lazy budgets, adaptive DPR
  idle-gap reset),
  and the full `npm run test:site` suite pass (90 tests including axe both
  themes and GPU project); fresh-context a11y/perf/general review completed
  and findings addressed before merge (see `docs/verification.md`).
- [ ] **4× CPU mobile Web Vitals + rAF frame-interval p95 sign-off on a
  dedicated uncontended hardware-GPU host** — the committed trace in
  `tests/experience.spec.ts` writes
  `.artifacts/verification/web-vitals.json` and strictly enforces LCP ≤2.0 s,
  INP ≤150 ms, CLS ≤0.05, and frame p95 ≤33 ms only when its renderer is
  hardware-accelerated (not SwiftShader) and blank-page control baselines are
  healthy (rAF p50 ≤18.5 ms, p95 ≤21 ms, control click median ≤56 ms,
  1-minute host load ≤0.75 per CPU). The cleanest earlier hardware run
  observed LCP 660 ms (SSR `.hero-lead` text inside `.hero-copy`, not `h1`),
  CLS 0.0044, INP 320 ms, and frame p95 50 ms; INP and frame p95 therefore
  remain missed/unverified, and the latest final-run artifact is
  contention-limited (blank control click 120 ms, load 2.62/CPU, LCP 3216 ms,
  CLS 0.0033, INP 544 ms, frame p95 116.6 ms). Budgets remain unchanged; a
  dedicated uncontended hardware-GPU host run and any needed performance
  tuning are required before checking this box. The trace's mobile LCP element
  is SSR `.hero-lead` text inside `.hero-copy`; the spec wording has been
  reconciled with the measured behavior (LCP is SSR hero copy text in its
  final state) in
  `docs/superpowers/specs/2026-12-19-immersive-experience-design.md`.
- [ ] Manual Orca screen-reader pass of the Phase 3 pause/resume announcement
  and manual visual review of live forced-colors / `prefers-contrast` states
  (automated keyboard/ARIA/axe/forced-colors/contrast-preference tests pass).
- [ ] D2i proof assets, permission details, and deployment evidence; only then
  promote from `In Discovery` and publish a case study.
- [ ] Owner confirmation of any Kipriria contact/currency corrections or
  testimonial permissions before quoting or linking third-party content.
- [ ] Optional contact workflow (if approved) with privacy review; no secrets
  or private records in client code.
