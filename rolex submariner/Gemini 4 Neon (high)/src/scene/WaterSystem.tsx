import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { MechanicalSnapshot } from '../timeline/mechanicalState';
import type { TimelinePose } from '../timeline/masterTimeline';

interface WaterSystemProps {
  timelineRef: React.MutableRefObject<{
    mechanical: MechanicalSnapshot;
    pose: TimelinePose;
    elapsed: number;
    hideWatchForCleanPlate: boolean;
  }>;
}

/**
 * High-resolution Gerstner + multi-octave FBM dynamic water surface shader.
 * Produces rolling 3D physical waves, angled impact cavity, turbulent curling rim,
 * luminous turquoise subsurface scattering, razor-sharp specular glints, and lacy foam!
 */
const WATER_SURFACE_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uImpactProgress;
  uniform float uSplashIntensity;
  uniform float uWatchX;
  varying vec3 vWorldPos;
  varying vec3 vNormalW;
  varying float vWaveH;
  varying float vFoam;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.5);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float waveHeight(vec2 xz) {
    vec2 rel = xz - vec2(uWatchX, 0.0);
    float r = length(rel);
    float ang = atan(rel.y, rel.x);

    // 1. Multi-directional rolling ocean waves + cinematic diagonal wave swell across impact (PDF Page 11 look!)
    float diagSlope = sin(xz.x * 13.0 - 0.55) * 0.0055 * uSplashIntensity;
    float swell = sin(xz.x * 24.0 + xz.y * 9.0 + uTime * 1.45) * 0.0024
                + cos(xz.x * 42.0 - xz.y * 24.0 - uTime * 1.85) * 0.0015
                + sin(xz.x * 74.0 + xz.y * 58.0 + uTime * 2.4) * 0.0008
                + (vnoise(xz * 36.0 + vec2(uTime * 0.65, -uTime * 0.45)) - 0.5) * 0.0028;

    float turbAmp = 1.0 + uSplashIntensity * 2.1 * exp(-r * 6.0);
    float h = swell * turbAmp + diagSlope;

    // 2. Deterministic physical impact displacement: tight entry trough + organic breaking wave crest + expanding ripples
    if (uImpactProgress > 0.005) {
      float ringR = 0.018 + uImpactProgress * 0.11;
      float ringEnv = exp(-pow((r - ringR) * 20.0, 2.0)) * clamp(1.3 - uImpactProgress * 0.55, 0.0, 1.0);
      float ripple = sin((r - ringR) * 170.0 + sin(ang * 5.0) * 1.1) * ringEnv * 0.0046;

      float ringR2 = 0.012 + uImpactProgress * 0.068;
      float ringEnv2 = exp(-pow((r - ringR2) * 28.0, 2.0)) * clamp(1.15 - uImpactProgress * 0.65, 0.0, 1.0);
      float ripple2 = sin((r - ringR2) * 245.0) * ringEnv2 * 0.0025;

      float asym = 0.78 + 0.36 * sin(ang * 3.0 + 0.7) + 0.25 * cos(ang * 6.0 - 1.1);
      float crater = -exp(-r * r * 1700.0) * 0.0085 * uSplashIntensity;
      float crestWall = exp(-pow((r - 0.025) * 46.0, 2.0)) * 0.0072 * asym * uSplashIntensity;

      h += ripple + ripple2 + crater + crestWall;
    }

    return h;
  }

  void main() {
    vec3 pos = position;
    vec4 worldBase = modelMatrix * vec4(pos, 1.0);
    float h = waveHeight(worldBase.xz);

    // Finite-difference analytical world normal for razor-sharp specular glints!
    float eps = 0.0022;
    float hx = waveHeight(worldBase.xz + vec2(eps, 0.0));
    float hz = waveHeight(worldBase.xz + vec2(0.0, eps));
    vec3 N = normalize(vec3(h - hx, eps, h - hz));

    pos.y += h;
    vWaveH = h;
    vNormalW = N;
    vec4 wp = modelMatrix * vec4(pos, 1.0);
    vWorldPos = wp.xyz;

    // Aerated crest foam factor from wave height + local slope steepness
    float slope = 1.0 - clamp(N.y, 0.0, 1.0);
    vFoam = clamp(smoothstep(0.0024, 0.0085, h) + slope * 1.45 * uSplashIntensity, 0.0, 1.0);

    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const WATER_SURFACE_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uImpactProgress;
  uniform float uSplashIntensity;
  uniform float uOpacity;
  uniform float uWatchX;
  varying vec3 vWorldPos;
  varying vec3 vNormalW;
  varying float vWaveH;
  varying float vFoam;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.5);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  void main() {
    vec2 rel = vWorldPos.xz - vec2(uWatchX, 0.0);
    float r = length(rel);

    // High-frequency micro capillary ripple normal perturbation for photorealistic liquid texture
    vec2 mp = vWorldPos.xz * 125.0;
    float mx = (vnoise(mp + vec2(uTime * 1.8, -uTime * 1.2)) - 0.5) * 0.22;
    float mz = (vnoise(mp * 1.35 + vec2(-uTime * 1.5, uTime * 1.9)) - 0.5) * 0.22;
    vec3 N = normalize(vNormalW + vec3(mx, 0.0, mz));

    vec3 V = normalize(cameraPosition - vWorldPos);
    float NdotV = abs(dot(N, V));
    // Physical water Fresnel (IOR 1.333, F0 = 0.02)
    float fresnel = 0.02 + 0.98 * pow(1.0 - NdotV, 4.4);

    // Deep abyssal sapphire troughs vs luminous translucent turquoise wave crests (subsurface scattering!)
    vec3 abyssCol = vec3(0.008, 0.085, 0.175);
    vec3 sssCyan = vec3(0.08, 0.62, 0.88);
    vec3 skyReflect = vec3(0.42, 0.78, 0.96);

    float sss = clamp(smoothstep(-0.001, 0.0075, vWaveH) * (0.55 + uSplashIntensity * 0.85), 0.0, 1.0);
    vec3 col = mix(abyssCol, sssCyan, sss * 0.78);
    col = mix(col, skyReflect, clamp(fresnel * 0.82, 0.0, 0.72));

    // Twin cinematic studio sunlight glints (sharp blazing liquid highlights!)
    vec3 L1 = normalize(vec3(0.55, 0.80, 0.25));
    vec3 H1 = normalize(L1 + V);
    float spec1 = pow(max(dot(N, H1), 0.0), 320.0);
    float specBroad = pow(max(dot(N, H1), 0.0), 42.0);
    col += vec3(0.95, 0.99, 1.0) * (spec1 * 3.2 + specBroad * 0.28);

    // Intricate lacy aerated white-cyan sea foam along turbulent ridges & watch meniscus collar!
    float foamNoise = vnoise(vWorldPos.xz * 180.0 + uTime * 0.9) * vnoise(vWorldPos.xz * 320.0 - uTime * 1.3);
    float collar = exp(-pow((r - 0.025) * 48.0, 2.0)) * uSplashIntensity;
    float lacyFoam = smoothstep(0.16, 0.45, foamNoise + vFoam * 0.42 + collar * 0.55) * clamp(vFoam + collar, 0.0, 1.0);
    col = mix(col, vec3(0.90, 0.98, 1.0), clamp(lacyFoam * 0.88, 0.0, 0.92));

    // Keep foreground transparent enough so the submerged two-tone watch shines razor-sharp through the water!
    float frontClear = 1.0 - smoothstep(0.025, 0.13, vWorldPos.z);
    float edgeFade = 1.0 - smoothstep(0.20, 0.48, r);
    float alpha = clamp(
      (0.32 + fresnel * 0.44 + lacyFoam * 0.55 + spec1 * 0.6) *
      edgeFade *
      mix(0.34, 1.0, frontClear) *
      uOpacity,
      0.0,
      0.95
    );

    gl_FragColor = vec4(col, alpha);
  }
