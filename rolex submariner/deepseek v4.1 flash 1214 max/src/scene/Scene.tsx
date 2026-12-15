import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { AdaptiveDpr } from '@react-three/drei';
import * as THREE from 'three';
import { buildWatch, projectWatchAnchors } from '../watch/buildWatch';
import { createWaterFx } from '../watch/waterfx';
import { WATCH } from '../watch/exterior';
import { makeEnvironmentMap } from '../watch/textures';
import { createBackdrop } from './backdrop';
import { sceneApi } from './sceneApi';
import { cameraAt, environmentAt, floorYAt, type EnvPreset } from '../timeline/choreography';
import { effectiveProgress, runtime } from '../timeline/runtime';

const UP = new THREE.Vector3(0, 1, 0);
const ENV_KINDS: EnvPreset[] = ['studio', 'navy', 'dark', 'ocean'];

function Stage() {
  const { gl, scene, camera, size } = useThree();
  const persp = camera as THREE.PerspectiveCamera;
  const watch = useMemo(() => buildWatch(), []);
  const water = useMemo(() => createWaterFx(), []);
  const backdrop = useMemo(() => createBackdrop(), []);
  const [envReady, setEnvReady] = useState(false);
  const envMaps = useRef<Partial<Record<EnvPreset, THREE.Texture>>>({});
  const envReadyFrames = useRef(0);
  const keyRef = useRef<THREE.DirectionalLight>(null);
  const fillRef = useRef<THREE.DirectionalLight>(null);
  const rimRef = useRef<THREE.DirectionalLight>(null);
  const hemiRef = useRef<THREE.HemisphereLight>(null);
  const presetRef = useRef<EnvPreset | null>(null);

  const floor = useMemo(() => {
    const mat = new THREE.ShadowMaterial({ color: 0x17324a, opacity: 0.16, transparent: true });
    mat.name = 'Studio_Shadow_Catcher';
    const geo = new THREE.PlaneGeometry(1.4, 1.4);
    const m = new THREE.Mesh(geo, mat);
    m.name = 'Studio_Shadow_Floor';
    m.rotation.x = -Math.PI / 2;
    m.receiveShadow = true;
    m.renderOrder = 2;
    return m;
  }, []);

  const lens = useMemo(() => {
    const rt = new THREE.WebGLRenderTarget(512, 512, {
      type: THREE.HalfFloatType,
      format: THREE.RGBAFormat,
      depthBuffer: true,
      stencilBuffer: false,
      generateMipmaps: false,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
    });
    rt.texture.name = 'Cyclops_Magnified_RT';
    rt.texture.colorSpace = THREE.NoColorSpace;
    const cam = new THREE.PerspectiveCamera(2, 1, 0.01, 5);
    cam.name = 'Cyclops_Magnifying_Camera';
    return { rt, cam };
  }, []);

  // Renderer setup and scene binding.
  useEffect(() => {
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = 1;
    gl.outputColorSpace = THREE.SRGBColorSpace;
    gl.shadowMap.enabled = true;
    gl.shadowMap.type = THREE.PCFShadowMap;
    scene.background = null;
    sceneApi.gl = gl;
    sceneApi.scene = scene;
    sceneApi.camera = persp;
    sceneApi.watch = watch;
    sceneApi.water = water;
    (window as unknown as { __WATCH_DEBUG__?: unknown }).__WATCH_DEBUG__ = watch;
    (window as unknown as { __RENDER_DEBUG__?: unknown }).__RENDER_DEBUG__ = { gl, scene, camera: persp, lens, backdrop, floor };

    let cancelled = false;
    // Defer PMREM generation one frame so fonts/first paint settle first.
    const timer = window.setTimeout(() => {
      if (cancelled) return;
      for (const kind of ENV_KINDS) {
        envMaps.current[kind] = makeEnvironmentMap(gl, kind);
      }
      setEnvReady(true);
    }, 30);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [gl, scene, persp, watch, water]);

  useEffect(() => {
    if (keyRef.current) {
      keyRef.current.target.position.set(0, 0, 0);
      scene.add(keyRef.current.target);
    }
    if (fillRef.current) {
      fillRef.current.target.position.set(0, 0, 0);
      scene.add(fillRef.current.target);
    }
    if (rimRef.current) {
      rimRef.current.target.position.set(0, 0, 0);
      scene.add(rimRef.current.target);
    }
  }, [scene]);

  useEffect(() => {
    // Ensure a clean shadow map resolution on resize; mobile gets a lighter map.
    const key = keyRef.current;
    if (!key) return;
    const target = size.width < 700 ? 1024 : 2048;
    if (key.shadow.mapSize.x !== target) {
      key.shadow.mapSize.set(target, target);
      if (key.shadow.map) {
        key.shadow.map.dispose();
        key.shadow.map = null;
      }
    }
  }, [size.width]);

  useEffect(() => {
    return () => {
      watch.dispose();
      water.dispose();
      backdrop.dispose();
      floor.geometry.dispose();
      (floor.material as THREE.Material).dispose();
      lens.rt.dispose();
      Object.values(envMaps.current).forEach((t) => t?.dispose());
    };
  }, [watch, water, backdrop, floor, lens]);

  // Per-frame master clock: one persistent watch, one camera rig, one timeline.
  useFrame((state) => {
    const t0 = performance.now();
    const p = effectiveProgress();
    const time = runtime.time;
    const env = environmentAt(p);
    const aspect = size.width / Math.max(1, size.height);
    const pose = cameraAt(p, time, aspect);

    // Camera.
    persp.position.copy(pose.position);
    persp.quaternion.copy(pose.quaternion);
    if (Math.abs(persp.fov - pose.fov) > 0.0001) {
      persp.fov = pose.fov;
      persp.updateProjectionMatrix();
    }
    persp.near = 0.006;
    persp.far = 40;
    persp.updateProjectionMatrix();
    persp.updateMatrixWorld(true);

    // Watch: mechanical state, explosions, materials, lume, underwater shader.
    watch.update(p, time, runtime.ambientSeconds, aspect);
    watch.root.updateMatrixWorld(true);

    // Environment probe and exposure.
    if (envReady) {
      if (presetRef.current !== env.envPreset || scene.environment !== envMaps.current[env.envPreset]) {
        presetRef.current = env.envPreset;
        const map = envMaps.current[env.envPreset];
        if (map) scene.environment = map;
      }
    }
    scene.environmentIntensity = env.envIntensity;
    gl.toneMappingExposure = env.exposure;

    // Backdrop shader.
    backdrop.update(env, aspect, time);
    backdrop.mesh.visible = true;
    backdrop.mesh.renderOrder = -10000;

    // Camera-relative studio light rig: keeps rim and key flattering through every orbit.
    const target = pose.target;
    const camDir = pose.position.clone().sub(target).normalize();
    const right = new THREE.Vector3().crossVectors(UP, camDir).normalize();
    if (right.lengthSq() < 0.5) right.set(1, 0, 0);
    const key = keyRef.current;
    const fill = fillRef.current;
    const rim = rimRef.current;
    const hemi = hemiRef.current;
    const focus = new THREE.Vector3(0, watch.root.position.y * 0.78 + target.y * 0.22, 0);
    if (key) {
      key.position.copy(focus).addScaledVector(camDir, 0.42).addScaledVector(right, -0.29).addScaledVector(UP, 0.38);
      key.target.position.copy(focus);
      key.target.updateMatrixWorld();
      key.color.copy(env.keyColor);
      key.intensity = env.keyIntensity;
    }
    if (fill) {
      fill.position.copy(focus).addScaledVector(camDir, 0.28).addScaledVector(right, 0.36).addScaledVector(UP, -0.02);
      fill.target.position.copy(focus);
      fill.target.updateMatrixWorld();
      fill.color.copy(env.fillColor);
      fill.intensity = env.fillIntensity;
    }
    if (rim) {
      rim.position.copy(focus).addScaledVector(camDir, -0.26).addScaledVector(right, 0.33).addScaledVector(UP, 0.22);
      rim.target.position.copy(focus);
      rim.target.updateMatrixWorld();
      rim.color.copy(env.rimColor);
      rim.intensity = env.rimIntensity;
    }
    if (hemi) {
      hemi.color.copy(env.hemiSky);
      hemi.groundColor.copy(env.hemiGround);
      hemi.intensity = env.hemiIntensity;
    }

    // Shadow catcher.
    const floorMat = floor.material as THREE.ShadowMaterial;
    floor.position.set(0, floorYAt(p), 0);
    floorMat.opacity = env.floorOpacity;
    floor.visible = env.floorOpacity > 0.003;

    // Shared world-space water surface, deterministic splash / bubbles / particulates.
    const surfaceOn = p > 0.742 && p < 0.882;
    water.update(p, time, {
      watchCenterY: watch.root.position.y,
      cameraY: pose.position.y,
      surfaceVisible: surfaceOn,
      underwater: env.underwater,
    });
    const su = (water.surface.material as THREE.ShaderMaterial).uniforms;
    if (su?.uSurfaceOpacity) su.uSurfaceOpacity.value = env.waterVisible;
    if (surfaceOn) water.surface.visible = env.waterVisible > 0.004;

    // Cyclops: render the real date aperture through a narrow-FOV camera that
    // frames a 1/2.5-scale patch around it, then map that image onto the lens.
    const lensView = watch.nodes.lensView;
    const lensMat = watch.nodes.lensViewMaterial;
    const wantLens = lensView.visible;
    sceneApi.lensRendered = false;
    if (wantLens) {
      const dateWorld = new THREE.Vector3();
      lensView.getWorldPosition(dateWorld);
      // Aim at the date plane itself, not the raised lens surface: looking
      // through the lens from an oblique angle shifts the ray by ~2 mm across
      // the 5 mm gap, so the optical axis must target the printed disc.
      const dateTarget = watch.root.localToWorld(
        new THREE.Vector3(WATCH.dateCenterX, WATCH.dateCenterY, 0.00492),
      );
      const d = pose.position.distanceTo(dateTarget);
      lens.cam.position.copy(pose.position);
      lens.cam.up.copy(UP);
      lens.cam.lookAt(dateTarget);
      lens.cam.near = Math.max(0.005, d * 0.2);
      lens.cam.far = Math.max(2, d * 3);
      lens.cam.fov = THREE.MathUtils.radToDeg(2 * Math.atan(WATCH.lensRadius / (2.5 * Math.max(d, 0.01))));
      lens.cam.aspect = 1;
      lens.cam.updateProjectionMatrix();
      lens.cam.updateMatrixWorld(true);

      const hide = [lensView, watch.nodes.crystal, watch.nodes.cyclops, water.group, floor, backdrop.mesh] as THREE.Object3D[];
      const prevVis = hide.map((o) => o.visible);
      hide.forEach((o) => (o.visible = false));
      const prevTarget = gl.getRenderTarget();
      gl.setRenderTarget(lens.rt);
      gl.setClearColor(0x000000, 1);
      gl.clear();
      gl.render(scene, lens.cam);
      gl.setRenderTarget(prevTarget);
      hide.forEach((o, i) => (o.visible = prevVis[i]));
      lensMat.uniforms.uDate.value = lens.rt.texture;
      lensMat.uniforms.uOpacity.value = 1;
      sceneApi.lensRendered = true;
      sceneApi.lensFov = lens.cam.fov;
    } else {
      lensMat.uniforms.uOpacity.value = 0;
    }

    // Projected engineering annotations read the actual transformed scene graph.
    projectWatchAnchors(watch, persp, size.width, size.height, p);

    // Snapshot state for the inspection API.
    sceneApi.lastPose = pose;
    sceneApi.lastEnv = env;
    sceneApi.lastRootMatrixWorld = Array.from(watch.root.matrixWorld.elements);
    sceneApi.frameIndex = runtime.frameCount;
    sceneApi.renderMs = performance.now() - t0;
    sceneApi.envPreset = env.envPreset;

    if (envReady) {
      envReadyFrames.current++;
      if (envReadyFrames.current >= 3 && !runtime.ready) {
        runtime.ready = true;
        document.documentElement.dataset.ready = 'true';
      }
    }
  });

  return (
    <>
      <primitive object={backdrop.mesh} />
      <primitive object={watch.root} />
      <primitive object={water.group} />
      <primitive object={floor} />
      <directionalLight
        ref={keyRef}
        castShadow
        intensity={3}
        color={0xffffff}
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={0.05}
        shadow-camera-far={1.6}
        shadow-camera-left={-0.32}
        shadow-camera-right={0.32}
        shadow-camera-top={0.36}
        shadow-camera-bottom={-0.36}
        shadow-bias={-0.00028}
        shadow-normalBias={0.0008}
        shadow-radius={3}
      />
      <directionalLight ref={fillRef} intensity={1} color={0xd9eaff} />
      <directionalLight ref={rimRef} intensity={2} color={0xffe7c6} />
      <hemisphereLight ref={hemiRef} args={['#ffffff', '#9fb6c9', 0.8]} />
      <AdaptiveDpr pixelated={false} />
    </>
  );
}

export function SceneCanvas() {
  return (
    <div className="canvas-host" aria-hidden="true">
      <Canvas
        shadows
        dpr={[1, 1.65]}
        gl={{
          antialias: true,
          alpha: false,
          depth: true,
          stencil: false,
          powerPreference: 'high-performance',
          preserveDrawingBuffer: true,
        }}
        camera={{ fov: 32, near: 0.006, far: 40, position: [0.02, 0.03, 0.12] }}
        onCreated={({ gl, scene }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.outputColorSpace = THREE.SRGBColorSpace;
          gl.shadowMap.enabled = true;
          gl.shadowMap.type = THREE.PCFShadowMap;
          scene.background = null;
          const canvas = gl.domElement;
          canvas.id = 'submariner-canvas';
          canvas.setAttribute('aria-hidden', 'true');
          canvas.addEventListener('webglcontextlost', (e) => {
            e.preventDefault();
            document.documentElement.dataset.contextLost = 'true';
          });
          canvas.addEventListener('webglcontextrestored', () => {
            delete document.documentElement.dataset.contextLost;
          });
        }}
      >
        <Stage />
      </Canvas>
    </div>
  );
}
