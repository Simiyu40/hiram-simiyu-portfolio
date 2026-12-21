# Architecture

Canonical architecture, pinned stack, verified Three.js API surface, rendering
boundaries, and data workflow for the Hiram Simiyu portfolio. Code and docs
must agree; if they conflict, stop and reconcile before adding behavior.

## Current implementation scope

Phase 1 governance, pinned foundation, verified data ingestion, the minimal
SSR shell, semantic SSR editorial pages, the accessible command palette, the
design-token component system, the approved isolated lazy spatial hero, the
approved Phase 3 immersive experience ("The Evidence Lattice"), and the
approved Phase 4 "The Atrium" increment (welcome route, depth-relief portrait
island, CSS-only non-home backdrop, contrast pass) are implemented:

- `src/app/layout.tsx` — root metadata, self-hosted OFL fonts (`next/font/local`),
  skip link, header/footer, pre-paint stored-theme initialization, and the
  pre-paint first-visit welcome script (only `/` redirects once per session;
  `/welcome` marks the session; no-JS clients never redirect).
- `src/app/page.tsx` — Phase 6 horizontal cinematic home: a true
  right-to-left chapter track (identity/who/skills/languages/work/contact
  panels) with the point-cloud portrait hero, semantic verified facts,
  chapter data attributes, the Phase 3 experience band (hero → selected
  case studies), the sanctioned `home-cinematic-mount.tsx` and
  `welcome-portrait-mount.tsx` thin gates, then private-deployment
  disclosure and contact channels outside the track.
- `src/app/welcome/page.tsx` — Phase 4 `/welcome` identity gate: SSR semantic
  intro (roles, education, location, verified snapshot counts, category
  skills, aggregate verified language evidence, selected case studies),
  CSS-only SSR portrait poster, thin client mount gate for the depth-relief
  portrait island, "Enter portfolio" CTA to `/`, and navigation/palette entry.
- `src/app/work/page.tsx`, `src/app/work/[slug]/page.tsx`,
  `src/app/not-found.tsx` — `/work` index, 29 statically generated detail
  routes, and 404 with CSS-only art direction plus the Phase 4 layered
  `RouteBackdrop` (decorative, `aria-hidden`, zero lazy-tier bytes; CSS layers
  render immediately, the compressed banner art loads via an idle deferrer
  after the critical shell, and the backdrop is static in normal/reduced
  motion).
- `src/components/command-palette.tsx` and `src/components/site-header.tsx` —
  header trigger and `Ctrl`/`Cmd`+`K` dialog with searchable commands derived
  from verified pages (including `/welcome`), case studies, repositories,
  contact channels, and the theme action; focus trapping, Escape close, focus
  return, scroll lock, and `overlayOpen` coordination with Lenis; the dialog
  shell paints immediately and populates the command list/overlay stop on the
  next animation frame so opening does not block the interaction frame. Header
  hosts the experience pause control (`motion-pause-control.tsx`), shown when
  motion is active on `/` or `/welcome`.
- `src/components/experience-band.tsx`, `src/components/experience-poster.tsx`,
  `src/components/atrium-poster.tsx` — server-rendered experience band
  structure, chapter data attributes, the zero-GPU/no-JS home poster, and the
  zero-GPU/no-JS `/welcome` portrait poster (outside any client island).
- `src/components/route-backdrop.tsx` — layered non-home backdrop: CSS
  perspective/gradient layers and scrim (static in normal and reduced motion)
  with a small client idle deferrer that applies the compressed banner art
  after the critical shell; no Three/GSAP/Lenis.
- `scripts/generate-atrium-points.mjs` — deterministic ImageMagick/Node
  generator for quantized point binaries (`public/atrium/portrait-points-*.bin`)
  sourced from our portrait derivative and the verified GitHub snapshot; no
  reference assets or new npm dependencies.
- `src/components/spatial/atrium-points-runtime.ts` — pure loader/decoder for
  the point binaries; `portrait-scene-runtime.ts` renders the point cloud and
  morphs it from the shared `atriumStation` state.
- `src/components/motion/AtriumMotion.tsx` — the only GSAP/ScrollTrigger +
  Lenis module on `/welcome`: station snapping, HUD, and below-fold reveals;
  native scroll remains authoritative.
