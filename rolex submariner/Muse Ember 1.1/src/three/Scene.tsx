import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { EffectComposer, Bloom, Vignette, ToneMapping } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { buildWatch } from './buildWatch';
import { getWatchMaterials, causticUniforms } from './materials';
import { makeBubbleSprite, makeFoamTexture } from './textures';
import {
  envAt, lumeDim, causticAmt, waterReveal, watchYAt, splashPulse, ripplePhase,
  dropletTau, bubbleDensity, camFovAt, sampleVec3, CAM_POS, CAM_TGT,
  WATCH_EULER, explodeFront, explodeRear, explodeCrown, bezelAngleRad, handAngles,
  crownOutM, crownTurns, mechanicalStateAt, entranceEase, sstep, rad,
} from './timeline';
import { runtime } from './state';

// ------------------------------------------------------------------ shaders

const BACKDROP_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
}`;

const BACKDROP_FRAG = /* glsl */ `
uniform vec3 uTop;
uniform vec3 uMid;
uniform vec3 uBot;
uniform float uTime;
uniform float uCaustic;
uniform float uHorizon;
varying vec3 vDir;
void main() {
  float h = clamp(vDir.y, -1.0, 1.0);
  vec3 col = mix(uBot, uMid, smoothstep(-0.55, 0.05, h));
  col = mix(col, uTop, smoothstep(0.05, 0.75, h));
  // underwater light shafts + soft caustic shimmer near the surface
  float ang = atan(vDir.x, vDir.z);
  float rays = pow(max(0.0, sin(ang * 9.0 + uTime * 0.12) * sin(ang * 23.0 - uTime * 0.07)), 3.0);
  float shaftMask = smoothstep(0.02, 0.65, h);
  float shimmer = 0.5 + 0.5 * sin(vDir.x * 26.0 + uTime * 0.6 + sin(vDir.z * 21.0 - uTime * 0.45));
  float poleFade = smoothstep(0.98, 0.6, h);
  col += uCaustic * shaftMask * (rays * 0.16 * poleFade + pow(shimmer, 6.0) * 0.05 * poleFade) * vec3(0.55, 0.8, 1.0);
  // gentle horizon glow in bright studios (scaled by env luminance)
  col += vec3(1.0) * pow(max(0.0, 1.0 - abs(h)), 6.0) * 0.045 * uHorizon * (1.0 - uCaustic);
  gl_FragColor = vec4(col, 1.0);
}`;

const WATER_VERT = /* glsl */ `
uniform float uTime;
uniform float uImpact;   // 0..1 splash deformation strength
uniform float uRippleR;  // expanding ring radius (m)
varying vec3 vWorld;
varying vec3 vNormalW;

float waveH(vec2 p) {
  float t = uTime;
  float h = 0.0;
  h += sin(p.x * 14.0 + t * 1.1) * 0.0035;
  h += sin(p.y * 17.0 - t * 0.9) * 0.0030;
  h += sin((p.x + p.y) * 9.0 + t * 0.55) * 0.0042;
  h += sin(length(p) * 26.0 - t * 1.6) * 0.0016;
  // impact: depression + crown bump at center, expanding ring
  float d = length(p);
  h -= uImpact * exp(-d * d * 260.0) * 0.014;
  h += uImpact * exp(-pow(d - uRippleR, 2.0) * 900.0) * 0.010;
  h += uImpact * exp(-pow(d - uRippleR * 0.55, 2.0) * 1400.0) * 0.007;
  return h;
}

