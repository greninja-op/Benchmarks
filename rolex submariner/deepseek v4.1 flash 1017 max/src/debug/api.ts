import { Raycaster, Vector2, Vector3 } from "three";
import { runtime } from "../core/runtime";
import {
  CHECKPOINTS,
  PHASES,
  TOTAL_SCROLL_VH,
  phaseAt,
  sampleAssembly,
  sampleCamera,
  sampleEnvironment,
  sampleWatchPose,
  createCameraSample,
  createEnvironmentSample,
  createWatchPose,
  type AssemblySample,
} from "../core/timeline";
import { createMechanicalSample, mechanicalStateName, sampleMechanics } from "../core/mechanics";

/* ------------------------------------------------------------------------- */
/* Scroll & progress                                                         */
/* ------------------------------------------------------------------------- */

let scrollSeekLock = false;

const maxScroll = (): number => Math.max(1, document.documentElement.scrollHeight - window.innerHeight);

export const progressFromScroll = (): number => {
  const y = window.scrollY || window.pageYOffset || 0;
  return Math.min(1, Math.max(0, y / maxScroll()));
};

/** Jump the document to a normalized progress. `instant` bypasses smoothing. */
export const seekToProgress = (p: number, instant = true): void => {
  const clamped = Math.min(1, Math.max(0, p));
  const top = clamped * maxScroll();
  scrollSeekLock = true;
  window.scrollTo({ top, behavior: instant ? "auto" : "smooth" });
  runtime.pTarget = clamped;
  if (instant) runtime.p = clamped;
  // release the lock on the next frame so ScrollTrigger updates are ignored once
  window.requestAnimationFrame(() => {
    scrollSeekLock = false;
  });
};

export const isSeeking = (): boolean => scrollSeekLock;

/* ------------------------------------------------------------------------- */
/* Debug API Ã¢â‚¬â€ never mounted in the production UI                           */
/* ------------------------------------------------------------------------- */

export interface CameraMeta {
  position: [number, number, number];
  target: [number, number, number];
  quaternion: [number, number, number, number];
  fov: number;
}

export interface SubmarinerDebugState {
  p: number;
  phase: string;
  phaseIndex: number;
  mechanicalState: string;
  camera: CameraMeta;
  watch: {
    position: [number, number, number];
    rotation: [number, number, number];
    quaternion: [number, number, number, number];
  };
  mechanical: Record<string, number | boolean>;
  environment: Record<string, unknown>;
  assembly: AssemblySample;
  time: { clock: number; elapsed: number; frozen: boolean };
  performance: { fps: number; drawCalls: number; triangles: number; programs: number; frameTimeMs: number };
  viewport: { width: number; height: number; aspect: number; dpr: number; isMobile: boolean };
  entrance: number;
  ready: boolean;
  webgl: string;
}

export interface SubmarinerDebugApi {
  version: string;
  ready: () => boolean;
  seek: (p: number) => SubmarinerDebugState;
  freeze: (frozen: boolean) => void;
  setTime: (seconds: number) => void;
  setQuality: (quality: "cinematic" | "balanced" | "safe") => void;
  state: () => SubmarinerDebugState | null;
  captureMetadata: () => Record<string, unknown> | null;
  checkpoints: () => typeof CHECKPOINTS;
  phases: () => typeof PHASES;
  transformManifest: () => unknown[];
  setComponentVisible: (id: string, visible: boolean) => void;
  setObjectVisibleByName: (name: string, visible: boolean) => void;
  listComponents: () => string[];
  sceneStats: () => unknown;
  raycast: (nx: number, ny: number) => unknown[];
  rendererInfo: () => Record<string, unknown> | null;
}

declare global {
  interface Window {
    __SUBMARINER__?: SubmarinerDebugApi;
    __WATCH_DEBUG__?: SubmarinerDebugApi;
  }
}

const toArray = (v: { x: number; y: number; z: number }): [number, number, number] => [v.x, v.y, v.z];
const quatArray = (q: { x: number; y: number; z: number; w: number }): [number, number, number, number] => [
  q.x,
  q.y,
  q.z,
  q.w,
];

const scratchCam = createCameraSample();
const scratchPose = createWatchPose();
const scratchEnv = createEnvironmentSample();
const scratchMech = createMechanicalSample();
const scratchAssembly: AssemblySample = { frontOpen: 0, rearOpen: 0, spread: 0 };

const setObjectVisibleByName = (name: string, visible: boolean): void => {
  const scene = runtime.debug.scene as import("three").Scene | undefined;
  if (!scene) return;
  scene.traverse((obj) => {
    if (obj.name === name) obj.visible = visible;
  });
};

