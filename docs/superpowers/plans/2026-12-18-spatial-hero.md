# Isolated lazy spatial hero Implementation Plan

**Status:** Implemented on `add-spatial-hero` (commits `e929c8f..HEAD`), verified by `npm run test:site`; see `docs/features.md`, `docs/verification.md`, and `docs/perf-budgets.md` for evidence.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add one isolated lazy spatial hero island with WebGPU → WebGL 2 → zero-GPU fallback.

**Architecture:** A lazy client entry under `src/components/spatial/` decides the tier, dynamically imports the selected GPU scene module, and otherwise renders an inline SVG/CSS fallback. All Three.js/TSL imports stay inside that directory.

**Tech Stack:** Next.js 16.5.3, React 19.3.1, TypeScript 6.0.3, Three.js r187 via `three/webgpu` and `three/tsl`, Playwright 1.66.1.

**Spec:** `docs/superpowers/specs/2026-12-18-spatial-hero-design.md`

## Global Constraints

- Exact pinned versions only; no dependency changes.
- No legacy `three` entry point; use `three/webgpu` and `three/tsl` only.
- Banned APIs: `EffectComposer`, `Clock`, `renderAsync`, deprecated WebGL post-processing.
- Critical SSR shell ≤250 KB compressed; no remote runtime requests.
- Zero-GPU mode must download no Three.js/TSL/3D asset.
- All required gates: `npx tsc --noEmit`, `npm run lint`, `npm run build`, `npm run test:site`.

## Review Focus

- Reduced motion must select zero-GPU even if WebGPU/WebGL2 are available.
- Save-Data or slow connection must select zero-GPU without importing Three.
- Missing WebGPU or WebGL2 must fall through to zero-GPU.
- WebGPU/WebGL2 context initialization failure must fall through to zero-GPU.
- Unmount must dispose renderer, geometries, materials, textures, observers, and animation frame handles.

---

### Task 1: Spatial eligibility and zero-GPU fallback

**Files:**
- Create: `src/components/spatial/spatial-eligibility.ts`
- Create: `src/components/spatial/spatial-fallback.tsx`
- Test: `tests/spatial.spec.ts`

**Interfaces:**
- Produces: `export type SpatialTier = "webgpu" | "webgl2" | "zero-gpu";`
- Produces: `export type SpatialTier = "webgpu" | "webgl2" | "zero-gpu";`
- Produces: `export interface SpatialEligibilityInput { readonly prefersReducedMotion: boolean; readonly connection?: { readonly saveData?: boolean; readonly effectiveType?: string }; readonly webgpuAvailable: boolean; readonly webgl2Available: boolean; }`
- Produces: `export function getSpatialTier(input: SpatialEligibilityInput): SpatialTier;`
- Produces: `export function isSpatialFallbackRequired(): boolean;`

**Inputs:**
- `prefersReducedMotion: boolean`
- `connection?: { saveData?: boolean; effectiveType?: string }`
- `webgpuAvailable: boolean`
- `webgl2Available: boolean`

**Steps:**

- [ ] **Step 1: Write failing tests for tier selection**
  - Assert `getSpatialTier({ prefersReducedMotion: true, connection: {}, webgpuAvailable: true, webgl2Available: true })` returns `"zero-gpu"`.
  - Assert `getSpatialTier({ prefersReducedMotion: false, connection: { saveData: true }, webgpuAvailable: true, webgl2Available: true })` returns `"zero-gpu"`.
  - Assert `getSpatialTier({ prefersReducedMotion: false, connection: {}, webgpuAvailable: true, webgl2Available: true })` returns `"webgpu"`.
  - Assert `getSpatialTier({ prefersReducedMotion: false, connection: {}, webgpuAvailable: false, webgl2Available: true })` returns `"webgl2"`.
  - Assert `getSpatialTier({ prefersReducedMotion: false, connection: {}, webgpuAvailable: false, webgl2Available: false })` returns `"zero-gpu"`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx playwright test tests/spatial.spec.ts -t "tier selection"`

Expected: FAIL because `getSpatialTier` does not exist.

- [ ] **Step 3: Implement `getSpatialTier` and `isSpatialFallbackRequired`**

Decision rule:

1. If `prefersReducedMotion || connection?.saveData || ["slow-2g", "2g", "3g"].includes(connection?.effectiveType ?? "")` → `"zero-gpu"`.
2. Else if `webgpuAvailable` → `"webgpu"`.
3. Else if `webgl2Available` → `"webgl2"`.
4. Else `"zero-gpu"`.

`isSpatialFallbackRequired()` delegates to `getSpatialTier` with detected runtime inputs.

- [ ] **Step 4: Implement the zero-GPU SVG/CSS fallback**

The fallback must not import `three`, `three/webgpu`, or `three/tsl`, and must render no canvas or WebGL surface.

- [ ] **Step 5: Run test to verify it passes**

Run: `npx playwright test tests/spatial.spec.ts -t "tier selection"`

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/components/spatial tests/spatial.spec.ts
git commit -m "Add spatial tier eligibility and zero-GPU fallback"
```

