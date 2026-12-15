import * as THREE from 'three';
import { sceneApi } from './scene/sceneApi';
import { projectionState } from './timeline/projection';
import {
  clockAngles,
  crownStateAt,
  dateStateAt,
  bezelStateAt,
  formatClock,
  lumeLevelAt,
  stateAt,
  BASE_CLOCK_SECONDS,
} from './timeline/mechanics';
import { cameraAt, environmentAt, rootAt } from './timeline/choreography';
import { CHECKPOINTS, PHASES, phaseAt, clamp01 } from './timeline/phases';
import {
  effectiveProgress,
  finishIntro,
  pauseAmbientClock,
  resumeAmbientClock,
  runtime,
  setAmbientClock,
  snapProgress,
  startRuntimeClock,
} from './timeline/runtime';
import { WATCH } from './watch/exterior';

export interface InspectApi {
  isReady: boolean;
  ready: Promise<void>;
  viewpoints: string[];
  checkpoints: typeof CHECKPOINTS;
  phases: typeof PHASES;
  seek: (p: number, opts?: { release?: boolean }) => ReturnType<InspectApi['getState']>;
  setPose: (p: number, scrollTop?: boolean) => ReturnType<InspectApi['getState']>;
  seekPhase: (id: string, local?: number) => ReturnType<InspectApi['getState']>;
  releaseLock: () => void;
  restartIntro: () => void;
  finishIntro: () => void;
  setClock: (seconds: number) => void;
  pauseAmbient: () => void;
  resumeAmbient: () => void;
  toggleAnnotations: (show?: boolean) => boolean;
  setReducedMotion: (on: boolean) => void;
  getState: () => Record<string, unknown>;
  getStats: () => Record<string, unknown>;
  probePixels: () => Record<string, unknown>;
  getAnchors: () => typeof projectionState.anchors;
  screenshotReady: () => Promise<void>;
  scrollToPhase: (id: string) => void;
}

let readyResolve: (() => void) | null = null;
const readyPromise = new Promise<void>((resolve) => {
  readyResolve = resolve;
});
let readyResolved = false;

function vec(v: THREE.Vector3) {
  return { x: +v.x.toFixed(6), y: +v.y.toFixed(6), z: +v.z.toFixed(6) };
}
function quat(q: THREE.Quaternion) {
  return { x: +q.x.toFixed(6), y: +q.y.toFixed(6), z: +q.z.toFixed(6), w: +q.w.toFixed(6) };
}
function col(c: THREE.Color) {
  return `#${c.getHexString()}`;
}

function scrollRange() {
  const start = runtime.scrollStart || 0;
  const end = runtime.scrollEnd && runtime.scrollEnd > start ? runtime.scrollEnd : Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  return { start, end };
}

function seek(p: number, opts: { release?: boolean } = {}) {
  const x = clamp01(p);
  finishIntro(true);
  const minP = runtime.scrollMinP;
  if (x < minP - 1e-5) {
    runtime.lockP = opts.release ? null : x;
    runtime.progress = x;
    runtime.target = minP;
    const { start } = scrollRange();
    window.scrollTo({ top: start, behavior: 'instant' as ScrollBehavior });
    requestAnimationFrame(() => {
      if (runtime.lockP !== null) {
        runtime.progress = x;
      }
    });
  } else {
    runtime.lockP = null;
    const { start, end } = scrollRange();
    const s = (x - minP) / (1 - minP);
    window.scrollTo({ top: start + clamp01(s) * (end - start), behavior: 'instant' as ScrollBehavior });
    runtime.target = x;
    runtime.progress = x;
    // ScrollTrigger computes progress from integer scroll offsets and can land
    // a few 1e-5 below a chapter boundary. Restore the exact requested seek in
    // the next frame; a subsequent user scroll will take over normally.
    requestAnimationFrame(() => {
      if (runtime.lockP === null) {
        runtime.target = x;
        runtime.progress = x;
      }
    });
  }
  return api.getState();
}

function seekPhase(id: string, local = 0) {
  const phase = PHASES.find((p) => p.id === id);
  if (!phase) return api.getState();
  const p = phase.start + clamp01(local) * (phase.end - phase.start);
  return seek(Math.max(runtime.scrollMinP, p));
}

