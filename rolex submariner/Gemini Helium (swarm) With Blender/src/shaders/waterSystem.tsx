import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { WATER_IOR, WATER_LEVEL_Y } from '../timeline/constants';
import { mulberry32 } from '../timeline/math';
import { CAUSTICS_GLSL } from './caustics';
import type { EnvironmentState, MechanicalState } from '../types/watch';

interface WaterSystemProps {
  envState: EnvironmentState;
  mechState: MechanicalState;
  p: number;
  ambientTime: number;
  quality: 'low' | 'balanced' | 'high' | 'ultra';
}

const WATER_VERTEX = /* glsl */ `
uniform float uTime;
uniform float uRippleProgress;
uniform float uSplash;

varying vec2 vWorldXZ;
varying float vWaveHeight;
varying vec3 vWorldPos;

void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  float dist = length(wp.xz);

  // Subtle multi-octave calm surface swell + impact concentric ripple rings
  float wave = sin(wp.x * 46.0 + uTime * 1.15) * 0.00055
             + cos(wp.z * 52.0 - uTime * 0.92) * 0.00045
             + sin((wp.x + wp.z) * 34.0 + uTime * 0.7) * 0.0003;

  float ringR = uRippleProgress * 0.14;
  float ringEnv = exp(-abs(dist - ringR) * 48.0) * (1.0 - uRippleProgress) * step(0.005, uRippleProgress);
  float ring = sin((dist - ringR) * 260.0) * 0.0022 * ringEnv;

  float splashBump = exp(-dist * dist * 1200.0) * sin(dist * 180.0 - uRippleProgress * 12.0) * 0.0038 * uSplash;

  float h = wave + ring + splashBump;
  wp.y += h;
  vWorldXZ = wp.xz;
  vWaveHeight = h;
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const WATER_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uRippleProgress;
uniform float uCaustics;
uniform float uIor;
uniform vec3 uShallowColor;
uniform vec3 uDeepColor;

varying vec2 vWorldXZ;
varying float vWaveHeight;
varying vec3 vWorldPos;

${CAUSTICS_GLSL}

void main() {
  float dist = length(vWorldXZ);
  // Zero tank edges: smoothly dissolve water plane out into the horizon!
  float alphaEdge = 1.0 - smoothstep(0.18, 0.56, dist);
  if (alphaEdge < 0.005) discard;

  vec3 viewDir = normalize(cameraPosition - vWorldPos);
  // Perturbed water surface normal from height gradient + animated micro-ripples
  float nx = dFdx(vWaveHeight) * 28.0 + sin(vWorldXZ.x * 120.0 + uTime * 1.3) * 0.06;
  float nz = dFdy(vWaveHeight) * 28.0 + cos(vWorldXZ.y * 130.0 - uTime * 1.1) * 0.06;
  vec3 normal = normalize(vec3(-nx, 1.0, -nz));

  // Physical Fresnel from IOR 1.333 (Schlick F0 = ((1.333 - 1)/(1.333 + 1))^2 ≈ 0.020)
  float f0 = pow((uIor - 1.0) / (uIor + 1.0), 2.0);
  float ndv = clamp(abs(dot(normal, viewDir)), 0.0, 1.0);
  float fresnel = f0 + (1.0 - f0) * pow(1.0 - ndv, 4.2);

  // Outward concentric ring crest highlight
  float ringR = uRippleProgress * 0.14;
  float ringHighlight = exp(-abs(dist - ringR) * 65.0) * (1.0 - uRippleProgress) * step(0.005, uRippleProgress);

  float caust = causticPattern(vWorldXZ * 16.0, uTime * 0.65) * uCaustics;
  vec3 col = mix(uDeepColor, uShallowColor, fresnel * 0.85 + 0.15);
  col += vec3(0.55, 0.82, 0.96) * (fresnel * 0.55 + ringHighlight * 0.65 + caust * 0.42);
  col += ditherNoise(gl_FragCoord.xy) * (1.0 / 255.0);

  float alpha = alphaEdge * clamp(0.42 + fresnel * 0.45 + ringHighlight * 0.35, 0.0, 0.92);
  gl_FragColor = vec4(col, alpha);
  #include <colorspace_fragment>
}
`;

const CAUSTIC_OVERLAY_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const CAUSTIC_OVERLAY_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uIntensity;
uniform vec3 uColor;
varying vec2 vUv;

${CAUSTICS_GLSL}