void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  float e = 0.035;
  float hC = waveH(wp.xz);
  float hX = waveH(wp.xz + vec2(e, 0.0));
  float hZ = waveH(wp.xz + vec2(0.0, e));
  wp.y += hC;
  vNormalW = normalize(vec3(-(hX - hC) / e, 1.0, -(hZ - hC) / e));
  vWorld = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const WATER_FRAG = /* glsl */ `
uniform vec3 uDeep;
uniform vec3 uShallow;
uniform vec3 uSky;
uniform float uReveal;
uniform float uTime;
uniform float uCaustic;
varying vec3 vWorld;
varying vec3 vNormalW;
void main() {
  vec3 V = normalize(cameraPosition - vWorld);
  vec3 N = normalize(vNormalW);
  float fres = pow(1.0 - abs(dot(V, N)), 3.0);
  float depthFade = smoothstep(0.0, 2.6, length(vWorld.xz));
  vec3 col = mix(uShallow, uDeep, depthFade);
  col = mix(col, uSky, fres * 0.45);
  float sparkle = pow(0.5 + 0.5 * sin(vWorld.x * 90.0 + uTime * 2.0 + sin(vWorld.z * 70.0)), 8.0);
  col += sparkle * 0.03 * uCaustic * vec3(0.7, 0.9, 1.0);
  float alpha = uReveal * (0.78 + fres * 0.22);
  if (!gl_FrontFacing) {
    col *= 0.72;
    alpha *= 0.94;
  }
  gl_FragColor = vec4(col, alpha);
}`;

// ------------------------------------------------------------------ pieces

function Backdrop() {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: BACKDROP_VERT,
        fragmentShader: BACKDROP_FRAG,
        uniforms: {
          uTop: { value: new THREE.Color('#F5F7FA') },
          uMid: { value: new THREE.Color('#EDF3F8') },
          uBot: { value: new THREE.Color('#C4DCEB') },
          uTime: { value: 0 },
          uCaustic: { value: 0 },
          uHorizon: { value: 1 },
        },
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
      }),
    [],
  );
  useFrame(() => {
    const env = envAt(runtime.p);
    const u = mat.uniforms;
    (u.uTop.value as THREE.Color).setRGB(...env.top, THREE.SRGBColorSpace);
    (u.uMid.value as THREE.Color).setRGB(...env.mid, THREE.SRGBColorSpace);
    (u.uBot.value as THREE.Color).setRGB(...env.bot, THREE.SRGBColorSpace);
    u.uTime.value = runtime.ambient;
    u.uCaustic.value = causticAmt(runtime.p);
    const lum = 0.2126 * env.mid[0] + 0.7152 * env.mid[1] + 0.0722 * env.mid[2];
    u.uHorizon.value = Math.min(1, lum * 1.8);
  });
  return (
    <mesh material={mat} renderOrder={-10} frustumCulled={false}>
      <sphereGeometry args={[30, 32, 16]} />
    </mesh>
  );
}

interface WaterRefs {
  splash: THREE.Mesh | null;
  ripples: THREE.Mesh[];
  surface: THREE.Mesh | null;
}

