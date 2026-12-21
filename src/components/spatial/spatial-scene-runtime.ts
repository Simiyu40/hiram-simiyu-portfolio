"use client";

import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  LineBasicNodeMaterial,
  LineSegments,
  Mesh,
  MeshBasicNodeMaterial,
  Object3D,
  OctahedronGeometry,
  PerspectiveCamera,
  Points,
  PointsNodeMaterial,
  RenderPipeline,
  Scene,
  SphereGeometry,
  TetrahedronGeometry,
  UnsignedByteType,
  Vector3,
  WebGPURenderer,
} from "three/webgpu";
import { min, mix, pass, positionLocal, sin, time, uniform, vec4 } from "three/tsl";
import { bloom } from "three/addons/tsl/display/BloomNode.js";

import {
  createAdaptivePixelRatio,
  effectivePixelRatio,
  nextAdaptivePixelRatio,
  type AdaptivePixelRatioState,
} from "@/lib/adaptive-pixel-ratio";
import {
  getExperienceState,
  setExperienceChapter,
  setExperienceMotionEnabled,
  setExperienceSceneFailed,
  setExperienceTier,
  subscribeExperienceState,
} from "@/lib/experience-state";
import type { ExperienceSceneSpec } from "@/lib/experience-scene-spec";

const MOBILE_MEDIA_QUERY = "(max-width: 900px)";
const MOBILE_DPR_CAP = 1.5;
const DESKTOP_DPR_CAP = 2;
const INIT_TIMEOUT_MS = 10_000;
const BLOOM_STRENGTH = 0.22;
const BLOOM_RADIUS = 0.35;
const BLOOM_THRESHOLD = 0.55;
const OUTPUT_CEILING = 0.92;
const CLUSTER_RING_RADIUS = 0.44;

let activeRuntimeId = 0;

export interface SpatialSceneOptions {
  readonly container: HTMLElement;
  readonly forceWebGL: boolean;
  readonly spec: ExperienceSceneSpec;
  readonly onReady?: () => void;
  readonly onError?: (error: unknown) => void;
}

export interface SpatialSceneProps {
  readonly spec: ExperienceSceneSpec;
  readonly onReady?: () => void;
  readonly onError?: (error: unknown) => void;
}

export type SpatialBackend = "webgpu" | "webgl2";

export interface SpatialSceneHandle {
  readonly backend: SpatialBackend;
  dispose(): void;
}

export function getSpatialDprCap(): number {
  if (typeof window === "undefined") return 1;
  const cap = window.matchMedia(MOBILE_MEDIA_QUERY).matches
    ? MOBILE_DPR_CAP
    : DESKTOP_DPR_CAP;
  return Math.min(cap, window.devicePixelRatio || 1);
}

function readCssColor(variable: string, fallback: string): string {
  if (typeof window === "undefined") return fallback;
  const value = window
    .getComputedStyle(document.documentElement)
    .getPropertyValue(variable)
    .trim();
  return value || fallback;
}

function detectBackend(renderer: WebGPURenderer): SpatialBackend {
  const backend = renderer.backend as { isWebGPUBackend?: boolean };
  return backend.isWebGPUBackend === true ? "webgpu" : "webgl2";
}

type ForcedBloomFailure = "construct" | "render" | null;

function forceBloomFailureRequested(): ForcedBloomFailure {
  if (typeof window === "undefined") return null;
  const flag = (
    window as unknown as { __hiramForceBloomFailure?: boolean | string }
  ).__hiramForceBloomFailure;
  if (flag === "construct") return "construct";
  if (flag === true) return "render";
  return null;
}

function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

type TrackedMaterial =
  | MeshBasicNodeMaterial
  | LineBasicNodeMaterial
  | PointsNodeMaterial;

/**
 * Creates the home-only "Evidence Lattice" scene for one renderer tier.
 *
 * The caller owns the returned handle. `dispose()` releases the renderer,
 * RenderPipeline, PassNode render target, BloomNode (which owns its render
 * targets/materials), all geometry and materials, observers, listeners, frame
 * handles, and the canvas element.
 */