const setComponentVisible = (id: string, visible: boolean): void => {
  const scene = runtime.debug.scene as import("three").Scene | undefined;
  if (!scene) return;
  scene.traverse((obj) => {
    if ((obj.userData as { componentId?: string }).componentId === id) obj.visible = visible;
  });
};

const sceneTransforms = (): unknown[] => {
  const scene = runtime.debug.scene as import("three").Scene | undefined;
  if (!scene) return [];
  const out: unknown[] = [];
  const pos = new Vector3();
  scene.traverse((obj) => {
    const id = (obj.userData as { componentId?: string }).componentId;
    if (!id) return;
    obj.updateWorldMatrix(true, false);
    obj.getWorldPosition(pos);
    out.push({
      id,
      visible: obj.visible,
      position: [Number(pos.x.toFixed(6)), Number(pos.y.toFixed(6)), Number(pos.z.toFixed(6))],
      quaternion: [obj.quaternion.x, obj.quaternion.y, obj.quaternion.z, obj.quaternion.w],
      matrixWorld: obj.matrixWorld.elements.map((n) => Number(n.toFixed(7))),
    });
  });
  return out;
};

export const debugState = (): SubmarinerDebugState | null => {
  if (!runtime.debug.camera) return null;
  sampleCamera(runtime.p, scratchCam);
  sampleWatchPose(runtime.p, scratchPose);
  sampleEnvironment(runtime.p, scratchEnv);
  sampleMechanics(runtime.p, runtime.clock, scratchMech);
  sampleAssembly(runtime.p, scratchAssembly);
  const camera = runtime.debug.camera as import("three").PerspectiveCamera;
  const gl = runtime.debug.gl as import("three").WebGLRenderer | undefined;
  const phase = phaseAt(runtime.p);
  return {
    p: runtime.p,
    phase: phase.id,
    phaseIndex: phase.index,
    mechanicalState: mechanicalStateName(runtime.p),
    camera: {
      position: toArray(camera.position),
      target: toArray(scratchCam.target),
      quaternion: quatArray(camera.quaternion),
      fov: camera.fov,
    },
    watch: {
      position: toArray(scratchPose.position),
      rotation: [scratchPose.rx, scratchPose.ry, scratchPose.rz],
      quaternion: [0, 0, 0, 1],
    },
    mechanical: {
      secondsAngle: scratchMech.secondsAngle,
      minuteAngle: scratchMech.minuteAngle,
      hourAngle: scratchMech.hourAngle,
      dateIndex: scratchMech.dateIndex,
      dateValue: scratchMech.dateValue,
      crownPull: scratchMech.crownPull,
      crownSpin: scratchMech.crownSpin,
      bezelAngle: scratchMech.bezelAngle,
      run: scratchMech.run,
      secondsRunning: scratchMech.secondsRunning,
    },
    environment: {
      bgTop: `#${scratchEnv.bgTop.getHexString()}`,
      bgBottom: `#${scratchEnv.bgBottom.getHexString()}`,
      keyIntensity: scratchEnv.keyIntensity,
      envIntensity: scratchEnv.envIntensity,
      exposure: scratchEnv.exposure,
      lume: scratchEnv.lume,
      bloom: scratchEnv.bloom,
      waterVisible: scratchEnv.waterVisible,
      underwater: scratchEnv.underwater,
      causticWatch: scratchEnv.causticWatch,
      fogDensity: scratchEnv.fogDensity,
      theme: scratchEnv.theme,
    },
    assembly: { ...scratchAssembly },
    time: { clock: runtime.clock, elapsed: runtime.elapsed, frozen: runtime.frozen },
    performance: {
      fps: Math.round(runtime.fps),
      drawCalls: gl?.info.render.calls ?? 0,
      triangles: gl?.info.render.triangles ?? 0,
      programs: gl?.info.programs?.length ?? 0,
      frameTimeMs: Number(runtime.frameTimeMs.toFixed(2)),
    },
    viewport: {
      width: runtime.width,
      height: runtime.height,
      aspect: runtime.width / Math.max(1, runtime.height),
      dpr: runtime.dpr,
      isMobile: runtime.isMobile,
    },
    entrance: runtime.entrance,
    ready: runtime.ready,
    webgl: gl ? `WebGL2 Ã‚Â· ${gl.capabilities.maxTextureSize}px textures` : "unavailable",
  };
};

let installed = false;