function mulberry(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Seeded deterministic droplet/bubble seeds. */
const dropletSeeds = (() => {
  const rnd = mulberry(2026);
  return Array.from({ length: 220 }, () => ({
    ang: rnd() * Math.PI * 2,
    r0: 0.03 + rnd() * 0.05,
    spd: 0.06 + rnd() * 0.3,
    up: 0.05 + rnd() * 0.16,
    size: 0.5 + rnd(),
  }));
})();
const bubbleSeeds = (() => {
  const rnd = mulberry(915);
  return Array.from({ length: 300 }, () => ({
    x: (rnd() - 0.5) * 1.05,
    z: (rnd() - 0.5) * 1.05,
    y0: rnd(),
    spd: 0.012 + rnd() * 0.03,
    wob: rnd() * Math.PI * 2,
  }));
})();

function WaterAndSplash() {
  const waterMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: WATER_VERT,
        fragmentShader: WATER_FRAG,
        uniforms: {
          uTime: { value: 0 },
          uImpact: { value: 0 },
          uRippleR: { value: 0 },
          uDeep: { value: new THREE.Color('#062f4d') },
          uShallow: { value: new THREE.Color('#0b4a75') },
          uSky: { value: new THREE.Color('#8fb8d8') },
          uReveal: { value: 0 },
          uCaustic: { value: 0 },
        },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    [],
  );
  const splashGeo = useMemo(
    () => new THREE.CircleGeometry(0.085, 48).rotateX(-Math.PI / 2),
    [],
  );
  const splashMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: makeFoamTexture(),
        color: '#e8f6ff',
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    [],
  );
  const rippleMats = useMemo(
    () =>
      [0, 1, 2].map(
        () =>
          new THREE.MeshBasicMaterial({
            color: '#8fc8e8',
            transparent: true,
            opacity: 0,
            depthWrite: false,
            side: THREE.DoubleSide,
          }),
      ),
    [],
  );
  const refs = useRef<WaterRefs>({ splash: null, ripples: [], surface: null });
  const splashRef = (o: THREE.Mesh | null) => {
    refs.current.splash = o;
  };

  useFrame(() => {
    const p = runtime.p;
    const reveal = waterReveal(p);
    const u = waterMat.uniforms;
    u.uTime.value = runtime.ambient;
    u.uReveal.value = reveal;
    u.uImpact.value = splashPulse(p);
    u.uRippleR.value = 0.05 + ripplePhase(p) * 0.17;
    u.uCaustic.value = causticAmt(p);
    const env = envAt(p);
    (u.uSky.value as THREE.Color).setRGB(...env.top, THREE.SRGBColorSpace);
    if (refs.current.surface) refs.current.surface.visible = reveal > 0.001;

    const splash = refs.current.splash;
    const pulse = splashPulse(p);
    if (splash) {
      splash.visible = pulse > 0.02 && reveal > 0.2;
      const fs = 0.5 + pulse * 0.9;
      splash.scale.set(fs, 1, fs);
      splash.position.y = 0.002;
      splash.rotation.y = runtime.ambient * 0.05;
      splashMat.opacity = pulse * 0.85;
    }
    rippleMats.forEach((m, i) => {
      const mesh = refs.current.ripples[i];
      if (!mesh) return;
      const ph = THREE.MathUtils.clamp(ripplePhase(p) - i * 0.18, 0, 1);
      mesh.visible = reveal > 0.2 && ph > 0 && ph < 1;
      const r = 0.06 + ph * 0.22;
      mesh.scale.set(r, 1, r);
      m.opacity = (1 - ph) * 0.1 * reveal;
    });
  });

  return (
    <group>
      <mesh
        ref={(o) => {
          refs.current.surface = o;
        }}
        material={waterMat}
        rotation-x={-Math.PI / 2}
        position-y={0}
        renderOrder={4}
        visible={false}
      >
        <circleGeometry args={[7, 72]} />
      </mesh>
      <mesh
        ref={splashRef}
        geometry={splashGeo}
        material={splashMat}
        position-y={0.002}
        renderOrder={5}
        visible={false}
      />
      {[0, 1, 2].map((i) => (
        <mesh
          key={i}
          ref={(o) => {
            if (o) refs.current.ripples[i] = o;
          }}
          material={rippleMats[i]}
          rotation-x={-Math.PI / 2}
          position-y={0.0016 + i * 0.0013}
          renderOrder={5}
          visible={false}
        >
          <ringGeometry args={[0.985, 1.0, 72]} />
        </mesh>
      ))}
    </group>
  );
}

