"use client";

import {
  BufferGeometry,
  CanvasTexture,
  Color,
  Float32BufferAttribute,
  Group,
  LinearFilter,
  Mesh,
  MeshBasicNodeMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  PointsNodeMaterial,
  Scene,
  SRGBColorSpace,
  TorusGeometry,
  UnsignedByteType,
  WebGPURenderer,
} from "three/webgpu";
import {
  attribute,
  float,
  max,
  mix,
  normalLocal,
  texture,
  uniform,
  uv,
  vec3,
} from "three/tsl";

import {
  decodeAtriumShape,
  loadAtriumPoints,
  type AtriumPointData,
} from "./atrium-points-runtime";
import {
  createAdaptivePixelRatio,
  effectivePixelRatio,
  nextAdaptivePixelRatio,
  type AdaptivePixelRatioState,
} from "@/lib/adaptive-pixel-ratio";
import {
  getExperienceState,
  setExperienceMotionEnabled,
  setExperienceUserPaused,
  subscribeExperienceState,
} from "@/lib/experience-state";

const MOBILE_MEDIA_QUERY = "(max-width: 900px)";
const MOBILE_DPR_CAP = 1.5;
const DESKTOP_DPR_CAP = 2;
const INIT_TIMEOUT_MS = 10_000;
const TEXTURE_SIZE = 1024;
const LUMINANCE_SIZE = 129;
const PLANE_SIZE = 2.4;
const PLANE_SEGMENTS = 96;
const RELIEF_DEPTH = 0.46;
const RELIEF_BIAS = 0.32;

let activePortraitId = 0;
let pendingPortraitDispose: (() => void) | null = null;

/** Cancels a portrait runtime that is still loading or initializing. */
export function cancelActivePortraitScene(): void {
  pendingPortraitDispose?.();
}

export type PortraitBackend = "webgpu" | "webgl2";

export interface PortraitSceneOptions {
  readonly container: HTMLElement;
  readonly forceWebGL: boolean;
  readonly source: string;
  readonly pointsSource?: string;
  readonly onReady?: () => void;
  readonly onError?: (error: unknown) => void;
}

export interface PortraitSceneHandle {
  readonly backend: PortraitBackend;
  dispose(): void;
}

