import {
  AmbientLight,
  DirectionalLight,
  Mesh,
  MeshStandardNodeMaterial,
  PerspectiveCamera,
  RenderPipeline,
  Scene,
  TorusKnotGeometry,
  WebGPURenderer,
} from "three/webgpu";
import { color, mix, pass, positionLocal, sin, time } from "three/tsl";

const MOBILE_MEDIA_QUERY = "(max-width: 900px)";
const MOBILE_DPR_CAP = 1.5;
const DESKTOP_DPR_CAP = 2;
const INIT_TIMEOUT_MS = 10_000;

export interface SpatialSceneOptions {
  readonly container: HTMLElement;
  readonly forceWebGL: boolean;
  readonly onReady?: () => void;
  readonly onError?: (error: unknown) => void;
}

export interface SpatialSceneProps {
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

function cssColor(variable: string, fallback: string): string {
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

/**
 * Creates the spatial scene for one renderer tier.
 *
 * The caller owns the returned handle: `dispose()` releases the renderer, the
 * render pipeline, geometry, materials, observers, listeners, animation frame
 * handles, and the canvas element. A rejected promise means the tier could not
 * start, and every resource allocated before the failure has already been
 * released. Post-startup failures (a throwing frame or a lost context) are
 * reported through `onError` after the same teardown.
 */
export async function startSpatialScene({
  container,
  forceWebGL,
  onReady,
  onError,
}: SpatialSceneOptions): Promise<SpatialSceneHandle> {
  const accent = cssColor("--color-accent", "#E6B45C");
  const shade = cssColor("--color-border", "#606C82");

  const scene = new Scene();
  const camera = new PerspectiveCamera(45, 1, 0.1, 100);
  camera.position.set(0, 0, 3.4);

  const ambientLight = new AmbientLight(0xffffff, 1.5);
  const keyLight = new DirectionalLight(accent, 2.4);
  keyLight.position.set(2.5, 3, 4);
  scene.add(ambientLight, keyLight);

  const geometry = new TorusKnotGeometry(0.62, 0.2, 128, 24);
  const material = new MeshStandardNodeMaterial({
    colorNode: mix(
      color(shade),
      color(accent),
      positionLocal.y
        .mul(0.45)
        .add(0.5)
        .add(sin(time.mul(0.18)).mul(0.1)),
    ),
    roughness: 0.55,
    metalness: 0.25,
  });
  const mesh = new Mesh(geometry, material);
  scene.add(mesh);

  const renderer = new WebGPURenderer({
    alpha: true,
    antialias: true,
    forceWebGL,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(getSpatialDprCap());
  renderer.setClearColor(0x000000, 0);

  let pipeline: RenderPipeline | null = null;
  let canvas: HTMLCanvasElement | null = null;
  let intersectionObserver: IntersectionObserver | null = null;
  let resizeObserver: ResizeObserver | null = null;
  let animationFrame = 0;
  let isRunning = false;
  let isOffscreen = false;
  let isDocumentHidden =
    typeof document !== "undefined" && document.visibilityState === "hidden";
  let previousTimestamp = 0;
  let hasRenderedOnce = false;
  let disposed = false;

  const pause = () => {
    if (!isRunning) return;
    isRunning = false;
    cancelAnimationFrame(animationFrame);
  };

  const handleVisibilityChange = () => {
    isDocumentHidden = document.visibilityState === "hidden";
    if (isDocumentHidden) {
      pause();
    } else {
      schedule();
    }
  };

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    pause();
    intersectionObserver?.disconnect();
    resizeObserver?.disconnect();
    document.removeEventListener("visibilitychange", handleVisibilityChange);
    canvas?.removeEventListener("webglcontextlost", handleContextLost);
    geometry.dispose();
    material.dispose();
    scene.clear();
    pipeline?.dispose();
    if (canvas) {
      canvas.dataset.spatialState = "disposed";
      canvas.remove();
    }
    renderer.dispose().catch(() => undefined);
  };

  const handleContextLost = (event: Event) => {
    event.preventDefault();
    onError?.(new Error("Spatial rendering context lost"));
    dispose();
  };

  const renderFrame = (timestamp: number) => {
    if (disposed || !isRunning) return;
    if (isOffscreen || isDocumentHidden) {
      isRunning = false;
      return;
    }
    try {
      const delta = Math.min((timestamp - previousTimestamp) / 1000, 0.1);
      previousTimestamp = timestamp;
      mesh.rotation.y += delta * 0.25;
      mesh.rotation.x += delta * 0.1;
      pipeline?.render();
      if (!hasRenderedOnce) {
        hasRenderedOnce = true;
        if (canvas) canvas.dataset.spatialState = "ready";
        onReady?.();
      }
    } catch (error) {
      isRunning = false;
      onError?.(error);
      dispose();
      return;
    }
    animationFrame = requestAnimationFrame(renderFrame);
  };

  const schedule = () => {
    if (isRunning || isOffscreen || isDocumentHidden || disposed) return;
    isRunning = true;
    previousTimestamp = performance.now();
    animationFrame = requestAnimationFrame(renderFrame);
  };

  const resize = () => {
    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);
    renderer.setPixelRatio(getSpatialDprCap());
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  };

  let initTimer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      renderer.init(),
      new Promise<never>((_, reject) => {
        initTimer = setTimeout(
          () => reject(new Error("Spatial renderer initialization timed out")),
          INIT_TIMEOUT_MS,
        );
      }),
    ]);

    canvas = renderer.domElement;
    canvas.setAttribute("aria-hidden", "true");
    canvas.setAttribute("role", "presentation");
    canvas.dataset.spatialState = "loading";
    canvas.addEventListener("webglcontextlost", handleContextLost);

    resize();
    container.appendChild(canvas);

    pipeline = new RenderPipeline(renderer, pass(scene, camera));

    intersectionObserver = new IntersectionObserver((entries) => {
      isOffscreen = entries.some((entry) => !entry.isIntersecting);
      if (isOffscreen) {
        pause();
      } else {
        schedule();
      }
    });
    intersectionObserver.observe(container);

    resizeObserver = new ResizeObserver(() => {
      resize();
    });
    resizeObserver.observe(container);

    document.addEventListener("visibilitychange", handleVisibilityChange);
    schedule();
  } catch (error) {
    intersectionObserver?.disconnect();
    resizeObserver?.disconnect();
    canvas?.removeEventListener("webglcontextlost", handleContextLost);
    document.removeEventListener("visibilitychange", handleVisibilityChange);
    geometry.dispose();
    material.dispose();
    scene.clear();
    pipeline?.dispose();
    canvas?.remove();
    renderer.dispose().catch(() => undefined);
    throw error;
  } finally {
    if (initTimer) clearTimeout(initTimer);
  }

  return {
    backend: detectBackend(renderer),
    dispose,
  };
}