`;

/**
 * Sculpted Hyper-Realistic Liquid Splash Crown & Tendril Shader
 * Combines glass-water Fresnel rim, internal cyan subsurface glow, blazing sun speculars,
 * and organic liquid-breakup alpha edge so it looks like frozen 1/8000s high-speed photography!
 */
const LIQUID_SPLASH_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uImpactProgress;
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vPosW;

  void main() {
    vUv = uv;
    vec3 pos = position;
    float a = uv.x * 6.283185;
    float h = uv.y;

    // Organic high-speed fluid turbulence ripples along the rising liquid curtain
    float curl = sin(a * 6.0 + h * 4.5 + uImpactProgress * 3.0) * 0.0022 * h
               + cos(a * 11.0 - h * 6.0) * 0.0014 * h
               + sin(a * 17.0 + uTime * 2.5) * 0.0007 * h;
    vec2 radial = length(pos.xz) > 0.0001 ? normalize(pos.xz) : vec2(1.0, 0.0);
    pos.xz += radial * curl;

    vec4 wp = modelMatrix * vec4(pos, 1.0);
    vPosW = wp.xyz;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const LIQUID_SPLASH_FRAG = /* glsl */ `
  uniform float uOpacity;
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vPosW;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.5);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  void main() {
    float ang = vUv.x * 6.283185;
    float n1 = vnoise(vec2(vUv.x * 16.0, vUv.y * 5.0 - uTime * 0.8));
    float n2 = vnoise(vec2(vUv.x * 34.0 + 3.1, vUv.y * 11.0));

    // Organic asymmetric liquid crown height with droplet finger breakup at top!
    float crestH = 0.62
      + 0.16 * sin(ang * 5.0 + 0.4)
      + 0.11 * cos(ang * 9.0 - 1.2)
      + 0.08 * (n1 - 0.5);
    float breakup = smoothstep(0.28, 0.68, n1 * 0.65 + n2 * 0.35 + (1.0 - vUv.y) * 0.52);
    float topMask = (1.0 - smoothstep(crestH - 0.18, crestH + 0.08, vUv.y)) * breakup;
    float baseMask = smoothstep(0.0, 0.14, vUv.y);

    vec3 N = normalize(vNormalW + vec3((n2 - 0.5) * 0.45, (n1 - 0.5) * 0.35, (n2 - 0.5) * 0.45));
    vec3 V = normalize(cameraPosition - vPosW);
    float fresnel = pow(1.0 - abs(dot(N, V)), 2.4);

    vec3 L = normalize(vec3(0.55, 0.82, 0.35));
    vec3 H = normalize(L + V);
    float spec = pow(max(dot(N, H), 0.0), 180.0);

    vec3 liquidCore = vec3(0.08, 0.54, 0.82);
    vec3 liquidRim = vec3(0.88, 0.97, 1.0);
    vec3 col = mix(liquidCore, liquidRim, clamp(fresnel * 0.95 + vUv.y * 0.25, 0.0, 1.0));
    col += vec3(1.0) * spec * 2.4;

    float alpha = topMask * baseMask * clamp(0.24 + fresnel * 0.68 + spec * 0.75, 0.0, 0.95) * uOpacity;
    if (alpha < 0.015) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

/**
 * Liquid-Mercury / Optical Glass Bubble & Droplet Shader (InstancedMesh compatible!)
 * Renders photorealistic macro underwater air bubbles with crisp bright silver-cyan Fresnel rim,
 * deep sapphire refractive core, and twin razor-sharp overhead sunlight glints (matching PDF Pages 11-12!).
 */
const CRYSTAL_BUBBLE_VERT = /* glsl */ `
  varying vec3 vNormalW;
  varying vec3 vPosW;
  void main() {
    #ifdef USE_INSTANCING
      vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
      vNormalW = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
    #else
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vNormalW = normalize(mat3(modelMatrix) * normal);
    #endif
    vPosW = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const CRYSTAL_BUBBLE_FRAG = /* glsl */ `
  uniform float uOpacity;
  uniform float uIsDroplet;
  varying vec3 vNormalW;
  varying vec3 vPosW;

  void main() {
    vec3 N = normalize(vNormalW);
    vec3 V = normalize(cameraPosition - vPosW);
    float NdotV = clamp(abs(dot(N, V)), 0.0, 1.0);

    // Photorealistic Liquid-Mercury / Glass Underwater Bubble Optics (PDF Pages 11 & 12!):
    // Dark sapphire refractive shadow in lower interior + bright silver-white meniscus top arc + razor-sharp double glint!
    float rim = pow(1.0 - NdotV, 2.1);
    float innerRefract = smoothstep(-0.3, 0.85, N.y); // Upper hemisphere catches blazing surface light!
    float bottomCaustic = pow(max(0.0, -N.y), 2.5) * 0.55; // Internal refracted caustic glow at bottom of bubble!

    vec3 L1 = normalize(vec3(0.50, 0.85, 0.40));
    vec3 L2 = normalize(vec3(-0.55, 0.45, 0.65));
    float spec1 = pow(max(dot(N, normalize(L1 + V)), 0.0), 160.0);
    float spec2 = pow(max(dot(N, normalize(L2 + V)), 0.0), 48.0) * 0.55;

    vec3 darkCenter = vec3(0.005, 0.06, 0.14);
    vec3 silverArc = vec3(0.68, 0.90, 1.0);
    vec3 cyanCaustic = vec3(0.24, 0.78, 0.98);

    vec3 col = mix(darkCenter, silverArc, clamp(rim * 0.88 + innerRefract * 0.42, 0.0, 1.0));
    col += cyanCaustic * bottomCaustic * (1.0 - rim * 0.5);
    col += vec3(1.0) * (spec1 * 3.0 + spec2 * 0.85);
    col = mix(col, col + vec3(0.18, 0.25, 0.30), uIsDroplet * 0.4);

    // Rich solid glass-bubble presence (NOT hollow flat wireframe rings!)
    float alpha = clamp((0.36 + rim * 0.58 + innerRefract * 0.20 + spec1 * 0.95) * uOpacity, 0.0, 0.96);
    gl_FragColor = vec4(col, alpha);
  }
`;

/**
 * 3D Volumetric Underwater Sunbeam God-Ray Shaft Shader
 */
const GODRAY_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const GODRAY_FRAG = /* glsl */ `
  uniform float uIntensity;
  uniform float uTime;
  uniform float uPhase;
  varying vec2 vUv;

  void main() {
    // Soft lateral bell curve + gradual depth attenuation from top surface down
    float horiz = sin(vUv.x * 3.14159);
    horiz = pow(max(0.0, horiz), 2.2);
    float vert = smoothstep(0.0, 0.82, vUv.y) * smoothstep(1.0, 0.88, vUv.y);
    float shimmer = 0.75 + 0.25 * sin(uTime * 1.1 + uPhase + vUv.x * 4.0);
    vec3 col = vec3(0.32, 0.78, 0.98);
    float alpha = horiz * vert * shimmer * uIntensity * 0.16;
    if (alpha < 0.002) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

function seededRand(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

interface ParticleSeed {
  angle: number;
  radialDist: number;
  speedUp: number;
  size: number;
  delay: number;
  wobblePhase: number;
  isLargePocket: boolean;
}

const BUBBLE_COUNT = 340;
const DROPLET_COUNT = 260;
const TENDRIL_COUNT = 16;

export const WaterSystem: React.FC<WaterSystemProps> = ({ timelineRef }) => {
  const waterGroupRef = useRef<THREE.Group>(null);
  const surfaceMeshRef = useRef<THREE.Mesh>(null);
  const surfaceMatRef = useRef<THREE.ShaderMaterial>(null);
  const splashCrownRef = useRef<THREE.Mesh>(null);
  const splashMatRef = useRef<THREE.ShaderMaterial>(null);
  const tendrilsGroupRef = useRef<THREE.Group>(null);
  const bubblesRef = useRef<THREE.InstancedMesh>(null);
  const bubbleMatRef = useRef<THREE.ShaderMaterial>(null);
  const dropletsRef = useRef<THREE.InstancedMesh>(null);
  const dropletMatRef = useRef<THREE.ShaderMaterial>(null);
  const godRaysGroupRef = useRef<THREE.Group>(null);
  const godRayMatsRef = useRef<Array<THREE.ShaderMaterial | null>>([]);

  const initialSurfaceUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uImpactProgress: { value: 0 },
      uSplashIntensity: { value: 0 },
      uOpacity: { value: 0 },
      uWatchX: { value: 0 },
    }),
    []
  );

  const initialSplashUniforms = useMemo(
    () => ({
      uOpacity: { value: 0 },
      uTime: { value: 0 },
      uImpactProgress: { value: 0 },
    }),
    []
  );

  // Shared ShaderMaterial for all 16 sculpted 3D liquid splash tendrils (zero uniform clone drift!)
  const tendrilMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: LIQUID_SPLASH_VERT,
        fragmentShader: LIQUID_SPLASH_FRAG,
        uniforms: {
          uOpacity: { value: 0 },
          uTime: { value: 0 },
          uImpactProgress: { value: 0 },
        },
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    []
  );

  const initialBubbleUniforms = useMemo(
    () => ({
      uOpacity: { value: 0.92 },
      uIsDroplet: { value: 0.0 },
    }),
    []
  );

  const initialDropletUniforms = useMemo(
    () => ({
      uOpacity: { value: 0.95 },
      uIsDroplet: { value: 1.0 },
    }),
    []
  );

  // High-resolution organic curling liquid splash collar (clamped hNorm >= 0 so ZERO NaN vertices!)
  const splashCrownGeo = useMemo(() => {
    const geo = new THREE.CylinderGeometry(0.032, 0.021, 0.016, 128, 24, true);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const a = Math.atan2(z, x);
      const hNorm = THREE.MathUtils.clamp((y + 0.008) / 0.016, 0, 1);
      // Compact realistic breaking water collar hugging the watch (no giant V-wings!)
      const flare = 1.0 + Math.pow(hNorm, 1.5) * 0.32 + Math.sin(a * 6.0) * 0.08 * hNorm;
      const curlDrop = -Math.pow(Math.max(0, hNorm - 0.65), 2.0) * 0.010;
      pos.setXYZ(i, x * flare, y + curlDrop, z * flare);
    }
    geo.computeVertexNormals();
    return geo;
  }, []);

  // 16 compact realistic short breaking-wave liquid tendrils hugging the impact rim (NO giant octopus arms!)
  const tendrilGeos = useMemo(() => {
    const list: THREE.BufferGeometry[] = [];
    for (let i = 0; i < TENDRIL_COUNT; i++) {
      const a = (i / TENDRIL_COUNT) * Math.PI * 2 + (seededRand(i * 11.3) - 0.5) * 0.3;
      const reach = 0.012 + seededRand(i * 17.9) * 0.014;
      const height = 0.006 + seededRand(i * 23.1) * 0.010;
      const cosA = Math.cos(a);
      const sinA = Math.sin(a);
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(cosA * 0.019, -0.001, sinA * 0.019),
        new THREE.Vector3(cosA * (0.022 + reach * 0.35), height * 0.85, sinA * (0.022 + reach * 0.35)),
        new THREE.Vector3(cosA * (0.022 + reach * 0.72), height, sinA * (0.022 + reach * 0.72)),
        new THREE.Vector3(cosA * (0.022 + reach), height * 0.55, sinA * (0.022 + reach)),
      ]);
      const radius = 0.00055 + seededRand(i * 29.7) * 0.00065;
      const tube = new THREE.TubeGeometry(curve, 14, radius, 8, false);
      const p = tube.attributes.position;
      const uv = tube.attributes.uv;
      for (let k = 0; k < p.count; k++) {
        const u = THREE.MathUtils.clamp(uv.getX(k), 0, 1);
        const center = curve.getPointAt(u);
        const taper = Math.max(0.15, 1.0 - Math.pow(u, 1.3) * 0.85);
        p.setXYZ(
          k,
          center.x + (p.getX(k) - center.x) * taper,
          center.y + (p.getY(k) - center.y) * taper,
          center.z + (p.getZ(k) - center.z) * taper
        );
      }
      tube.computeVertexNormals();
      list.push(tube);
    }
    return list;
  }, []);

  const bubbleGeo = useMemo(() => new THREE.SphereGeometry(1, 10, 8), []);

  const bubbleSeeds = useMemo<ParticleSeed[]>(() => {
    return Array.from({ length: BUBBLE_COUNT }, (_, i) => {
      const isLargePocket = i < 42; // 42 hero sculptural liquid-chrome air pockets + 298 champagne micro-bubbles!
      return {
        angle: seededRand(i * 3.1 + 1) * Math.PI * 2,
        radialDist: isLargePocket
          ? 0.014 + seededRand(i * 5.7 + 2) * 0.026
          : 0.008 + seededRand(i * 5.7 + 2) * 0.040,
        speedUp: isLargePocket
          ? 0.018 + seededRand(i * 7.3 + 3) * 0.032
          : 0.012 + seededRand(i * 7.3 + 3) * 0.048,
        size: isLargePocket
          ? 0.0014 + Math.pow(seededRand(i * 11.9 + 4), 1.6) * 0.0024
          : 0.00022 + Math.pow(seededRand(i * 11.9 + 4), 2.5) * 0.00095,
        delay: seededRand(i * 13.7 + 5) * 0.38,
        wobblePhase: seededRand(i * 17.3 + 6) * Math.PI * 2,
        isLargePocket,
      };
    });
  }, []);

  const dropletSeeds = useMemo<ParticleSeed[]>(() => {
    return Array.from({ length: DROPLET_COUNT }, (_, i) => ({
      angle: seededRand(i * 4.3 + 91) * Math.PI * 2,
      radialDist: 0.016 + seededRand(i * 6.1 + 92) * 0.024,
      speedUp: 0.032 + seededRand(i * 8.9 + 93) * 0.056,
      size: 0.00028 + Math.pow(seededRand(i * 10.7 + 94), 2.0) * 0.00145,
      delay: seededRand(i * 14.1 + 95) * 0.24,
      wobblePhase: seededRand(i * 19.3 + 96) * Math.PI * 2,
      isLargePocket: false,
    }));
  }, []);

  const godRayConfigs = useMemo(
    () => [
      { x: -0.055, z: -0.04, rotZ: -0.32, w: 0.065, h: 0.30, phase: 0.0 },
      { x: -0.015, z: -0.055, rotZ: -0.28, w: 0.085, h: 0.34, phase: 1.4 },
      { x: 0.032, z: -0.045, rotZ: -0.25, w: 0.072, h: 0.32, phase: 2.7 },
      { x: 0.075, z: -0.06, rotZ: -0.30, w: 0.09, h: 0.34, phase: 4.1 },
      { x: -0.035, z: 0.025, rotZ: -0.27, w: 0.048, h: 0.26, phase: 5.2 },
    ],
    []
  );

  useEffect(() => {
    return () => {
      splashCrownGeo.dispose();
      tendrilGeos.forEach((g) => g.dispose());
      tendrilMaterial.dispose();
      bubbleGeo.dispose();
    };
  }, [bubbleGeo, splashCrownGeo, tendrilGeos, tendrilMaterial]);

  const _dummy = useMemo(() => new THREE.Object3D(), []);
  const warmedUpRef = useRef(false);

  useFrame(() => {
    const { mechanical, pose, elapsed, hideWatchForCleanPlate } = timelineRef.current;
    const grp = waterGroupRef.current;
    if (!grp) return;

    // Pre-warm all water/splash/bubble/godray shaders on frame 1 at opacity=0 so ZERO shader compiles occur mid-scroll!
    if (!warmedUpRef.current) {
      warmedUpRef.current = true;
      grp.visible = true;
      if (splashCrownRef.current) splashCrownRef.current.visible = true;
      if (tendrilsGroupRef.current) tendrilsGroupRef.current.visible = true;
      if (dropletsRef.current) dropletsRef.current.visible = true;
      if (bubblesRef.current) bubblesRef.current.visible = true;
      if (godRaysGroupRef.current) godRaysGroupRef.current.visible = true;
      if (surfaceMatRef.current) surfaceMatRef.current.uniforms.uOpacity.value = 0;
      if (splashMatRef.current) splashMatRef.current.uniforms.uOpacity.value = 0;
      tendrilMaterial.uniforms.uOpacity.value = 0;
      if (bubbleMatRef.current) bubbleMatRef.current.uniforms.uOpacity.value = 0;
      if (dropletMatRef.current) dropletMatRef.current.uniforms.uOpacity.value = 0;
      return;
    }

    const visible = mechanical.waterVisible;
    grp.visible = visible;
    if (!visible) return;

    const surfY = pose.environment.waterSurfaceY;
    const p = mechanical.progress;
    const surfOpacity = THREE.MathUtils.clamp((p - 0.745) / 0.03, 0, 1);

    if (surfaceMeshRef.current) {
      surfaceMeshRef.current.position.y = surfY;
    }

    const splash = hideWatchForCleanPlate ? 0 : mechanical.splashIntensity;

    if (surfaceMatRef.current) {
      surfaceMatRef.current.uniforms.uTime.value = elapsed;
      surfaceMatRef.current.uniforms.uImpactProgress.value = mechanical.waterImpactProgress;
      surfaceMatRef.current.uniforms.uSplashIntensity.value = splash;
      surfaceMatRef.current.uniforms.uOpacity.value = surfOpacity;
      surfaceMatRef.current.uniforms.uWatchX.value = pose.watchPos[0];
    }

    // 1. Primary compact liquid impact collar
    if (splashCrownRef.current && splashMatRef.current) {
      splashCrownRef.current.visible = splash > 0.005;
      if (splash > 0.005) {
        const expand = 0.78 + mechanical.waterImpactProgress * 0.42;
        splashCrownRef.current.position.set(pose.watchPos[0], surfY + 0.003 * splash, 0);
        splashCrownRef.current.scale.set(expand, 0.35 + splash * 0.85, expand);
        splashMatRef.current.uniforms.uOpacity.value = splash * 0.82;
        splashMatRef.current.uniforms.uTime.value = elapsed;
        splashMatRef.current.uniforms.uImpactProgress.value = mechanical.waterImpactProgress;
      }
    }

    // 2. Compact breaking-wave liquid tendrils hugging the impact rim
    if (tendrilsGroupRef.current) {
      tendrilsGroupRef.current.visible = splash > 0.01;
      if (splash > 0.01) {
        const tendrilScale = 0.72 + mechanical.waterImpactProgress * 0.48;
        tendrilsGroupRef.current.position.set(pose.watchPos[0], surfY, 0);
        tendrilsGroupRef.current.scale.set(tendrilScale, 0.4 + splash * 0.8, tendrilScale);
        tendrilMaterial.uniforms.uOpacity.value = splash * 0.78;
        tendrilMaterial.uniforms.uTime.value = elapsed;
        tendrilMaterial.uniforms.uImpactProgress.value = mechanical.waterImpactProgress;
      }
    }

    // 3. Ballistic motion-stretched crystal water droplets (strictly 0 for p <= 0.816!)
    if (dropletsRef.current) {
      dropletsRef.current.visible = splash > 0.005;
      if (splash > 0.005) {
        const impactT = Math.max(0, (p - 0.816) / 0.075);
        for (let i = 0; i < DROPLET_COUNT; i++) {
          const s = dropletSeeds[i];
          const localT = Math.max(0, impactT - s.delay);
          if (localT <= 0 || localT > 0.95) {
            _dummy.scale.setScalar(0);
          } else {
            const rad = s.radialDist + localT * 0.068;
            const arcY = surfY + localT * s.speedUp - localT * localT * 0.095;
            if (arcY < surfY - 0.0015) {
              _dummy.scale.setScalar(0);
            } else {
              _dummy.position.set(
                pose.watchPos[0] + Math.cos(s.angle) * rad,
                arcY,
                Math.sin(s.angle) * rad
              );
              // Subtle ballistic teardrop elongation along radial arc!
              const sc = s.size * splash * (1 - localT * 0.55);
              _dummy.rotation.set(0, -s.angle, 0.35 - localT * 1.1);
              _dummy.scale.set(sc * 0.85, sc * 1.45, sc * 0.85);
            }
          }
          _dummy.updateMatrix();
          dropletsRef.current.setMatrixAt(i, _dummy.matrix);
        }
        dropletsRef.current.instanceMatrix.needsUpdate = true;
      }
    }

    // 4. Multi-scale hyper-realistic underwater bubbles (ZERO before p=0.818 AND ZERO at settled p=1.00!)
    const bDens = hideWatchForCleanPlate ? 0 : mechanical.bubbleDensity;
    if (bubblesRef.current && bubbleMatRef.current) {
      bubblesRef.current.visible = bDens > 0.005;
      bubbleMatRef.current.uniforms.uOpacity.value = Math.min(0.95, bDens * 1.2);
      if (bDens > 0.005) {
        const subT = Math.max(0, (p - 0.818) / 0.145);
        for (let i = 0; i < BUBBLE_COUNT; i++) {
          const s = bubbleSeeds[i];
          const age = Math.max(0, subT - s.delay * 0.55);
          if (age <= 0) {
            _dummy.scale.setScalar(0);
          } else {
            const spread = s.radialDist * (0.72 + age * 0.82);
            const wobbleX = Math.sin(elapsed * 2.6 + s.wobblePhase) * 0.0020;
            const wobbleZ = Math.cos(elapsed * 2.2 + s.wobblePhase) * 0.0020;
            const rawY = pose.watchPos[1] - 0.022 + age * s.speedUp * 1.55;
            const clampedY = Math.min(surfY - 0.0025, rawY);
            _dummy.position.set(
              pose.watchPos[0] + Math.cos(s.angle) * spread + wobbleX,
              clampedY,
              pose.watchPos[2] + Math.sin(s.angle) * spread + wobbleZ
            );
            // Large underwater air pockets subtly flatten & wobble horizontally like real buoyant air bubbles!
            const sc = s.size * bDens;
            if (s.isLargePocket) {
              const squish = 1 + Math.sin(elapsed * 5.0 + s.wobblePhase) * 0.14;
              _dummy.rotation.set(0, s.wobblePhase, 0);
              _dummy.scale.set(sc * 1.18 * squish, sc * 0.82 / squish, sc * 1.12);
            } else {
              _dummy.rotation.set(0, 0, 0);
              _dummy.scale.setScalar(sc);
            }
          }
          _dummy.updateMatrix();
          bubblesRef.current.setMatrixAt(i, _dummy.matrix);
        }
        bubblesRef.current.instanceMatrix.needsUpdate = true;
      }
    }

    // 5. 3D Volumetric Underwater Sunbeams (Phases 9-11)
    if (godRaysGroupRef.current) {
      const rayInt = Math.max(mechanical.causticsIntensity, mechanical.immersionFraction * 0.65);
      godRaysGroupRef.current.visible = rayInt > 0.01;
      if (rayInt > 0.01) {
        godRaysGroupRef.current.position.set(pose.watchPos[0], surfY - 0.12, 0);
        for (const m of godRayMatsRef.current) {
          if (m) {
            m.uniforms.uIntensity.value = rayInt;
            m.uniforms.uTime.value = elapsed;
          }
        }
      }
    }
  });

  return (
    <group ref={waterGroupRef} name="WaterSystem" visible={false}>
      {/* High-resolution 112x112 Gerstner + FBM sculpted dynamic ocean surface (3x faster vertex shading!) */}
      <mesh
        ref={surfaceMeshRef}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.024, 0]}
        renderOrder={10}
      >
        <planeGeometry args={[0.96, 0.96, 112, 112]} />
        <shaderMaterial
          ref={surfaceMatRef}
          vertexShader={WATER_SURFACE_VERT}
          fragmentShader={WATER_SURFACE_FRAG}
          uniforms={initialSurfaceUniforms}
          transparent
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>

      {/* Primary organic turbulent liquid impact crown */}
      <mesh
        ref={splashCrownRef}
        geometry={splashCrownGeo}
        visible={false}
        renderOrder={11}
      >
        <shaderMaterial
          ref={splashMatRef}
          vertexShader={LIQUID_SPLASH_VERT}
          fragmentShader={LIQUID_SPLASH_FRAG}
          uniforms={initialSplashUniforms}
          transparent
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>

      {/* 16 sculpted 3D curved liquid splash tendrils */}
      <group ref={tendrilsGroupRef} visible={false}>
        {tendrilGeos.map((g, idx) => (
          <mesh key={idx} geometry={g} material={tendrilMaterial} renderOrder={11} />
        ))}
      </group>

      {/* 260 ballistic crystal-clear airborne water droplets */}
      <instancedMesh
        ref={dropletsRef}
        args={[bubbleGeo, undefined, DROPLET_COUNT]}
        visible={false}
        renderOrder={12}
      >
        <shaderMaterial
          ref={dropletMatRef}
          vertexShader={CRYSTAL_BUBBLE_VERT}
          fragmentShader={CRYSTAL_BUBBLE_FRAG}
          uniforms={initialDropletUniforms}
          transparent
          depthWrite={false}
        />
      </instancedMesh>

      {/* 340 hyper-realistic liquid-glass underwater bubbles & cavitation air pockets */}
      <instancedMesh
        ref={bubblesRef}
        args={[bubbleGeo, undefined, BUBBLE_COUNT]}
        visible={false}
        renderOrder={12}
      >
        <shaderMaterial
          ref={bubbleMatRef}
          vertexShader={CRYSTAL_BUBBLE_VERT}
          fragmentShader={CRYSTAL_BUBBLE_FRAG}
          uniforms={initialBubbleUniforms}
          transparent
          depthWrite={false}
        />
      </instancedMesh>

      {/* 3D Volumetric Underwater Sunbeams */}
      <group ref={godRaysGroupRef} visible={false}>
        {godRayConfigs.map((cfg, idx) => (
          <mesh
            key={idx}
            position={[cfg.x, 0, cfg.z]}
            rotation={[0, 0, cfg.rotZ]}
            renderOrder={9}
          >
            <planeGeometry args={[cfg.w, cfg.h]} />
            <shaderMaterial
              ref={(el) => {
                godRayMatsRef.current[idx] = el;
              }}
              vertexShader={GODRAY_VERT}
              fragmentShader={GODRAY_FRAG}
              uniforms={{
                uIntensity: { value: 0 },
                uTime: { value: 0 },
                uPhase: { value: cfg.phase },
              }}
              transparent
              blending={THREE.AdditiveBlending}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>
        ))}
      </group>
    </group>
  );
};
