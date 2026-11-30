import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { TimelineEvaluation } from '../../timeline/masterTimeline';

interface WaterSystemProps {
  timelineRef: React.MutableRefObject<TimelineEvaluation>;
  elapsedClockRef: React.MutableRefObject<number>;
}

const WATER_VERT = /* glsl */ `
uniform float uTime;
uniform float uImpactProgress;
varying vec3 vWorldPos;
varying vec3 vNormalW;
varying float vSplashHeight;

float computeWave(vec2 xz, float time, float imp) {
  float r = length(xz);
  float swell = sin(dot(xz, vec2(42.0, 26.0)) + time * 1.8) * 0.00075;
  swell += sin(dot(xz, vec2(-33.0, 49.0)) - time * 1.45) * 0.00055;
  swell += sin(dot(xz, vec2(74.0, -58.0)) + time * 2.2) * 0.00032;

  float ripple = 0.0;
  float crown = 0.0;
  if (imp > 0.06 && imp < 0.98) {
    float pNorm = clamp((imp - 0.06) / 0.92, 0.0, 1.0);
    float r1 = pNorm * 0.16;
    float r2 = max(0.0, pNorm - 0.14) * 0.13;
    ripple += sin((r - r1) * 185.0) * exp(-pow((r - r1) * 24.0, 2.0)) * 0.0044 * (1.0 - pNorm * 0.65);
    ripple += sin((r - r2) * 235.0) * exp(-pow((r - r2) * 30.0, 2.0)) * 0.0026 * (1.0 - pNorm * 0.65);
    float crownEnv = sin(clamp((imp - 0.16) / 0.65, 0.0, 1.0) * 3.14159265);
    float ringDist = abs(r - (0.018 + pNorm * 0.026));
    float azim = 0.72 + 0.28 * sin(atan(xz.y, xz.x) * 14.0 + time * 3.0);
    crown = exp(-pow(ringDist * 85.0, 2.0)) * 0.015 * crownEnv * azim;
  }
  return swell + ripple + crown;
}

void main() {
  vec4 baseWp = modelMatrix * vec4(position, 1.0);
  float h = computeWave(baseWp.xz, uTime, uImpactProgress);
  float eps = 0.002;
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
varying vec3 vWorldPos;
varying vec3 vNormalW;
varying float vSplashHeight;

float microWave(vec2 xz, float t) {
  return sin(dot(xz, vec2(115.0, 82.0)) + t * 2.5) * 0.00018
       + cos(dot(xz, vec2(-94.0, 128.0)) - t * 2.1) * 0.00014;
}

void main() {
  // Perturb normal analytically per-pixel for silky liquid ripples with zero vertex striping
  vec2 xz = vWorldPos.xz;
  float me = 0.001;
  float mh0 = microWave(xz, uTime);
  float mhx = microWave(xz + vec2(me, 0.0), uTime);
  float mhz = microWave(xz + vec2(0.0, me), uTime);
  vec3 N = normalize(vNormalW + vec3(mh0 - mhx, 0.0, mh0 - mhz) * 18.0);

  vec3 V = normalize(cameraPosition - vWorldPos);
  float facing = dot(N, V);
  vec3 Nf = facing >= 0.0 ? N : -N;
  float cosTheta = clamp(abs(facing), 0.0, 1.0);

  // Physical Water IOR ~1.333 -> F0 = 0.0204
  float F0 = 0.0204;
  float fresnel = F0 + (1.0 - F0) * pow(1.0 - cosTheta, 4.2);

  vec3 R = reflect(-V, Nf);
  float skyGrad = clamp(R.y * 0.5 + 0.5, 0.0, 1.0);
  vec3 skyReflect = mix(vec3(0.32, 0.58, 0.78), vec3(0.86, 0.94, 0.99), skyGrad);
  float spec = pow(clamp(dot(R, normalize(vec3(0.28, 0.88, 0.42))), 0.0, 1.0), 110.0);

  vec3 deepWater = vec3(0.008, 0.09, 0.18);
  vec3 shallowWater = vec3(0.025, 0.22, 0.39);
  vec3 bodyCol = mix(deepWater, shallowWater, 1.0 - fresnel);

  // Underwater Snell's window brightness near overhead zenith (rich oceanic turquoise-blue)
  if (uSubmergedView > 0.5) {
    float snell = smoothstep(0.16, 0.72, cosTheta);
    vec3 snellBright = mix(vec3(0.015, 0.14, 0.28), vec3(0.16, 0.56, 0.86), snell);
    bodyCol = mix(bodyCol, snellBright, 0.78);
    skyReflect = mix(vec3(0.06, 0.34, 0.60), vec3(0.45, 0.82, 0.98), skyGrad);
  }

  vec3 col = mix(bodyCol, skyReflect, fresnel * 0.75) + vec3(0.82, 0.95, 1.0) * spec * 0.9;

  // Airy specular meniscus crest on impact splash
  float crestFoam = smoothstep(0.0028, 0.0085, vSplashHeight) * step(0.15, uImpactProgress) * (1.0 - smoothstep(0.75, 0.95, uImpactProgress));
  col = mix(col, vec3(0.88, 0.96, 1.0), clamp(crestFoam * 0.78, 0.0, 0.78));

  float edgeFade = 1.0 - smoothstep(0.85, 1.32, length(vWorldPos.xz));
  float alpha = mix(0.38, 0.92, fresnel) * edgeFade;
  gl_FragColor = vec4(col, alpha);
  #include <colorspace_fragment>
}
`;