---

### Task 2: Lazy spatial hero entry

**Files:**
- Create: `src/components/spatial/SpatialHero.tsx`
- Modify: `src/app/page.tsx`
- Test: `tests/spatial.spec.ts`

**Interfaces:**
- Consumes: `getSpatialTier` and the zero-GPU fallback from Task 1.
- Produces: `export function SpatialHero(): null | JSX.Element;`

**Steps:**

- [ ] **Step 1: Write failing tests**

  Assert that the home route does not include any Three.js chunk request before the spatial island loads, and that `SpatialHero` is only dynamically imported after shell hydration.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx playwright test tests/spatial.spec.ts -t "lazy spatial hero"`

Expected: FAIL because the route does not import `SpatialHero`.

- [ ] **Step 3: Implement `SpatialHero`**

Use `next/dynamic` with `ssr: false` to load `SpatialHero`. `SpatialHero` must not import Three.js. It should call `getSpatialTier` and render the zero-GPU fallback when `"zero-gpu"`, otherwise dynamically import the GPU scene module in a later task.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx playwright test tests/spatial.spec.ts -t "lazy spatial hero"`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/spatial src/app/page.tsx tests/spatial.spec.ts
git commit -m "Wire lazy spatial hero island"
```

---

### Task 3: WebGPU scene

**Files:**
- Create: `src/components/spatial/WebGPUScene.tsx`
- Test: `tests/spatial.spec.ts`

**Interfaces:**
- Produces: default export `WebGPUScene` with props `{ containerRef: RefObject<HTMLDivElement | null>; onReady?: (renderer: WebGPURenderer) => void; onError?: (error: unknown) => void; }`

**Steps:**

- [ ] **Step 1: Write failing test that the WebGPU scene renders a canvas, creates a renderer, enforces DPR caps, and pauses rendering while hidden or off-screen**

- [ ] **Step 2: Run test to verify it fails**

Run: `npx playwright test tests/spatial.spec.ts -t "WebGPU scene"`

Expected: FAIL because the module does not exist.

- [ ] **Step 3: Implement the WebGPU scene using only `three/webgpu` imports**

Create the renderer with `new WebGPURenderer(...)`, `await renderer.init()`, render on an animation frame, cap DPR at 2.0 desktop / 1.5 mobile, pause while hidden or off-screen, and dispose all resources on unmount.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx playwright test tests/spatial.spec.ts -t "WebGPU scene"`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/spatial/WebGPUScene.tsx tests/spatial.spec.ts
git commit -m "Add WebGPU spatial scene"
```

---

### Task 4: WebGL 2 forced path and failure fall-through

**Files:**
- Create: `src/components/spatial/WebGLScene.tsx`
- Test: `tests/spatial.spec.ts`

**Interfaces:**
- Produces: default export `WebGLScene`, same props as `WebGPUScene`.

**Steps:**

- [ ] **Step 1: Write failing tests for forced WebGL 2, fall-through, and shared disposal**

- [ ] **Step 2: Run test to verify it fails**

Run: `npx playwright test tests/spatial.spec.ts -t "WebGL 2"`

Expected: FAIL because the module does not exist.

- [ ] **Step 3: Implement `WebGLScene` with `forceWebGL: true` and shared disposal**

- [ ] **Step 4: Run test to verify it passes**

Run: `npx playwright test tests/spatial.spec.ts -t "WebGL 2"`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/spatial/WebGLScene.tsx tests/spatial.spec.ts
git commit -m "Add forced WebGL 2 spatial scene"
```

---

### Task 5: Full verification, docs, and budgets

**Files:**
- Modify: `docs/architecture.md`, `docs/perf-budgets.md`, `docs/features.md`, `docs/verification.md`
- Test: `tests/performance.spec.ts`, `tests/content-integrity.spec.ts`

**Interfaces:**
- Consumes: all spatial modules from Tasks 1–4.

**Steps:**

- [ ] **Step 1: Write/adjust tests for zero-GPU no-download, eligibility, and disposal**

- [ ] **Step 2: Run full suite**

Run: `npm run test:site`

Expected: PASS with 52+ new tests.

- [ ] **Step 3: Update docs with measured critical-shell and lazy-tier numbers**

- [ ] **Step 4: Run required gates**

Run: `npx tsc --noEmit`, `npm run lint`, `npm run build`, `npm run test:site`

Expected: all PASS.

- [ ] **Step 5: Commit**

```bash
git add docs tests src/components/spatial
git commit -m "Verify spatial hero tiers and budgets"
```