const api: InspectApi = {
  isReady: false,
  ready: readyPromise,
  viewpoints: CHECKPOINTS.map((c) => `p${Math.round(c.p * 1000).toString().padStart(4, '0')}`),
  checkpoints: CHECKPOINTS,
  phases: PHASES,
  seek,
  setPose(p: number, scrollTop = true) {
    finishIntro(true);
    const x = clamp01(p);
    runtime.lockP = x;
    runtime.progress = x;
    runtime.target = x;
    if (scrollTop) window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    return api.getState();
  },
  seekPhase,
  releaseLock() {
    runtime.lockP = null;
  },
  restartIntro() {
    finishIntro(true);
  },
  finishIntro() {
    finishIntro(true);
    snapProgress(Math.max(runtime.progress, runtime.scrollMinP));
  },
  setClock(seconds: number) {
    finishIntro(true);
    setAmbientClock(seconds);
  },
  pauseAmbient() {
    pauseAmbientClock();
  },
  resumeAmbient() {
    resumeAmbientClock();
  },
  toggleAnnotations(show?: boolean) {
    runtime.annotationsVisible = show ?? !runtime.annotationsVisible;
    runtime.annotationsManuallySet = true;
    return runtime.annotationsVisible;
  },
  setReducedMotion(on: boolean) {
    runtime.reducedMotion = on;
    window.dispatchEvent(new CustomEvent('submariner:reduced', { detail: on }));
  },
  getAnchors() {
    return projectionState.anchors;
  },
  getState() {
    const p = effectiveProgress();
    const phase = phaseAt(p);
    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    const cam = sceneApi.lastPose ?? cameraAt(p, runtime.time, aspect);
    const rootPose = rootAt(p, aspect);
    const env = environmentAt(p);
    const crown = crownStateAt(p);
    const date = dateStateAt(p);
    const bezel = bezelStateAt(p);
    const total = BASE_CLOCK_SECONDS + runtime.ambientSeconds + crown.setOffsetMinutes * 60;
    const angles = clockAngles(total);
    const state = stateAt(p);
    const root = sceneApi.watch?.root;
    return {
      ready: runtime.ready,
      progress: +p.toFixed(6),
      target: +runtime.target.toFixed(6),
      scrollY: +window.scrollY.toFixed(2),
      phase: phase.id,
      phaseIndex: phase.index,
      phaseTitle: phase.title,
      pdfPage: phase.pdfPage,
      mechanicalState: state,
      mechanicalLabel: state,
      date: { day: date.day, index: +date.index.toFixed(4), stepping: date.stepping },
      crown: {
        extensionMm: +crown.extensionMm.toFixed(3),
        rotationTurns: +crown.rotationTurns.toFixed(4),
        setOffsetMinutes: +crown.setOffsetMinutes.toFixed(3),
        secondsStopped: crown.secondsStopped,
        sealed: crown.sealed,
      },
      bezel: {
        displayDegrees: +bezel.displayDegrees.toFixed(3),
        clicks: bezel.clicks,
        resetting: bezel.resetting,
      },
      clock: {
        totalSeconds: +total.toFixed(3),
        formatted: formatClock(total),
        hourAngleDeg: +((angles.hour * 180) / Math.PI).toFixed(3),
        minuteAngleDeg: +((angles.minute * 180) / Math.PI).toFixed(3),
        secondsAngleDeg: +((angles.seconds * 180) / Math.PI).toFixed(3),
        ambientSeconds: +runtime.ambientSeconds.toFixed(3),
      },
      camera: {
        position: vec(cam.position),
        target: vec(cam.target),
        quaternion: quat(cam.quaternion),
        fov: +cam.fov.toFixed(3),
      },
      watch: {
        position: vec(root?.position ?? rootPose.position),
        quaternion: quat(root?.quaternion ?? rootPose.quaternion),
        rootPositionDerived: vec(rootPose.position),
      },
      environment: {
        preset: env.envPreset,
        top: col(env.top),
        bottom: col(env.bottom),
        glow: col(env.glow),
        envIntensity: +env.envIntensity.toFixed(3),
        exposure: +env.exposure.toFixed(3),
        keyIntensity: +env.keyIntensity.toFixed(3),
        fillIntensity: +env.fillIntensity.toFixed(3),
        rimIntensity: +env.rimIntensity.toFixed(3),
        caustic: +env.caustic.toFixed(3),
        rays: +env.rays.toFixed(3),
        lume: +lumeLevelAt(p).toFixed(4),
        waterVisible: +env.waterVisible.toFixed(3),
        waterMix: +env.waterMix.toFixed(3),
        underwater: env.underwater,
      },
      water: {
        visible: !!sceneApi.water?.group.visible,
        surfaceVisible: !!sceneApi.water?.surface.visible,
        surfaceOpacity: +((sceneApi.water?.surface.material as THREE.ShaderMaterial)?.uniforms?.uSurfaceOpacity?.value ?? 0),
        impact: +((sceneApi.water?.surface.material as THREE.ShaderMaterial)?.uniforms?.uImpact?.value ?? 0),
      },
      cameraPose: {
        lensRendered: sceneApi.lensRendered,
        lensFovDeg: +sceneApi.lensFov.toFixed(4),
        lensRadiusM: WATCH.lensRadius,
        magnification: 2.5,
      },
      runtime: {
        frozen: runtime.frozen,
        time: +runtime.time.toFixed(3),
        introT: +runtime.introT.toFixed(4),
        introDone: runtime.introDone,
        lockP: runtime.lockP,
        reducedMotion: runtime.reducedMotion,
        annotations: runtime.annotationsVisible,
        fps: +runtime.fps.toFixed(1),
        envReady: runtime.ready,
      },
      anchors: projectionState.anchors.filter((a) => a.visible).map((a) => a.id),
    };
  },
  getStats() {
    const gl = sceneApi.gl;
    const watch = sceneApi.watch;
    let rendererName = 'unknown';
    let webglVersion = 'unknown';
    if (gl) {
      const ctx = gl.getContext();
      webglVersion = String(ctx.getParameter(ctx.VERSION));
      const dbg = ctx.getExtension('WEBGL_debug_renderer_info');
      if (dbg) rendererName = String(ctx.getParameter(dbg.UNMASKED_RENDERER_WEBGL));
      else rendererName = String(ctx.getParameter(ctx.RENDERER));
    }
    const info = gl?.info;
    return {
      renderer: rendererName,
      webglVersion,
      drawCalls: info?.render.calls ?? 0,
      triangles: info?.render.triangles ?? 0,
      points: info?.render.points ?? 0,
      lines: info?.render.lines ?? 0,
      programs: info?.programs?.length ?? 0,
      geometries: info?.memory.geometries ?? 0,
      textures: info?.memory.textures ?? 0,
      watchMeshes: watch?.stats.meshes ?? 0,
      watchTriangles: watch?.stats.triangles ?? 0,
      watchByAssembly: watch?.stats.byAssembly ?? {},
      watchByAssemblyMeshes: watch?.stats.byAssemblyMeshes ?? {},
      pixelRatio: gl?.getPixelRatio() ?? 0,
      canvas: gl ? { width: gl.domElement.width, height: gl.domElement.height, cssWidth: gl.domElement.clientWidth, cssHeight: gl.domElement.clientHeight } : null,
      fps: +runtime.fps.toFixed(1),
      lastFrameMs: +runtime.lastFrameMs.toFixed(2),
      renderSetupMs: +sceneApi.renderMs.toFixed(2),
      frameIndex: sceneApi.frameIndex,
      envPreset: sceneApi.envPreset,
      lensRendered: sceneApi.lensRendered,
      lensFovDeg: +sceneApi.lensFov.toFixed(4),
      ua: navigator.userAgent,
    };
  },
  probePixels() {
    const gl = sceneApi.gl;
    if (!gl) return { error: 'no renderer' };
    const ctx = gl.getContext();
    const w = gl.domElement.width;
    const h = gl.domElement.height;
    const px = new Uint8Array(w * h * 4);
    ctx.readPixels(0, 0, w, h, ctx.RGBA, ctx.UNSIGNED_BYTE, px);
    let black = 0;
    let white = 0;
    let transparent = 0;
    let sumLuma = 0;
    let minL = 255;
    let maxL = 0;
    const colors = new Set<number>();
    const total = w * h;
    for (let i = 0; i < px.length; i += 4) {
      const r = px[i];
      const g = px[i + 1];
      const b = px[i + 2];
      const a = px[i + 3];
      const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      sumLuma += l;
      if (l < minL) minL = l;
      if (l > maxL) maxL = l;
      if (r <= 1 && g <= 1 && b <= 1) black++;
      if (r >= 254 && g >= 254 && b >= 254) white++;
      if (a < 250) transparent++;
      if (colors.size < 5000) colors.add((r >> 3) << 10 | (g >> 3) << 5 | (b >> 3));
    }
    const mean = sumLuma / total;
    let variance = 0;
    // Second pass for standard deviation.
    for (let i = 0; i < px.length; i += 4) {
      const l = 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2];
      variance += (l - mean) ** 2;
    }
    const stdDev = Math.sqrt(variance / total);
    return {
      width: w,
      height: h,
      meanLuma: +mean.toFixed(2),
      stdDevLuma: +stdDev.toFixed(2),
      minLuma: +minL.toFixed(1),
      maxLuma: +maxL.toFixed(1),
      blackRatio: +(black / total).toFixed(5),
      whiteRatio: +(white / total).toFixed(5),
      transparentRatio: +(transparent / total).toFixed(5),
      distinctColors: colors.size,
      webglError: ctx.getError(),
      glLost: ctx.isContextLost(),
    };
  },
  async screenshotReady() {
    await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  },
  scrollToPhase(id: string) {
    const phase = PHASES.find((p) => p.id === id);
    if (phase) seek(phase.start);
  },
};

export function installInspectApi() {
  (window as unknown as { __INSPECT__: InspectApi }).__INSPECT__ = api;
  startRuntimeClock();
  const poll = () => {
    if (readyResolved) return;
    if (runtime.ready) {
      readyResolved = true;
      api.isReady = true;
      readyResolve?.();
      document.documentElement.dataset.inspectReady = 'true';
      return;
    }
    window.setTimeout(poll, 60);
  };
  poll();
  return api;
}

declare global {
  interface Window {
    __INSPECT__: InspectApi;
  }
}

export { api as inspect };