export const installDebugApi = (): void => {
  if (installed || typeof window === "undefined") return;
  installed = true;
  const api: SubmarinerDebugApi = {
    version: "1.0.0",
    ready: () => runtime.ready,
    seek: (p) => {
      runtime.entrance = 1;
      seekToProgress(p, true);
      return debugState()!;
    },
    freeze: (frozen) => {
      runtime.frozen = frozen;
    },
    setTime: (seconds) => {
      runtime.frozenElapsed = seconds;
      if (!runtime.frozen) runtime.elapsed = seconds;
    },
    setQuality: (quality) => {
      void import("./storeQuality").then((m) => m.applyQuality(quality));
    },
    state: () => debugState(),
    captureMetadata: () => {
      const state = debugState();
      if (!state) return null;
      const phase = phaseAt(runtime.p);
      const env = sampleEnvironment(runtime.p, createEnvironmentSample());
      const mech = sampleMechanics(runtime.p, runtime.clock, createMechanicalSample());
      return {
        frameId: `p${Math.round(runtime.p * 1000).toString().padStart(4, "0")}`,
        pdfPage: phase.pdfPage,
        phase: phase.id,
        phaseTitle: phase.title,
        scrollProgress: Number(runtime.p.toFixed(4)),
        camera: state.camera,
        watch: state.watch,
        mechanicalState: state.mechanicalState,
        mechanical: state.mechanical,
        assembly: state.assembly,
        lightingState: {
          keyIntensity: env.keyIntensity,
          fillIntensity: env.fillIntensity,
          rimIntensity: env.rimIntensity,
          envIntensity: env.envIntensity,
          exposure: env.exposure,
          bloom: env.bloom,
          lume: env.lume,
        },
        environmentState: state.environment,
        waterState: {
          visible: env.waterVisible,
          level: env.waterY,
          underwater: env.underwater,
          fogDensity: env.fogDensity,
          caustic: env.causticWatch,
          splash: env.splash,
        },
        typographyState: {
          chapter: phase.id,
          title: phase.title,
        },
        captureResolution: [window.innerWidth, window.innerHeight],
        time: state.time,
        performance: state.performance,
      };
    },
    checkpoints: () => CHECKPOINTS,
    phases: () => PHASES,
    transformManifest: sceneTransforms,
    setComponentVisible,
    setObjectVisibleByName,
    raycast: (nx: number, ny: number) => {
      const scene = runtime.debug.scene as import("three").Scene | undefined;
      const camera = runtime.debug.camera as import("three").PerspectiveCamera | undefined;
      if (!scene || !camera) return [];
      const raycaster = new Raycaster();
      raycaster.setFromCamera(new Vector2(nx, ny), camera);
      const hits = raycaster.intersectObjects(scene.children, true);
      return hits
        .filter((hit) => hit.object.type === "Mesh")
        .slice(0, 8)
        .map((hit) => ({
          object: hit.object.name || hit.object.type,
          type: hit.object.type,
          componentId: (hit.object.userData as { componentId?: string }).componentId ?? null,
          parentName: hit.object.parent?.name ?? null,
          parentComponentId: (hit.object.parent?.userData as { componentId?: string } | undefined)?.componentId ?? null,
          distance: Number(hit.distance.toFixed(4)),
          point: [Number(hit.point.x.toFixed(4)), Number(hit.point.y.toFixed(4)), Number(hit.point.z.toFixed(4))],
        }));
    },
    sceneStats: () => {
      const scene = runtime.debug.scene as import("three").Scene | undefined;
      if (!scene) return { scene: false };
      let count = 0;
      const names: string[] = [];
      scene.traverse((obj) => {
        count++;
        if (names.length < 12) names.push(`${obj.type}:${obj.name}:${JSON.stringify(obj.userData).slice(0, 60)}`);
      });
      return { scene: true, children: scene.children.length, count, names };
    },
    listComponents: () => {
      const scene = runtime.debug.scene as import("three").Scene | undefined;
      if (!scene) return [];
      const ids = new Set<string>();
      scene.traverse((obj) => {
        const id = (obj.userData as { componentId?: string }).componentId;
        if (id) ids.add(id);
      });
      return [...ids];
    },
    rendererInfo: () => {
      const gl = runtime.debug.gl as import("three").WebGLRenderer | undefined;
      if (!gl) return null;
      return {
        ...gl.info,
        capabilities: {
          maxTextureSize: gl.capabilities.maxTextureSize,
          isWebGL2: gl.capabilities.isWebGL2,
        },
        memory: { ...gl.info.memory },
        render: { ...gl.info.render },
      };
    },
  };
  window.__SUBMARINER__ = api;
  window.__WATCH_DEBUG__ = api;
  void import("./storeQuality");
};





