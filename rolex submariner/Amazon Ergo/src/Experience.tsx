import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Suspense, useEffect, useMemo, useRef, type MutableRefObject } from 'react';
import * as THREE from 'three';
import { Rendering } from './Environment';
import { Watch } from './Watch';
import { mechanicalState, phaseAt, sampleCamera, sampleWatchY } from './timeline';
import { quaternionArray, vectorArray, type DebugControls, type RuntimeSnapshot } from './debug';

interface ExperienceProps {
  targetProgress: MutableRefObject<number>;
  progress: MutableRefObject<number>;
  elapsed: MutableRefObject<number>;
  entrance: MutableRefObject<number>;
  debug: MutableRefObject<DebugControls>;
  reducedMotion: boolean;
  onRuntime?: (snapshot: RuntimeSnapshot) => void;
}

function FrameDriver({ targetProgress, progress, elapsed, entrance, debug, reducedMotion, onRuntime }: ExperienceProps) {
  const { camera, gl, scene } = useThree();
  const registry = useRef(new Map<string, THREE.Object3D>());
  const target = useRef(new THREE.Vector3());
  const fpsTime = useRef(0);
  const frames = useRef(0);
  const fps = useRef(60);
  const lastRuntime = useRef(0);
  const runtimeClock = useRef(0);

  useFrame((_, delta) => {
    const safeDelta = Math.min(delta, 0.1);
    const previous = progress.current;
    const smoothing = reducedMotion ? 1 : 1 - Math.exp(-safeDelta * 7.5);
    progress.current = THREE.MathUtils.lerp(previous, targetProgress.current, smoothing);
    if (Math.abs(progress.current - targetProgress.current) < 0.000002) progress.current = targetProgress.current;

    const setting = progress.current >= 0.23 && progress.current < 0.28;
    if (debug.current.timeOverride !== null) elapsed.current = debug.current.timeOverride;
    else if (!debug.current.paused && !setting) elapsed.current += safeDelta * debug.current.timeScale;
    if (!debug.current.paused && entrance.current < 1) entrance.current = Math.min(1, entrance.current + safeDelta / 1.45);

    const sampled = sampleCamera(progress.current);
    const aspect = gl.domElement.clientWidth / Math.max(1, gl.domElement.clientHeight);
    const distanceScale = aspect < 0.72 ? 1.48 : aspect < 0.95 ? 1.28 : aspect < 1.2 ? 1.12 : 1;
    const direction = sampled.position.clone().sub(sampled.target).multiplyScalar(distanceScale);
    camera.position.copy(sampled.target).add(direction);
    target.current.copy(sampled.target);
    camera.lookAt(target.current);
    const perspective = camera as THREE.PerspectiveCamera;
    perspective.fov = sampled.fov + (aspect < 0.72 ? 4 : 0);
    perspective.updateProjectionMatrix();

    frames.current++;
    fpsTime.current += safeDelta;
    if (fpsTime.current > 0.6) {
      fps.current = frames.current / fpsTime.current;
      frames.current = 0;
      fpsTime.current = 0;
    }
    runtimeClock.current += safeDelta;
    if (onRuntime && runtimeClock.current - lastRuntime.current > 0.2) {
      lastRuntime.current = runtimeClock.current;
      const root = registry.current.get('watchRoot') ?? scene.getObjectByName('watchRoot');
      const info = gl.info;
      const snapshot: RuntimeSnapshot = {
        progress: progress.current,
        targetProgress: targetProgress.current,
        elapsed: elapsed.current,
        mechanicalState: mechanicalState(progress.current),
        cameraPosition: vectorArray(camera.position),
        cameraQuaternion: quaternionArray(camera.quaternion),
        cameraTarget: vectorArray(target.current),
        cameraFov: perspective.fov,
        watchPosition: root ? vectorArray(root.position) : [0, sampleWatchY(progress.current), 0],
        watchQuaternion: root ? quaternionArray(root.quaternion) : [0, 0, 0, 1],
        environmentState: phaseAt(progress.current).id,
        waterState: progress.current < 0.765 ? 'dry' : progress.current < 0.82 ? 'visible-air-gap' : progress.current < 0.87 ? 'surface-crossing' : 'immersed',
        typographyState: phaseAt(progress.current).title,
        fps: Number(fps.current.toFixed(1)),
        drawCalls: info.render.calls,
        triangles: info.render.triangles,
      };
      onRuntime(snapshot);
      gl.domElement.dataset.progress = progress.current.toFixed(4);
      gl.domElement.dataset.state = snapshot.mechanicalState;
      gl.domElement.dataset.fps = snapshot.fps.toString();
    }
  }, -10);

  return (
    <>
      <Rendering progress={progress} elapsed={elapsed}>
        <Watch progress={progress} entrance={entrance} elapsed={elapsed} registry={registry} />
      </Rendering>
      <DebugApi registry={registry} targetProgress={targetProgress} progress={progress} elapsed={elapsed} entrance={entrance} debug={debug} target={target} />
    </>
  );
}