function DropletsAndBubbles() {
  const dropPts = useRef<THREE.Points>(null);
  const bubPts = useRef<THREE.Points>(null);
  useFrame(() => {
    const p = runtime.p;
    const amb = runtime.ambient;
    const dp = dropPts.current;
    if (dp) {
      const tau = dropletTau(p);
      const active = tau > 0 && tau < 1;
      dp.visible = active;
      if (active) {
        const attr = dp.geometry.attributes.position as THREE.BufferAttribute;
        dropletSeeds.forEach((s, i) => {
          const r = s.r0 + s.spd * tau;
          const x = Math.cos(s.ang) * r;
          const z = Math.sin(s.ang) * r;
          const y = 0.015 + s.up * tau - 0.34 * tau * tau;
          attr.setXYZ(i, x, Math.max(y, 0.002), z);
        });
        attr.needsUpdate = true;
        (dp.material as THREE.PointsMaterial).opacity = Math.sin(tau * Math.PI) * 0.9;
      }
    }
    const bp = bubPts.current;
    if (bp) {
      const dens = bubbleDensity(p);
      bp.visible = dens > 0.015;
      if (bp.visible) {
        const attr = bp.geometry.attributes.position as THREE.BufferAttribute;
        bubbleSeeds.forEach((s, i) => {
          // strict clamp: bubbles never cross above the surface plane (y=0)
          const yy = -0.66 + ((s.y0 + amb * s.spd + Math.max(0, p - 0.82) * 0.35) % 1) * 0.645;
          const wx = s.x * (0.35 + dens * 0.65) + Math.sin(amb * 0.9 + s.wob) * 0.006;
          const wz = s.z * (0.35 + dens * 0.65) + Math.cos(amb * 0.7 + s.wob) * 0.006;
          // keep bubbles in a column around the watch plunge path
          attr.setXYZ(i, wx * 0.38, yy, wz * 0.38);
        });
        attr.needsUpdate = true;
        (bp.material as THREE.PointsMaterial).opacity = dens * 0.8;
      }
    }
  });
  return (
    <>
      <points ref={dropPts} frustumCulled={false} visible={false}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[new Float32Array(dropletSeeds.length * 3), 3]} />
        </bufferGeometry>
        <pointsMaterial
          size={0.0045}
          map={makeBubbleSprite()}
          transparent
          opacity={0}
          depthWrite={false}
          color="#dff2ff"
          sizeAttenuation
        />
      </points>
      <points ref={bubPts} frustumCulled={false} visible={false}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[new Float32Array(bubbleSeeds.length * 3), 3]} />
        </bufferGeometry>
        <pointsMaterial
          size={0.007}
          map={makeBubbleSprite()}
          transparent
          opacity={0}
          depthWrite={false}
          color="#cfeaff"
          sizeAttenuation
        />
      </points>
    </>
  );
}

// ------------------------------------------------------------------ watch

const ANCHOR_NAMES = [
  'crystal', 'bezelInsert', 'bezelCarrier', 'dial', 'hourHand', 'minuteHand',
  'secondsHand', 'dateDisc', 'calendar', 'mainplate', 'case', 'crown',
  'caseback', 'rotor', 'bridges', 'balance', 'barrel', 'gearTrain',
];