// Translucent Fresnel Glass/Air Bubble Shader (crisp bright rim + specular dot, zero polka-dot fill)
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
  float rim = pow(1.0 - ndv, 2.4);
  vec3 H = normalize(normalize(vec3(0.35, 0.9, 0.4)) + V);
  float spec = pow(clamp(dot(N, H), 0.0, 1.0), 48.0);
  vec3 col = mix(uCoreColor, uRimColor, rim) + vec3(1.0) * spec * 1.1;
  float edgeFade = uTopFade > 0.5 ? sin(clamp(vUv.y, 0.0, 1.0) * 3.14159265) : 1.0;
  float alpha = clamp(uBaseAlpha + rim * 0.72 + spec * 0.85, 0.0, 0.95) * edgeFade;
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
varying vec3 vWp;

vec2 hash22(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}

float voronoiCaustic(vec2 x, float t) {
  vec2 n = floor(x);
  vec2 f = fract(x);
  float m1 = 8.0;
  float m2 = 8.0;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j));
      vec2 o = hash22(n + g);
      o = 0.5 + 0.45 * sin(t * 1.1 + 6.2831 * o);
      vec2 r = g - f + o;
      float d = dot(r, r);
      if (d < m1) {
        m2 = m1;
        m1 = d;
      } else if (d < m2) {
        m2 = d;
      }
    }
  }
  float edge = sqrt(m2) - sqrt(m1);
  return pow(clamp(1.0 - smoothstep(0.0, 0.30, edge), 0.0, 1.0), 2.3);
}

