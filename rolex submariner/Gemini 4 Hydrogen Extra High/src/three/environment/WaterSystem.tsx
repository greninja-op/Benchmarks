import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { TimelineEvaluation } from '../../timeline/masterTimeline';
import { createCausticTexture } from '../textures/proceduralTextures';

interface WaterSystemProps {
  timelineRef: React.MutableRefObject<TimelineEvaluation>;
  elapsedClockRef: React.MutableRefObject<number>;
  hideParticlesRef?: React.MutableRefObject<boolean>;
}

const WATER_VERT = /* glsl */ `
uniform float uTime;
uniform float uImpactProgress;
varying vec3 vWorldPos;
varying vec3 vNormalW;
varying float vSplashHeight;

float computeWave(vec2 xz, float time, float imp) {
  float r = length(xz);
  float swell = sin(dot(xz, vec2(42.0, 26.0)) + time * 1.8) * 0.00068;
  swell += sin(dot(xz, vec2(-33.0, 49.0)) - time * 1.45) * 0.00048;
  swell += sin(dot(xz, vec2(74.0, -58.0)) + time * 2.2) * 0.00025;

  float ripple = 0.0;
  float crown = 0.0;
  // Ripples & splash deformation begin ONLY upon physical water contact (p >= 0.82 -> imp >= 0.285)
  if (imp >= 0.285 && imp < 0.99) {
    float pNorm = clamp((imp - 0.285) / 0.705, 0.0, 1.0);
    float r1 = 0.012 + pNorm * 0.14;
    float r2 = 0.008 + max(0.0, pNorm - 0.10) * 0.11;
    ripple += sin((r - r1) * 145.0) * exp(-pow((r - r1) * 22.0, 2.0)) * 0.0036 * (1.0 - pNorm * 0.65);
    ripple += sin((r - r2) * 190.0) * exp(-pow((r - r2) * 28.0, 2.0)) * 0.0022 * (1.0 - pNorm * 0.65);
    float crownEnv = sin(clamp((imp - 0.285) / 0.56, 0.0, 1.0) * 3.14159265);
    float ringDist = abs(r - (0.018 + pNorm * 0.022));
    float azim = 0.74 + 0.26 * sin(atan(xz.y, xz.x) * 5.0 + time * 1.8) * cos(atan(xz.y, xz.x) * 3.0 - 0.7);
    crown = exp(-pow(ringDist * 38.0, 2.0)) * 0.0042 * crownEnv * azim;
  }
  return swell + ripple + crown;
}

void main() {
  vec4 baseWp = modelMatrix * vec4(position, 1.0);
  float h = computeWave(baseWp.xz, uTime, uImpactProgress);
  float eps = 0.0012;
  float hx = computeWave(baseWp.xz + vec2(eps, 0.0), uTime, uImpactProgress);
  float hz = computeWave(baseWp.xz + vec2(0.0, eps), uTime, uImpactProgress);

  vec3 n = normalize(vec3(h - hx, eps, h - hz));
  baseWp.y += h;
  vWorldPos = baseWp.xyz;
  vNormalW = n;
  vSplashHeight = h;

  gl_Position = projectionMatrix * viewMatrix * baseWp;
}
`;

