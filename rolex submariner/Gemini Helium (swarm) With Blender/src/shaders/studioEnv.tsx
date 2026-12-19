import React, { useMemo, useRef } from 'react';
import { Environment, Lightformer } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { CAUSTICS_GLSL } from './caustics';
import type { EnvironmentState } from '../types/watch';

interface StudioEnvProps {
  envState: EnvironmentState;
  ambientTime: number;
  isCleanPlateSplit: boolean;
  isCleanPlateUnderwater: boolean;
  isCleanPlateBlack: boolean;
}

const BG_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  // Render straight to clip-space behind everything (depth = 0.999999)
  gl_Position = vec4(position.xy, 0.9999, 1.0);
}
`;

const BG_FRAGMENT = /* glsl */ `
uniform vec3 uTopColor;
uniform vec3 uBottomColor;
uniform float uTime;
uniform float uSplitMode;
uniform float uSplitY;
uniform float uUnderwaterAmt;
uniform float uDryPattern;
uniform float uLightShafts;

varying vec2 vUv;

${CAUSTICS_GLSL}

void main() {
  // Base vertical studio gradient
  float yGrad = smoothstep(0.0, 1.0, vUv.y);
  vec3 col = mix(uBottomColor, uTopColor, yGrad);

  // Subtle radial studio cyclorama softness (keeps white studio luminous without blowout!)
  vec2 c = vUv - vec2(0.5, 0.52);
  float vig = clamp(dot(c, c) * 0.65, 0.0, 0.25);
  col = mix(col, col * 0.96, vig * (1.0 - step(0.95, 1.0 - uUnderwaterAmt)));

  // Split air/water background plate mode (clean crisp horizon around 55-65% from top = 0.38-0.45 UV.y)
  if (uSplitMode > 0.01) {
    float wave = sin(vUv.x * 16.0 + uTime * 1.1) * 0.0022
               + cos(vUv.x * 29.0 - uTime * 0.8) * 0.0012;
    float edge = smoothstep(uSplitY + wave - 0.004, uSplitY + wave + 0.004, vUv.y);
    vec3 airCol = mix(vec3(0.84, 0.90, 0.95), uTopColor, smoothstep(uSplitY, 1.0, vUv.y));
    vec3 waterCol = mix(vec3(0.02, 0.14, 0.26), uBottomColor, smoothstep(0.0, uSplitY, vUv.y));
    // Soft meniscus gleam strictly at air/water horizon line
    float meniscus = exp(-abs(vUv.y - (uSplitY + wave)) * 180.0);
    vec3 splitCol = mix(waterCol, airCol, edge) + vec3(0.45, 0.72, 0.90) * meniscus * 0.25;
    col = mix(col, splitCol, uSplitMode);
  }

  // Faint dry studio caustic-like light projection (ONLY p=0..0.10, NOT water!)
  if (uDryPattern > 0.001) {
    float pat = causticPattern(vUv * vec2(5.2, 3.0) + vec2(0.3, 0.7), 0.25);
    float mask = smoothstep(0.62, 0.12, vUv.y) * smoothstep(0.95, 0.25, abs(vUv.x - 0.5) * 1.9);
    col = mix(col, col * vec3(0.90, 0.95, 1.0) + vec3(0.03, 0.05, 0.07) * pat, pat * mask * uDryPattern);
  }

  // Underwater volumetric-style light shafts + depth attenuation (ONLY submerged / underwater plate!)
  if (uLightShafts > 0.001) {
    float shaftCoord = (vUv.x - 0.5) * (1.2 + (1.0 - vUv.y) * 1.4) + (1.0 - vUv.y) * 0.28;
    float s1 = pow(max(0.0, sin(shaftCoord * 12.0 + uTime * 0.25) * 0.5 + 0.5), 4.0);
    float s2 = pow(max(0.0, cos(shaftCoord * 21.0 - uTime * 0.18 + 1.3) * 0.5 + 0.5), 5.0);
    float vertFade = smoothstep(0.05, 0.96, vUv.y);
    float shafts = (s1 * 0.65 + s2 * 0.35) * vertFade;
    col += vec3(0.16, 0.48, 0.76) * shafts * uLightShafts * 0.48;

    // Gentle distant surface shimmer overhead
    float cTop = causticPattern(vec2(vUv.x * 5.0, vUv.y * 2.2), uTime * 0.7);
    col += vec3(0.14, 0.46, 0.74) * cTop * smoothstep(0.55, 1.0, vUv.y) * uLightShafts * 0.24;
  }

  // Anti-banding dither (+/- 0.75/255 in linear output space)
  col += ditherNoise(gl_FragCoord.xy) * (1.2 / 255.0);

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <colorspace_fragment>
}
`;

export const StudioEnvironment: React.FC<StudioEnvProps> = ({
  envState,
  ambientTime,
  isCleanPlateSplit,
  isCleanPlateUnderwater,
  isCleanPlateBlack,
}) => {
  const matRef = useRef<THREE.ShaderMaterial>(null);

  const uniforms = useMemo(
    () => ({
      uTopColor: { value: new THREE.Color('#F5F7FA') },
      uBottomColor: { value: new THREE.Color('#C4DCEB') },
      uTime: { value: 0 },
      uSplitMode: { value: 0 },
      uSplitY: { value: 0.40 }, // 60% down from top of viewport!
      uUnderwaterAmt: { value: 0 },
      uDryPattern: { value: 0 },
      uLightShafts: { value: 0 },
    }),
    [],
  );

  useFrame(() => {
    const m = matRef.current;
    if (!m) return;
    m.uniforms.uTopColor.value.set(envState.bgTop);
    m.uniforms.uBottomColor.value.set(envState.bgBottom);
    m.uniforms.uTime.value = ambientTime;
    m.uniforms.uDryPattern.value = envState.dryHeroLightPattern;
    m.uniforms.uLightShafts.value = isCleanPlateUnderwater
      ? 0.8
      : envState.lightShaftIntensity;
    m.uniforms.uSplitMode.value = isCleanPlateSplit
      ? 1.0
      : envState.mode === 'split_air_water' && envState.waterVisible
        ? 0.9
        : 0.0;
    m.uniforms.uUnderwaterAmt.value =
      isCleanPlateUnderwater || envState.mode === 'underwater_depth' ? 1.0 : 0.0;
  });

  // Procedural HDR-style studio softbox rig via Lightformers (zero external HDRI files!)
  const envScale = isCleanPlateBlack ? 0.08 : envState.envIntensity;

  return (
    <>
      {/* Seamless fullscreen procedural background quad */}
      <mesh frustumCulled={false} renderOrder={-1000}>
        <planeGeometry args={[2, 2]} />
        <shaderMaterial
          ref={matRef}
          vertexShader={BG_VERTEX}
          fragmentShader={BG_FRAGMENT}
          uniforms={uniforms}
          depthTest={false}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>

      {/* Procedural HDR studio dome + softboxes reflected in 904L steel, 18k gold & sapphire */}
      <Environment resolution={256} frames={1} environmentIntensity={envScale}>
        {/* Full 360-deg soft studio surround so metallic flanks NEVER reflect black voids! */}
        <Lightformer
          form="ring"
          intensity={1.35}
          color="#EBF2F8"
          position={[0, 0, 0]}
          scale={18}
        />
        <mesh scale={30}>
          <sphereGeometry args={[1, 24, 16]} />
          <meshBasicMaterial color="#687A8D" side={THREE.BackSide} />
        </mesh>
        {/* Front cool-neutral studio fill card so royal cobalt sunray dial gleams + flat pinion avoids black strip */}
        <Lightformer
          form="circle"
          intensity={2.15}
          color="#EAF3FF"
          position={[0, 1.5, 9]}
          scale={12}
        />
        {/* Warm studio upper-side bounce dome for rich 18k yellow gold luster */}
        <Lightformer
          form="circle"
          intensity={2.3}
          color="#FFF3D8"
          position={[6, 5, 6]}
          scale={8.5}
        />
        <Lightformer
          form="circle"
          intensity={1.9}
          color="#DCECFB"
          position={[-6, 4, 5]}
          scale={8.5}
        />
        <Lightformer
          form="rect"
          intensity={1.15}
          color="#AEBCCE"
          position={[0, -6, 2]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[22, 22, 1]}
        />
        {/* Primary overhead luxury softbox strip (narrower so it highlights edges, not washing dial!) */}
        <Lightformer
          form="rect"
          intensity={2.6}
          color="#FFFFFF"
          position={[0, 7, 2.5]}
          rotation={[Math.PI / 2.2, 0, 0]}
          scale={[9, 2.6, 1]}
        />
        {/* Crisp key flank strip for razor-sharp bezel flute & lug catchlights */}
        <Lightformer
          form="rect"
          intensity={3.6}
          color="#FFF6E5"
          position={[5, 1.5, 4.5]}
          rotation={[0, -Math.PI / 3.2, 0]}
          scale={[2.4, 9, 1]}
        />
        {/* Cool fill card from 9 o'clock balancing steel vs warm yellow gold */}
        <Lightformer
          form="rect"
          intensity={2.8}
          color="#E4EFFA"
          position={[-5.5, 1.2, 3.5]}
          rotation={[0, Math.PI / 3.2, 0]}
          scale={[5.5, 9, 1]}
        />
        {/* Rear rim card separating bracelet & clasp cleanly */}
        <Lightformer
          form="rect"
          intensity={2.8}
          color="#DDEAF7"
          position={[0, 2.5, -6]}
          rotation={[0, Math.PI, 0]}
          scale={[14, 8, 1]}
        />
        {/* Soft mid-slate contrast flags (eliminates pure black band on center pinion & hands!) */}
        <Lightformer
          form="rect"
          intensity={0.55}
          color="#3A4A5A"
          position={[0, -1, 7]}
          rotation={[0, Math.PI, 0]}
          scale={[14, 1.8, 1]}
        />
        <Lightformer
          form="rect"
          intensity={0.48}
          color="#364656"
          position={[0, 1.2, 7]}
          rotation={[0, Math.PI, 0]}
          scale={[14, 1.2, 1]}
        />
      </Environment>
    </>
  );
};
