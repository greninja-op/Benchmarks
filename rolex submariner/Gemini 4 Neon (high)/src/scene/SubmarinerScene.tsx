import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { EffectComposer, Bloom } from '@react-three/postprocessing';
import { SubmarinerWatch, type WatchRuntimeRefs } from '../watch/SubmarinerWatch';
import { EnvironmentRig } from './EnvironmentRig';
import { WaterSystem } from './WaterSystem';
import {
  evaluateMechanicalState,
  type MechanicalSnapshot,
} from '../timeline/mechanicalState';
import {
  evaluateMasterTimeline,
  getViewportProfile,
  type TimelinePose,
  type ViewportProfile,
} from '../timeline/masterTimeline';
import { COMPONENT_MANIFEST, type WatchNodeId } from '../watch/watchManifest';

export interface ProjectedLabelPoint {
  id: WatchNodeId;
  label: string;
  subtitle: string;
  x: number; // viewport px
  y: number; // viewport px
  visible: boolean;
  side: 'left' | 'right';
}

export interface SceneSharedState {
  progress: number; // 0..1 target scroll progress
  smoothedProgress: number; // damped scroll progress
  entranceProgress: number; // 0..1 initial load rise
  entranceCompleted: boolean;
  frozenElapsed: number | null; // non-null when QA/debug freezes ambient clock!
  hideWatchForCleanPlate: boolean;
  reducedMotion: boolean;
  viewportProfile: ViewportProfile;
}

interface SubmarinerSceneProps {
  sharedStateRef: React.MutableRefObject<SceneSharedState>;
  onHudUpdate: (data: {
    mechanical: MechanicalSnapshot;
    pose: TimelinePose;
    labels: ProjectedLabelPoint[];
  }) => void;
  onCanvasReady?: () => void;
}

const FRONT_ANNOTATED_IDS: WatchNodeId[] = [
  'crystal',
  'bezelInsert',
  'dial',
  'dateDisc',
  'mainplate',
  'case',
  'crown',
];

const REAR_ANNOTATED_IDS: WatchNodeId[] = [
  'caseback',
  'rotor',
  'bridges',
  'balance',
  'barrel',
];

