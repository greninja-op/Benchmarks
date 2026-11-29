import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import type { MechanicalSnapshot } from '../timeline/mechanicalState';
import type { TimelinePose } from '../timeline/masterTimeline';

interface EnvironmentRigProps {
  timelineRef: React.MutableRefObject<{
    mechanical: MechanicalSnapshot;
    pose: TimelinePose;
    elapsed: number;
    hideWatchForCleanPlate: boolean;
  }>;
}

/**
 * Generates a crisp 512x512 seamless Voronoi caustic gobo texture projected directly
 * onto the submerged watch via SpotLight.map in Phases 9-11!
 */
function createCausticGoboTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const data = img.data;

  // Deterministic tiled Voronoi feature points
  const pts: Array<[number, number]> = [];
  const grid = 8;
  for (let gy = 0; gy < grid; gy++) {
    for (let gx = 0; gx < grid; gx++) {
      const seed = gx * 37.7 + gy * 91.3;
      const rx = ((Math.sin(seed * 12.9898) * 43758.5453) % 1 + 1) % 1;
      const ry = ((Math.sin((seed + 19.1) * 78.233) * 43758.5453) % 1 + 1) % 1;
      pts.push([(gx + 0.15 + rx * 0.7) / grid, (gy + 0.15 + ry * 0.7) / grid]);
    }
  }

  for (let y = 0; y < size; y++) {
    const ny = y / size;
    for (let x = 0; x < size; x++) {
      const nx = x / size;
      let d1 = 10;
      let d2 = 10;
      for (let i = 0; i < pts.length; i++) {
        let dx = Math.abs(nx - pts[i][0]);
        let dy = Math.abs(ny - pts[i][1]);
        if (dx > 0.5) dx = 1 - dx;
        if (dy > 0.5) dy = 1 - dy;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d < d1) {
          d2 = d1;
          d1 = d;
        } else if (d < d2) {
          d2 = d;
        }
      }
      // Sharp bright Voronoi cell ridges = authentic optical water caustics!
      const edge = Math.max(0, 1 - (d2 - d1) * 26.0);
      const val = Math.pow(edge, 2.2);
      const idx = (y * size + x) * 4;
      data[idx] = Math.min(255, Math.round(val * 145));
      data[idx + 1] = Math.min(255, Math.round(val * 232));
      data[idx + 2] = Math.min(255, Math.round(val * 255));
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Procedural 360° Luxury Watch Photography Studio HDRI Dome Shader
// Gives razor-sharp dark-to-bright studio metallic reflection bands from ALL 360° with ZERO flat baby-blue soup and ZERO black holes!
const HDRI_DOME_VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const HDRI_DOME_FRAG = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vec3 d = normalize(vDir);
    float y = d.y;
    float az = atan(d.x, d.z); // -PI..PI

    // KeyShot / Octane Luxury Watchmaking Lightbox HDRI:
    // Deep black-charcoal velvet studio interior so brushed 904L steel & 18ct gold exhibit
    // heavy, realistic gunmetal-to-silver and bronze-to-champagne metallic reflections (NEVER chalky white!).
    vec3 blackVelvet = vec3(0.014, 0.018, 0.026);
    vec3 gunmetalBand = vec3(0.11, 0.13, 0.165);
    vec3 col = mix(blackVelvet, gunmetalBand, smoothstep(-0.6, 0.75, y) * 0.55);

    // Classic luxury watch photography dark-light-dark studio reflection louvers around all 360°
    float louverAz = smoothstep(0.62, 0.96, abs(sin(az * 2.0 + 0.55)));
    float louverElev = smoothstep(-0.35, 0.15, y) * (1.0 - smoothstep(0.45, 0.82, y));
    col += vec3(0.72, 0.78, 0.86) * louverAz * louverElev;

    // 4 razor-sharp photographic softbox strips (alternating warm champagne & cool silver)
    float s1 = smoothstep(0.92, 0.995, cos(az - 0.88)) * smoothstep(-0.30, 0.40, y);
    float s2 = smoothstep(0.91, 0.994, cos(az + 1.08)) * smoothstep(-0.25, 0.45, y);
    float s3 = smoothstep(0.92, 0.995, cos(az - 2.38)) * smoothstep(-0.30, 0.50, y);
    float s4 = smoothstep(0.92, 0.995, cos(az + 2.48)) * smoothstep(-0.30, 0.50, y);
    // Narrow grazing zenith ring (avoids flat blinding reflection straight down onto horizontal hero dial!)
    float zenithRing = exp(-pow((y - 0.58) * 9.0, 2.0)) * (0.25 + 0.75 * smoothstep(-0.1, 0.85, cos(az * 2.0 + 0.4)));
    // Subtle dark-silver lower table reflection band (gives undersides of lugs/bracelet realistic silver weight)
    float lowerBand = exp(-pow((y + 0.32) * 7.5, 2.0)) * (0.35 + 0.65 * smoothstep(0.2, 0.95, cos(az * 3.0)));

    col += vec3(2.4, 2.22, 1.92) * s1; // Warm champagne key reflection (18ct yellow gold richness!)
    col += vec3(1.95, 2.15, 2.35) * s2; // Crisp cool stainless steel highlight
    col += vec3(1.65, 1.72, 1.82) * s3; // Rear-left softbox (Calibre 3235)
    col += vec3(1.70, 1.64, 1.54) * s4; // Rear-right warm softbox
    col += vec3(1.40, 1.48, 1.58) * zenithRing;
    col += vec3(0.42, 0.48, 0.56) * lowerBand;

    gl_FragColor = vec4(col, 1.0);
  }