void main() {
  if (uIntensity <= 0.01) discard;
  float d = length(vWp.xz);
  float radial = exp(-d * d * 16.0);
  vec2 uv = vWp.xz * 26.0;
  float c = clamp(voronoiCaustic(uv, uTime) * 0.72 + voronoiCaustic(uv * 1.4 + 2.1, uTime * 1.15) * 0.45, 0.0, 1.0);
  vec3 col = mix(vec3(0.015, 0.10, 0.19), vec3(0.32, 0.78, 1.0), c);
  gl_FragColor = vec4(col, radial * (0.14 + c * 0.65) * uIntensity);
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

const BUBBLE_COUNT = 150;
const DROPLET_COUNT = 72;
const _dummy = new THREE.Object3D();

export const WaterSystem: React.FC<WaterSystemProps> = ({
  timelineRef,
  elapsedClockRef,
}) => {
  const waterGroupRef = useRef<THREE.Group>(null);
  const waterPlaneRef = useRef<THREE.Mesh>(null);
  const splashCrownRef = useRef<THREE.Mesh>(null);
  const causticFloorRef = useRef<THREE.Mesh>(null);
  const bubblesRef = useRef<THREE.InstancedMesh>(null);
  const dropletsRef = useRef<THREE.InstancedMesh>(null);

  const waterUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uImpactProgress: { value: 0 },
      uSubmergedView: { value: 0 },
    }),
    []
  );

  const causticUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uIntensity: { value: 0 },
    }),
    []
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

  const particleGeo = useMemo(() => new THREE.SphereGeometry(0.001, 14, 10), []);

  const bubbleMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uCoreColor: { value: new THREE.Color('#2d7db0') },
          uRimColor: { value: new THREE.Color('#dff6ff') },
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

  const dropletMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uCoreColor: { value: new THREE.Color('#a4dcfa') },
          uRimColor: { value: new THREE.Color('#ffffff') },
          uBaseAlpha: { value: 0.16 },
          uTopFade: { value: 0 },
        },
        vertexShader: BUBBLE_VERT,
        fragmentShader: BUBBLE_FRAG,
        transparent: true,
        depthWrite: false,
      }),
    []
  );

  // Smooth curved fluid splash collar with high radial resolution and safe non-negative Math.pow
  const splashCrownGeo = useMemo(() => {
    const segsR = 128;
    const segsH = 12;
    const geo = new THREE.CylinderGeometry(0.028, 0.018, 0.012, segsR, segsH, true);
    geo.translate(0, 0.006, 0);
    const pos = geo.attributes.position!;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const ang = Math.atan2(z, x);
      const tH = Math.max(0, Math.min(1, y / 0.012));
      const wave = 0.84 + 0.16 * Math.sin(ang * 7.0) + 0.08 * Math.cos(ang * 11.0 + 1.1);
      const flare = 1.0 + Math.pow(tH, 1.4) * 0.35;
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
          uCoreColor: { value: new THREE.Color('#69bceb') },
          uRimColor: { value: new THREE.Color('#ffffff') },
          uBaseAlpha: { value: 0.18 },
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
        radius: 0.005 + rng() * 0.036,
        speedY: 0.014 + rng() * 0.045,
        driftX: (rng() - 0.5) * 0.012,
        driftZ: (rng() - 0.5) * 0.012,
        scale: 0.4 + rng() * 1.35,
        phase: rng(),
      });
    }
    const dSeeds: ParticleSeed[] = [];
    for (let i = 0; i < DROPLET_COUNT; i++) {
      dSeeds.push({
        angle: rng() * Math.PI * 2,
        radius: 0.015 + rng() * 0.022,
        speedY: 0.028 + rng() * 0.046,
        driftX: (rng() - 0.5) * 0.01,
        driftZ: (rng() - 0.5) * 0.01,
        scale: 0.45 + rng() * 1.15,
        phase: rng() * 0.35,
      });
    }
    return { bubbleSeeds: bSeeds, dropletSeeds: dSeeds };
  }, []);

  useEffect(() => {
    return () => {
      waterMat.dispose();
      causticFloorMat.dispose();
      particleGeo.dispose();
      bubbleMat.dispose();
      dropletMat.dispose();
      splashCrownGeo.dispose();
      splashCrownMat.dispose();
    };
  }, [waterMat, causticFloorMat, particleGeo, bubbleMat, dropletMat, splashCrownGeo, splashCrownMat]);

  useFrame(() => {
    const ev = timelineRef.current;
    const t = elapsedClockRef.current;

    if (!waterGroupRef.current) return;
    waterGroupRef.current.visible = ev.waterVisible;
    if (!ev.waterVisible) return;

    waterUniforms.uTime.value = t;
    waterUniforms.uImpactProgress.value = ev.impactProgress;
    waterUniforms.uSubmergedView.value = ev.p >= 0.865 ? 1 : 0;

    if (waterPlaneRef.current) {
      waterPlaneRef.current.position.y = ev.waterSurfaceY;
    }

    if (splashCrownRef.current) {
      const imp = ev.impactProgress;
      const showCrown = imp > 0.16 && imp < 0.82;
      splashCrownRef.current.visible = showCrown;
      if (showCrown) {
        const crownNorm = THREE.MathUtils.clamp((imp - 0.16) / 0.66, 0, 1);
        const hScale = Math.sin(crownNorm * Math.PI);
        const rScale = 0.85 + crownNorm * 0.55;
        splashCrownRef.current.position.set(0, ev.waterSurfaceY - 0.002, 0);
        splashCrownRef.current.scale.set(rScale, hScale, rScale);
      }
    }

    if (causticFloorRef.current) {
      causticFloorRef.current.visible = ev.causticIntensity > 0.01;
      causticUniforms.uTime.value = t;
      causticUniforms.uIntensity.value = ev.causticIntensity * 0.92;
    }

    const bMesh = bubblesRef.current;
    if (bMesh) {
      bMesh.visible = ev.bubbleDensity > 0.01;
      if (bMesh.visible) {
        const watchY = ev.watchPosition[1];
        for (let i = 0; i < BUBBLE_COUNT; i++) {
          const s = bubbleSeeds[i]!;
          const wakeSpan = (0.012 + s.phase * 0.078) * ev.bubbleDensity;
          const by = Math.min(
            ev.waterSurfaceY - 0.002,
            watchY - 0.016 + wakeSpan + Math.sin(t * 2.2 + s.phase * 12) * 0.0018
          );
          const radial = s.radius * (0.65 + 0.55 * ev.bubbleDensity);
          const bx =
            ev.watchPosition[0] +
            Math.cos(s.angle + t * 0.3) * radial +
            s.driftX * ev.impactProgress;
          const bz =
            ev.watchPosition[2] +
            Math.sin(s.angle + t * 0.3) * radial +
            s.driftZ * ev.impactProgress;
          const sc = s.scale * ev.bubbleDensity * (by < ev.waterSurfaceY - 0.002 ? 1 : 0);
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
      const showDrops = imp > 0.16 && imp < 0.86;
      dMesh.visible = showDrops;
      if (showDrops) {
        const localT = THREE.MathUtils.clamp((imp - 0.16) / 0.70, 0, 1);
        for (let i = 0; i < DROPLET_COUNT; i++) {
          const s = dropletSeeds[i]!;
          const arcT = THREE.MathUtils.clamp(localT - s.phase * 0.25, 0, 1);
          const v0 = s.speedY;
          const g = 0.11;
          const dy = Math.max(0, v0 * arcT - 0.5 * g * arcT * arcT);
          const dist = s.radius + arcT * 0.044;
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
  });

  return (
    <group ref={waterGroupRef} visible={false}>
      {/* Shared World-Space Water Plane (high-density mesh eliminating vertex aliasing) */}
      <mesh
        ref={waterPlaneRef}
        position={[0, -0.036, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={waterMat}
        renderOrder={5}
      >
        <planeGeometry args={[2.6, 2.6, 200, 200]} />
      </mesh>

      {/* Deterministic Impact Splash Crown */}
      <mesh
        ref={splashCrownRef}
        geometry={splashCrownGeo}
        material={splashCrownMat}
        visible={false}
        renderOrder={6}
      />

      {/* Underwater Seabed Caustic Projection */}
      <mesh
        ref={causticFloorRef}
        position={[0, -0.215, -0.02]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={causticFloorMat}
        visible={false}
      >
        <planeGeometry args={[1.1, 1.1]} />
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