function Watch() {
  const built = useMemo(() => buildWatch(), []);
  const mats = useMemo(() => getWatchMaterials(), []);
  const keyLight = useRef<THREE.DirectionalLight>(null);
  const rimLight = useRef<THREE.DirectionalLight>(null);
  const hemi = useRef<THREE.HemisphereLight>(null);
  const shadowCatcher = useRef<THREE.Mesh>(null);
  const bloom = useRef<{ intensity: number } | null>(null);
  const prevAmbient = useRef(0);
  const escapeAcc = useRef(0);
  const fpsEma = useRef(60);
  const frameCount = useRef(0);
  const readyFired = useRef(false);
  const { gl, scene, camera, size } = useThree();
  const anchorsV = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    // Procedural softbox studio environment (PDF p.14): a dim room with HDR
    // panels so metals pick up directional gradients instead of flat white.
    const pmrem = new THREE.PMREMGenerator(gl);
    const envScene = new THREE.Scene();
    const room = new THREE.Mesh(
      new THREE.BoxGeometry(20, 20, 20),
      new THREE.MeshBasicMaterial({ side: THREE.BackSide }),
    );
    (room.material as THREE.MeshBasicMaterial).color.setRGB(0.05, 0.055, 0.065);
    envScene.add(room);
    const panel = (
      w: number,
      h: number,
      pos: [number, number, number],
      rgb: [number, number, number],
    ) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial());
      (m.material as THREE.MeshBasicMaterial).color.setRGB(...rgb);
      m.position.set(...pos);
      m.lookAt(0, 0, 0);
      envScene.add(m);
    };
    panel(7, 3, [0, 9.9, 0], [10, 10, 10]); // overhead softbox
    panel(8, 2, [-9.9, 2, 0], [8, 8.5, 9]); // left strip (cool)
    panel(8, 2, [9.9, 1.5, 0], [3.2, 2.6, 1.9]); // right strip (warm)
    panel(10, 4, [0, 1, 9.9], [1.2, 1.25, 1.35]); // front fill (dim)
    panel(9, 2, [0, 3, -9.9], [2.4, 3, 4.2]); // back strip (ocean blue)
    panel(10, 10, [0, -9.9, 0], [0.35, 0.4, 0.48]); // floor bounce
    const envTex = pmrem.fromScene(envScene, 0.06).texture;
    envScene.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        (o.material as THREE.Material).dispose();
      }
    });
    scene.environment = envTex;
    if ('transmissionResolutionScale' in gl) {
      (gl as unknown as { transmissionResolutionScale: number }).transmissionResolutionScale = 0.6;
    }
    scene.fog = new THREE.FogExp2(new THREE.Color('#eaf2f8'), 0.5);
    runtime.camera = camera as THREE.PerspectiveCamera;
    gl.info.autoReset = false; // stats sampler reads full-frame totals, then resets
    return () => {
      gl.info.autoReset = true;
      scene.environment = null;
      runtime.camera = null;
      envTex.dispose();
      pmrem.dispose();
    };
  }, [gl, scene, camera]);

  useEffect(() => {
    const w = window as unknown as Record<string, unknown>;
    w.__watchRoot = built.root; // QA hook: hide watch for background plates
    const inspect = (w.__INSPECT__ ?? {}) as Record<string, unknown>;
    inspect.getSceneState = () => ({
      progress: runtime.p,
      mechanicalState: mechanicalStateAt(runtime.p),
      ambient: runtime.ambient,
      camera: {
        position: camera.position.toArray(),
        quaternion: camera.quaternion.toArray(),
        fov: (camera as THREE.PerspectiveCamera).fov,
      },
      watchPosition: built.root.position.toArray(),
      watchQuaternion: built.root.quaternion.toArray(),
      transformManifest: built.manifest,
      stats: { ...runtime.stats },
    });
    inspect.probePixels = () => {
      gl.render(scene, camera); // force a fresh frame so the buffer is readable
      const canvas = gl.domElement;
      const ctx2d = canvas.getContext('webgl2') as unknown as WebGL2RenderingContext | null;
      if (!ctx2d) return { error: 'no webgl2 context' };
      const wpx = canvas.width;
      const hpx = canvas.height;
      const px = new Uint8Array(wpx * hpx * 4);
      ctx2d.readPixels(0, 0, wpx, hpx, ctx2d.RGBA, ctx2d.UNSIGNED_BYTE, px);
      let black = 0;
      let white = 0;
      const n = wpx * hpx;
      for (let i = 0; i < px.length; i += 4) {
        if (px[i] === 0 && px[i + 1] === 0 && px[i + 2] === 0) black++;
        if (px[i] === 255 && px[i + 1] === 255 && px[i + 2] === 255) white++;
      }
      return { blackRatio: black / n, whiteRatio: white / n };
    };
  }, [camera, gl, built]);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1);
    const p = runtime.p;
    const amb = runtime.ambient;
    const dAmb = Math.max(0, amb - prevAmbient.current);
    prevAmbient.current = amb;

    fpsEma.current = fpsEma.current * 0.92 + (1 / Math.max(dt, 1e-4)) * 0.08;
    frameCount.current++;
    if (frameCount.current % 20 === 0) {
      runtime.stats = {
        fps: Math.round(fpsEma.current),
        drawCalls: gl.info.render.calls,
        triangles: gl.info.render.triangles,
        programs: gl.info.programs?.length ?? 0,
      };
    }
    gl.info.reset();
    if (!readyFired.current) {
      readyFired.current = true;
      const w = window as unknown as Record<string, unknown>;
      const resolve = w.__resolveInspectReady as (() => void) | undefined;
      resolve?.();
    }
    runtime.mechanicalState = mechanicalStateAt(p);

    // --- environment
    const env = envAt(p);
    const dim = lumeDim(p);
    if (scene.fog && scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.setRGB(...env.fog, THREE.SRGBColorSpace);
      scene.fog.density = env.fogDensity;
    }
    scene.environmentIntensity = env.envInt * 0.75 * (1 - dim * 0.94);
    gl.toneMappingExposure = env.exposure * (1 - dim * 0.12);
    if (keyLight.current) {
      keyLight.current.intensity = env.keyInt * (1 - dim * 0.93);
      keyLight.current.castShadow = env.shadow > 0.02; // skip shadow pass underwater/lume
    }
    if (rimLight.current) rimLight.current.intensity = env.rimInt * (1 - dim * 0.45);
    if (hemi.current) hemi.current.intensity = env.hemiInt * (1 - dim * 0.92);
    mats.lume.emissiveIntensity = dim * 2.7;
    causticUniforms.uCaustic.value = causticAmt(p);
    causticUniforms.uTime.value = amb;
    if (bloom.current) bloom.current.intensity = dim * 0.9;
    if (shadowCatcher.current) {
      const m = shadowCatcher.current.material as THREE.ShadowMaterial;
      m.opacity = env.shadow * (1 - waterReveal(p));
    }

    // --- camera (portrait widens fov + pulls back)
    const aspect = size.width / Math.max(1, size.height);
    const distScale = aspect >= 1.25 ? 1 : aspect >= 1 ? 1.18 : 1.42;
    const fovScale = aspect >= 1.25 ? 1 : aspect >= 1 ? 1.1 : 1.18 + (1 - aspect) * 0.45;
    const cPos = sampleVec3(CAM_POS, p);
    const cTgt = sampleVec3(CAM_TGT, p);
    camera.position.set(
      cTgt[0] + (cPos[0] - cTgt[0]) * distScale,
      cTgt[1] + (cPos[1] - cTgt[1]) * distScale,
      cTgt[2] + (cPos[2] - cTgt[2]) * distScale,
    );
    camera.lookAt(cTgt[0], cTgt[1], cTgt[2]);
    const persp = camera as THREE.PerspectiveCamera;
    const fov = camFovAt(p) * fovScale;
    if (Math.abs(persp.fov - fov) > 0.01) {
      persp.fov = fov;
      persp.updateProjectionMatrix();
    }

    // --- watch pose (+ entrance rise, runs once, never replays)
    const e = sampleVec3(WATCH_EULER, p);
    built.root.rotation.set(rad(e[0]), rad(e[1]), rad(e[2]));
    const loadElapsed = (performance.now() - runtime.loadT0) / 1000;
    const entranceActive =
      runtime.maxP > 0.06 ? 0 : 1 - sstep(0.005, 0.045, p);
    const enterY = -0.34 * (1 - entranceEase(loadElapsed)) * entranceActive;
    built.root.position.set(0, watchYAt(p) + enterY, 0);

    // --- explosion offsets
    const amtF = explodeFront(p);
    const amtR = explodeRear(p);
    const amtC = explodeCrown(p);
    for (const item of built.explodeItems) {
      const amt = item.amount === 'front' ? amtF : item.amount === 'rear' ? amtR : amtC;
      item.node.position.copy(item.base).addScaledVector(item.offset, amt);
    }

    // --- mechanics
    const angles = handAngles(p, amb);
    built.hourHand.rotation.z = angles.hour;
    built.minuteHand.rotation.z = angles.minute;
    built.secondsHand.rotation.z = angles.second;
    built.dateDisc.rotation.z = angles.dateDisc;
    built.bezel.rotation.z = bezelAngleRad(p);
    built.crownAssembly.position.x += crownOutM(p);
    built.crownAssembly.rotation.x = crownTurns(p) * Math.PI * 2;

    // movement life (illustrative; eases down while rear-separated)
    const runF = 1 - amtR * 0.55;
    escapeAcc.current += dAmb * 2.4 * runF;
    built.escapeWheel.rotation.z = -escapeAcc.current;
    built.gears[0].obj.rotation.z = angles.minute;
    built.gears[1].obj.rotation.z = amb * 0.11 * built.gears[1].ratio * runF;
    built.gears[2].obj.rotation.z = amb * 0.11 * built.gears[2].ratio * runF;
    built.barrel.rotation.z = amb * 0.02 * runF;
    const balPhase = amb * Math.PI * 2 * 2; // 2 Hz visual oscillation
    built.balance.rotation.z = Math.sin(balPhase) * 2.45 * runF;
    built.pallet.rotation.z = Math.sin(balPhase + Math.PI / 2) * 0.14 * runF;
    const breathe = 1 + 0.028 * Math.cos(balPhase) * runF;
    built.hairspring.scale.set(breathe, breathe, 1);
    const rotorAmp = 1 - amtR * 0.9;
    built.rotor.rotation.z =
      (Math.sin(amb * 0.45) * 0.85 + Math.sin(amb * 0.13) * 0.3) * rotorAmp - 0.4;

    // --- annotation anchors for HTML labels
    if (amtF > 0.01 || amtR > 0.01) {
      for (const name of ANCHOR_NAMES) {
        const node = built.nodes[name];
        if (!node) continue;
        node.getWorldPosition(anchorsV);
        runtime.anchors.set(name, [anchorsV.x, anchorsV.y, anchorsV.z]);
      }
    } else if (runtime.anchors.size) {
      runtime.anchors.clear();
    }
  });

  return (
    <>
      <directionalLight
        ref={keyLight}
        position={[0.55, 0.85, 0.65]}
        castShadow
        intensity={2.4}
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-0.22}
        shadow-camera-right={0.22}
        shadow-camera-top={0.22}
        shadow-camera-bottom={-0.22}
        shadow-camera-near={0.1}
        shadow-camera-far={3}
        shadow-bias={-0.00002}
        shadow-normalBias={0.0002}
      />
      <directionalLight ref={rimLight} position={[-0.8, 0.35, -0.7]} intensity={0.7} color="#bfd9ff" />
      <hemisphereLight ref={hemi} args={['#eaf3ff', '#33475e', 0.5]} />
      <primitive object={built.root} />
      <mesh ref={shadowCatcher} rotation-x={-Math.PI / 2} position={[0, -0.135, 0]} receiveShadow>
        <planeGeometry args={[2.4, 2.4]} />
        <shadowMaterial transparent opacity={0.18} />
      </mesh>
      <EffectComposer multisampling={4}>
        <Bloom
          ref={bloom as never}
          intensity={0}
          luminanceThreshold={0.72}
          luminanceSmoothing={0.28}
          mipmapBlur
          radius={0.72}
        />
        <Vignette eskil={false} offset={0.24} darkness={0.52} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      </EffectComposer>
    </>
  );
}

// ------------------------------------------------------------------ canvas

export default function WatchCanvas({
  onFail,
}: {
  onFail?: (err: unknown) => void;
}) {
  return (
    <Canvas
      shadows
      dpr={[1, 1.75]}
      camera={{ near: 0.002, far: 80, fov: 40, position: [0.1, 0.17, 0.52] }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      onError={onFail}
    >
      <Backdrop />
      <Watch />
      <WaterAndSplash />
      <DropletsAndBubbles />
    </Canvas>
  );
}