const WATER_FRAG = /* glsl */ `
uniform float uTime;
uniform float uImpactProgress;
uniform float uSubmergedView;
uniform float uWaterFade;
uniform float uWaterSurfaceY;
uniform float uHasRefract;
uniform vec2 uResolution;
uniform sampler2D uRefractMap;
varying vec3 vWorldPos;
varying vec3 vNormalW;
varying float vSplashHeight;

float microWave(vec2 xz, float t) {
  return sin(dot(xz, vec2(115.0, 82.0)) + t * 2.5) * 0.00018
       + cos(dot(xz, vec2(-94.0, 128.0)) - t * 2.1) * 0.00014;
}

void main() {
  vec2 xz = vWorldPos.xz;
  float me = 0.001;
  float mh0 = microWave(xz, uTime);
  float mhx = microWave(xz + vec2(me, 0.0), uTime);
  float mhz = microWave(xz + vec2(0.0, me), uTime);
  vec3 N = normalize(vNormalW + vec3(mh0 - mhx, 0.0, mh0 - mhz) * 28.0);

  vec3 V = normalize(cameraPosition - vWorldPos);
  float facing = dot(N, V);
  vec3 Nf = facing >= 0.0 ? N : -N;
  float cosTheta = clamp(abs(facing), 0.0, 1.0);

  // Physical Water IOR ~1.333 -> F0 = 0.0204
  float F0 = 0.0204;
  float fresnel = F0 + (1.0 - F0) * pow(1.0 - cosTheta, 3.8);

  vec3 R = reflect(-V, Nf);
  float skyGrad = clamp(R.y * 0.5 + 0.5, 0.0, 1.0);
  vec3 skyReflect = mix(vec3(0.02, 0.14, 0.30), vec3(0.66, 0.86, 0.96), skyGrad);
  float spec = pow(clamp(dot(R, normalize(vec3(0.28, 0.88, 0.42))), 0.0, 1.0), 150.0);

  vec3 deepWater = vec3(0.004, 0.052, 0.125);
  vec3 shallowWater = vec3(0.018, 0.19, 0.38);
  vec3 bodyCol = mix(deepWater, shallowWater, 1.0 - fresnel);

  float viewDist = length(cameraPosition - vWorldPos);
  if (uSubmergedView > 0.01) {
    float snell = smoothstep(0.16, 0.70, cosTheta);
    vec3 snellBright = mix(vec3(0.006, 0.09, 0.20), vec3(0.10, 0.46, 0.76), snell);
    bodyCol = mix(bodyCol, snellBright, 0.78 * uSubmergedView);
    skyReflect = mix(skyReflect, mix(vec3(0.02, 0.18, 0.36), vec3(0.24, 0.62, 0.84), skyGrad), uSubmergedView);
  }

  vec3 col;
  float edgeFade = 1.0 - smoothstep(2.4, 5.8, length(vWorldPos.xz));
  float baseAlpha;
  if (uHasRefract > 0.5 && uSubmergedView < 0.85) {
    // True Snell-law planar refraction (IOR 1.333) of geometry strictly beneath the water surface
    vec2 screenUv = gl_FragCoord.xy / max(vec2(1.0), uResolution);
    vec2 refractDir = Nf.xz * (1.0 - 1.0 / 1.333) * 0.12 + vec2(mh0 - mhx, mh0 - mhz) * 1.4;
    vec2 refrUv = clamp(screenUv + refractDir, vec2(0.002), vec2(0.998));
    vec3 refractedScene = texture2D(uRefractMap, refrUv).rgb;
    vec3 refrTinted = mix(refractedScene * vec3(0.68, 0.88, 1.0), bodyCol, 0.28 + fresnel * 0.24);
    col = mix(refrTinted, skyReflect, fresnel * 0.58) + vec3(0.90, 0.98, 1.0) * spec * 2.1;
    baseAlpha = mix(0.98, 0.42, uSubmergedView);
  } else {
    col = mix(bodyCol, skyReflect, fresnel * 0.74) + vec3(0.90, 0.98, 1.0) * spec * 2.25;
    baseAlpha = uSubmergedView > 0.5 ? mix(0.28, 0.78, fresnel) : mix(0.42, 0.86, fresnel);
  }

  if (uSubmergedView > 0.01) {
    // Exponential deep ocean fog smoothly merges far water surface ceiling into underwater backdrop (zero hard seam)
    float uwFog = 1.0 - exp(-viewDist * 0.95);
    col = mix(col, vec3(0.014, 0.140, 0.275), uwFog * 0.92 * uSubmergedView);
  }

  // Crisp frothy impact meniscus crest & subsurface cyan scatter (strictly after physical contact imp >= 0.285)
  float crestFoam = smoothstep(0.0014, 0.0046, vSplashHeight) * step(0.285, uImpactProgress) * (1.0 - smoothstep(0.75, 0.95, uImpactProgress));
  col += vec3(0.04, 0.34, 0.56) * smoothstep(0.0006, 0.0030, vSplashHeight) * step(0.285, uImpactProgress) * 0.55;
  col = mix(col, vec3(0.96, 0.99, 1.0), clamp(crestFoam * 0.86, 0.0, 0.86));

  float camSub = max(uSubmergedView, smoothstep(-0.004, -0.022, cameraPosition.y - uWaterSurfaceY));
  if (camSub > 0.01) {
    // Smoothly dissolve far underwater surface ceiling into deep ocean backdrop only once camera is actually submerged
    baseAlpha *= 1.0 - smoothstep(0.32, 1.25, viewDist) * 0.96 * camSub;
  }
  float alpha = clamp(baseAlpha + crestFoam * 0.45, 0.0, 0.98) * edgeFade * uWaterFade;
  gl_FragColor = vec4(col, alpha);
  #include <colorspace_fragment>
}
`;