`;

const BACKDROP_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.9999, 1.0);
  }
`;

const BACKDROP_FRAG = /* glsl */ `
  uniform vec3 uTopColor;
  uniform vec3 uMidColor;
  uniform vec3 uBottomColor;
  uniform float uStudioCaustics;
  uniform float uUnderwaterCaustics;
  uniform float uWaterSplitActive;
  uniform float uWaterSplitScreenY;
  uniform float uImpactDrama;
  uniform float uTime;
  varying vec2 vUv;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i + vec2(0.0, 0.0)), hash21(i + vec2(1.0, 0.0)), u.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  // Sharp photographic Voronoi-like caustic web
  float causticWeb(vec2 uv, float t) {
    vec2 p = uv * 8.5;
    float acc = 0.0;
    for (int i = 0; i < 3; i++) {
      float fi = float(i);
      vec2 q = p * (1.0 + fi * 0.58) + vec2(t * (0.16 - fi * 0.04), -t * (0.13 + fi * 0.04));
      float n1 = noise2(q + noise2(q * 1.35 + t * 0.1));
      float n2 = noise2(q * 1.75 - vec2(t * 0.14, t * 0.1) + n1 * 1.35);
      float w = 1.0 - abs(sin((n1 + n2) * 3.14159));
      acc += pow(clamp(w, 0.0, 1.0), 7.5) * (0.62 - fi * 0.15);
    }
    return clamp(acc, 0.0, 1.0);
  }

  void main() {
    float y = vUv.y;
    vec3 col;

    if (uWaterSplitActive > 0.005) {
      float splitBand = smoothstep(uWaterSplitScreenY - 0.015, uWaterSplitScreenY + 0.015, y);
      vec3 airCol = mix(uMidColor, uTopColor, smoothstep(uWaterSplitScreenY, 1.0, y));
      vec3 waterDeep = uBottomColor;
      vec3 waterShallow = mix(uBottomColor, vec3(0.06, 0.36, 0.58), 0.52);
      vec3 waterCol = mix(waterDeep, waterShallow, smoothstep(0.0, uWaterSplitScreenY, y));

      // During Phase 9 water impact (uImpactDrama > 0), tight dramatic top-right sunbeam against deep midnight aquarium (PDF Page 11!)
      if (uImpactDrama > 0.01) {
        float beamDiag = smoothstep(0.42, 0.0, abs((vUv.x - 0.88) * 0.9 + (1.0 - y) * 0.55));
        float radialSun = exp(-length((vUv - vec2(0.92, 0.96)) * vec2(1.4, 1.9)) * 3.2);
        airCol += vec3(0.32, 0.72, 0.98) * (beamDiag * 0.24 + radialSun * 0.52) * uImpactDrama;
        float subScatter = exp(-length((vUv - vec2(0.50, uWaterSplitScreenY - 0.10)) * vec2(1.6, 2.6)) * 2.8);
        waterCol += vec3(0.06, 0.34, 0.58) * subScatter * uImpactDrama * 0.38;
      }

      float meniscus = exp(-pow((y - uWaterSplitScreenY) * 60.0, 2.0)) * 0.24;
      vec3 splitCol = mix(waterCol, airCol, splitBand) + vec3(0.45, 0.82, 0.98) * meniscus;

      vec3 gradCol = y > 0.5
        ? mix(uMidColor, uTopColor, (y - 0.5) * 2.0)
        : mix(uBottomColor, uMidColor, y * 2.0);
      col = mix(gradCol, splitCol, uWaterSplitActive);
    } else {
      col = y > 0.5
        ? mix(uMidColor, uTopColor, (y - 0.5) * 2.0)
        : mix(uBottomColor, uMidColor, y * 2.0);
    }

    // Subtle photographic vignette
    float dist = length((vUv - vec2(0.5, 0.52)) * vec2(1.1, 1.0));
    col *= 1.0 - dist * 0.07;

    // Phase 1 ONLY: faint dry caustic-inspired studio floor light projection
    if (uStudioCaustics > 0.005) {
      float lowerMask = smoothstep(0.42, 0.04, y) * (1.0 - smoothstep(0.32, 0.9, abs(vUv.x - 0.5) * 2.0));
      float caust = causticWeb(vUv * vec2(1.3, 2.0), uTime * 0.4);
      col += vec3(0.55, 0.78, 0.96) * caust * lowerMask * uStudioCaustics * 0.18;
    }

    // Phases 9-11 ONLY: cinematic underwater volumetric god-rays + fine sunlit ocean caustics
    if (uUnderwaterCaustics > 0.005) {
      // Angled sunbeams pouring from upper surface (matching PDF Pages 12 & 13)
      float rayCoord = (vUv.x - 0.35) * 9.0 + (1.0 - y) * 3.1;
      float rays = pow(max(0.0, 0.5 + 0.5 * sin(rayCoord + sin(uTime * 0.28 + vUv.x * 3.0) * 0.45)), 4.0);
      rays *= smoothstep(0.14, 0.98, y) * smoothstep(0.95, 0.1, abs(vUv.x - 0.48));
      float rays2 = pow(max(0.0, 0.5 + 0.5 * sin(rayCoord * 1.65 - 1.3 + uTime * 0.14)), 5.0) * smoothstep(0.24, 1.0, y);
      col += vec3(0.22, 0.66, 0.94) * (rays * 0.22 + rays2 * 0.14) * uUnderwaterCaustics;

      // Crisp perspective-compressed ocean floor caustics + bright undulating surface underside
      float floorCaust = causticWeb(vec2(vUv.x * 1.9, pow(max(0.001, 1.0 - y), 0.65) * 2.6), uTime * 0.55);
      float floorMask = smoothstep(0.34, 0.0, y);
      float surfaceMask = smoothstep(0.76, 1.0, y);
      float surfCaust = causticWeb(vec2(vUv.x * 2.4, y * 3.2), uTime * 0.75);
      col += vec3(0.28, 0.78, 1.0) * floorCaust * floorMask * 0.38 * uUnderwaterCaustics;
      col += vec3(0.42, 0.86, 1.0) * surfCaust * surfaceMask * 0.32 * uUnderwaterCaustics;
    }

    gl_FragColor = vec4(col, 1.0);
  }
`;