- `src/components/welcome-motion-mount.tsx` — sanctioned thin wrapper that
  dynamically imports `./motion/AtriumMotion` only on `/welcome`.
- `src/components/spatial/**` — the only Three.js/TSL island: tier hooks, lazy
  scene imports, WebGPU and forced-WebGL 2 scenes over the shared Evidence
  Lattice runtime, data-bound semantic lattice from `experience-scene-spec.ts`,
  optional `BloomNode` post with no-bloom retry, the `/welcome` depth-relief
  portrait runtime (`portrait-scene-runtime.ts`: luminance-displaced plane,
  TSL normal-shaped lighting, halo rings, particles, adaptive DPR, pause and
  full disposal), adaptive DPR, zero-GPU poster fallback, and full disposal.
- `src/components/motion/**` — the only GSAP/Lenis island (home only): chapter/
  progress/reveal choreography without pinning, progressive Lenis integration
  with `[data-lenis-prevent]`, overlay pause, live reduced-motion teardown, and
  cleanup. `/welcome` never loads it; the shared `motion-pause-control.tsx`
  controls both the home motion/GPU experience and the `/welcome` portrait via
  `experience-state` (`motionEnabled`/`userPaused`).
- `src/app/not-found.tsx`, `src/app/icon.svg`, `src/app/globals.css` — 404,
  icon, OFL font declarations, theme/palette/experience/welcome/backdrop/layout
  rules, and hand-authored Lenis class rules.
- `src/lib/spatial-eligibility.ts`, `src/lib/experience-state.ts`,
  `src/lib/experience-scene-spec.ts`, `src/lib/adaptive-pixel-ratio.ts` —
  client-only tier resolver, framework-free client state store, pure scene spec
  builder, and pure adaptive DPR controller (none import Three/GSAP/Lenis).
- `public/atrium/` — owner-supplied profile art derivatives (`portrait.webp`
  1200×1200, `banner-960.webp`, `banner-1920.webp`); raw originals are not
  served or committed.
- `src/data/portfolio.ts` — adds `languageEvidence`,
  `languageEvidenceByCategory`, and `languageEvidenceSummary`, derived only
  from verified per-repository language bytes in the recorded snapshot.

Phase 6 ("Home Cinematic Experience") is approved per
`docs/superpowers/specs/2026-12-21-home-cinematic-delta.md`: `/` is a
horizontal cinematic track using the 40k/140k point tiers and a home motion
island; `/welcome` remains the cinematic first-visit gate.
Phase 5 ("Cinematic Atrium") is approved per
`docs/superpowers/specs/2026-12-20-cinematic-atrium-design.md`: `/welcome`
adds a quantized point-cloud island in `spatial/**`, a GSAP/Lenis motion island
in `motion/**` with station snapping, six semantic chapter sections, and a
deterministic point-binary generator. No sandbox, backend, CMS, or unapproved
Phase 3+/4+/5+ item exists yet.

## Pinned stack

Exact versions are pinned in `package.json` and `package-lock.json`; install
with `npm ci`. Do not use caret/tilde ranges for direct dependencies and do not
upgrade Next.js, React, TypeScript, Tailwind, Three.js, or Playwright without
explicit approval and a full verification run.

