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
uniform float uExposure;
uniform float uTime;
varying vec3 vWorldDir;
varying vec2 vUv;

float rayNoise(vec2 p) {
  float a = sin(p.x * 7.5 + uTime * 0.42);
  float b = sin(p.x * 15.0 - p.y * 2.5 - uTime * 0.31);
  float c = cos(p.x * 23.0 + p.y * 1.8 + uTime * 0.22);
  return (a * 0.5 + b * 0.35 + c * 0.15);
}

vec3 invertACES(vec3 targetCol, float exposure) {
  // Exact inverse of Three.js Stephen Hill ACESFilmicToneMapping so transmitted objects
  // against #FFFFFF engineering studio match the backdrop luminance seamlessly (zero grey disc)
  const mat3 invOut = inverse(mat3(
    vec3( 1.60475, -0.10208, -0.00327),
    vec3(-0.53108,  1.10813, -0.07276),
    vec3(-0.07367, -0.00605,  1.07602)
  ));
  const mat3 invIn = inverse(mat3(
    vec3(0.59719, 0.07600, 0.02840),
    vec3(0.35458, 0.90834, 0.13383),
    vec3(0.04823, 0.01566, 0.83777)
  ));
  vec3 y = clamp(invOut * targetCol, vec3(0.0), vec3(0.992));
  vec3 a = 1.0 - 0.983729 * y;
  vec3 b = 0.0245786 - 0.4329510 * y;
  vec3 c = -0.000090537 - 0.238081 * y;
  vec3 disc = max(vec3(0.0), b * b - 4.0 * a * c);
  vec3 v = max(vec3(0.0), (-b + sqrt(disc)) / (2.0 * a));
  return (invIn * v) * (0.6 / max(exposure, 0.05));
}

