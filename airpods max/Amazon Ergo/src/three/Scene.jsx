import { createRef, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import AirPodsMax from './AirPodsMax';
import { lerp, rangeWeight, smoothstep } from '../lib/finishes';

const POSES = [
  { p: 0, camera: [4.2, 1.45, 7.3], target: [0, 0.15, 0], rotation: [-0.05, -0.4, -0.018], x: 0.82, scale: 0.86 },
  { p: 0.06, camera: [4.2, 1.45, 7.3], target: [0, 0.15, 0], rotation: [-0.05, -0.4, -0.018], x: 0.82, scale: 1 },
  { p: 0.12, camera: [4.1, 1.25, 7.1], target: [0, 0.18, 0], rotation: [-0.03, -0.42, 0], x: 0.72, scale: 0.98 },
  { p: 0.2, camera: [-3.8, 1.05, 6.8], target: [0, 0.2, 0], rotation: [0.02, 0.5, 0.015], x: 0.65, scale: 0.96 },
  { p: 0.26, camera: [2.65, 1.48, 2.35], target: [1.26, 0.78, -0.08], rotation: [-0.06, -0.58, -0.02], x: 0, scale: 1 },
  { p: 0.36, camera: [2.28, 1.25, 1.58], target: [1.3, 0.8, -0.12], rotation: [-0.04, -0.64, -0.015], x: 0, scale: 1.04 },
  { p: 0.44, camera: [0.15, 2.65, 2.8], target: [0, 1.7, -0.12], rotation: [0.1, 0.05, 0], x: 0.55, scale: 0.95 },
  { p: 0.52, camera: [-2.35, 0.8, 2.55], target: [-1.02, 0.15, 0.36], rotation: [0.03, 0.53, 0.02], x: 0.65, scale: 1 },
  { p: 0.58, camera: [4.1, 0.85, 5.9], target: [0, 0.05, 0.26], rotation: [0, -0.27, 0], x: 0.65, scale: 0.96 },
  { p: 0.68, camera: [3.8, 0.7, 5.5], target: [0, 0.05, 0.34], rotation: [0.02, -0.2, 0], x: 0.65, scale: 0.98 },
  { p: 0.72, camera: [5.5, 1.7, 7.2], target: [1.35, 0.12, 0.2], rotation: [0.02, 0.55, -0.015], x: 0, scale: 0.9 },
  { p: 0.82, camera: [5.9, 1.55, 7.5], target: [1.45, 0.1, 0.2], rotation: [0.02, 0.55, -0.015], x: 0, scale: 0.9 },
  { p: 0.88, camera: [4.0, 1.0, 7.25], target: [0, 0.08, 0], rotation: [0, -0.15, 0], x: 0.76, scale: 0.96 },
  { p: 0.94, camera: [3.8, 0.8, 7.5], target: [0, -0.08, 0], rotation: [0, 0, 0], x: 0.76, scale: 0.96 },
  { p: 1, camera: [3.8, 0.72, 7.6], target: [0, -0.12, 0], rotation: [0, 0, 0], x: 0.76, scale: 0.96 },
];

function samplePose(progress) {
  let index = 0;
  while (index < POSES.length - 2 && progress > POSES[index + 1].p) index += 1;
  const a = POSES[index];
  const b = POSES[index + 1];
  const t = smoothstep(a.p, b.p, progress);
  return {
    camera: a.camera.map((value, i) => lerp(value, b.camera[i], t)),
    target: a.target.map((value, i) => lerp(value, b.target[i], t)),
    rotation: a.rotation.map((value, i) => lerp(value, b.rotation[i], t)),
    x: lerp(a.x, b.x, t),
    scale: lerp(a.scale, b.scale, t),
  };
}

const PROJECTION_ITEMS = [
  { key: 'crown', card: 'crown-card', weight: (p) => rangeWeight(0.275, 0.3, 0.405, 0.44, p) },
  { key: 'noise', card: 'noise-card', weight: (p) => rangeWeight(0.29, 0.32, 0.405, 0.44, p) },
  { key: 'fabric', card: 'fabric-card', weight: (p) => rangeWeight(0.5, 0.525, 0.545, 0.575, p) },
  { key: 'shell', card: 'shell-card', weight: (p) => rangeWeight(0.74, 0.775, 0.835, 0.87, p) },
  { key: 'driver', card: 'driver-card', weight: (p) => rangeWeight(0.75, 0.785, 0.835, 0.87, p) },
  { key: 'electronics', card: 'electronics-card', weight: (p) => rangeWeight(0.76, 0.795, 0.835, 0.87, p) },
];

function ProjectionBridge({ anchors, progress }) {
  const { camera, size } = useThree();
  const elements = useRef([]);
  const rects = useRef({});
  const vector = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    elements.current = PROJECTION_ITEMS.map((item) => ({
      ...item,
      cardElement: document.getElementById(item.card),
      path: document.getElementById(`${item.card}-path`),
      dot: document.getElementById(`${item.card}-dot`),
      group: document.getElementById(`${item.card}-leader`),
    }));

    const measure = () => {
      elements.current.forEach((item) => {
        if (item.cardElement) rects.current[item.key] = item.cardElement.getBoundingClientRect();
      });
    };
    measure();
    const timer = window.setTimeout(measure, 500);
    window.addEventListener('resize', measure);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('resize', measure);
    };
  }, []);

  useFrame(() => {
    const p = progress.current;
    camera.updateMatrixWorld();

    elements.current.forEach((item) => {
      const anchor = anchors[item.key]?.current;
      const amount = item.weight(p);
      if (!anchor || !item.cardElement || !item.path || !item.dot || !item.group) return;

      anchor.getWorldPosition(vector);
      vector.project(camera);
      const x = (vector.x * 0.5 + 0.5) * size.width;
      const y = (-vector.y * 0.5 + 0.5) * size.height;
      const visible = amount > 0.01 && vector.z < 1 && vector.z > -1;
      const opacity = visible ? amount : 0;

      item.group.style.opacity = opacity;
      item.cardElement.style.opacity = opacity;
      item.cardElement.style.pointerEvents = amount > 0.8 ? 'auto' : 'none';
      if (!visible) return;
      const rect = rects.current[item.key];
      if (!rect || rect.width === 0) {
        item.group.style.opacity = 0;
        return;
      }

      item.dot.setAttribute('cx', x);
      item.dot.setAttribute('cy', y);
      const endX = rect.left > x ? rect.left : rect.right;
      const endY = rect.top + rect.height * 0.5;
      const direction = Math.sign(endX - x) || 1;
      const bend = Math.max(28, Math.abs(endX - x) * 0.36);
      item.path.setAttribute(
        'd',
        `M ${x} ${y} C ${x + bend * direction} ${y}, ${endX - bend * direction} ${endY}, ${endX} ${endY}`,
      );
    });
  });

  return null;
}