function DebugApi({ registry, targetProgress, progress, elapsed, entrance, debug, target }: {
  registry: MutableRefObject<Map<string, THREE.Object3D>>;
  targetProgress: MutableRefObject<number>;
  progress: MutableRefObject<number>;
  elapsed: MutableRefObject<number>;
  entrance: MutableRefObject<number>;
  debug: MutableRefObject<DebugControls>;
  target: MutableRefObject<THREE.Vector3>;
}) {
  const { camera, gl, scene } = useThree();
  const enabled = useMemo(() => import.meta.env.DEV || new URLSearchParams(window.location.search).has('debug'), []);
  useEffect(() => {
    if (!enabled) return;
    const api = {
      seek(value: number) {
        const p = Math.min(1, Math.max(0, value));
        targetProgress.current = p;
        progress.current = p;
        entrance.current = 1;
        const top = p * (document.documentElement.scrollHeight - window.innerHeight);
        window.scrollTo({ top, behavior: 'auto' });
        return p;
      },
      skipEntrance() { entrance.current = 1; },
      pause() { debug.current.paused = true; },
      resume() { debug.current.paused = false; },
      setTime(seconds: number | null) { debug.current.timeOverride = seconds; if (seconds !== null) elapsed.current = seconds; },
      setTimeScale(scale: number) { debug.current.timeScale = Math.max(0, scale); },
      toggleAnnotations(force?: boolean) {
        debug.current.annotations = force ?? !debug.current.annotations;
        document.body.classList.toggle('annotations-hidden', !debug.current.annotations);
        return debug.current.annotations;
      },
      inspect() {
        const root = scene.getObjectByName('watchRoot');
        const bounds = root ? new THREE.Box3().setFromObject(root) : null;
        const frustum = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
        const roots: Array<{ uuid: string; visible: boolean; hasPose: boolean }> = [];
        scene.traverse((object) => { if (object.name === 'watchRoot') roots.push({ uuid: object.uuid, visible: object.visible, hasPose: !!object.userData.mechanicalPose }); });
        return {
          progress: progress.current,
          targetProgress: targetProgress.current,
          elapsed: elapsed.current,
          state: mechanicalState(progress.current),
          phase: phaseAt(progress.current),
          camera: { position: vectorArray(camera.position), quaternion: quaternionArray(camera.quaternion), target: vectorArray(target.current), fov: (camera as THREE.PerspectiveCamera).fov },
          renderer: { calls: gl.info.render.calls, triangles: gl.info.render.triangles, memory: gl.info.memory },
          scene: scene.children.length,
          background: scene.background instanceof THREE.Color ? `#${scene.background.getHexString()}` : null,
          exposure: gl.toneMappingExposure,
          entrance: entrance.current,
          rootVisible: root?.visible,
          roots,
          mechanicalPose: root?.userData.mechanicalPose ?? null,
          bounds: bounds ? { min: vectorArray(bounds.min), max: vectorArray(bounds.max), intersects: frustum.intersectsBox(bounds) } : null,
          fps: Number(gl.domElement.dataset.fps ?? 0),
          environmentState: phaseAt(progress.current).id,
          waterState: progress.current < 0.765 ? 'dry' : progress.current < 0.82 ? 'visible-air-gap' : progress.current < 0.8699 ? 'surface-crossing' : 'immersed',
          typographyState: phaseAt(progress.current).title,
        };
      },
      components() {
        return Object.fromEntries([...registry.current.entries()].map(([name, object]) => [name, {
          position: vectorArray(object.position),
          quaternion: quaternionArray(object.quaternion),
          scale: vectorArray(object.scale),
          assembledPosition: object.userData.assembledPosition ?? null,
          explosionOffset: object.userData.explosionOffset ?? null,
        }]));
      },
      capture() {
        gl.render(scene, camera);
        return gl.domElement.toDataURL('image/png');
      },
    };
    window.__SUBMARINER__ = api;
    return () => { delete window.__SUBMARINER__; };
  }, [enabled, registry, targetProgress, progress, elapsed, entrance, debug, target, camera, gl, scene]);
  return null;
}

export function Experience(props: ExperienceProps) {
  return (
    <Canvas
      className="webgl-canvas"
      aria-label="Interactive three-dimensional Submariner Date 126613LB"
      role="img"
      dpr={[1, 2]}
      gl={{ antialias: true, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: true }}
      camera={{ position: [0.07, 0.02, 0.1], fov: 35, near: 0.0005, far: 5 }}
      shadows="percentage"
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.1;
        gl.outputColorSpace = THREE.SRGBColorSpace;
      }}
    >
      <Suspense fallback={null}>
        <FrameDriver {...props} />
      </Suspense>
    </Canvas>
  );
}

declare global {
  interface Window {
    __SUBMARINER__?: {
      seek: (value: number) => number;
      skipEntrance: () => void;
      pause: () => void;
      resume: () => void;
      setTime: (seconds: number | null) => void;
      setTimeScale: (scale: number) => void;
      toggleAnnotations: (force?: boolean) => boolean;
      inspect: () => unknown;
      components: () => unknown;
      capture: () => string;
    };
  }
}