void main() {
  vec3 dir = normalize(vWorldDir);
  float grad = smoothstep(-0.48, 0.52, dir.y);
  vec3 col = mix(uBottomColor, uTopColor, grad);

  // Subtle dry studio softbox radial glow (used delicately in Blue Optics / Navy Crown dry studios)
  if (uStudioGlow > 0.01) {
    float centerGlow = exp(-dot(dir.xy - vec2(0.04, 0.10), dir.xy - vec2(0.04, 0.10)) * 2.2);
    col += uTopColor * centerGlow * 0.42 * uStudioGlow;
  }

  if (uWaterSplitActive > 0.5) {
    // Crisp horizon line matching camera view of water plane
    float horizon = smoothstep(-0.020, 0.020, vWorldDir.y - uWaterSurfaceY * 1.4);
    vec3 airCol = mix(vec3(0.79, 0.88, 0.96), uTopColor, 0.78);
    vec3 waterCol = mix(uBottomColor * 0.45, uBottomColor, smoothstep(-0.68, 0.0, dir.y));
    col = mix(waterCol, airCol, horizon);
  }

  if (uGodRayIntensity > 0.01) {
    float shaftA = clamp(0.5 + 0.5 * rayNoise(vec2(dir.x * 1.65 - dir.y * 0.55, dir.y)), 0.0, 1.0);
    float shaftB = clamp(0.5 + 0.5 * rayNoise(vec2(dir.x * 2.5 - dir.y * 0.72 + 1.4, dir.y * 0.65)), 0.0, 1.0);
    float combined = pow(shaftA, 3.0) * 0.62 + pow(shaftB, 3.8) * 0.46;
    float topMask = smoothstep(-0.42, 0.75, dir.y);
    col += vec3(0.14, 0.54, 0.90) * combined * topMask * uGodRayIntensity * 0.78;
  }

  gl_FragColor = vec4(invertACES(col, uExposure), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

// High-contrast luxury watch photography HDR dome (deep graphite-slate negative space + smooth bright softbox ribbons)
// Eliminates both chalky overexposed steel AND hard-edged checkerboard link banding.
const ENV_DOME_VERT = /* glsl */ `
varying vec3 vLocalDir;
void main() {
  vLocalDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const ENV_DOME_FRAG = /* glsl */ `
varying vec3 vLocalDir;
void main() {
  vec3 d = normalize(vLocalDir);

  // Deep luxury studio charcoal-slate backdrop so 904L steel reflects rich dark-to-silver contrast
  vec3 col = mix(vec3(0.024, 0.036, 0.056), vec3(0.085, 0.125, 0.175), smoothstep(-0.35, 0.85, d.y));

  // Crisp overhead softbox canopy strip (high-exponent smooth lobe)
  float topArc = pow(max(0.0001, smoothstep(0.35, 0.98, d.y)), 2.2);
  col += vec3(1.48, 1.58, 1.70) * topArc;

  // Elevated front-left cool silver softbox strip (avoids blowing out side bracelet walls)
  float leftLobe = pow(max(0.0001, dot(d, normalize(vec3(-0.54, 0.68, 0.50)))), 14.0);
  col += vec3(0.88, 1.08, 1.32) * leftLobe * 1.15;

  // Elevated front-right warm champagne-gold accent strip for 18 ct yellow gold
  float rightLobe = pow(max(0.0001, dot(d, normalize(vec3(0.56, 0.62, 0.54)))), 14.0);
  col += vec3(1.36, 1.04, 0.56) * rightLobe * 1.25;

  // Restrained front fill glow (keeps dial rich royal blue while catching crisp hand edges)
  float frontCard = pow(max(0.0001, dot(d, normalize(vec3(0.0, 0.08, 1.0)))), 10.0);
  col += vec3(0.30, 0.38, 0.48) * frontCard * 0.45;

  // Gentle studio tabletop bounce below horizon so horizontal lugs & crown guards read clean silver-slate
  float tableBounce = pow(max(0.0001, dot(d, normalize(vec3(0.0, -0.82, 0.58)))), 6.0);
  col += vec3(0.24, 0.32, 0.42) * tableBounce * 0.55;

  gl_FragColor = vec4(col, 1.0);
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
uniform float uExposure;
uniform vec3 uBaseColor;
varying vec2 vUv;

void main() {
  if (uOpacity <= 0.005) discard;
  vec2 p = (vUv - 0.5) * 2.0;
  float radial = 1.0 - smoothstep(0.45, 0.98, length(p));
  vec2 cUv = p * 15.0;
  float c1 = sin(cUv.x * 1.45 + uTime * 0.28 + cos(cUv.y * 1.65));
  float c2 = cos(cUv.y * 1.35 - uTime * 0.22 + sin(cUv.x * 1.55));
  float pat = pow(clamp(0.5 + 0.5 * c1 * c2, 0.0, 1.0), 4.2);
  float shadow = smoothstep(0.06, 0.42, length(p * vec2(0.75, 1.45)));
  vec3 col = mix(uBaseColor * 0.90, vec3(1.85, 1.92, 2.0), pat * 0.72 + 0.28 * shadow);
  col = mix(col, uBaseColor * 0.62, (1.0 - shadow) * 0.44);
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
      uExposure: { value: 1.02 },
      uTime: { value: 0 },
    }),
    []
  );

  const floorUniforms = useMemo(
    () => ({
      uOpacity: { value: 1.0 },
      uTime: { value: 0 },
      uExposure: { value: 1.02 },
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

  const envDomeMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: ENV_DOME_VERT,
        fragmentShader: ENV_DOME_FRAG,
        side: THREE.BackSide,
      }),
    []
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
      envDomeMat.dispose();
      floorCausticMat.dispose();
    };
  }, [backdropMat, envDomeMat, floorCausticMat]);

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
    backdropUniforms.uExposure.value = ev.exposure;
    backdropUniforms.uTime.value = t;

    floorUniforms.uOpacity.value =
      ev.floorCausticOpacity > 0.01 ? Math.min(1, ev.floorCausticOpacity * 2.3) : 0;
    floorUniforms.uTime.value = t;
    floorUniforms.uExposure.value = ev.exposure;
    floorUniforms.uBaseColor.value.set(ev.bgBottomColor);

    scene.environmentIntensity = ev.envIntensity;
    gl.toneMappingExposure = ev.exposure;

    if (keyLightRef.current) {
      keyLightRef.current.intensity = ev.studioLightIntensity * 1.16;
    }
    if (fillLightRef.current) {
      fillLightRef.current.intensity = ev.studioLightIntensity * 0.44;
    }
    if (rimLightRef.current) {
      if (ev.p >= 0.18 && ev.p <= 0.31) {
        rimLightRef.current.intensity = ev.rimLightIntensity * 1.48;
        rimLightRef.current.color.set('#ffe0a2');
        rimLightRef.current.position.set(0.16, 0.09, -0.22);
      } else if (ev.p >= 0.59 && ev.p <= 0.72) {
        // Keep dark-phase steel rim restrained strictly below Bloom threshold so ONLY Chromalight blooms
        rimLightRef.current.intensity = ev.rimLightIntensity * 0.56;
        rimLightRef.current.color.set('#5fa4e0');
        rimLightRef.current.position.set(0.22, 0.14, -0.32);
      } else if (ev.p >= 0.85) {
        rimLightRef.current.intensity = ev.rimLightIntensity * 1.32;
        rimLightRef.current.color.set('#88dbff');
        rimLightRef.current.position.set(0.16, 0.12, -0.24);
      } else {
        rimLightRef.current.intensity = ev.rimLightIntensity * 1.28;
        rimLightRef.current.color.set('#ffffff');
        rimLightRef.current.position.set(0.16, 0.09, -0.22);
      }
    }
    if (ambLightRef.current) {
      ambLightRef.current.intensity = ev.studioLightIntensity * 0.25;
    }

    if (engFloorRef.current) {
      const showEngShadow = ev.p >= 0.345 && ev.p <= 0.595;
      engFloorRef.current.visible = showEngShadow;
    }
  });

  return (
    <>
      {/* Continuous Luxury Studio HDR Light-Tent (smooth gradient wrap preventing link checkerboard banding) */}
      <Environment resolution={256} frames={1}>
        <group rotation={[0, 0, 0]}>
          <mesh scale={16} material={envDomeMat}>
            <sphereGeometry args={[1, 48, 24]} />
          </mesh>

          {/* Crisp focused overhead strip for authentic watch crystal & bezel edge glint */}
          <Lightformer
            form="rect"
            intensity={1.15}
            color="#ffffff"
            position={[0, 8.2, 2.2]}
            rotation={[Math.PI / 2.2, 0, 0]}
            scale={[10, 1.8, 1]}
          />

          {/* Focused warm right accent strip for 18 ct yellow gold */}
          <Lightformer
            form="rect"
            intensity={0.78}
            color="#ffdf9e"
            position={[6.2, 4.4, 3.8]}
            rotation={[0.35, -Math.PI / 2.6, 0]}
            scale={[2.6, 5.2, 1]}
          />

          {/* Focused cool left accent strip */}
          <Lightformer
            form="rect"
            intensity={0.70}
            color="#dceeff"
            position={[-6.4, 4.2, 3.8]}
            rotation={[0.35, Math.PI / 2.6, 0]}
            scale={[2.6, 5.2, 1]}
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
