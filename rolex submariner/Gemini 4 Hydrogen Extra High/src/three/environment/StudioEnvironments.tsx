import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import { TimelineEvaluation } from '../../timeline/masterTimeline';

interface StudioEnvironmentsProps {
  timelineRef: React.MutableRefObject<TimelineEvaluation>;
  elapsedClockRef: React.MutableRefObject<number>;
}

const BACKDROP_VERT = /* glsl */ `
varying vec3 vWorldDir;
varying vec2 vUv;
void main() {
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldDir = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const BACKDROP_FRAG = /* glsl */ `
uniform vec3 uTopColor;
uniform vec3 uBottomColor;
uniform float uWaterSplitActive;
uniform float uWaterSurfaceY;
uniform float uGodRayIntensity;
uniform float uStudioGlow;
uniform float uTime;
varying vec3 vWorldDir;
varying vec2 vUv;

float rayNoise(vec2 p) {
  float a = sin(p.x * 7.5 + uTime * 0.42);
  float b = sin(p.x * 15.0 - p.y * 2.5 - uTime * 0.31);
  float c = cos(p.x * 23.0 + p.y * 1.8 + uTime * 0.22);
  return (a * 0.5 + b * 0.35 + c * 0.15);
}

void main() {
  vec3 dir = normalize(vWorldDir);
  float grad = smoothstep(-0.48, 0.52, dir.y);
  vec3 col = mix(uBottomColor, uTopColor, grad);

  // Subtle dry studio softbox radial glow (used delicately in Blue Optics / Navy Crown dry studios)
  if (uStudioGlow > 0.01) {
    float centerGlow = exp(-dot(dir.xy - vec2(0.05, 0.12), dir.xy - vec2(0.05, 0.12)) * 2.4);
    col += uTopColor * centerGlow * 0.38 * uStudioGlow;
  }

  if (uWaterSplitActive > 0.5) {
    // Crisp horizon line matching camera view of water plane
    float horizon = smoothstep(-0.035, 0.035, vWorldDir.y - uWaterSurfaceY * 2.0);
    vec3 airCol = mix(vec3(0.76, 0.87, 0.95), uTopColor, 0.72);
    vec3 waterCol = mix(vec3(0.008, 0.078, 0.14), vec3(0.025, 0.22, 0.39), smoothstep(-0.75, 0.0, dir.y));
    col = mix(waterCol, airCol, horizon);
  }

  if (uGodRayIntensity > 0.01) {
    float shaftA = clamp(0.5 + 0.5 * rayNoise(vec2(dir.x * 1.45 - dir.y * 0.52, dir.y)), 0.0, 1.0);
    float shaftB = clamp(0.5 + 0.5 * rayNoise(vec2(dir.x * 2.2 - dir.y * 0.68 + 1.3, dir.y * 0.7)), 0.0, 1.0);
    float combined = pow(shaftA, 3.2) * 0.65 + pow(shaftB, 4.0) * 0.45;
    float topMask = smoothstep(-0.38, 0.72, dir.y);
    col += vec3(0.16, 0.54, 0.88) * combined * topMask * uGodRayIntensity * 0.52;
  }

  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
`;

const FLOOR_CAUSTIC_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const FLOOR_CAUSTIC_FRAG = /* glsl */ `
uniform float uOpacity;
uniform float uTime;
uniform vec3 uBaseColor;
varying vec2 vUv;

void main() {
  if (uOpacity <= 0.005) discard;
  vec2 p = (vUv - 0.5) * 2.0;
  float radial = 1.0 - smoothstep(0.45, 0.98, length(p));
  vec2 cUv = p * 11.0;
  float c1 = sin(cUv.x * 1.3 + uTime * 0.28 + cos(cUv.y * 1.5));
  float c2 = cos(cUv.y * 1.2 - uTime * 0.22 + sin(cUv.x * 1.4));
  float pat = pow(clamp(0.5 + 0.5 * c1 * c2, 0.0, 1.0), 3.4);
  // Crisp soft studio shadow beneath case + restrained caustic-inspired floor shimmer (no water)
  float shadow = smoothstep(0.05, 0.44, length(p * vec2(0.72, 1.55)));
  vec3 col = mix(uBaseColor * 0.78, vec3(0.97, 0.99, 1.0), pat * 0.78 + 0.22 * shadow);
  col = mix(col, uBaseColor * 0.52, (1.0 - shadow) * 0.5);
  gl_FragColor = vec4(col, radial * uOpacity);
  #include <colorspace_fragment>
}
`;

export const StudioEnvironments: React.FC<StudioEnvironmentsProps> = ({
  timelineRef,
  elapsedClockRef,
}) => {
  const { scene, gl } = useThree();

  const keyLightRef = useRef<THREE.DirectionalLight>(null);
  const fillLightRef = useRef<THREE.DirectionalLight>(null);
  const rimLightRef = useRef<THREE.DirectionalLight>(null);
  const ambLightRef = useRef<THREE.AmbientLight>(null);
  const engFloorRef = useRef<THREE.Mesh>(null);

  const backdropUniforms = useMemo(
    () => ({
      uTopColor: { value: new THREE.Color('#F5F7FA') },
      uBottomColor: { value: new THREE.Color('#C4DCEB') },
      uWaterSplitActive: { value: 0 },
      uWaterSurfaceY: { value: -0.036 },
      uGodRayIntensity: { value: 0 },
      uStudioGlow: { value: 0 },
      uTime: { value: 0 },
    }),
    []
  );

  const floorUniforms = useMemo(
    () => ({
      uOpacity: { value: 1.0 },
      uTime: { value: 0 },
      uBaseColor: { value: new THREE.Color('#C4DCEB') },
    }),
    []
  );

  const backdropMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: backdropUniforms,
        vertexShader: BACKDROP_VERT,
        fragmentShader: BACKDROP_FRAG,
        side: THREE.BackSide,
        depthWrite: false,
      }),
    [backdropUniforms]
  );

  const floorCausticMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: floorUniforms,
        vertexShader: FLOOR_CAUSTIC_VERT,
        fragmentShader: FLOOR_CAUSTIC_FRAG,
        transparent: true,
        depthWrite: false,
      }),
    [floorUniforms]
  );

  useEffect(() => {
    return () => {
      backdropMat.dispose();
      floorCausticMat.dispose();
    };
  }, [backdropMat, floorCausticMat]);

  useFrame(() => {
    const ev = timelineRef.current;
    const t = elapsedClockRef.current;

    backdropUniforms.uTopColor.value.set(ev.bgTopColor);
    backdropUniforms.uBottomColor.value.set(ev.bgBottomColor);
    backdropUniforms.uWaterSplitActive.value = ev.waterVisible && ev.p < 0.865 ? 1 : 0;
    backdropUniforms.uWaterSurfaceY.value = ev.waterSurfaceY;
    backdropUniforms.uGodRayIntensity.value = ev.godRayIntensity;
    backdropUniforms.uStudioGlow.value =
      ev.environmentMode === 'BLUE_OPTICS' || ev.environmentMode === 'NAVY_CROWN' ? 1.0 : 0.0;
    backdropUniforms.uTime.value = t;

    floorUniforms.uOpacity.value =
      ev.floorCausticOpacity > 0.01 ? Math.min(1, ev.floorCausticOpacity * 2.3) : 0;
    floorUniforms.uTime.value = t;
    floorUniforms.uBaseColor.value.set(ev.bgBottomColor);

    scene.environmentIntensity = ev.envIntensity;
    gl.toneMappingExposure = ev.exposure;

    if (keyLightRef.current) {
      keyLightRef.current.intensity = ev.studioLightIntensity * 1.18;
    }
    if (fillLightRef.current) {
      fillLightRef.current.intensity = ev.studioLightIntensity * 0.42;
    }
    if (rimLightRef.current) {
      rimLightRef.current.intensity = ev.rimLightIntensity * 1.65;
      if (ev.p >= 0.18 && ev.p <= 0.31) {
        rimLightRef.current.color.set('#ffdfa0');
        rimLightRef.current.position.set(0.16, 0.09, -0.22);
      } else if (ev.p >= 0.59 && ev.p <= 0.72) {
        rimLightRef.current.color.set('#9ecfff');
        rimLightRef.current.position.set(0.16, 0.10, -0.28);
      } else if (ev.p >= 0.85) {
        rimLightRef.current.color.set('#7fd4ff');
        rimLightRef.current.position.set(0.16, 0.09, -0.22);
      } else {
        rimLightRef.current.color.set('#ffffff');
        rimLightRef.current.position.set(0.16, 0.09, -0.22);
      }
    }
    if (ambLightRef.current) {
      ambLightRef.current.intensity = ev.studioLightIntensity * 0.22;
    }

    if (engFloorRef.current) {
      const showEngShadow = ev.p >= 0.345 && ev.p <= 0.595;
      engFloorRef.current.visible = showEngShadow;
    }
  });

  return (
    <>
      {/* Balanced Luxury Studio HDR IBL Dome (silver-slate wrap + studio tabletop bounce + crisp softboxes) */}
      <Environment resolution={256} frames={1}>
        <group rotation={[0, 0, 0]}>
          {/* Balanced silver-slate studio wrap so brushed 904L steel & lugs look bright metallic silver */}
          <mesh scale={16}>
            <sphereGeometry args={[1, 32, 16]} />
            <meshBasicMaterial side={THREE.BackSide} color="#63788f" />
          </mesh>

          {/* Soft silver-blue upper wrap fill */}
          <Lightformer
            form="ring"
            intensity={1.05}
            color="#a5bdd4"
            position={[0, 1.5, 0]}
            rotation={[Math.PI / 2, 0, 0]}
            scale={[24, 24, 1]}
          />

          {/* Sharp overhead main softbox strip */}
          <Lightformer
            form="rect"
            intensity={3.5}
            color="#ffffff"
            position={[0, 7.2, 2.2]}
            rotation={[Math.PI / 2.2, 0, 0]}
            scale={[11, 3.6, 1]}
          />

          {/* Secondary warm overhead accent strip for 18ct gold */}
          <Lightformer
            form="rect"
            intensity={2.9}
            color="#ffe5b4"
            position={[3.6, 5.8, 3.6]}
            rotation={[Math.PI / 3, -0.45, 0]}
            scale={[5.2, 2.8, 1]}
          />

          {/* Broad left cool studio key card */}
          <Lightformer
            form="rect"
            intensity={2.7}
            color="#e2f1ff"
            position={[-6.5, 2.4, 4.8]}
            rotation={[0.2, Math.PI / 2.9, 0]}
            scale={[5.5, 9.5, 1]}
          />

          {/* Right warm gold key card */}
          <Lightformer
            form="rect"
            intensity={3.0}
            color="#ffe4ab"
            position={[6.5, 1.8, 4.2]}
            rotation={[0, -Math.PI / 2.6, 0]}
            scale={[5.5, 9.0, 1]}
          />

          {/* Broad front softbox fill */}
          <Lightformer
            form="rect"
            intensity={1.65}
            color="#d8e8f8"
            position={[0, 0.4, 8.0]}
            rotation={[0, Math.PI, 0]}
            scale={[14, 7.5, 1]}
          />

          {/* Bright white/ice-blue lower tabletop bounce — lights horizontal lug flanks & crown guards like PDF p.1/3 */}
          <Lightformer
            form="rect"
            intensity={1.85}
            color="#dcebf8"
            position={[0, -5.8, 3.8]}
            rotation={[-Math.PI / 2.6, 0, 0]}
            scale={[20, 14, 1]}
          />

          {/* Narrow rear contrast flags so chamfers & bezel teeth retain crisp dark edges */}
          <Lightformer
            form="rect"
            intensity={0.04}
            color="#0b111a"
            position={[-5.2, 0.6, -5.2]}
            rotation={[0.15, 0.75, 0]}
            scale={[2.2, 10, 1]}
          />
          <Lightformer
            form="rect"
            intensity={0.04}
            color="#0b111a"
            position={[5.2, 0.6, -5.2]}
            rotation={[0.15, -0.75, 0]}
            scale={[2.2, 10, 1]}
          />
        </group>
      </Environment>

      {/* Backdrop Sphere */}
      <mesh material={backdropMat} renderOrder={-10}>
        <sphereGeometry args={[3.5, 32, 24]} />
      </mesh>

      {/* Phase 01 Dry Studio Tabletop Floor */}
      <mesh
        position={[0, -0.0072, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={floorCausticMat}
      >
        <planeGeometry args={[0.38, 0.26]} />
      </mesh>

      {/* Engineering White Studio Shadow Catcher */}
      <mesh
        ref={engFloorRef}
        position={[0, -0.056, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
        visible={false}
      >
        <planeGeometry args={[0.9, 0.9]} />
        <shadowMaterial opacity={0.13} color="#10283b" />
      </mesh>

      {/* Sculpted Studio & Rim Lights */}
      <ambientLight ref={ambLightRef} intensity={0.14} color="#e8f2fc" />
      <directionalLight
        ref={keyLightRef}
        position={[0.18, 0.24, 0.22]}
        intensity={1.25}
        color="#ffffff"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-near={0.05}
        shadow-camera-far={0.9}
        shadow-camera-left={-0.16}
        shadow-camera-right={0.16}
        shadow-camera-top={0.16}
        shadow-camera-bottom={-0.16}
        shadow-bias={-0.0004}
      />
      <directionalLight
        ref={fillLightRef}
        position={[-0.22, 0.12, 0.16]}
        intensity={0.45}
        color="#c6e0f5"
      />
      <directionalLight
        ref={rimLightRef}
        position={[0.16, 0.09, -0.22]}
        intensity={0.95}
        color="#ffffff"
      />
    </>
  );
};