| Package | Exact version | Role |
| --- | --- | --- |
| `next` | `16.5.3` | App Router framework |
| `react` / `react-dom` | `19.3.1` | UI runtime |
| `typescript` | `6.0.3` | Strict type checking |
| `tailwindcss` / `@tailwindcss/postcss` | `4.3.5` | Styling |
| `postcss` | `8.5.35` | CSS pipeline |
| `three` / `@types/three` | `0.187.0` | Isolated WebGPU/TSL spatial island |
| `gsap` | `3.15.1` | Isolated home-only animation/ScrollTrigger layer |
| `lenis` | `1.3.31` | Isolated home-only progressive smooth-scroll layer |
| `lucide-react` | `1.94.0` | Icons |
| `clsx` | `2.1.1` | Conditional class names |
| `tailwind-merge` | `3.7.3` | Tailwind class conflict resolution |
| `@octokit/rest` | `22.0.1` | GitHub evidence sync |
| `@playwright/test` | `1.66.1` | Browser verification |
| `@axe-core/playwright` | `4.14.1` | Automated accessibility checks (supplement, not replacement) |
| `@playwright/mcp` | `0.0.88` | Browser tooling |
| `@types/node` | `24.19.5` | Node types |
| `@types/react` / `@types/react-dom` | `19.3.4` / `19.3.0` | React types |
| `eslint` | `9.39.5` | Lint runner (compatible with Next's config plugins) |
| `eslint-config-next` | `16.5.3` | Next.js lint rules |

Runtime/tooling baseline: Node `24.24.0`, npm `11.21.3`, enforced by `engines`
and `.nvmrc`; `.npmrc` sets `save-exact=true` and `engine-strict=true`.

## Verified Three.js r187 API surface

Verified against installed `node_modules/three@0.187.0` and
`node_modules/@types/three@0.187.0`, not from memory.

### Package exports (`three@0.187.0/package.json`)

```json
{
  ".": { "import": "./build/three.module.js", "require": "./build/three.cjs" },
  "./webgpu": "./build/three.webgpu.js",
  "./tsl": "./build/three.tsl.js",
  "./addons": "./examples/jsm/Addons.js",
  "./addons/*": "./examples/jsm/*",
  "./examples/jsm/*": "./examples/jsm/*",
  "./examples/fonts/*": "./examples/fonts/*",
  "./src/*": "./src/*"
}
```

Approved GPU imports (isolated spatial island only):

```ts
import {
  WebGPURenderer,
  RenderPipeline,
  NodeMaterial,
  MeshStandardNodeMaterial,
  MeshBasicNodeMaterial,
  MeshPhysicalNodeMaterial,
  InstancedMesh,
  BufferGeometry,
  CanvasTexture,
  Color,
  Float32BufferAttribute,
  Group,
  LinearFilter,
  Mesh,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  PointsNodeMaterial,
  Scene,
  SRGBColorSpace,
  TorusGeometry,
  UnsignedByteType,
} from "three/webgpu";
import { Fn, color, float, vec2, vec3, vec4, uniform, texture, uv, mix, smoothstep, pass, time, sin, max, normalLocal } from "three/tsl";
import { bloom } from "three/addons/tsl/display/BloomNode.js";
```

The Phase 4 `/welcome` depth-relief portrait runtime
(`src/components/spatial/portrait-scene-runtime.ts`) uses
`WebGPURenderer` + `MeshBasicNodeMaterial`/`PointsNodeMaterial`/`CanvasTexture`
+ TSL `texture`/`normalLocal`/`max`/`mix` and renders with the verified direct
`renderer.render(scene, camera)` path after `await renderer.init()` (no
`RenderPipeline` or bloom). Its geometry is a `PlaneGeometry` whose vertex Z is
displaced once on the CPU from a decoded luminance grid of the portrait image;
TSL shapes the color with a fixed light direction dotted against
`normalLocal`. `TorusGeometry` halo rings and `PointsNodeMaterial` particles
complete the composition. All symbols were checked as runtime exports of the
installed `three@0.187.0` and render through the WebGL 2 backend in
`tests/welcome.spec.ts`.

The motion layer (`src/components/motion/**` only) imports `gsap`,
`gsap/ScrollTrigger`, and `lenis`. It does not import `lenis/dist/lenis.css`;
the required Lenis base/class rules are hand-authored in `src/app/globals.css`
so zero-GPU mode never requests a Lenis-named CSS asset. Phase 6 adds
`src/components/motion/HomeCinematicMotion.tsx`, the home-only horizontal
track controller: wheel `deltaY` is progressively mapped to horizontal
document scroll (native touch/trackpad-X and Arrow/Home/End keys are
preserved), chapter panels translate with scroll progress (panel opacity is
never dimmed below 1 so copy over the live scene keeps the verified WCAG AA
composite contrast), below-fold targets reveal via a
`[data-reveal="pending"]` IntersectionObserver, and chapter progress is
broadcast on a `hiram:chapter` window event that the spatial scene runtime
consumes. Pause and command-palette overlay changes are coordinated with
`hiram:pause-toggle` / `hiram:overlay` DOM events because the lazy home
motion island can run with a duplicated instance of the shared store.

Verified r187 post-processing, instancing, and renderer-option symbols
(2026-12-19): `bloom(node, strength, radius, threshold)` is a named export of
`three/addons/tsl/display/BloomNode.js` and returns a `BloomNode` with
`dispose()`; `RenderPipeline.dispose()` does not dispose a `BloomNode`, so
teardown disposes the bloom node (and the `pass()` node) explicitly. The
forced WebGL 2 (`forceWebGL: true`) GPU spike verified `InstancedMesh` +
TSL node materials (`MeshBasicNodeMaterial`, `MeshStandardNodeMaterial`,
`LineBasicNodeMaterial`, `PointsNodeMaterial`), `OctahedronGeometry`,
`TetrahedronGeometry`, `SphereGeometry`, `IcosahedronGeometry`,
`TorusGeometry`, and procedural `BufferGeometry` render under the WebGL 2
backend in the GPU Playwright project, with semantic-node summary
attributes matching `buildExperienceSceneSpec()`. The desktop bloom tier
retries once with a plain `pass(scene, camera)` `RenderPipeline` when bloom
construction/first render throws (`data-scene-bloom="off"`,
`data-scene-retried-bloom="true"`); mobile disables bloom before the first
frame. The shipped runtime uses `MeshBasicNodeMaterial` for the procedural
core (TSL gradient via `mix`/`positionLocal`/`sin`/`time`),
`LineBasicNodeMaterial`, `PointsNodeMaterial`, merged procedural ring
`BufferGeometry`, `InstancedMesh` semantic nodes, `UnsignedByteType` as
`outputBufferType` (verified on `WebGPURenderer`; bounded token colours do
not need half-float render-target bandwidth), and mobile skips MSAA
(`antialias: !isMobile`) while keeping the same semantic geometry and DPR
floor of 1.0. Theme palette updates are coalesced in one rAF callback
(`schedulePaletteUpdate`) from the `data-theme` MutationObserver,
`hiram-theme-change`, and OS `prefers-color-scheme: light` signals. Motion
layer scroll state uses cached band/section offsets (re-measured on resize,
fonts.ready, and breakpoint refresh) instead of per-frame layout reads.

Runtime export check against installed build (2026-12-18): `three/webgpu`
exposes `WebGPURenderer` and `RenderPipeline` as functions/classes and 637
runtime exports total; `three/tsl` exposes TSL node factories and 819 runtime
exports total. `@types/three/build/three.webgpu.d.ts` re-exports
`src/Three.WebGPU.d.ts`; `@types/three/build/three.tsl.d.ts` re-exports
`src/Three.TSL.d.ts`.

### Verified renderer and pipeline symbols

- `WebGPURenderer` — named export from `three/webgpu`; TypeScript declaration
  `src/renderers/webgpu/WebGPURenderer.d.ts`; constructor
  `new WebGPURenderer(parameters?: WebGPURendererParameters)`;
  `readonly isWebGPURenderer: true`.
- `WebGPURendererParameters` extends `RendererParameters` and
  `WebGPUBackendParameters`, and declares `forceWebGL?: boolean` for the
  WebGL 2 fallback path.
- `Renderer.init(): Promise<this>` (`@types/three` declaration) and
  `renderer.render(scene, camera): void` are the supported lifecycle/render
  path; await `renderer.init()` before first render.
- `RenderPipeline` — named export from `three/webgpu`; declared in
  `src/renderers/common/RenderPipeline.js` / `.d.ts`; constructor
  `new RenderPipeline(renderer: Renderer, outputNode?: Node)`; `readonly
  isRenderPipeline: true`; methods `render(): void` and `dispose(): void`.
- `PostProcessing` still exists as a **deprecated alias** of `RenderPipeline`
  (renamed in r183). Application code must use `RenderPipeline`.
- Node materials exported from `three/webgpu` include `NodeMaterial`,
  `MeshBasicNodeMaterial`, `MeshStandardNodeMaterial`,
  `MeshPhysicalNodeMaterial`, `MeshLambertNodeMaterial`,
  `MeshMatcapNodeMaterial`, `Line2NodeMaterial`, and others.
- TSL is imported from `three/tsl`, exported via `three/webgpu` as `TSL` as
  well; use named imports from `three/tsl` for node graphs (`Fn`, `color`,
  `float`, `vec2/3/4`, `uniform`, `texture`, `uv`, `mix`, `smoothstep`,
  `positionLocal`, `normalWorld`, `cameraPosition`, `screenUV`, etc.).

### Banned APIs and entry points

- Ban `EffectComposer` (legacy addon post-processing) and any deprecated WebGL
  post-processing imports in application source. Note: `EffectComposer` is not
  exported from `three/webgpu` (runtime check returned `undefined`); do not
  import it from addons.
- Ban `Clock` in application source. `Clock` is re-exported from core through
  `three/webgpu` (`typeof Clock === "function"` in the installed build), but
  policy bans it; use `requestAnimationFrame` timestamps or explicit delta
  tracking in the spatial island.
- Ban `renderAsync` in application source. It is present as a deprecated method
  on `Renderer` and `RenderPipeline` in r187; use `await renderer.init()` then
  `renderer.render(...)` / `pipeline.render()`.
- Ban legacy `three` entry point (`import ... from "three"`) for GPU rendering;
  the approved GPU path is `three/webgpu` + `three/tsl`. Addons only via
  `three/addons/*` inside the isolated island.
- No Three.js or TSL import may appear in root layout, route shell, editorial
  content, navigation, or case-study prose modules.

## Rendering boundaries

1. All meaningful content is semantic SSR HTML; the server-rendered poster is
   outside the client island and visible without JS.
2. The approved experience-route family is `/` and `/welcome`. `/` has two lazy
   isolated client islands (GPU scene and motion); `/welcome` has one lazy
   depth-relief portrait island and never loads the GSAP/Lenis motion island.
   Both are dynamically imported only after the shell and only when the unified
   runtime eligibility check passes. All other routes (`/work`,
   `/work/[slug]`, 404) never request any lazy tier and use CSS-only art
   direction (including the Phase 4 `RouteBackdrop`).
3. Renderer selection: prefer WebGPU (`WebGPURenderer`), fall back to WebGL 2
   with `forceWebGL: true` (retrying once without bloom on post-processing
   failure on `/`), and fall back to a zero-GPU SVG/CSS poster with **no
   Three.js, GSAP, or Lenis JS/CSS download** when reduced motion, Save-Data,
   slow network, blocked context, renderer failure, or a non-experience route
   requires it.
4. DPR caps ≤1.5 mobile / ≤2.0 desktop with a pure adaptive controller never
   going below 1.0; pause off-screen, while hidden, on private chapter, and
   on user pause; dispose all GPU resources (including `BloomNode` and the
   portrait `CanvasTexture`), observers, frame handles, and listeners on
   unmount.
5. `src/lib/experience-state.ts` coordinates the home motion/GPU islands and
   the shared WCAG 2.2.2 pause state (`motionEnabled`/`userPaused`) that also
   suspends the `/welcome` portrait island; the portrait never reads home
   chapter/pointer state. Script and editorial shells reference only thin
   client mount wrappers (`experience-scene-mount.tsx`,
   `welcome-portrait-mount.tsx`) that dynamically import the islands, never
   static Three/GSAP/Lenis imports.
6. Budgets and measurement protocol live in `docs/perf-budgets.md`.

## Module boundaries and current structure

Current files:

```text
src/
  app/
    globals.css
    icon.svg
    layout.tsx
    not-found.tsx
    page.tsx
    welcome/
      page.tsx
    work/
      page.tsx
      [slug]/page.tsx
  components/
    atrium-poster.tsx    # server-rendered /welcome zero-GPU/no-JS portrait poster
    breadcrumbs.tsx
    cards.tsx
    case-study-detail.tsx
    command-palette.tsx  # client island: palette trigger, combobox, modal dialog
    experience-band.tsx  # server band wrapper + chapter data attributes
    experience-poster.tsx # server-rendered zero-GPU/no-JS poster
    experience-scene-mount.tsx # thin client wrapper: dynamic spatial island
    home-cinematic-mount.tsx # thin client gate -> ./motion/HomeCinematicMotion
    motion-pause-control.tsx # client pause/resume control (home motion only)
    language-breakdown.tsx
    markdown-content.tsx
    repository-detail.tsx
    route-backdrop.tsx   # layered non-home backdrop (CSS layers + idle art deferrer)
    welcome-motion-mount.tsx # thin client gate -> ./motion/AtriumMotion
    site-footer.tsx
    site-header.tsx      # server component building verified palette commands
    theme-toggle.tsx     # client island: persisted theme switch
    welcome-portrait-mount.tsx # thin client gate: session marker + portrait island
    spatial/             # only modules allowed to import three/webgpu, three/tsl, addons
      spatial-scene-runtime.ts # shared WebGPU/WebGL2 semantic lattice, loop control, disposal
      spatial-scene.tsx        # shared client scene wrapper for both tiers
      SpatialHero.tsx          # scene tier state, lazy scene import, gate before Three import
      WebGLScene.tsx           # forced-WebGL 2 scene (forceWebGL: true)
      WebGPUScene.tsx          # preferred WebGPU scene
      WelcomePortrait.tsx      # /welcome portrait tier state + fallback chain
      atrium-points-runtime.ts # pure point-binary loader/decoder
      portrait-scene.tsx       # shared client wrapper for both portrait tiers
      portrait-scene-runtime.ts # depth-relief portrait runtime, loop control, disposal
    motion/              # only modules allowed to import gsap, gsap/*, lenis, lenis/*
      AtriumMotion.tsx           # /welcome GSAP/ScrollTrigger + Lenis station snapping
      HomeCinematicMotion.tsx   # / home horizontal track: wheel deltaY -> horizontal scroll,
                                  # panel translation, keyboard nav, reveal observer
      MotionEnhancement.tsx      # Phase 3 home-only GSAP/ScrollTrigger + Lenis controller
      MotionEnhancementMount.tsx # thin client gate: tier + band proximity + dynamic import
  data/
    contact.ts            # canonical identity/contact + CTA
    experience.ts         # serialized verified scene data + built scene descriptor
    portfolio.ts          # typed access to verified snapshot and case studies
    github-snapshot.json  # generated; never hand-edit
  lib/
    adaptive-pixel-ratio.ts # pure adaptive DPR controller
    experience-state.ts  # "use client" framework-free state store
    experience-scene-spec.ts # pure isomorphic scene data builder
    format.ts
    presentation.ts
    spatial-eligibility.ts # "use client" tier decision + GPU chain
public/
  atrium/
    portrait-poster.webp  # 420×420 critical poster derivative (~21.6 KB)
    portrait.webp         # 1200×1200 lazy island portrait derivative
    banner-960.webp       # mobile banner derivative (deferred until idle)
    banner-1920.webp      # desktop banner derivative (deferred until idle)
scripts/
  sync-portfolio-data.mjs # npm run audit:github
  audit-live-sites.mjs    # npm run audit:sites
tests/
  accessibility.spec.ts
  content-integrity.spec.ts
  helpers.ts
  interaction.spec.ts
  performance.spec.ts
  routes.spec.ts
  spatial.spec.ts
  spatial-gpu.spec.ts
  motion.spec.ts         # Phase 3 home-only motion, pause, Lenis/palette, no-JS checks
  experience.spec.ts     # Phase 3 certification: theme, pause, reflow, contrast, snapshots, Web Vitals trace
  welcome.spec.ts        # Phase 4 /welcome, redirect, portrait, backdrop, budget checks
playwright.config.ts      # committed npm run test:site suite; launch flags prefer
                          # host GPU when present and fall back to SwiftShader
docs/
  architecture.md
  design-tokens.md
  features.md
  perf-budgets.md
  site-audit.md
  verification.md
  superpowers/
    specs/
    plans/
```

Reserved boundaries (not yet implemented):

- `src/content/**` — optional long-form case-study prose modules, still sourced
  from `src/data/portfolio.ts` facts.
- No additional GPU scene, welcome-style experience route, or GSAP/Lenis import
  outside the approved experience routes (`/` band and `/welcome` portrait)
  without a new approved spec.

## Data sources and workflows

### Identity and contact

`src/data/contact.ts` is the sole source for Hiram Simiyu's identity, roles,
education, location, email, phone/WhatsApp, GitHub, X, and primary CTA.
Primary CTA decision: **"View selected work" → `/work`**, because evidence-first
navigation best serves hiring managers, technical reviewers, judges, and
clients; contact remains a prominent secondary action.

### GitHub evidence

`npm run audit:github` runs `scripts/sync-portfolio-data.mjs`, which:

- Fetches `Simiyu40` public profile, all public repositories, per-repository
  language breakdowns, and every public repository README (no top-N cap).
- Loads an optional local gitignored `.env` via
  `node --env-file-if-exists=.env`; accepts `GITHUB_TOKEN` or alias
  `GITHUB_ACCESS_TOKEN` from the environment only. The token is never
  serialized into snapshots, logs, or artifacts; `source.authenticated` records
  only a boolean. Private repositories are not fetched into the public snapshot.
- Classifies every repository through an explicit reviewed category map; an
  unknown repository fails the sync rather than guessing.
- Requests READMEs for every public repository; original repositories sort
  first, then stars and latest push.
- Redacts student registration IDs (`COM/.../..`) from README content before
  writing the published snapshot.
- Records per-repository language status/error and README status/error;
  failures are never converted into empty success.

Current snapshot (`src/data/github-snapshot.json`, generated
`2026-12-18T11:08:11.467Z` after authenticated refresh): 26 public
repositories, languages 26/26 verified, READMEs 26/26 verified, categories:
Blockchain & Smart Contracts 12, Systems & Infrastructure 6, Web Design &
Full-Stack 8. Source `authenticated: true`; authenticated rate limit captured:
5,000 limit, 4,962 remaining, reset `2026-12-18T12:03:58.000Z`. Re-verify
`completeness` and `rateLimit` whenever refreshing.

`src/data/portfolio.ts` normalizes the generated JSON into strict types
(validating language counts are finite numbers), exposes repositories by
category and fork ownership, derives slugs/detail paths, summary source, and
language shares, curates public flagship candidates conservatively, and holds
reviewed case-study/private-work records. Forks are explicitly
`fork-reference` ownership; they are not portfolio ownership proof.

Recorded README markdown is rendered by `src/components/markdown-content.tsx`
as React elements only. Raw HTML, images, badges, and remote assets are
stripped or not loaded; links are limited to http(s)/mailto; README content is
never injected with `dangerouslySetInnerHTML`. Repository summaries are labeled
with their source (GitHub description or first README paragraph).

### Live-site evidence

`npm run audit:sites` runs `scripts/audit-live-sites.mjs`, capturing raw HTTP
HTML and, when Chromium is available, rendered DOM/screenshots for
AfriTrade OS, Kipriria Mountain Breeze Hotel, and D2i School Management System.
Artifacts are written to gitignored `.artifacts/live-audit/`; reviewed findings
live in `docs/site-audit.md`. Set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to use a
preinstalled Chromium binary when Playwright's expected revision is absent.
The script never submits forms, alters third-party data, bypasses auth, or
copies private records. Unreachable targets are recorded as failures, not
empty pages or feature claims.

### Content integrity rules

- Never fabricate metrics, users, revenue, stars, awards, testimonials,
  deployment claims, addresses, performance results, or outcomes.
- Never render placeholder values (`0+`, `0★`, `0m`, etc.).
- Mark claims with evidence; unavailable/private data is explicit.
- AfriTrade OS is a working prototype with simulated external rails, not a
  licensed/live settlement service. D2i is `In Discovery` until proofs and
  permission details are supplied. Private MEV/Quantbot work is disclosed only
  as private deployment; never publish code, strategies, metrics, credentials,
  counterparties, or security-sensitive details.
- Outcomes are `Not Yet Measured` unless methods, task sets, participants,
  findings, and fixes are available.
- If code and docs conflict, stop and reconcile before continuing.