function getPortraitDprCap(): number {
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

function detectBackend(renderer: WebGPURenderer): PortraitBackend {
  const backend = renderer.backend as { isWebGPUBackend?: boolean };
  return backend.isWebGPUBackend === true ? "webgpu" : "webgl2";
}

function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

interface PreparedPortrait {
  readonly texture: CanvasTexture;
  readonly luminance: Float32Array;
}

/**
 * Decodes the portrait image once, producing both the sRGB texture and a
 * coarse luminance grid used to displace the portrait plane's vertices.
 */
async function preparePortrait(source: string): Promise<PreparedPortrait> {
  const image = new Image();
  image.decoding = "async";
  image.src = source;
  await image.decode();

  const textureCanvas = document.createElement("canvas");
  textureCanvas.width = TEXTURE_SIZE;
  textureCanvas.height = TEXTURE_SIZE;
  const textureContext = textureCanvas.getContext("2d");
  if (!textureContext) {
    throw new Error("Portrait 2D texture context unavailable");
  }
  textureContext.drawImage(image, 0, 0, TEXTURE_SIZE, TEXTURE_SIZE);

  const luminanceCanvas = document.createElement("canvas");
  luminanceCanvas.width = LUMINANCE_SIZE;
  luminanceCanvas.height = LUMINANCE_SIZE;
  const luminanceContext = luminanceCanvas.getContext("2d", {
    willReadFrequently: true,
  });
  if (!luminanceContext) {
    throw new Error("Portrait luminance context unavailable");
  }
  luminanceContext.drawImage(image, 0, 0, LUMINANCE_SIZE, LUMINANCE_SIZE);
  const pixels = luminanceContext.getImageData(
    0,
    0,
    LUMINANCE_SIZE,
    LUMINANCE_SIZE,
  ).data;
  const luminance = new Float32Array(LUMINANCE_SIZE * LUMINANCE_SIZE);
  for (let index = 0; index < luminance.length; index += 1) {
    const offset = index * 4;
    luminance[index] =
      (0.2126 * (pixels[offset] ?? 0) +
        0.7152 * (pixels[offset + 1] ?? 0) +
        0.0722 * (pixels[offset + 2] ?? 0)) /
      255;
  }

  const textureCanvasTexture = new CanvasTexture(textureCanvas);
  textureCanvasTexture.colorSpace = SRGBColorSpace;
  textureCanvasTexture.minFilter = LinearFilter;
  textureCanvasTexture.magFilter = LinearFilter;
  textureCanvasTexture.generateMipmaps = false;
  textureCanvasTexture.needsUpdate = true;
  return { texture: textureCanvasTexture, luminance };
}

function buildReliefGeometry(luminance: Float32Array): PlaneGeometry {
  const geometry = new PlaneGeometry(
    PLANE_SIZE,
    PLANE_SIZE,
    PLANE_SEGMENTS,
    PLANE_SEGMENTS,
  );
  const position = geometry.getAttribute("position");
  for (let index = 0; index < position.count; index += 1) {
    const x = position.getX(index);
    const y = position.getY(index);
    const u = Math.max(0, Math.min(1, x / PLANE_SIZE + 0.5));
    const v = Math.max(0, Math.min(1, y / PLANE_SIZE + 0.5));
    const sampleX = Math.round(u * (LUMINANCE_SIZE - 1));
    const sampleY = Math.round((1 - v) * (LUMINANCE_SIZE - 1));
    const luma = luminance[sampleY * LUMINANCE_SIZE + sampleX] ?? 0.5;
    position.setZ(index, (luma - RELIEF_BIAS) * RELIEF_DEPTH);
  }
  position.needsUpdate = true;
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Creates the `/welcome` depth-relief portrait for one renderer tier.
 *
 * The caller owns the returned handle. `dispose()` releases all geometry,
 * materials, the portrait texture, observers, listeners, frame handles, the
 * renderer, and the canvas element.
 */
export async function startPortraitScene({
  container,
  forceWebGL,
  source,
  pointsSource,
  onReady,
  onError,
}: PortraitSceneOptions): Promise<PortraitSceneHandle> {
  const runtimeId = activePortraitId + 1;
  activePortraitId = runtimeId;
  const isActiveRuntime = (): boolean => runtimeId === activePortraitId;
  const isMobile =
    typeof window !== "undefined" &&
    window.matchMedia(MOBILE_MEDIA_QUERY).matches;

  const geometries = new Set<BufferGeometry>();
  const materials = new Set<MeshBasicNodeMaterial | PointsNodeMaterial>();
  let portraitTexture: CanvasTexture | null = null;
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
  let elapsed = 0;
  let disposed = false;

  const accentUniform = uniform(
    new Color(readCssColor("--color-accent", "#F4CB7E")),
  );
  const borderUniform = uniform(
    new Color(readCssColor("--color-border", "#9AA6BC")),
  );

  const renderer = new WebGPURenderer({
    alpha: true,
    antialias: !isMobile,
    outputBufferType: UnsignedByteType,
    forceWebGL,
    powerPreference: "high-performance",
  });

  const scene = new Scene();
  const camera = new PerspectiveCamera(38, 1, 0.1, 100);
  camera.position.set(0, 0, 4.15);

  const portraitGroup = new Group();
  scene.add(portraitGroup);

  let haloMesh: Mesh | null = null;
  let outerHaloMesh: Mesh | null = null;
  let pointsMesh: Points | null = null;
  let atriumData: AtriumPointData | null = null;
  let atriumGeometry: BufferGeometry | null = null;
  let atriumMaterial: PointsNodeMaterial | null = null;
  let atriumPointsMesh: Points | null = null;
  let atriumPositions: Float32Array | null = null;
  let atriumTarget: Float32Array | null = null;
  let atriumStation = -1;
  let atriumEntrance = 0;

  let adaptive: AdaptivePixelRatioState = createAdaptivePixelRatio({
    cap: getPortraitDprCap(),
  });
  let appliedDpr = adaptive.ratio;
  let pointerX = 0;
  let pointerY = 0;
  let targetPointerX = 0;
  let targetPointerY = 0;

  const applyPalette = () => {
    accentUniform.value.set(readCssColor("--color-accent", "#F4CB7E"));
    borderUniform.value.set(readCssColor("--color-border", "#9AA6BC"));
  };

  const schedulePaletteUpdate = () => {
    if (paletteFrame || disposed) return;
    paletteFrame = requestAnimationFrame(() => {
      paletteFrame = 0;
      if (!disposed) applyPalette();
    });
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
      window.removeEventListener("pointermove", handlePointerMove);
    }
    schemeQuery?.removeEventListener("change", schedulePaletteUpdate);
    schemeQuery = null;
    if (typeof document !== "undefined") {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    }
    canvas?.removeEventListener("webglcontextlost", handleContextLost);
    for (const geometry of geometries) geometry.dispose();
    geometries.clear();
    for (const material of materials) material.dispose();
    materials.clear();
    atriumGeometry?.dispose();
    atriumGeometry = null;
    atriumMaterial?.dispose();
    atriumMaterial = null;
    atriumData = null;
    atriumPositions = null;
    atriumTarget = null;
    atriumPointsMesh = null;
    portraitTexture?.dispose();
    portraitTexture = null;
    scene.clear();
    if (canvas) {
      canvas.remove();
      canvas = null;
    }
    delete container.dataset.portraitState;
    delete container.dataset.portraitReady;
    delete container.dataset.portraitBackend;
    delete container.dataset.portraitDpr;
    delete container.dataset.portraitPaused;
    delete container.dataset.portraitSuspended;
    delete container.dataset.portraitModel;
    delete container.dataset.atriumPoints;
    delete container.dataset.atriumStation;
    Promise.resolve(renderer.dispose()).catch(() => undefined);
    if (pendingPortraitDispose === dispose) pendingPortraitDispose = null;
    if (isActiveRuntime()) {
      setExperienceMotionEnabled(false);
      setExperienceUserPaused(false);
    }
  };
  pendingPortraitDispose = dispose;

  const handleContextLost = (event: Event) => {
    event.preventDefault();
    reportRuntimeError(new Error("Portrait rendering context lost"));
  };

  const handlePointerMove = (event: PointerEvent) => {
    if (event.pointerType === "touch") return;
    const width = Math.max(window.innerWidth, 1);
    const height = Math.max(window.innerHeight, 1);
    targetPointerX = Math.max(-1, Math.min(1, (event.clientX / width) * 2 - 1));
    targetPointerY = Math.max(-1, Math.min(1, (event.clientY / height) * 2 - 1));
  };

  const shouldSuspend = (): boolean => {
    if (disposed || isOffscreen) return true;
    if (getExperienceState().userPaused) return true;
    return (
      typeof document !== "undefined" &&
      document.visibilityState === "hidden"
    );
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

  const syncAtriumStation = () => {
    if (disposed || !atriumData || !atriumTarget) return;
    const station = getExperienceState().atriumStation;
    if (station === atriumStation) return;
    atriumStation = station;
    const shapeIndex = Math.min(
      station,
      Math.max(atriumData.shapes.length - 1, 0),
    );
    const shape = atriumData.shapes[shapeIndex];
    if (shape) decodeAtriumShape(shape, atriumTarget);
    container.dataset.atriumStation = String(station);
  };

  const syncLoop = () => {
    if (disposed) return;
    if (getExperienceState().userPaused) {
      container.dataset.portraitPaused = "true";
    } else {
      delete container.dataset.portraitPaused;
    }
    if (shouldSuspend()) {
      pause();
      container.dataset.portraitSuspended = "true";
    } else {
      delete container.dataset.portraitSuspended;
      schedule();
    }
  };

  const syncAdaptiveCap = () => {
    const cap = getPortraitDprCap();
    if (Math.abs(cap - adaptive.options.cap) <= 0.001) return;
    adaptive = {
      ...adaptive,
      ratio: Math.min(adaptive.ratio, cap),
      options: {
        ...adaptive.options,
        cap,
        floor: Math.min(adaptive.options.floor, cap),
      },
    };
  };

  const resize = () => {
    if (!canvas) return;
    syncAdaptiveCap();
    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);
    const dpr = effectivePixelRatio(adaptive, window.devicePixelRatio || 1);
    appliedDpr = dpr;
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);
    const aspect = width / height;
    camera.aspect = aspect;
    camera.position.z = Math.max(4.15, 3.95 / Math.max(aspect, 0.4));
    camera.updateProjectionMatrix();
    container.dataset.portraitDpr = String(dpr);
  };

  const reportRuntimeError = (error: unknown) => {
    if (disposed) return;
    isRunning = false;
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
          container.dataset.portraitDpr = String(nextDpr);
        }
      }
      const delta =
        previousTimestamp === 0
          ? 0
          : Math.min((timestamp - previousTimestamp) / 1000, 0.1);
      previousTimestamp = timestamp;
      elapsed += delta;

      if (atriumData && atriumPositions && atriumTarget && atriumGeometry) {
        syncAtriumStation();
        atriumEntrance = Math.min(1, atriumEntrance + delta * 0.45);
        const ease = 0.012 + atriumEntrance * 0.055;
        const positions = atriumPositions;
        const target = atriumTarget;
        for (let index = 0; index < positions.length; index += 1) {
          positions[index] =
            (positions[index] ?? 0) +
            ((target[index] ?? 0) - (positions[index] ?? 0)) * ease;
        }
        atriumGeometry.getAttribute("position").needsUpdate = true;
      }

      pointerX += (targetPointerX - pointerX) * 0.06;
      pointerY += (targetPointerY - pointerY) * 0.06;

      portraitGroup.rotation.y =
        pointerX * 0.16 + Math.sin(elapsed * 0.22) * 0.05;
      portraitGroup.rotation.x =
        -pointerY * 0.11 + Math.sin(elapsed * 0.17) * 0.02;
      portraitGroup.position.x = pointerX * 0.04;
      portraitGroup.position.y = -pointerY * 0.03;
      camera.position.x = pointerX * 0.14;
      camera.position.y = -pointerY * 0.1;
      camera.lookAt(0, 0, 0);
      if (haloMesh) haloMesh.rotation.z = elapsed * 0.05;
      if (outerHaloMesh) outerHaloMesh.rotation.z = -elapsed * 0.035;
      if (pointsMesh) pointsMesh.rotation.z = elapsed * 0.018;

      renderer.render(scene, camera);
      animationFrame = requestAnimationFrame(renderFrame);
    } catch (error) {
      reportRuntimeError(error);
    }
  };

  const handleVisibilityChange = () => {
    syncLoop();
  };

  const initTimer: { value: ReturnType<typeof setTimeout> | undefined } = {
    value: undefined,
  };

  try {
    let prepared: PreparedPortrait;
    try {
      prepared = await preparePortrait(source);
    } catch {
      const assetError = new Error("Portrait image failed to load or decode");
      assetError.name = "PortraitAssetError";
      throw assetError;
    }
    portraitTexture = prepared.texture;
    if (!isActiveRuntime() || disposed) {
      dispose();
      throw new Error("Portrait scene was superseded before initialization");
    }

    const reliefGeometry = buildReliefGeometry(prepared.luminance);
    geometries.add(reliefGeometry);
    const sampled = texture(portraitTexture, uv());
    const lightDirection = vec3(-0.353, 0.505, 0.788);
    const lambert = max(normalLocal.dot(lightDirection), float(0.18));
    const portraitMaterial = new MeshBasicNodeMaterial();
    portraitMaterial.colorNode = sampled.rgb
      .mul(mix(float(0.58), float(1.1), lambert))
      .add(accentUniform.mul(lambert.mul(0.05)));
    materials.add(portraitMaterial);
    const portrait = new Mesh(reliefGeometry, portraitMaterial);
    portrait.name = "welcome-portrait-relief";
    portraitGroup.add(portrait);

    const haloGeometry = new TorusGeometry(1.42, 0.006, 6, 120);
    geometries.add(haloGeometry);
    const haloMaterial = new MeshBasicNodeMaterial({
      colorNode: accentUniform,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    materials.add(haloMaterial);
    haloMesh = new Mesh(haloGeometry, haloMaterial);
    haloMesh.name = "welcome-portrait-halo";
    haloMesh.position.z = -0.28;
    haloMesh.rotation.x = 0.34;
    portraitGroup.add(haloMesh);

    const outerHaloGeometry = new TorusGeometry(1.72, 0.004, 6, 120);
    geometries.add(outerHaloGeometry);
    const outerHaloMaterial = new MeshBasicNodeMaterial({
      colorNode: borderUniform,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
    });
    materials.add(outerHaloMaterial);
    outerHaloMesh = new Mesh(outerHaloGeometry, outerHaloMaterial);
    outerHaloMesh.position.z = -0.5;
    outerHaloMesh.rotation.x = -0.48;
    outerHaloMesh.rotation.y = 0.3;
    portraitGroup.add(outerHaloMesh);

    const pointCount = isMobile ? 26 : 60;
    const random = seededRandom(0xa7710a);
    const pointPositions = new Float32Array(pointCount * 3);
    for (let index = 0; index < pointCount; index += 1) {
      const radius = 1.1 + random() * 1.15;
      const angle = random() * Math.PI * 2;
      pointPositions[index * 3] = Math.cos(angle) * radius;
      pointPositions[index * 3 + 1] = Math.sin(angle) * radius * 0.95;
      pointPositions[index * 3 + 2] = -0.55 + random() * 1.2;
    }
    const pointsGeometry = new BufferGeometry();
    pointsGeometry.setAttribute(
      "position",
      new Float32BufferAttribute(pointPositions, 3),
    );
    geometries.add(pointsGeometry);
    const pointsMaterial = new PointsNodeMaterial({
      colorNode: mix(borderUniform, accentUniform, float(0.45)),
      size: 0.032,
      transparent: true,
      opacity: 0.6,
      depthWrite: false,
    });
    materials.add(pointsMaterial);
    pointsMesh = new Points(pointsGeometry, pointsMaterial);
    pointsMesh.name = "welcome-portrait-particles";
    portraitGroup.add(pointsMesh);

    if (pointsSource) {
      atriumData = await loadAtriumPoints(pointsSource);
      const firstShape = atriumData.shapes[0];
      if (!firstShape) throw new Error("Atrium point binary has no shapes");
      const count = atriumData.count;
      atriumPositions = new Float32Array(count * 3);
      atriumTarget = new Float32Array(count * 3);
      decodeAtriumShape(firstShape, atriumTarget);
      // Entrance: points begin as a loose swirl and gather into the portrait.
      const pointRandom = seededRandom(0xa71b1);
      for (let index = 0; index < count; index += 1) {
        const offset = index * 3;
        const angle = pointRandom() * Math.PI * 2;
        const radius = 0.45 + pointRandom() * 1.05;
        atriumPositions[offset] = Math.cos(angle) * radius;
        atriumPositions[offset + 1] = Math.sin(angle) * radius * 0.72;
        atriumPositions[offset + 2] = (pointRandom() - 0.5) * 0.6;
      }
      const luminance = new Float32Array(count);
      for (let index = 0; index < count; index += 1) {
        luminance[index] = (firstShape.luminance[index] ?? 0) / 255;
      }
      atriumGeometry = new BufferGeometry();
      atriumGeometry.setAttribute(
        "position",
        new Float32BufferAttribute(atriumPositions, 3),
      );
      atriumGeometry.setAttribute(
        "aLum",
        new Float32BufferAttribute(luminance, 1),
      );
      atriumMaterial = new PointsNodeMaterial({
        colorNode: mix(
          borderUniform,
          accentUniform,
          attribute("aLum", "float").mul(0.65),
        ),
        size: 0.018,
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
      });
      atriumPointsMesh = new Points(atriumGeometry, atriumMaterial);
      atriumPointsMesh.name = "atrium-point-cloud";
      atriumPointsMesh.frustumCulled = false;
      portraitGroup.add(atriumPointsMesh);
      container.dataset.atriumPoints = String(count);
    }

    await Promise.race([
      renderer.init(),
      new Promise<never>((_, reject) => {
        initTimer.value = setTimeout(
          () => reject(new Error("Portrait renderer initialization timed out")),
          INIT_TIMEOUT_MS,
        );
      }),
    ]);

    if (!isActiveRuntime() || disposed) {
      dispose();
      throw new Error("Portrait scene was superseded before initialization");
    }

    canvas = renderer.domElement;
    canvas.setAttribute("aria-hidden", "true");
    canvas.setAttribute("role", "presentation");
    canvas.addEventListener("webglcontextlost", handleContextLost);
    renderer.setClearColor(0x000000, 0);
    container.appendChild(canvas);
    resize();
    applyPalette();
    renderer.render(scene, camera);

    const backend = detectBackend(renderer);

    themeObserver = new MutationObserver(schedulePaletteUpdate);
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    window.addEventListener("hiram-theme-change", schedulePaletteUpdate);
    schemeQuery = window.matchMedia("(prefers-color-scheme: light)");
    schemeQuery.addEventListener("change", schedulePaletteUpdate);
    if (!isMobile) {
      window.addEventListener("pointermove", handlePointerMove, {
        passive: true,
      });
    }

    intersectionObserver = new IntersectionObserver((entries) => {
      isOffscreen = entries.every((entry) => !entry.isIntersecting);
      syncLoop();
    });
    intersectionObserver.observe(container);

    resizeObserver = new ResizeObserver(() => {
      resize();
    });
    resizeObserver.observe(container);

    unsubscribeState = subscribeExperienceState(() => {
      syncAtriumStation();
      syncLoop();
    });
    document.addEventListener("visibilitychange", handleVisibilityChange);

    container.dataset.portraitState = "ready";
    container.dataset.portraitReady = "true";
    container.dataset.portraitBackend = backend;
    container.dataset.portraitDpr = String(
      effectivePixelRatio(adaptive, window.devicePixelRatio || 1),
    );
    container.dataset.portraitModel = "depth-relief";
    if (isActiveRuntime()) {
      setExperienceUserPaused(false);
      setExperienceMotionEnabled(true);
    }
    onReady?.();
    syncLoop();
  } catch (error) {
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
