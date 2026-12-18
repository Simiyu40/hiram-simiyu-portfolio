# Design — Isolated lazy spatial hero

## Intent and why

Add an optional spatial hero to the existing semantic SSR home without changing
the canonical identity, project, case-study, or contact copy.

Why this matters: the project already requires an isolated lazy client island
for the future spatial hero, with WebGPU → WebGL 2 (`forceWebGL: true`) →
zero-GPU fallback and full resource disposal. The current site has no Three.js,
TSL, GSAP, Lenis, command-palette modal beyond the command palette, sandbox, or
3D asset.

## Goals

- One isolated lazy client island under `src/components/spatial/**`.
- Only that module may import `three/webgpu` or `three/tsl`.
- Prefer `WebGPURenderer`; fall back to `WebGPURenderer` with
  `forceWebGL: true`; fall back to a zero-GPU SVG/CSS composition with no
  Three.js download.
- Force zero-GPU when `prefers-reduced-motion: reduce`,
  `navigator.connection?.saveData === true`, effective connection type is
  `slow-2g`/`2g`/`3g`, WebGPU and WebGL 2 are unavailable, or renderer
  initialization fails.
- Enforce DPR caps (≤1.5 mobile, ≤2.0 desktop), pause rendering while hidden
  or off-screen, and dispose geometries, materials, textures, observers,
  animation frames, and renderer resources on unmount.
- Keep all meaningful identity, project, case-study, and contact copy in
  semantic SSR HTML; no essential copy may live only in canvas, WebGL, or
  SVG-only graphics.
- Keep the critical SSR shell ≤250 KB compressed and add no remote runtime
  requests.

## Non-goals

- No command palette changes.
- No sandbox, GSAP/Lenis enhancement, external font, or new 3D asset.
- No data, content, or metric changes.
- No changes to the pinned dependency set.

## Constraints

- Three.js r187 with `@types/three` r187 only.
- Approved imports are from `three/webgpu` and `three/tsl`.
- Banned APIs: `EffectComposer`, `Clock`, `renderAsync`, deprecated
  WebGL post-processing imports, and the legacy `three` entry point.
- No `@ts-ignore` or `eslint-disable`.

## Approaches considered

1. **Single `SpatialHero` entry with internal conditional dynamic imports**
   for the GPU scene and inline zero-GPU SVG/CSS.
   - Keeps one isolated island.
   - Zero-GPU mode does not download the Three.js chunk.
   - Requires the eligibility decision before importing any Three module.
2. **Separate zero-GPU and GPU islands**
   - Splits ownership and makes it easier to reason about downloads, but the
   design contract explicitly says one island.
3. **Feature flag or global renderer switch**
   - Adds shared state and complicates disposal.

Decision: use approach 1.

## Implementation slices

0. Record this design and update the architecture/module docs.
1. Add the spatial island entry, eligibility helpers, and zero-GPU SVG/CSS
   fallback; wire it as a lazy client island after shell hydration.
2. Add the WebGPU scene using approved `three/webgpu` + TSL imports, with
   renderer initialization, animation loop control, DPR caps, and disposal.
3. Add the WebGL 2 forced path and failure fall-through.
4. Add Playwright tests for eligibility, path selection, focus/keyboard
   behavior where relevant, zero-GPU zero-download assertions, and resource
   disposal signals; update budgets and verification docs.

## Acceptance evidence

- `npx tsc --noEmit`
- `npm run lint`
- `npm run build`
- `npm run test:site`
- Zero-GPU mode asserts no Three.js/TSL/3D request.
- All required gates pass; no budget or source check is weakened.
