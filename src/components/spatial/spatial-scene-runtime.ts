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

export interface SpatialSceneOptions {
  readonly container: HTMLElement;
  readonly forceWebGL: boolean;
}

export interface SpatialSceneProps {
  readonly onReady?: () => void;
  readonly onError?: (error: unknown) => void;
}

export interface SpatialSceneHandle {
  dispose(): void;
}

export function getSpatialDprCap(): number {
  if (typeof window === "undefined") return 1;
  const cap = window.matchMedia(MOBILE_MEDIA_QUERY).matches
    ? MOBILE_DPR_CAP
    : DESKTOP_DPR_CAP;
  return Math.min(cap, window.devicePixelRatio || 1);
}

/**
 * Creates the spatial scene for one renderer tier.
 *
 * The caller owns the returned handle: `dispose()` releases the renderer, the
 * render pipeline, geometry, materials, observers, listeners, animation frame
 * handles, and the canvas element. A rejected promise means the tier could not
 * start, and every resource allocated before the failure has already been
 * released.
 */
export async function startSpatialScene({
  container,
  forceWebGL,
}: SpatialSceneOptions): Promise<SpatialSceneHandle> {
  const scene = new Scene();
  const camera = new PerspectiveCamera(45, 1, 0.1, 100);
  camera.position.set(0, 0, 3.4);

  const ambientLight = new AmbientLight(0xffffff, 1.5);
  const keyLight = new DirectionalLight(0xe6b45c, 2.4);
  keyLight.position.set(2.5, 3, 4);
  scene.add(ambientLight, keyLight);

  const geometry = new TorusKnotGeometry(0.62, 0.2, 128, 24);
  const material = new MeshStandardNodeMaterial({
    colorNode: mix(
      color(0x2a3550),
      color(0xe6b45c),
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
  let disposed = false;

  const releaseSceneResources = () => {
    geometry.dispose();
    material.dispose();
    scene.clear();
  };

  try {
    await renderer.init();
  } catch (error) {
    releaseSceneResources();
    void renderer.dispose();
    throw error;
  }

  const canvas = renderer.domElement;
  canvas.setAttribute("aria-hidden", "true");
  canvas.setAttribute("role", "presentation");

  const resize = () => {
    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  };

  resize();
  container.appendChild(canvas);

  pipeline = new RenderPipeline(renderer, pass(scene, camera));

  let animationFrame = 0;
  let isRunning = false;
  let isOffscreen = false;
  let isDocumentHidden = document.visibilityState === "hidden";
  let previousTimestamp = 0;

  const renderFrame = (timestamp: number) => {
    if (isOffscreen || isDocumentHidden) {
      isRunning = false;
      return;
    }
    const delta = Math.min((timestamp - previousTimestamp) / 1000, 0.1);
    previousTimestamp = timestamp;
    mesh.rotation.y += delta * 0.25;
    mesh.rotation.x += delta * 0.1;
    pipeline?.render();
    animationFrame = requestAnimationFrame(renderFrame);
  };

  const pause = () => {
    if (!isRunning) return;
    isRunning = false;
    cancelAnimationFrame(animationFrame);
  };

  const schedule = () => {
    if (isRunning || isOffscreen || isDocumentHidden || disposed) return;
    isRunning = true;
    previousTimestamp = performance.now();
    animationFrame = requestAnimationFrame(renderFrame);
  };

  const intersectionObserver = new IntersectionObserver((entries) => {
    isOffscreen = entries.some((entry) => !entry.isIntersecting);
    if (isOffscreen) {
      pause();
    } else {
      schedule();
    }
  });
  intersectionObserver.observe(container);

  const resizeObserver = new ResizeObserver(() => {
    resize();
  });
  resizeObserver.observe(container);

  const handleVisibilityChange = () => {
    isDocumentHidden = document.visibilityState === "hidden";
    if (isDocumentHidden) {
      pause();
    } else {
      schedule();
    }
  };
  document.addEventListener("visibilitychange", handleVisibilityChange);

  schedule();

  return {
    dispose() {
      if (disposed) return;
      disposed = true;
      pause();
      intersectionObserver.disconnect();
      resizeObserver.disconnect();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      releaseSceneResources();
      pipeline?.dispose();
      void renderer.dispose();
      if (canvas.parentNode) {
        canvas.parentNode.removeChild(canvas);
      }
    },
  };
}