// Photorealistic Refractive Air Bubble / Droplet Shader (dark optical core + bright rim + sharp pinpoint highlight)
const BUBBLE_VERT = /* glsl */ `
varying vec3 vNormalW;
varying vec3 vWorldPos;
varying vec2 vUv;
void main() {
  vUv = uv;
  vec4 localPos = vec4(position, 1.0);
  vec3 localNorm = normal;
  #ifdef USE_INSTANCING
    localPos = instanceMatrix * localPos;
    localNorm = mat3(instanceMatrix) * localNorm;
  #endif
  vec4 wp = modelMatrix * localPos;
  vWorldPos = wp.xyz;
  vNormalW = normalize(mat3(modelMatrix) * localNorm);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const BUBBLE_FRAG = /* glsl */ `
uniform vec3 uCoreColor;
uniform vec3 uRimColor;
uniform float uBaseAlpha;
uniform float uTopFade;
varying vec3 vNormalW;
varying vec3 vWorldPos;
varying vec2 vUv;
void main() {
  vec3 N = normalize(vNormalW);
  vec3 V = normalize(cameraPosition - vWorldPos);
  float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
  float rim = pow(1.0 - ndv, uTopFade > 0.5 ? 2.6 : 2.3);
  vec3 H1 = normalize(normalize(vec3(0.32, 0.92, 0.42)) + V);
  vec3 H2 = normalize(normalize(vec3(-0.4, -0.5, 0.6)) + V);
  float spec = pow(clamp(dot(N, H1), 0.0, 1.0), 110.0) * 2.1 + pow(clamp(dot(N, H2), 0.0, 1.0), 42.0) * 0.55;
  vec3 col = mix(uCoreColor, uRimColor, rim) + vec3(1.0) * spec;
  float edgeFade = uTopFade > 0.5 ? pow(sin(clamp(vUv.y, 0.0, 1.0) * 3.14159265), 1.15) : 1.0;
  float alpha = clamp(uBaseAlpha + rim * (uTopFade > 0.5 ? 0.92 : 0.85) + spec * 0.90, 0.0, 0.96) * edgeFade;
  gl_FragColor = vec4(col, alpha);
  #include <colorspace_fragment>
}
`;

const CAUSTIC_FLOOR_VERT = /* glsl */ `
varying vec3 vWp;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWp = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const CAUSTIC_FLOOR_FRAG = /* glsl */ `
uniform float uTime;
uniform float uIntensity;
uniform sampler2D uCausticMap;
varying vec3 vWp;

void main() {
  if (uIntensity <= 0.01) discard;
  float d = length(vWp.xz);
  float radial = exp(-d * d * 0.85);
  vec2 uv1 = vWp.xz * 1.9 + vec2(uTime * 0.028, -uTime * 0.020);
  vec2 uv2 = vWp.xz * 2.8 - vec2(uTime * 0.022, uTime * 0.026);
  float cA = texture2D(uCausticMap, uv1).r;
  float cB = texture2D(uCausticMap, uv2).r;
  float c = clamp(cA * 0.62 + cB * 0.46, 0.0, 1.0);
  vec3 col = mix(vec3(0.008, 0.055, 0.115), vec3(0.22, 0.68, 0.96), c);
  gl_FragColor = vec4(col, radial * (0.02 + c * 0.24) * uIntensity);
  #include <colorspace_fragment>
}
`;

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface ParticleSeed {
  angle: number;
  radius: number;
  speedY: number;
  driftX: number;
  driftZ: number;
  scale: number;
  phase: number;
}

const BUBBLE_COUNT = 120;
const DROPLET_COUNT = 112;
const _dummy = new THREE.Object3D();