void main() {
  vec2 centered = vUv - 0.5;
  float radial = 1.0 - smoothstep(0.08, 0.48, length(centered));
  float pat = causticPattern((vUv - 0.5) * 6.5, uTime * 0.55);
  float alpha = pat * radial * uIntensity;
  if (alpha < 0.004) discard;
  gl_FragColor = vec4(uColor * pat, alpha);
  #include <colorspace_fragment>
}
`;

const _dummy = new THREE.Object3D();

export const WaterSystem: React.FC<WaterSystemProps> = ({
  envState,
  mechState,
  p,
  ambientTime,
  quality,
}) => {
  const surfaceMatRef = useRef<THREE.ShaderMaterial>(null);
  const heroFloorMatRef = useRef<THREE.ShaderMaterial>(null);
  const depthCausticsMatRef = useRef<THREE.ShaderMaterial>(null);
  const splashRef = useRef<THREE.InstancedMesh>(null);
  const bubblesRef = useRef<THREE.InstancedMesh>(null);

  const splashCount = quality === 'low' ? 32 : quality === 'ultra' ? 96 : 64;
  const bubbleCount = quality === 'low' ? 28 : quality === 'ultra' ? 84 : 52;

  // Seeded deterministic splash crown particles (zero Math.random(), seek-safe!)
  const splashSeeds = useMemo(() => {
    const rand = mulberry32(126613);
    return Array.from({ length: 96 }, (_, i) => {
      const ang = (i / 96) * Math.PI * 2 + (rand() - 0.5) * 0.16;
      return {
        ang,
        radiusSpeed: 0.022 + rand() * 0.036,
        upSpeed: 0.026 + rand() * 0.036,
        gravity: 0.095 + rand() * 0.025,
        size: 0.00055 + rand() * 0.00095,
        delay: rand() * 0.25,
      };
    });
  }, []);

  // Seeded deterministic bubble trail (restrained, dissipating to STRICTLY 0 at p=1.00!)
  const bubbleSeeds = useMemo(() => {
    const rand = mulberry32(323500);
    return Array.from({ length: 84 }, () => ({
      x: (rand() - 0.5) * 0.044,
      z: (rand() - 0.5) * 0.068 - 0.012,
      yOffset: (rand() - 0.3) * 0.045,
      riseSpeed: 0.022 + rand() * 0.024,
      size: 0.00055 + rand() * 0.00125,
      wobbleFreq: 3.0 + rand() * 4.0,
      wobblePhase: rand() * Math.PI * 2,
      fadeThreshold: 0.2 + rand() * 0.78,
    }));
  }, []);

  const surfaceUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uRippleProgress: { value: 0 },
      uCaustics: { value: 0 },
      uIor: { value: WATER_IOR },
      uShallowColor: { value: new THREE.Color('#1B74A8') },
      uDeepColor: { value: new THREE.Color('#0B4770') },
    }),
    [],
  );

  const heroFloorUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uIntensity: { value: 0 },
      uColor: { value: new THREE.Color('#78B0D6') },
    }),
    [],
  );

  const depthCausticsUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uIntensity: { value: 0 },
      uColor: { value: new THREE.Color('#4DB5FF') },
    }),
    [],
  );

  useFrame(() => {
    if (surfaceMatRef.current) {
      surfaceMatRef.current.uniforms.uTime.value = ambientTime;
      surfaceMatRef.current.uniforms.uRippleProgress.value = envState.rippleProgress;
      surfaceMatRef.current.uniforms.uCaustics.value = envState.waterCausticsIntensity;
    }
    if (heroFloorMatRef.current) {
      heroFloorMatRef.current.uniforms.uTime.value = ambientTime * 0.35;
      heroFloorMatRef.current.uniforms.uIntensity.value = envState.dryHeroLightPattern * 0.42;
    }
    if (depthCausticsMatRef.current) {
      depthCausticsMatRef.current.uniforms.uTime.value = ambientTime;
      depthCausticsMatRef.current.uniforms.uIntensity.value =
        envState.waterCausticsIntensity * 0.22;
    }

    // Update deterministic splash crown instances
    if (splashRef.current) {
      const sp = envState.splashIntensity;
      splashRef.current.visible = sp > 0.01 && envState.waterVisible;
      if (splashRef.current.visible) {
        const localT = Math.max(0, (p - 0.812) / 0.066);
        for (let i = 0; i < splashCount; i++) {
          const s = splashSeeds[i];
          const t = Math.max(0, localT - s.delay);
          const r = 0.012 + s.radiusSpeed * t;
          const y = WATER_LEVEL_Y + Math.max(0, s.upSpeed * t - 0.5 * s.gravity * t * t);
          const sc = t > 0 ? s.size * sp * 0.72 : 0;
          _dummy.position.set(Math.cos(s.ang) * r, y, Math.sin(s.ang) * r - 0.01);
          // Stretched teardrop silhouette oriented along radial ballistic trajectory
          _dummy.rotation.set(
            Math.sin(s.ang) * 0.35,
            0,
            -Math.cos(s.ang) * 0.35,
          );
          _dummy.scale.set(sc * 0.72, sc * 1.95, sc * 0.72);
          _dummy.updateMatrix();
          splashRef.current.setMatrixAt(i, _dummy.matrix);
        }
        splashRef.current.instanceMatrix.needsUpdate = true;
      }
    }

    // Update deterministic bubble trail (STRICTLY hidden at p >= 0.948 / bubbleDensity == 0!)
    if (bubblesRef.current) {
      const bd = mechState.bubbleDensity;
      bubblesRef.current.visible = bd > 0.002 && envState.waterVisible;
      if (bubblesRef.current.visible) {
        const tLocal = Math.max(0, (p - 0.822) / 0.126);
        for (let i = 0; i < bubbleCount; i++) {
          const b = bubbleSeeds[i];
          const alive = bd > b.fadeThreshold * 0.5 ? 1 : 0;
          const y = WATER_LEVEL_Y - 0.055 + b.yOffset + tLocal * b.riseSpeed * 2.2;
          const clampedY = Math.min(WATER_LEVEL_Y - 0.002, y);
          const wx = b.x + Math.sin(tLocal * b.wobbleFreq + b.wobblePhase) * 0.0025;
          const sc = alive * b.size * Math.min(1, bd * 1.35);
          _dummy.position.set(wx, clampedY, b.z);
          _dummy.scale.setScalar(sc);
          _dummy.updateMatrix();
          bubblesRef.current.setMatrixAt(i, _dummy.matrix);
        }
        bubblesRef.current.instanceMatrix.needsUpdate = true;
      }
    }
  });

  return (
    <group name="waterEnvironmentSystem">
      {/* Faint dry studio light projection on hero white studio ONLY (p=0..0.10, NOT liquid!) */}
      {envState.dryHeroLightPattern > 0.005 && (
        <mesh position={[0, -0.022, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={-5}>
          <planeGeometry args={[0.28, 0.22]} />
          <shaderMaterial
            ref={heroFloorMatRef}
            vertexShader={CAUSTIC_OVERLAY_VERTEX}
            fragmentShader={CAUSTIC_OVERLAY_FRAGMENT}
            uniforms={heroFloorUniforms}
            transparent
            depthWrite={false}
          />
        </mesh>
      )}

      {/* Single shared world-space horizontal Water Plane (IOR 1.333, NO tank edges!) */}
      {envState.waterVisible && (
        <>
          <mesh
            name="waterSurfacePlane"
            position={[0, WATER_LEVEL_Y, -0.02]}
            rotation={[-Math.PI / 2, 0, 0]}
            renderOrder={20}
          >
            <planeGeometry args={[1.2, 1.2, 96, 96]} />
            <shaderMaterial
              ref={surfaceMatRef}
              vertexShader={WATER_VERTEX}
              fragmentShader={WATER_FRAGMENT}
              uniforms={surfaceUniforms}
              transparent
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>

          {/* Subtle moving caustic wash strictly below water surface (p > 0.805) */}
          {envState.waterCausticsIntensity > 0.01 && (
            <mesh position={[0, -0.10, 0.04]} renderOrder={18}>
              <planeGeometry args={[0.26, 0.22]} />
              <shaderMaterial
                ref={depthCausticsMatRef}
                vertexShader={CAUSTIC_OVERLAY_VERTEX}
                fragmentShader={CAUSTIC_OVERLAY_FRAGMENT}
                uniforms={depthCausticsUniforms}
                transparent
                depthWrite={false}
                blending={THREE.AdditiveBlending}
              />
            </mesh>
          )}
        </>
      )}

      {/* Deterministic glossy translucent splash crown droplets */}
      <instancedMesh ref={splashRef} args={[undefined, undefined, splashCount]} visible={false}>
        <sphereGeometry args={[1, 12, 10]} />
        <meshPhysicalMaterial
          color="#D2EEFF"
          roughness={0.02}
          metalness={0.0}
          clearcoat={1.0}
          clearcoatRoughness={0.01}
          transparent
          opacity={0.42}
          ior={WATER_IOR}
          depthWrite={false}
        />
      </instancedMesh>

      {/* Restrained dissipating bubble trail (STRICTLY zero bubbles at p=1.00!) */}
      <instancedMesh ref={bubblesRef} args={[undefined, undefined, bubbleCount]} visible={false}>
        <sphereGeometry args={[1, 12, 10]} />
        <meshPhysicalMaterial
          color="#CBEBFF"
          roughness={0.04}
          metalness={0.0}
          transparent
          opacity={0.58}
          ior={WATER_IOR}
          depthWrite={false}
        />
      </instancedMesh>
    </group>
  );
};