export async function startSpatialScene({
  container,
  forceWebGL,
  spec,
  onReady,
  onError,
}: SpatialSceneOptions): Promise<SpatialSceneHandle> {
  const runtimeId = activeRuntimeId + 1;
  activeRuntimeId = runtimeId;
  const isActiveRuntime = (): boolean => runtimeId === activeRuntimeId;
  const isMobile =
    typeof window !== "undefined" &&
    window.matchMedia(MOBILE_MEDIA_QUERY).matches;
  const allowBloom = !isMobile;
  const pointsCount = isMobile ? 24 : 160;

  const geometries = new Set<BufferGeometry>();
  const materials = new Set<TrackedMaterial>();
  const trackGeometry = <T extends BufferGeometry>(geometry: T): T => {
    geometries.add(geometry);
    return geometry;
  };
  const trackMaterial = <T extends TrackedMaterial>(material: T): T => {
    materials.add(material);
    return material;
  };

  const accentUniform = uniform(new Color(readCssColor("--color-accent", "#F4CB7E")));
  const borderUniform = uniform(new Color(readCssColor("--color-border", "#9AA6BC")));
  const mutedUniform = uniform(new Color(readCssColor("--color-text-muted", "#D6CFC1")));

  const scene = new Scene();
  const camera = new PerspectiveCamera(45, 1, 0.1, 100);
  const constellation = new Group();
  scene.add(constellation);

  const dummy = new Object3D();

  const makeInstanced = (
    geometry: BufferGeometry,
    material: MeshBasicNodeMaterial,
    transforms: ReadonlyArray<{
      readonly position: { readonly x: number; readonly y: number; readonly z: number };
      readonly scale: number;
      readonly phase: number;
    }>,
    name: string,
  ): InstancedMesh | null => {
    if (transforms.length === 0) return null;
    const mesh = new InstancedMesh(geometry, material, transforms.length);
    mesh.name = name;
    mesh.frustumCulled = false;
    transforms.forEach((transform, index) => {
      dummy.position.set(
        transform.position.x,
        transform.position.y,
        transform.position.z,
      );
      dummy.rotation.set(0.2, transform.phase, 0);
      dummy.scale.setScalar(transform.scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(index, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    return mesh;
  };

  // Semantic repository nodes: originals are larger, brighter octahedra;
  // fork references are smaller, dimmer, lower-opacity tetrahedra.
  const repositoryNodes = spec.nodes.repositories;
  const originals = repositoryNodes.filter(
    (node) => node.ownership === "original",
  );
  const forks = repositoryNodes.filter(
    (node) => node.ownership === "fork-reference",
  );
  const originalMaterial = trackMaterial(
    new MeshBasicNodeMaterial({
      colorNode: accentUniform,
      transparent: true,
      opacity: 0.96,
    }),
  );
  const forkMaterial = trackMaterial(
    new MeshBasicNodeMaterial({
      colorNode: borderUniform,
      transparent: true,
      opacity: 0.5,
    }),
  );
  const originalMesh = makeInstanced(
    trackGeometry(new OctahedronGeometry(0.095, 0)),
    originalMaterial,
    originals,
    "original-repositories",
  );
  const forkMesh = makeInstanced(
    trackGeometry(new TetrahedronGeometry(0.072, 0)),
    forkMaterial,
    forks,
    "fork-reference-repositories",
  );
  if (originalMesh) constellation.add(originalMesh);
  if (forkMesh) constellation.add(forkMesh);

  // Case-study markers: recorded markers are warm spheres; D2i's
  // in-discovery marker is unlit/dim and has a distinct shape.
  const caseNodes = spec.nodes.caseStudies;
  const recordedCases = caseNodes.filter((node) => node.treatment === "recorded");
  const discoveryCases = caseNodes.filter(
    (node) => node.treatment === "discovery-unlit",
  );
  const recordedCaseMaterial = trackMaterial(
    new MeshBasicNodeMaterial({
      colorNode: accentUniform,
      transparent: true,
      opacity: 0.98,
    }),
  );
  const discoveryCaseMaterial = trackMaterial(
    new MeshBasicNodeMaterial({
      colorNode: borderUniform,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    }),
  );
  const recordedCaseMesh = makeInstanced(
    trackGeometry(new SphereGeometry(0.105, 12, 8)),
    recordedCaseMaterial,
    recordedCases.map((node) => ({
      position: node.position,
      scale: 1,
      phase: 0.4,
    })),
    "recorded-case-studies",
  );
  const discoveryCaseMesh = makeInstanced(
    trackGeometry(new IcosahedronGeometry(0.075, 0)),
    discoveryCaseMaterial,
    discoveryCases.map((node) => ({
      position: node.position,
      scale: 1,
      phase: 0.8,
    })),
    "discovery-case-study",
  );
  if (recordedCaseMesh) constellation.add(recordedCaseMesh);
  if (discoveryCaseMesh) constellation.add(discoveryCaseMesh);

  // Category clusters: one merged procedural ring geometry for all verified
  // category clusters, built from the descriptor rather than hard-coded
  // category names/counts (one draw call instead of one per cluster).
  const ringPoints = 36;
  const ringPositions: number[] = [];
  const ringPointA = new Vector3();
  const ringPointB = new Vector3();
  for (const cluster of spec.nodes.clusters) {
    dummy.position.set(
      cluster.position.x,
      cluster.position.y,
      cluster.position.z,
    );
    dummy.rotation.set(
      cluster.rotation,
      cluster.index * 0.45,
      cluster.index * 0.25,
    );
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    for (let step = 0; step < ringPoints; step += 1) {
      const angleA = (step / ringPoints) * Math.PI * 2;
      const angleB = ((step + 1) / ringPoints) * Math.PI * 2;
      ringPointA
        .set(
          Math.cos(angleA) * CLUSTER_RING_RADIUS,
          Math.sin(angleA) * CLUSTER_RING_RADIUS,
          0,
        )
        .applyMatrix4(dummy.matrix);
      ringPointB
        .set(
          Math.cos(angleB) * CLUSTER_RING_RADIUS,
          Math.sin(angleB) * CLUSTER_RING_RADIUS,
          0,
        )
        .applyMatrix4(dummy.matrix);
      ringPositions.push(
        ringPointA.x,
        ringPointA.y,
        ringPointA.z,
        ringPointB.x,
        ringPointB.y,
        ringPointB.z,
      );
    }
  }
  const clusterRingGeometry = trackGeometry(new BufferGeometry());
  clusterRingGeometry.setAttribute(
    "position",
    new Float32BufferAttribute(ringPositions, 3),
  );
  const clusterMaterial = trackMaterial(
    new LineBasicNodeMaterial({
      colorNode: borderUniform,
      transparent: true,
      opacity: 0.55,
    }),
  );
  constellation.add(new LineSegments(clusterRingGeometry, clusterMaterial));

  // Procedural lattice lines connecting each repository node to its category
  // cluster center and each cluster center to the core.
  const latticePositions: number[] = [];
  for (const cluster of spec.nodes.clusters) {
    latticePositions.push(
      cluster.position.x,
      cluster.position.y,
      cluster.position.z,
      0,
      0,
      0,
    );
  }
  for (const node of repositoryNodes) {
    const cluster = spec.nodes.clusters[node.clusterIndex];
    if (!cluster) continue;
    latticePositions.push(
      node.position.x,
      node.position.y,
      node.position.z,
      cluster.position.x,
      cluster.position.y,
      cluster.position.z,
    );
  }
  const latticeGeometry = trackGeometry(new BufferGeometry());
  latticeGeometry.setAttribute(
    "position",
    new Float32BufferAttribute(latticePositions, 3),
  );
  const latticeMaterial = trackMaterial(
    new LineBasicNodeMaterial({
      colorNode: borderUniform,
      transparent: true,
      opacity: 0.2,
    }),
  );
  constellation.add(new LineSegments(latticeGeometry, latticeMaterial));

  // One procedural core form with a bounded TSL color expression.
  const coreGeometry = trackGeometry(
    new IcosahedronGeometry(0.42, isMobile ? 0 : 1),
  );
  const coreMaterial = trackMaterial(
    new MeshBasicNodeMaterial({
      colorNode: mix(
        borderUniform,
        accentUniform,
        positionLocal.y
          .mul(0.45)
          .add(0.5)
          .add(sin(time.mul(0.18)).mul(0.08)),
      ),
      transparent: true,
      opacity: 0.72,
    }),
  );
  const core = new Mesh(coreGeometry, coreMaterial);
  core.name = "lattice-core";
  constellation.add(core);

  // Deterministic decorative particles (not semantic nodes).
  const random = seededRandom(0x5eed1337);
  const particlePositions = new Float32Array(pointsCount * 3);
  for (let index = 0; index < pointsCount; index += 1) {
    const radius = 1.7 + random() * 1.9;
    const theta = random() * Math.PI * 2;
    const phi = Math.acos(2 * random() - 1);
    particlePositions[index * 3] = Math.sin(phi) * Math.cos(theta) * radius;
    particlePositions[index * 3 + 1] = Math.cos(phi) * radius * 0.72;
    particlePositions[index * 3 + 2] =
      Math.sin(phi) * Math.sin(theta) * radius * 0.6;
  }
  const particleGeometry = trackGeometry(new BufferGeometry());
  particleGeometry.setAttribute(
    "position",
    new Float32BufferAttribute(particlePositions, 3),
  );
  const particleMaterial = trackMaterial(
    new PointsNodeMaterial({
      colorNode: mutedUniform,
      size: 0.04,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
    }),
  );
  constellation.add(new Points(particleGeometry, particleMaterial));

  const renderer = new WebGPURenderer({
    alpha: true,
    // Mobile quality tier skips MSAA: it cuts software/GPU fill cost while
    // keeping the same semantic geometry and DPR floor of 1.0. The output is
    // luminance-clamped CSS-token colour, so 8-bit output buffers avoid
    // half-float render-target bandwidth without visible quality loss.
    antialias: !isMobile,
    outputBufferType: UnsignedByteType,
    forceWebGL,
    powerPreference: "high-performance",
  });

  let scenePass: ReturnType<typeof pass> | null = null;
  let bloomNode: ReturnType<typeof bloom> | null = null;
  let pipeline: RenderPipeline | null = null;
  let canvas: HTMLCanvasElement | null = null;
  let intersectionObserver: IntersectionObserver | null = null;
  let resizeObserver: ResizeObserver | null = null;
  let themeObserver: MutationObserver | null = null;
  let unsubscribeState: (() => void) | null = null;
  let schemeQuery: MediaQueryList | null = null;
  let animationFrame = 0;
  let paletteFrame = 0;
  let isRunning = false;
  let isOffscreen = false;
  let previousTimestamp = 0;
  let disposed = false;
  let bloomUsed = false;
  let retriedWithoutBloom = false;
  let forcedBloomFailure = forceBloomFailureRequested();
  let adaptive: AdaptivePixelRatioState = createAdaptivePixelRatio({
    cap: getSpatialDprCap(),
  });
  let appliedDpr = adaptive.ratio;
  let cameraDistance = 5.6;
  let pointerX = 0;
  let pointerY = 0;
  let rotationZ = 0;

  const onChapterEvent = (event: Event) => {
    const chapter = Number((event as CustomEvent<number>).detail);
    if (Number.isFinite(chapter)) setExperienceChapter(chapter);
  };

  const applyPalette = () => {
    accentUniform.value.set(readCssColor("--color-accent", "#F4CB7E"));
    borderUniform.value.set(readCssColor("--color-border", "#9AA6BC"));
    mutedUniform.value.set(readCssColor("--color-text-muted", "#D6CFC1"));
  };

  const schedulePaletteUpdate = () => {
    if (paletteFrame || disposed) return;
    paletteFrame = requestAnimationFrame(() => {
      paletteFrame = 0;
      if (!disposed) applyPalette();
    });
  };

  const disposePost = () => {
    pipeline?.dispose();
    pipeline = null;
    if (scenePass) {
      scenePass.dispose();
      scenePass = null;
    }
    if (bloomNode) {
      // r187 BloomNode owns its render targets and blur/composite materials;
      // RenderPipeline.dispose() does not dispose it.
      bloomNode.dispose();
      bloomNode = null;
    }
  };

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    isRunning = false;
    cancelAnimationFrame(animationFrame);
    if (paletteFrame) {
      cancelAnimationFrame(paletteFrame);
      paletteFrame = 0;
    }
    intersectionObserver?.disconnect();
    intersectionObserver = null;
    resizeObserver?.disconnect();
    resizeObserver = null;
    themeObserver?.disconnect();
    themeObserver = null;
    unsubscribeState?.();
    unsubscribeState = null;
    if (typeof window !== "undefined") {
      window.removeEventListener("hiram-theme-change", schedulePaletteUpdate);
      window.removeEventListener("hiram:chapter", onChapterEvent);
    }
    schemeQuery?.removeEventListener("change", schedulePaletteUpdate);
    schemeQuery = null;
    if (typeof document !== "undefined") {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    }
    canvas?.removeEventListener("webglcontextlost", handleContextLost);
    disposePost();
    for (const geometry of geometries) geometry.dispose();
    geometries.clear();
    for (const material of materials) material.dispose();
    materials.clear();
    scene.clear();
    if (canvas) {
      canvas.dataset.sceneState = "disposed";
      canvas.remove();
    }
    delete container.dataset.sceneSuspended;
    Promise.resolve(renderer.dispose()).catch(() => undefined);
    if (isActiveRuntime()) {
      setExperienceMotionEnabled(false);
    }
  };

  const handleContextLost = (event: Event) => {
    event.preventDefault();
    reportRuntimeError(new Error("Spatial rendering context lost"));
  };

  const shouldSuspend = (): boolean => {
    if (disposed || isOffscreen) return true;
    if (
      typeof document !== "undefined" &&
      document.visibilityState === "hidden"
    ) {
      return true;
    }
    const state = getExperienceState();
    return state.userPaused || state.chapter >= 3 || state.sceneFailed;
  };

  const syncSuspensionView = (): void => {
    if (disposed) return;
    if (getExperienceState().chapter >= 3) {
      container.dataset.sceneSuspended = "true";
    } else {
      delete container.dataset.sceneSuspended;
    }
  };

  const pause = () => {
    if (!isRunning) return;
    isRunning = false;
    cancelAnimationFrame(animationFrame);
  };

  const schedule = () => {
    if (disposed || isRunning || shouldSuspend()) return;
    isRunning = true;
    previousTimestamp = 0;
    animationFrame = requestAnimationFrame(renderFrame);
  };

  const syncLoop = () => {
    syncSuspensionView();
    if (shouldSuspend()) {
      pause();
    } else {
      schedule();
    }
  };

  const resize = () => {
    if (!canvas) return;
    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);
    const dpr = effectivePixelRatio(adaptive, window.devicePixelRatio || 1);
    appliedDpr = dpr;
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);
    const aspect = width / height;
    camera.aspect = aspect;
    cameraDistance = Math.max(5.6, 6.0 / Math.max(aspect, 0.35));
    camera.position.z = cameraDistance;
    camera.updateProjectionMatrix();
    container.dataset.sceneDpr = String(dpr);
  };

  const reportRuntimeError = (error: unknown) => {
    isRunning = false;
    if (isActiveRuntime()) {
      setExperienceSceneFailed(true);
    }
    dispose();
    onError?.(error);
  };

  const renderFrame = (timestamp: number) => {
    if (disposed || !isRunning) return;
    if (shouldSuspend()) {
      isRunning = false;
      return;
    }
    try {
      if (previousTimestamp > 0) {
        const interval = timestamp - previousTimestamp;
        adaptive = nextAdaptivePixelRatio(adaptive, timestamp, interval);
        const nextDpr = effectivePixelRatio(
          adaptive,
          window.devicePixelRatio || 1,
        );
        if (Math.abs(nextDpr - appliedDpr) > 0.001) {
          appliedDpr = nextDpr;
          renderer.setPixelRatio(nextDpr);
          renderer.setSize(
            Math.max(container.clientWidth, 1),
            Math.max(container.clientHeight, 1),
            false,
          );
          container.dataset.sceneDpr = String(nextDpr);
        }
      }
      const delta =
        previousTimestamp === 0
          ? 0
          : Math.min((timestamp - previousTimestamp) / 1000, 0.1);
      previousTimestamp = timestamp;

      const state = getExperienceState();
      const targetPointerX = state.pointer.x;
      const targetPointerY = state.pointer.y;
      pointerX += (targetPointerX - pointerX) * 0.06;
      pointerY += (targetPointerY - pointerY) * 0.06;
      rotationZ += (state.chapter * 0.08 - rotationZ) * 0.03;

      constellation.rotation.y += delta * 0.045;
      constellation.rotation.x = pointerY * 0.12;
      constellation.rotation.z = rotationZ + pointerX * 0.04;
      constellation.position.x = pointerX * 0.18;
      constellation.position.y = -pointerY * 0.12;
      core.rotation.y += delta * 0.12;
      core.rotation.x += delta * 0.05;
      camera.position.x = pointerX * 0.32;
      camera.position.y = -pointerY * 0.22;
      camera.position.z = cameraDistance - state.progress * 0.55;
      camera.lookAt(0, 0, 0);

      if (!pipeline) throw new Error("Spatial pipeline unavailable");
      pipeline.render();
      animationFrame = requestAnimationFrame(renderFrame);
    } catch (error) {
      reportRuntimeError(error);
    }
  };

  const handleVisibilityChange = () => {
    syncLoop();
  };

  const buildPlainPipeline = () => {
    scenePass = pass(scene, camera);
    pipeline = new RenderPipeline(renderer, scenePass);
  };

  const buildBloomPipeline = () => {
    scenePass = pass(scene, camera);
    if (forcedBloomFailure === "construct") {
      forcedBloomFailure = null;
      throw new Error("Forced bloom construction failure for verification");
    }
    const scenePassColor = scenePass.getTextureNode("output");
    bloomNode = bloom(
      scenePassColor,
      BLOOM_STRENGTH,
      BLOOM_RADIUS,
      BLOOM_THRESHOLD,
    );
    const clampedOutput = min(
      scenePassColor.add(bloomNode),
      vec4(OUTPUT_CEILING, OUTPUT_CEILING, OUTPUT_CEILING, 1),
    );
    pipeline = new RenderPipeline(renderer, clampedOutput);
  };

  const renderInitial = (withBloom: boolean) => {
    if (withBloom) {
      // Mark bloom as attempted before construction so a throw from pass(),
      // bloom(), or RenderPipeline construction is routed into the plain
      // no-bloom retry path as well as a first-frame render failure.
      bloomUsed = true;
      buildBloomPipeline();
      if (forcedBloomFailure === "render") {
        forcedBloomFailure = null;
        throw new Error("Forced bloom render failure for verification");
      }
    } else {
      buildPlainPipeline();
    }
    if (!pipeline) throw new Error("Render pipeline was not created");
    pipeline.render();
  };

  const initTimer: { value: ReturnType<typeof setTimeout> | undefined } = {
    value: undefined,
  };
  try {
    await Promise.race([
      renderer.init(),
      new Promise<never>((_, reject) => {
        initTimer.value = setTimeout(
          () => reject(new Error("Spatial renderer initialization timed out")),
          INIT_TIMEOUT_MS,
        );
      }),
    ]);

    if (!isActiveRuntime()) {
      dispose();
      throw new Error("Spatial scene was superseded before initialization");
    }

    canvas = renderer.domElement;
    canvas.setAttribute("aria-hidden", "true");
    canvas.setAttribute("role", "presentation");
    canvas.dataset.sceneState = "loading";
    canvas.addEventListener("webglcontextlost", handleContextLost);
    renderer.setClearColor(0x000000, 0);
    container.dataset.sceneState = "loading";
    container.appendChild(canvas);
    resize();
    applyPalette();

    try {
      renderInitial(allowBloom);
    } catch (error) {
      if (bloomUsed) {
        disposePost();
        bloomUsed = false;
        retriedWithoutBloom = true;
        container.dataset.sceneRetriedBloom = "true";
        renderInitial(false);
      } else {
        throw error;
      }
    }

    const backend = detectBackend(renderer);
    canvas.dataset.sceneState = "ready";

    themeObserver = new MutationObserver(schedulePaletteUpdate);
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    window.addEventListener("hiram-theme-change", schedulePaletteUpdate);
    schemeQuery = window.matchMedia("(prefers-color-scheme: light)");
    schemeQuery.addEventListener("change", schedulePaletteUpdate);

    intersectionObserver = new IntersectionObserver((entries) => {
      isOffscreen = entries.every((entry) => !entry.isIntersecting);
      syncLoop();
    });
    intersectionObserver.observe(container);

    resizeObserver = new ResizeObserver(() => {
      resize();
    });
    resizeObserver.observe(container);

    window.addEventListener("hiram:chapter", onChapterEvent);
    unsubscribeState = subscribeExperienceState(syncLoop);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    container.dataset.sceneBackend = backend;
    container.dataset.sceneBloom = bloomUsed ? "on" : "off";
    if (retriedWithoutBloom) {
      container.dataset.sceneRetriedBloom = "true";
    }
    container.dataset.sceneInstancing = "instanced";
    container.dataset.sceneDpr = String(
      effectivePixelRatio(adaptive, window.devicePixelRatio || 1),
    );
    container.dataset.sceneRepositories = String(spec.summary.repositories);
    container.dataset.sceneOriginals = String(spec.summary.originals);
    container.dataset.sceneForks = String(spec.summary.forks);
    container.dataset.sceneCaseStudies = String(spec.summary.caseStudies);
    container.dataset.sceneCategories = String(spec.summary.categories);
    container.dataset.sceneCaseStudyStates = spec.summary.caseStudyStates;
    container.dataset.sceneD2iTreatment = spec.summary.d2iTreatment;
    container.dataset.sceneState = "ready";

    if (isActiveRuntime()) {
      setExperienceTier(backend);
      setExperienceSceneFailed(false);
      setExperienceMotionEnabled(true);
    }
    onReady?.();
    syncSuspensionView();
    syncLoop();
  } catch (error) {
    if (isActiveRuntime()) {
      setExperienceSceneFailed(true);
    }
    dispose();
    throw error;
  } finally {
    if (initTimer.value) clearTimeout(initTimer.value);
  }

  return {
    backend: detectBackend(renderer),
    dispose,
  };
}