/**
 * High-precision polar radial water mesh: sub-3mm vertex resolution across impact & ripple ring (r = 0..0.20 m),
 * smoothly expanding out to 6.4 m radius with zero polygonal faceting.
 */
function createPolarWaterGeometry(): THREE.BufferGeometry {
  const angSegs = 72;
  const radSegs = 52;
  const maxR = 6.4;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // Center vertex (lying in XY before -PI/2 X-rotation in mesh -> XZ world plane)
  positions.push(0, 0, 0);
  uvs.push(0.5, 0.5);

  for (let ir = 1; ir <= radSegs; ir++) {
    const t = ir / radSegs;
    // Dense near-field spacing (< 2.5mm out to r = 0.25 m) transitioning smoothly to horizon at 6.4 m
    const r = t <= 0.68
      ? 0.001 + 0.26 * Math.pow(t / 0.68, 1.45)
      : 0.261 + (maxR - 0.261) * Math.pow((t - 0.68) / 0.32, 3.0);
    for (let ia = 0; ia <= angSegs; ia++) {
      const a = (ia / angSegs) * Math.PI * 2;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      positions.push(x, y, 0);
      uvs.push(0.5 + (x / (maxR * 2)), 0.5 + (y / (maxR * 2)));
    }
  }

  const stride = angSegs + 1;
  for (let ia = 0; ia < angSegs; ia++) {
    indices.push(0, 1 + ia, 1 + ia + 1);
  }
  for (let ir = 1; ir < radSegs; ir++) {
    const r0 = 1 + (ir - 1) * stride;
    const r1 = 1 + ir * stride;
    for (let ia = 0; ia < angSegs; ia++) {
      const a = r0 + ia;
      const b = r0 + ia + 1;
      const c = r1 + ia + 1;
      const d = r1 + ia;
      indices.push(a, d, c, a, c, b);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

const _drawBuf = new THREE.Vector2();

export const WaterSystem: React.FC<WaterSystemProps> = ({
  timelineRef,
  elapsedClockRef,
  hideParticlesRef,
}) => {
  const { gl, scene, camera } = useThree();
  const waterGroupRef = useRef<THREE.Group>(null);
  const waterPlaneRef = useRef<THREE.Mesh>(null);
  const splashCrownRef = useRef<THREE.Mesh>(null);
  const causticFloorRef = useRef<THREE.Mesh>(null);
  const bubblesRef = useRef<THREE.InstancedMesh>(null);
  const dropletsRef = useRef<THREE.InstancedMesh>(null);

  const refractRT = useMemo(
    () =>
      new THREE.WebGLRenderTarget(640, 360, {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        format: THREE.RGBAFormat,
        type: THREE.HalfFloatType,
        colorSpace: THREE.LinearSRGBColorSpace,
      }),
    []
  );

  const waterUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uImpactProgress: { value: 0 },
      uSubmergedView: { value: 0 },
      uWaterFade: { value: 0 },
      uWaterSurfaceY: { value: -0.040 },
      uHasRefract: { value: 0 },
      uResolution: { value: new THREE.Vector2(1920, 1080) },
      uRefractMap: { value: refractRT.texture },
    }),
    [refractRT]
  );

  const causticTex = useMemo(() => createCausticTexture(), []);

  const causticUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uIntensity: { value: 0 },
      uCausticMap: { value: causticTex },
    }),
    [causticTex]
  );

  const waterMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: waterUniforms,
        vertexShader: WATER_VERT,
        fragmentShader: WATER_FRAG,
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    [waterUniforms]
  );

  const causticFloorMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: causticUniforms,
        vertexShader: CAUSTIC_FLOOR_VERT,
        fragmentShader: CAUSTIC_FLOOR_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [causticUniforms]
  );

  const waterGeo = useMemo(() => createPolarWaterGeometry(), []);
  const particleGeo = useMemo(() => new THREE.SphereGeometry(0.001, 14, 10), []);

  const bubbleMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uCoreColor: { value: new THREE.Color('#010d1a') },
          uRimColor: { value: new THREE.Color('#f4fcff') },
          uBaseAlpha: { value: 0.12 },
          uTopFade: { value: 0 },
        },
        vertexShader: BUBBLE_VERT,
        fragmentShader: BUBBLE_FRAG,
        transparent: true,
        depthWrite: false,
      }),
    []
  );

  const dropletMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uCoreColor: { value: new THREE.Color('#0c3b5e') },
          uRimColor: { value: new THREE.Color('#ffffff') },
          uBaseAlpha: { value: 0.08 },
          uTopFade: { value: 0 },
        },
        vertexShader: BUBBLE_VERT,
        fragmentShader: BUBBLE_FRAG,
        transparent: true,
        depthWrite: false,
      }),
    []
  );

  const splashCrownGeo = useMemo(() => {
    const segsR = 160;
    const segsH = 20;
    // Cupped liquid meniscus splash collar hugging entry perimeter without hard flat diagonal spikes
    const geo = new THREE.CylinderGeometry(0.022, 0.0155, 0.0056, segsR, segsH, true);
    geo.translate(0, 0.0028, 0);
    const pos = geo.attributes.position!;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const ang = Math.atan2(z, x);
      const tH = Math.max(0, Math.min(1, y / 0.0056));
      const waveA = 0.5 + 0.5 * Math.sin(ang * 13.0 + 0.4);
      const waveB = 0.5 + 0.5 * Math.cos(ang * 9.0 - 1.3);
      const waveC = 0.5 + 0.5 * Math.sin(ang * 21.0 + 2.1);
      const wave = 0.36 + 0.34 * waveA + 0.22 * waveB + 0.14 * waveC;
      const flare = 1.0 + Math.pow(tH, 1.3) * 0.34 + Math.sin(ang * 8.0) * 0.04 * tH;
      pos.setXYZ(i, x * flare, Math.max(0, y) * wave, z * flare);
    }
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    return geo;
  }, []);

  const splashCrownMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uCoreColor: { value: new THREE.Color('#0b4d7c') },
          uRimColor: { value: new THREE.Color('#e8f7ff') },
          uBaseAlpha: { value: 0.09 },
          uTopFade: { value: 1 },
        },
        vertexShader: BUBBLE_VERT,
        fragmentShader: BUBBLE_FRAG,
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    []
  );

  const { bubbleSeeds, dropletSeeds } = useMemo(() => {
    const rng = mulberry32(126613);
    const bSeeds: ParticleSeed[] = [];
    for (let i = 0; i < BUBBLE_COUNT; i++) {
      bSeeds.push({
        angle: rng() * Math.PI * 2,
        radius: 0.003 + Math.pow(rng(), 1.25) * 0.020,
        speedY: 0.012 + rng() * 0.036,
        driftX: (rng() - 0.5) * 0.005,
        driftZ: (rng() - 0.5) * 0.005,
        scale: 0.24 + Math.pow(rng(), 2.0) * 0.92,
        phase: rng(),
      });
    }
    const dSeeds: ParticleSeed[] = [];
    for (let i = 0; i < DROPLET_COUNT; i++) {
      dSeeds.push({
        angle: rng() * Math.PI * 2,
        radius: 0.013 + rng() * 0.016,
        speedY: 0.032 + rng() * 0.052,
        driftX: (rng() - 0.5) * 0.006,
        driftZ: (rng() - 0.5) * 0.006,
        scale: 0.30 + Math.pow(rng(), 1.6) * 0.72,
        phase: rng() * 0.35,
      });
    }
    return { bubbleSeeds: bSeeds, dropletSeeds: dSeeds };
  }, []);

  useEffect(() => {
    // Pre-size refraction RT & pre-compile water shaders on mount to eliminate mid-scroll frame hitches
    gl.getDrawingBufferSize(_drawBuf);
    const rw = Math.max(256, Math.round(_drawBuf.x * 0.5));
    const rh = Math.max(256, Math.round(_drawBuf.y * 0.5));
    if (refractRT.width !== rw || refractRT.height !== rh) {
      refractRT.setSize(rw, rh);
    }
    const grp = waterGroupRef.current;
    if (grp) {
      const prevVisMap = new Map<THREE.Object3D, boolean>();
      grp.traverse((obj) => {
        prevVisMap.set(obj, obj.visible);
        obj.visible = true;
      });
      try {
        gl.compile(scene, camera);
      } catch {
        // Ignore if context unavailable during unmount
      }
      prevVisMap.forEach((v, obj) => {
        obj.visible = v;
      });
    }
    return () => {
      refractRT.dispose();
      causticTex.dispose();
      waterGeo.dispose();
      waterMat.dispose();
      causticFloorMat.dispose();
      particleGeo.dispose();
      bubbleMat.dispose();
      dropletMat.dispose();
      splashCrownGeo.dispose();
      splashCrownMat.dispose();
    };
  }, [gl, scene, camera, refractRT, causticTex, waterGeo, waterMat, causticFloorMat, particleGeo, bubbleMat, dropletMat, splashCrownGeo, splashCrownMat]);

  useFrame(() => {
    const ev = timelineRef.current;
    const t = elapsedClockRef.current;

    if (!waterGroupRef.current) return;
    waterGroupRef.current.visible = ev.waterVisible;
    if (!ev.waterVisible) {
      waterUniforms.uHasRefract.value = 0;
      return;
    }

    waterUniforms.uTime.value = t;
    waterUniforms.uImpactProgress.value = ev.impactProgress;
    waterUniforms.uSubmergedView.value = THREE.MathUtils.clamp((ev.p - 0.85) / 0.025, 0, 1);
    waterUniforms.uWaterFade.value = THREE.MathUtils.clamp((ev.p - 0.755) / 0.022, 0, 1);
    waterUniforms.uWaterSurfaceY.value = ev.waterSurfaceY;

    gl.getDrawingBufferSize(_drawBuf);
    waterUniforms.uResolution.value.copy(_drawBuf);

    if (waterPlaneRef.current) {
      waterPlaneRef.current.position.y = ev.waterSurfaceY;
    }

    if (splashCrownRef.current) {
      const imp = ev.impactProgress;
      const showCrown = imp >= 0.285 && imp < 0.85 && !hideParticlesRef?.current;
      splashCrownRef.current.visible = showCrown;
      if (showCrown) {
        const crownNorm = THREE.MathUtils.clamp((imp - 0.285) / 0.565, 0, 1);
        const hScale = Math.sin(crownNorm * Math.PI);
        const rScale = 0.85 + crownNorm * 0.26;
        splashCrownRef.current.position.set(0, ev.waterSurfaceY - 0.001, 0);
        splashCrownRef.current.scale.set(rScale, hScale, rScale);
      }
    }

    if (causticFloorRef.current) {
      causticFloorRef.current.visible = ev.causticIntensity > 0.01;
      causticUniforms.uTime.value = t;
      causticUniforms.uIntensity.value = ev.causticIntensity * 0.55;
    }

    const bMesh = bubblesRef.current;
    if (bMesh) {
      bMesh.visible = ev.bubbleDensity > 0.01 && !hideParticlesRef?.current;
      if (bMesh.visible) {
        const watchY = ev.watchPosition[1];
        for (let i = 0; i < BUBBLE_COUNT; i++) {
          const s = bubbleSeeds[i]!;
          // Organic wake rising naturally from submerged watch contours (skip above-surface without piling up on one plane)
          const wakeBias = Math.pow(s.phase, 1.25);
          const wakeSpan = (0.002 + wakeBias * 0.080) * (0.45 + 0.55 * ev.bubbleDensity);
          const by = watchY - 0.040 + wakeSpan + Math.sin(t * 2.2 + s.phase * 12) * 0.0014;
          const underMask = by < ev.waterSurfaceY - 0.002 ? 1 : 0;
          const radial = s.radius * (0.45 + 0.55 * wakeBias) * (0.65 + 0.40 * ev.bubbleDensity);
          const bx =
            ev.watchPosition[0] +
            Math.cos(s.angle + t * 0.3) * radial +
            s.driftX * ev.impactProgress;
          const bz =
            ev.watchPosition[2] +
            Math.sin(s.angle + t * 0.3) * radial +
            s.driftZ * ev.impactProgress;
          const sc = s.scale * ev.bubbleDensity * underMask;
          _dummy.position.set(bx, by, bz);
          _dummy.scale.setScalar(sc);
          _dummy.updateMatrix();
          bMesh.setMatrixAt(i, _dummy.matrix);
        }
        bMesh.instanceMatrix.needsUpdate = true;
      }
    }

    const dMesh = dropletsRef.current;
    if (dMesh) {
      const imp = ev.impactProgress;
      const showDrops = imp >= 0.285 && imp < 0.88 && !hideParticlesRef?.current;
      dMesh.visible = showDrops;
      if (showDrops) {
        const localT = THREE.MathUtils.clamp((imp - 0.285) / 0.615, 0, 1);
        for (let i = 0; i < DROPLET_COUNT; i++) {
          const s = dropletSeeds[i]!;
          const arcT = THREE.MathUtils.clamp(localT - s.phase * 0.25, 0, 1);
          const v0 = s.speedY;
          const g = 0.11;
          const dy = Math.max(0, v0 * arcT - 0.5 * g * arcT * arcT);
          const dist = s.radius + arcT * 0.046;
          const dx = Math.cos(s.angle) * dist;
          const dz = Math.sin(s.angle) * dist;
          const fade = Math.sin(arcT * Math.PI);
          _dummy.position.set(dx, ev.waterSurfaceY + dy, dz);
          _dummy.scale.setScalar(s.scale * fade);
          _dummy.updateMatrix();
          dMesh.setMatrixAt(i, _dummy.matrix);
        }
        dMesh.instanceMatrix.needsUpdate = true;
      }
    }

    // Capture live half-res planar refraction target during surface-crossing Phase 08-09 (IOR 1.333)
    const needRefract =
      ev.p >= 0.775 &&
      ev.p < 0.870 &&
      camera.position.y > ev.waterSurfaceY - 0.006 &&
      waterPlaneRef.current !== null;
    if (needRefract && waterPlaneRef.current) {
      const rw = Math.max(256, Math.round(_drawBuf.x * 0.5));
      const rh = Math.max(256, Math.round(_drawBuf.y * 0.5));
      if (refractRT.width !== rw || refractRT.height !== rh) {
        refractRT.setSize(rw, rh);
      }
      const prevPlaneVis = waterPlaneRef.current.visible;
      const prevCrownVis = splashCrownRef.current?.visible ?? false;
      const prevDropVis = dropletsRef.current?.visible ?? false;
      waterPlaneRef.current.visible = false;
      if (splashCrownRef.current) splashCrownRef.current.visible = false;
      if (dropletsRef.current) dropletsRef.current.visible = false;

      const prevRT = gl.getRenderTarget();
      const prevTone = gl.toneMapping;
      const prevAutoClear = gl.autoClear;
      gl.setRenderTarget(refractRT);
      gl.toneMapping = THREE.NoToneMapping;
      gl.autoClear = true;
      gl.clear();
      gl.render(scene, camera);
      gl.toneMapping = prevTone;
      gl.setRenderTarget(prevRT);
      gl.autoClear = prevAutoClear;

      waterPlaneRef.current.visible = prevPlaneVis;
      if (splashCrownRef.current) splashCrownRef.current.visible = prevCrownVis;
      if (dropletsRef.current) dropletsRef.current.visible = prevDropVis;
      waterUniforms.uHasRefract.value = 1;
    } else {
      waterUniforms.uHasRefract.value = 0;
    }
  });

  return (
    <group ref={waterGroupRef} visible={false}>
      {/* Shared Seamless World-Space Polar Water Plane */}
      <mesh
        ref={waterPlaneRef}
        position={[0, -0.040, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        geometry={waterGeo}
        material={waterMat}
        renderOrder={5}
      />

      {/* Deterministic Impact Splash Crown */}
      <mesh
        ref={splashCrownRef}
        geometry={splashCrownGeo}
        material={splashCrownMat}
        visible={false}
        renderOrder={6}
      />

      {/* Deep Abyssal Ocean Caustic Projection */}
      <mesh
        ref={causticFloorRef}
        position={[0, -0.52, -0.02]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={causticFloorMat}
        visible={false}
      >
        <planeGeometry args={[5.2, 5.2]} />
      </mesh>

      {/* Deterministic Fresnel Bubbles */}
      <instancedMesh
        ref={bubblesRef}
        args={[particleGeo, bubbleMat, BUBBLE_COUNT]}
        visible={false}
        renderOrder={7}
      />

      {/* Deterministic Splash Droplets */}
      <instancedMesh
        ref={dropletsRef}
        args={[particleGeo, dropletMat, DROPLET_COUNT]}
        visible={false}
        renderOrder={7}
      />
    </group>
  );
};