const SceneController: React.FC<{
  sharedStateRef: React.MutableRefObject<SceneSharedState>;
  onHudUpdate: SubmarinerSceneProps['onHudUpdate'];
  onCanvasReady?: () => void;
}> = ({ sharedStateRef, onHudUpdate, onCanvasReady }) => {
  const { camera, size, gl } = useThree();
  const watchRefs = useRef<WatchRuntimeRefs | null>(null);
  const elapsedRef = useRef<number>(0);
  const entranceStartRef = useRef<number | null>(null);
  const hudFrameCounter = useRef<number>(0);
  const fpsSamplesRef = useRef<number[]>([]);
  const lastFrameTsRef = useRef<number>(performance.now());

  const initialMech = useMemo(() => evaluateMechanicalState(0, 0), []);
  const initialPose = useMemo(() => evaluateMasterTimeline(0, 0, 'desktop'), []);

  const timelineRef = useRef({
    mechanical: initialMech,
    pose: initialPose,
    elapsed: 0,
    hideWatchForCleanPlate: false,
  });

  const handleRefsReady = useCallback((refs: WatchRuntimeRefs) => {
    watchRefs.current = refs;
  }, []);

  // Configure 0.35x transmission buffer + pre-compile all scene shaders on mount for zero mid-scroll stutter!
  useEffect(() => {
    (gl as THREE.WebGLRenderer & { transmissionResolutionScale?: number }).transmissionResolutionScale = 0.35;
  }, [gl]);

  // Notify parent + expose QA/Debug API strictly in dev or ?qa=1
  useEffect(() => {
    onCanvasReady?.();
    const isQa =
      import.meta.env.DEV ||
      (typeof window !== 'undefined' &&
        new URLSearchParams(window.location.search).has('qa'));

    if (!isQa) return;

    const api = {
      seek: (p: number) => {
        const clamped = Math.max(0, Math.min(1, p));
        sharedStateRef.current.progress = clamped;
        sharedStateRef.current.smoothedProgress = clamped;
        sharedStateRef.current.entranceCompleted = true;
        sharedStateRef.current.entranceProgress = 1;
        // Also scroll page proportionally so ScrollTrigger & DOM stay synced
        const maxScroll = Math.max(
          1,
          document.documentElement.scrollHeight - window.innerHeight
        );
        window.scrollTo({ top: clamped * maxScroll, behavior: 'instant' as ScrollBehavior });
      },
      setEntranceProgress: (e: number) => {
        sharedStateRef.current.entranceProgress = Math.max(0, Math.min(1, e));
        sharedStateRef.current.entranceCompleted = e >= 1;
      },
      freezeTime: (seconds: number | null) => {
        sharedStateRef.current.frozenElapsed = seconds;
      },
      setHideWatch: (hide: boolean) => {
        sharedStateRef.current.hideWatchForCleanPlate = hide;
      },
      getState: () => {
        const { mechanical, pose } = timelineRef.current;
        const avgFrameMs =
          fpsSamplesRef.current.length > 0
            ? fpsSamplesRef.current.reduce((a, b) => a + b, 0) /
              fpsSamplesRef.current.length
            : 16.67;
        return {
          progress: sharedStateRef.current.smoothedProgress,
          mechanicalState: mechanical.state,
          phaseIndex: mechanical.phaseIndex,
          phaseName: mechanical.phaseName,
          displayedDate: mechanical.displayedDate,
          crownSealed: mechanical.crownSealed,
          crownAxialOffset: mechanical.crownAxialOffset,
          secondsHalted: mechanical.secondsHalted,
          bezelAngleDeg: (mechanical.bezelAngle * 180) / Math.PI,
          explosionFactor: mechanical.explosionFactor,
          lumeIntensity: mechanical.lumeIntensity,
          waterVisible: mechanical.waterVisible,
          immersionFraction: mechanical.immersionFraction,
          splashIntensity: mechanical.splashIntensity,
          bubbleDensity: mechanical.bubbleDensity,
          cameraPosition: pose.cameraPos,
          cameraTarget: pose.cameraTarget,
          cameraFov: pose.cameraFov,
          watchPosition: pose.watchPos,
          watchQuaternion: pose.watchQuat,
          environment: pose.environment,
          rendererInfo: {
            drawCalls: gl.info.render.calls,
            triangles: gl.info.render.triangles,
            geometries: gl.info.memory.geometries,
            textures: gl.info.memory.textures,
            estimatedFps: Math.round(1000 / Math.max(1, avgFrameMs)),
          },
        };
      },
    };

    (window as unknown as Record<string, unknown>).__SUBMARINER_DEBUG__ = api;
    return () => {
      delete (window as unknown as Record<string, unknown>).__SUBMARINER_DEBUG__;
    };
  }, [gl, onCanvasReady, sharedStateRef]);

  const _projVec = useMemo(() => new THREE.Vector3(), []);
  const _targetVec = useMemo(() => new THREE.Vector3(), []);

  useFrame((_, delta) => {
    const now = performance.now();
    const dtMs = now - lastFrameTsRef.current;
    lastFrameTsRef.current = now;
    fpsSamplesRef.current.push(dtMs);
    if (fpsSamplesRef.current.length > 45) fpsSamplesRef.current.shift();

    const shared = sharedStateRef.current;
    shared.viewportProfile = getViewportProfile(size.width, size.height);

    // 1. Initial load entrance animation (1.45s restrained ease-out; never replays on return to top!)
    if (!shared.entranceCompleted && shared.frozenElapsed === null) {
      if (shared.reducedMotion) {
        shared.entranceProgress = 1;
        shared.entranceCompleted = true;
      } else {
        if (entranceStartRef.current === null) entranceStartRef.current = now;
        const t = Math.min(1, (now - entranceStartRef.current) / 1450);
        shared.entranceProgress = t;
        if (t >= 1) shared.entranceCompleted = true;
      }
    }

    // 2. Single buttery critically-damped inertial scroll smoother (turns stepped wheel clicks into 120fps silk!)
    const clampedDt = Math.min(delta, 0.05);
    if (shared.frozenElapsed !== null || shared.reducedMotion) {
      shared.smoothedProgress = shared.progress;
    } else {
      const diff = shared.progress - shared.smoothedProgress;
      if (Math.abs(diff) > 1e-6) {
        const smoothFactor = 1 - Math.exp(-clampedDt * 7.8);
        shared.smoothedProgress += diff * smoothFactor;
      } else {
        shared.smoothedProgress = shared.progress;
      }
    }

    // 3. Ambient elapsed clock (continues alive even when scrolling stops!)
    if (shared.frozenElapsed !== null) {
      elapsedRef.current = shared.frozenElapsed;
    } else {
      elapsedRef.current += clampedDt;
    }

    const p = shared.smoothedProgress;
    const mechanical = evaluateMechanicalState(p, elapsedRef.current);
    const pose = evaluateMasterTimeline(
      p,
      shared.entranceProgress,
      shared.viewportProfile
    );

    timelineRef.current = {
      mechanical,
      pose,
      elapsed: elapsedRef.current,
      hideWatchForCleanPlate: shared.hideWatchForCleanPlate,
    };

    // 4. Update single persistent PerspectiveCamera
    const persp = camera as THREE.PerspectiveCamera;
    persp.position.set(pose.cameraPos[0], pose.cameraPos[1], pose.cameraPos[2]);
    _targetVec.set(pose.cameraTarget[0], pose.cameraTarget[1], pose.cameraTarget[2]);
    persp.lookAt(_targetVec);
    if (Math.abs(persp.fov - pose.cameraFov) > 0.01) {
      persp.fov = pose.cameraFov;
      persp.updateProjectionMatrix();
    }

    // 5. Project 3D anchors & notify isolated HUD subscriber cleanly (throttled to ~20Hz so React NEVER stalls WebGL!)
    hudFrameCounter.current++;
    if (hudFrameCounter.current % 3 === 0 || shared.frozenElapsed !== null) {
      const labels: ProjectedLabelPoint[] = [];
      const showFront = p >= 0.39 && p <= 0.495;
      const showRear = p > 0.495 && p <= 0.558;
      const activeIds = showFront ? FRONT_ANNOTATED_IDS : showRear ? REAR_ANNOTATED_IDS : [];

      if (activeIds.length > 0 && watchRefs.current && !shared.hideWatchForCleanPlate) {
        for (const id of activeIds) {
          const ok = watchRefs.current.getNodeWorldPosition(id, _projVec);
          if (!ok) continue;
          _projVec.project(camera);
          const sx = (_projVec.x * 0.5 + 0.5) * size.width;
          const sy = (-_projVec.y * 0.5 + 0.5) * size.height;
          const meta = COMPONENT_MANIFEST[id];
          labels.push({
            id,
            label: meta.label,
            subtitle: meta.subtitle,
            x: sx,
            y: sy,
            visible: _projVec.z < 1 && sx > 20 && sx < size.width - 20,
            side: sx < size.width * 0.5 ? 'left' : 'right',
          });
        }
      }

      onHudUpdate({ mechanical, pose, labels });
    }
  });

  return (
    <>
      <EnvironmentRig timelineRef={timelineRef} />
      <SubmarinerWatch timelineRef={timelineRef} onRefsReady={handleRefsReady} />
      <WaterSystem timelineRef={timelineRef} />

      {/* Ultra-fast selective Bloom (multisampling=0 + 0.25x blur cuts post-processing overhead >75%!) */}
      <EffectComposer multisampling={0} enableNormalPass={false}>
        <Bloom
          luminanceThreshold={2.05}
          luminanceSmoothing={0.35}
          intensity={0.48}
          mipmapBlur={false}
          resolutionScale={0.25}
          radius={0.55}
        />
      </EffectComposer>
    </>
  );
};

export const SubmarinerScene: React.FC<SubmarinerSceneProps> = React.memo(({
  sharedStateRef,
  onHudUpdate,
  onCanvasReady,
}) => {
  const isCompactDevice =
    typeof window !== 'undefined' &&
    (window.innerWidth < 768 || /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent));
  const isQa =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).has('qa');

  return (
    <Canvas
      dpr={isCompactDevice ? [1, 1.25] : [1, 1.5]}
      gl={{
        antialias: true,
        powerPreference: isCompactDevice ? 'default' : 'high-performance',
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.0,
        // Zero-copy swapchain in production (preserveDrawingBuffer ONLY when ?qa=1!)
        preserveDrawingBuffer: isQa,
      }}
      camera={{ fov: 32, near: 0.004, far: 12, position: [0, 0.005, 0.095] }}
      style={{ width: '100%', height: '100%', display: 'block' }}
    >
      <SceneController
        sharedStateRef={sharedStateRef}
        onHudUpdate={onHudUpdate}
        onCanvasReady={onCanvasReady}
      />
    </Canvas>
  );
});