export const EnvironmentRig: React.FC<EnvironmentRigProps> = ({ timelineRef }) => {
  const { gl, scene } = useThree();
  const backdropMatRef = useRef<THREE.ShaderMaterial>(null);
  const keyLightRef = useRef<THREE.DirectionalLight>(null);
  const rimLightRef = useRef<THREE.DirectionalLight>(null);
  const fillLightRef = useRef<THREE.DirectionalLight>(null);
  const ambientRef = useRef<THREE.AmbientLight>(null);
  const causticSpotRef = useRef<THREE.SpotLight>(null);
  const causticTargetObj = useMemo(() => new THREE.Object3D(), []);
  const causticGoboTex = useMemo(() => createCausticGoboTexture(), []);

  useEffect(() => {
    scene.add(causticTargetObj);
    return () => {
      scene.remove(causticTargetObj);
      causticGoboTex.dispose();
    };
  }, [causticGoboTex, causticTargetObj, scene]);

  const initialUniforms = useMemo(
    () => ({
      uTopColor: { value: new THREE.Color('#FFFFFF') },
      uMidColor: { value: new THREE.Color('#F5F7FA') },
      uBottomColor: { value: new THREE.Color('#C4DCEB') },
      uStudioCaustics: { value: 0.65 },
      uUnderwaterCaustics: { value: 0.0 },
      uWaterSplitActive: { value: 0.0 },
      uWaterSplitScreenY: { value: 0.38 },
      uImpactDrama: { value: 0.0 },
      uTime: { value: 0.0 },
    }),
    []
  );

  const _tmpVec = useMemo(() => new THREE.Vector3(), []);

  useFrame(({ camera }) => {
    const { mechanical, pose, elapsed } = timelineRef.current;
    const env = pose.environment;

    gl.toneMappingExposure = env.exposure;
    scene.environmentIntensity = env.envIntensity;

    const mat = backdropMatRef.current;
    if (mat) {
      mat.uniforms.uTopColor.value.set(env.bgTop);
      mat.uniforms.uMidColor.value.set(env.bgMid);
      mat.uniforms.uBottomColor.value.set(env.bgBottom);
      mat.uniforms.uStudioCaustics.value = env.studioCausticFloor;
      mat.uniforms.uUnderwaterCaustics.value = mechanical.causticsIntensity;
      mat.uniforms.uTime.value = elapsed;

      const p = mechanical.progress;
      const splitActive =
        p >= 0.745 && p <= 0.878
          ? Math.min(1, (p - 0.745) / 0.025) * (1 - Math.max(0, (p - 0.858) / 0.02))
          : 0;
      mat.uniforms.uWaterSplitActive.value = splitActive;

      // Dramatic sunlit-dark aquarium sky contrast peaks across water impact (p=0.81..0.87)
      const drama =
        p >= 0.805 && p <= 0.88
          ? Math.min(1, (p - 0.805) / 0.02) * (1 - Math.max(0, (p - 0.86) / 0.02))
          : 0;
      mat.uniforms.uImpactDrama.value = drama;

      if (splitActive > 0.001) {
        _tmpVec.set(0, env.waterSurfaceY, 0).project(camera);
        mat.uniforms.uWaterSplitScreenY.value = THREE.MathUtils.clamp(
          _tmpVec.y * 0.5 + 0.5,
          0.08,
          0.92
        );
      }
    }

    if (keyLightRef.current) {
      // Controlled grazing key light so studio HDRI drives authentic metallic reflections without white dial glare!
      keyLightRef.current.intensity = env.keyLightIntensity * 0.56;
      keyLightRef.current.color.set(env.keyLightColor);
    }
    if (rimLightRef.current) {
      rimLightRef.current.intensity = env.rimLightIntensity * 0.72;
      rimLightRef.current.color.set(env.rimLightColor);
    }
    if (fillLightRef.current) {
      fillLightRef.current.intensity = env.keyLightIntensity * 0.22;
    }
    if (ambientRef.current) {
      // Minimal flat ambient fill preserves deep metallic dark-to-silver steel shadows!
      ambientRef.current.intensity = env.ambientIntensity * 0.22;
    }

    // Real-time animated Voronoi caustic light projected directly onto submerged watch steel, gold & dial!
    // IMPORTANT: Keep spotLight permanently visible (modulate intensity only) so Three.js NEVER recompiles
    // all 16 PBR watch shaders mid-scroll!
    if (causticSpotRef.current) {
      const cInt = Math.max(mechanical.causticsIntensity, mechanical.immersionFraction * 0.75);
      causticSpotRef.current.intensity = cInt > 0.005 ? cInt * 1.95 : 0;
      if (cInt > 0.005) {
        const wx = pose.watchPos[0];
        const wy = pose.watchPos[1];
        const wz = pose.watchPos[2];
        causticSpotRef.current.position.set(
          wx + 0.06 + Math.sin(elapsed * 0.9) * 0.025,
          wy + 0.16,
          wz + 0.10 + Math.cos(elapsed * 0.75) * 0.02
        );
        causticTargetObj.position.set(
          wx + Math.sin(elapsed * 1.1) * 0.006,
          wy,
          wz + Math.cos(elapsed * 0.95) * 0.006
        );
        causticTargetObj.updateMatrixWorld();
        causticGoboTex.offset.set((elapsed * 0.08) % 1, (elapsed * 0.05) % 1);
      }
    }
  });

  return (
    <>
      <mesh frustumCulled={false} renderOrder={-1000}>
        <planeGeometry args={[2, 2]} />
        <shaderMaterial
          ref={backdropMatRef}
          vertexShader={BACKDROP_VERT}
          fragmentShader={BACKDROP_FRAG}
          uniforms={initialUniforms}
          depthTest={false}
          depthWrite={false}
        />
      </mesh>

      {/* Photorealistic 360° Luxury Watch Studio HDRI (adaptive 512px mobile / 1024px desktop) */}
      <Environment
        resolution={
          typeof window !== 'undefined' && window.innerWidth < 768 ? 512 : 1024
        }
        frames={1}
      >
        <mesh scale={36}>
          <sphereGeometry args={[1, 64, 40]} />
          <shaderMaterial
            vertexShader={HDRI_DOME_VERT}
            fragmentShader={HDRI_DOME_FRAG}
            side={THREE.BackSide}
          />
        </mesh>
        {/* Crisp pinpoint studio rim cards for liquid-chrome specular glints without washing out steel! */}
        <Lightformer
          form="rect"
          intensity={2.6}
          color="#FFF6E2"
          scale={[0.75, 8.5, 1]}
          position={[8.0, 2.8, 4.0]}
          rotation={[0, -Math.PI / 2.6, 0.18]}
        />
        <Lightformer
          form="rect"
          intensity={2.3}
          color="#DCEEFF"
          scale={[0.85, 8.0, 1]}
          position={[-8.0, 2.2, 3.8]}
          rotation={[0, Math.PI / 2.6, -0.14]}
        />
        <Lightformer
          form="rect"
          intensity={1.9}
          color="#F4F8FC"
          scale={[4.5, 1.4, 1]}
          position={[0, 3.4, -8.8]}
          rotation={[0.25, 0, 0]}
        />
      </Environment>

      <directionalLight
        ref={keyLightRef}
        position={[0.32, 0.18, 0.14]}
        intensity={1.15}
      />
      <directionalLight ref={rimLightRef} position={[0.24, 0.10, -0.18]} intensity={1.5} />
      <directionalLight ref={fillLightRef} position={[-0.22, -0.05, 0.18]} intensity={0.85} color="#E6F2FC" />
      <ambientLight ref={ambientRef} intensity={0.35} />

      {/* Projected Underwater Voronoi Caustics Gobo SpotLight (decay=0 for stable non-blowout optical ripples!) */}
      <spotLight
        ref={causticSpotRef}
        target={causticTargetObj}
        map={causticGoboTex}
        color="#8CE2FF"
        intensity={0}
        angle={0.55}
        penumbra={0.45}
        decay={0}
        distance={1.5}
      />
    </>
  );
};
