# Architecture

Canonical architecture, pinned stack, verified Three.js API surface, rendering
boundaries, and data workflow for the Hiram Simiyu portfolio. Code and docs
must agree; if they conflict, stop and reconcile before adding behavior.

## Current implementation scope

Phase 1 governance, pinned foundation, verified data ingestion, the minimal
SSR shell, semantic SSR editorial pages, the accessible command palette, the
design-token component system, and the approved isolated lazy spatial hero
are implemented:

- `src/app/layout.tsx` — root metadata, skip link, header/footer, and pre-paint
  stored-theme initialization.
- `src/app/page.tsx` — identity home with primary `/work` CTA, verified
  snapshot facts, case studies, featured original repositories, category
  counts, private-deployment disclosure, the lazy spatial hero mount, and
  contact channels.
- `src/app/work/page.tsx` — `/work` index of 3 case-study records and all 26
  public repositories grouped by reviewed category.
- `src/app/work/[slug]/page.tsx` — 29 statically generated detail routes (3
  case studies + 26 repositories) with case-study proof status and repository
  records.
- `src/components/command-palette.tsx` and `src/components/site-header.tsx` —
  header trigger and `Ctrl`/`Cmd`+`K` dialog with searchable commands derived
  from verified pages, case studies, repositories, contact channels, and the
  theme action; focus trapping, Escape close, focus return, and scroll lock.
- `src/components/spatial/**` — the single spatial hero island: eligibility
  decision, lazy scene imports, WebGPU and forced-WebGL 2 scenes over one
  shared runtime, zero-GPU SVG/CSS fallback, and full disposal.
- `src/app/not-found.tsx`, `src/app/icon.svg`, `src/app/globals.css` — 404,
  icon, and theme/palette/spatial tokens and layout.

No sandbox or GSAP/Lenis enhancement exists yet. Those remain Phase 2+ items
requiring approval.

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
| `three` / `@types/three` | `0.187.0` | Future isolated WebGPU/TSL island |
| `gsap` | `3.15.1` | Optional isolated animation enhancement |
| `lenis` | `1.3.31` | Optional progressive smooth-scroll enhancement |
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

Approved GPU imports (future isolated island only):

```ts
import {
  WebGPURenderer,
  RenderPipeline,
  NodeMaterial,
  MeshStandardNodeMaterial,
  MeshBasicNodeMaterial,
  MeshPhysicalNodeMaterial,
} from "three/webgpu";
import { Fn, color, float, vec2, vec3, vec4, uniform, texture, uv, mix, smoothstep } from "three/tsl";
```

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

1. All meaningful content is semantic SSR HTML.
2. The future spatial hero is one lazy isolated client island, dynamically
   imported only after the shell and only when runtime eligibility passes.
3. Renderer selection: prefer WebGPU (`WebGPURenderer`), fall back to WebGL 2
   with `forceWebGL: true`, and fall back to a zero-GPU SVG/CSS experience with
   **no Three.js download** when reduced motion, Save-Data, slow network,
   blocked context, or renderer failure requires it.
4. DPR caps ≤1.5 mobile / ≤2.0 desktop; pause off-screen and while hidden;
   dispose all GPU resources, observers, frame handles, and listeners on
   unmount.
5. Budgets and measurement protocol live in `docs/perf-budgets.md`.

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
    work/
      page.tsx
      [slug]/page.tsx
  components/
    breadcrumbs.tsx
    cards.tsx
    case-study-detail.tsx
    command-palette.tsx  # client island: palette trigger, combobox, modal dialog
    language-breakdown.tsx
    markdown-content.tsx
    repository-detail.tsx
    site-footer.tsx
    site-header.tsx      # server component building verified palette commands
    theme-toggle.tsx     # client island: persisted theme switch
    spatial/             # the only modules allowed to import three/webgpu or three/tsl
      spatial-eligibility.ts   # tier decision rule and GPU fall-through chain
      spatial-fallback.tsx     # zero-GPU SVG/CSS composition
      spatial-scene-runtime.ts # shared WebGPU/WebGL2 scene, loop control, disposal
      SpatialHero.tsx          # tier state, lazy scene import, fallback rendering
      SpatialHeroMount.tsx     # client wrapper: next/dynamic with ssr: false
      WebGLScene.tsx           # forced-WebGL 2 scene (forceWebGL: true)
      WebGPUScene.tsx          # preferred WebGPU scene
  data/
    contact.ts            # canonical identity/contact + CTA
    portfolio.ts          # typed access to verified snapshot and case studies
    github-snapshot.json  # generated; never hand-edit
  lib/
    format.ts
    presentation.ts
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
playwright.config.ts      # committed npm run test:site suite
docs/
  architecture.md
  design-tokens.md
  features.md
  perf-budgets.md
  site-audit.md
  verification.md
```

Reserved Phase 2+ boundaries (not yet implemented):

- `src/content/**` — optional long-form case-study prose modules, still sourced
  from `src/data/portfolio.ts` facts.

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