function StudioRig({ progress, manualColor, anchors, onAutoColor, onReady }) {
  const root = useRef();
  const keyLight = useRef();
  const rimLight = useRef();
  const currentTarget = useRef(new THREE.Vector3(0, 0, 0));
  const desiredCamera = useMemo(() => new THREE.Vector3(), []);
  const desiredTarget = useMemo(() => new THREE.Vector3(), []);
  const poseTarget = useMemo(() => new THREE.Vector3(), []);
  const ready = useRef(false);
  const reducedMotion = useMemo(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    [],
  );
  const { camera, pointer, size } = useThree();

  useFrame((_, delta) => {
    const p = progress.current;
    const pose = samplePose(p);
    const mobile = size.width < 700;
    const distanceScale = mobile ? 1.55 : size.width / size.height < 1.25 ? 1.22 : 1;
    const rootX = mobile ? 0 : pose.x;

    desiredTarget.set(pose.target[0] + rootX, pose.target[1], pose.target[2]);
    desiredCamera
      .set(...pose.camera)
      .sub(poseTarget.set(...pose.target))
      .multiplyScalar(distanceScale)
      .add(desiredTarget);

    const cameraBlend = 1 - Math.exp(-Math.min(delta, 0.05) * 7);
    camera.position.lerp(desiredCamera, cameraBlend);
    currentTarget.current.lerp(desiredTarget, cameraBlend);
    camera.lookAt(currentTarget.current);

    if (root.current) {
      const parallaxX = reducedMotion ? 0 : -pointer.y * 0.018;
      const parallaxY = reducedMotion ? 0 : pointer.x * 0.035;
      root.current.position.set(rootX, mobile ? -0.25 : -0.05, 0);
      root.current.rotation.set(
        pose.rotation[0] + parallaxX,
        pose.rotation[1] + parallaxY,
        pose.rotation[2],
      );
      root.current.scale.setScalar(pose.scale * (mobile ? 0.84 : 1));
    }

    if (keyLight.current) {
      keyLight.current.position.set(
        Math.cos(p * Math.PI * 2.2) * 4.5,
        4.2 + Math.sin(p * Math.PI * 2) * 1.2,
        4.5 + Math.sin(p * Math.PI * 1.4) * 2,
      );
    }
    if (rimLight.current) {
      rimLight.current.position.set(
        -3.5 + Math.sin(p * Math.PI * 2) * 2,
        1.8 + p * 1.5,
        -3.5 + Math.cos(p * Math.PI * 1.5),
      );
    }

    if (!ready.current) {
      ready.current = true;
      onReady?.();
    }
  });

  return (
    <>
      <ambientLight intensity={0.38} />
      <directionalLight
        ref={keyLight}
        position={[4, 5, 5]}
        intensity={2.3}
        color="#fff8ef"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-near={0.5}
        shadow-camera-far={18}
        shadow-camera-left={-5}
        shadow-camera-right={5}
        shadow-camera-top={5}
        shadow-camera-bottom={-5}
        shadow-bias={-0.0002}
      />
      <directionalLight
        ref={rimLight}
        position={[-3, 2, -3]}
        intensity={1.65}
        color="#dbe8ff"
      />
      <Environment resolution={512}>
        <Lightformer
          form="rect"
          intensity={4.5}
          color="#ffffff"
          position={[0, 4, 2]}
          rotation={[-Math.PI / 3, 0, 0]}
          scale={[6, 3, 1]}
        />
        <Lightformer
          form="rect"
          intensity={3.2}
          color="#f4f7ff"
          position={[-4, 1, 1]}
          rotation={[0, Math.PI / 2, 0]}
          scale={[4, 5, 1]}
        />
        <Lightformer
          form="rect"
          intensity={2.7}
          color="#fff2e7"
          position={[4, 0, -1]}
          rotation={[0, -Math.PI / 2, 0]}
          scale={[3, 4, 1]}
        />
        <Lightformer
          form="ring"
          intensity={2.2}
          color="#ffffff"
          position={[0, 2, -4]}
          scale={[2.5, 2.5, 1]}
        />
      </Environment>

      <group ref={root}>
        <AirPodsMax
          progress={progress}
          manualColor={manualColor}
          anchors={anchors}
          onAutoColor={onAutoColor}
        />
      </group>
      <ProjectionBridge anchors={anchors} progress={progress} />

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.58, 0]} receiveShadow>
        <planeGeometry args={[30, 30]} />
        <shadowMaterial transparent opacity={0.095} color="#3b3834" />
      </mesh>
    </>
  );
}

export default function Scene({ progress, manualColor, onAutoColor, onReady }) {
  const anchors = useMemo(
    () => ({
      crown: createRef(),
      noise: createRef(),
      fabric: createRef(),
      cushion: createRef(),
      shell: createRef(),
      driver: createRef(),
      electronics: createRef(),
    }),
    [],
  );

  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: [4.2, 1.45, 7.3], fov: 32, near: 0.05, far: 60 }} gl={{
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance',
      }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.12;
        gl.outputColorSpace = THREE.SRGBColorSpace;
        gl.shadowMap.type = THREE.PCFShadowMap;
      }}
    >
      <StudioRig
        progress={progress}
        manualColor={manualColor}
        anchors={anchors}
        onAutoColor={onAutoColor}
        onReady={onReady}
      />
    </Canvas>
  );
}
