import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import { TimelineEvaluation } from '../../timeline/masterTimeline';
import { createCausticTexture } from '../textures/proceduralTextures';

interface StudioEnvironmentsProps {
  timelineRef: React.MutableRefObject<TimelineEvaluation>;
  elapsedClockRef: React.MutableRefObject<number>;
}

const BACKDROP_VERT = /* glsl */ `
varying vec3 vWorldPos;
varying vec2 vUv;
void main() {
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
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
varying vec3 vWorldPos;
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
  vec3 dir = normalize(vWorldPos - cameraPosition);
  float grad = smoothstep(-0.48, 0.52, dir.y);
  vec3 col = mix(uBottomColor, uTopColor, grad);

  // Subtle dry studio softbox radial glow (used delicately in Blue Optics / Navy Crown dry studios)
  if (uStudioGlow > 0.01) {
    float centerGlow = exp(-dot(dir.xy - vec2(0.04, 0.10), dir.xy - vec2(0.04, 0.10)) * 2.2);
    col += uTopColor * centerGlow * 0.42 * uStudioGlow;
  }

  if (uWaterSplitActive > 0.005) {
    // Exact ray-to-water-mesh-edge horizon slope from cameraPosition so water mesh never forms a double seam
    float dyCam = uWaterSurfaceY - cameraPosition.y;
    float edgeSlope = dyCam / 6.2;
    float aboveWaterMask = smoothstep(-0.004, 0.004, -dyCam);
    float horizon = smoothstep(edgeSlope - 0.005, edgeSlope + 0.005, dir.y) * aboveWaterMask;
    vec3 airCol = mix(vec3(0.84, 0.91, 0.96), uTopColor, 0.78);
    vec3 waterCol = mix(vec3(0.014, 0.115, 0.235), vec3(0.036, 0.245, 0.415), smoothstep(-0.62, 0.0, dir.y));
    vec3 splitCol = mix(waterCol, airCol, horizon);
    col = mix(col, splitCol, clamp(uWaterSplitActive, 0.0, 1.0));
  }

  if (uGodRayIntensity > 0.01) {
    float shaftA = clamp(0.5 + 0.5 * rayNoise(vec2(dir.x * 2.1 - dir.y * 0.62, dir.y * 0.5)), 0.0, 1.0);
    float shaftB = clamp(0.5 + 0.5 * rayNoise(vec2(dir.x * 3.4 - dir.y * 0.85 + 1.4, dir.y * 0.65)), 0.0, 1.0);
    float shaftC = clamp(0.5 + 0.5 * rayNoise(vec2(dir.x * 5.2 - dir.y * 1.15 - 0.8, dir.y * 0.8)), 0.0, 1.0);
    float combined = pow(shaftA, 2.8) * 0.58 + pow(shaftB, 3.4) * 0.44 + pow(shaftC, 4.2) * 0.28;
    float topMask = smoothstep(-0.55, 0.72, dir.y) * exp(-abs(dir.x + 0.08) * 0.65);
    col += vec3(0.16, 0.62, 0.96) * combined * topMask * uGodRayIntensity * 1.12;
  }

  gl_FragColor = vec4(invertACES(col, uExposure), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

// High-contrast luxury horology HDR studio light-tent:
// Deep charcoal-navy negative-fill enclosure (~65% dark studio space) sculpted by crisp, high-intensity
// softbox ribbons so 904L steel, 18 ct yellow gold, sunray dial & blue Cerachrom reflect jewel-like depth.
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

  // Deep studio negative-fill gradient (sculpts contrast without turning silver rhodium & steel into dark charcoal)
  vec3 col = mix(vec3(0.055, 0.075, 0.110), vec3(0.165, 0.205, 0.265), smoothstep(-0.40, 0.85, d.y));

  // Crisp horizon dark flag band (sculpts vertical brushed steel lugs & bracelet links with dark silver contrast)
  float horizonDark = exp(-pow((d.y + 0.03) * 5.8, 2.0)) * smoothstep(-0.2, 0.4, -d.z + 0.5);
  col = mix(col, vec3(0.024, 0.032, 0.048), horizonDark * 0.56);

  // Side architectural gobos (sharpen lug chamfers & bracelet shoulders)
  float sideFlag = exp(-pow((abs(d.x) - 0.72) * 6.0, 2.0)) * smoothstep(-0.4, 0.65, d.y);
  col = mix(col, vec3(0.022, 0.032, 0.050), sideFlag * 0.64);

  // Broad warm-neutral front bounce (gives front-facing 18ct gold crown luminous warmth & keeps rhodium bright)
  float frontBounce = pow(max(0.0001, dot(d, normalize(vec3(0.0, 0.20, 0.98)))), 2.2);
  col += vec3(0.32, 0.31, 0.28) * frontBounce;

  // Sharp narrow overhead softbox strip (clean crisp specular ribbon across curved bezel & crystal edge, NOT full-sky haze)
  float topRibbon = exp(-pow(d.z * 3.8, 2.0)) * smoothstep(0.62, 0.95, d.y);
  col += vec3(1.12, 1.18, 1.26) * topRibbon * 0.88;

  // Focused front-upper key diffuser (lights crown face warm 18ct gold & crisp front bevels without washing dial blue)
  float frontDiff = pow(max(0.0001, dot(d, normalize(vec3(0.14, 0.34, 0.93)))), 11.0);
  col += vec3(1.10, 0.98, 0.76) * frontDiff * 1.04;

  // Bright rear-centered studio fill (lights Calibre 3235 rhodium bridges & rotor crisp silver in Phase 05-06)
  float rearDiff = pow(max(0.0001, dot(d, normalize(vec3(-0.08, 0.22, -0.97)))), 4.2);
  col += vec3(1.05, 1.10, 1.18) * rearDiff * 1.28;

  // Front-left crisp cool silver strip (highlights brushed 904L Oystersteel lugs & outer links)
  float leftLobe = pow(max(0.0001, dot(d, normalize(vec3(-0.72, 0.44, 0.54)))), 10.0);
  col += vec3(0.95, 1.04, 1.18) * leftLobe * 1.15;

  // Front-right warm champagne diffuser (gives 18ct yellow gold warm luminous Rolex richness)
  float rightLobe = pow(max(0.0001, dot(d, normalize(vec3(0.70, 0.44, 0.56)))), 10.0);
  col += vec3(1.32, 1.04, 0.58) * rightLobe * 1.22;

  // Subtle cool underside bounce (keeps bottom bracelet chamfers readable without killing dark shadows)
  float tableBounce = pow(max(0.0001, dot(d, normalize(vec3(0.0, -0.82, 0.57)))), 4.0);
  col += vec3(0.14, 0.19, 0.26) * tableBounce * 0.65;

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
uniform sampler2D uCausticMap;
varying vec2 vUv;

void main() {
  if (uOpacity <= 0.005) discard;
  vec2 p = (vUv - 0.5) * 4.2;
  float rDist = length(p);
  float causticFade = 1.0 - smoothstep(0.24, 0.72, rDist);
  float edgeFade = 1.0 - smoothstep(0.56, 1.05, rDist);
  vec2 cUv1 = p * 3.4 + vec2(uTime * 0.015, -uTime * 0.010);
  vec2 cUv2 = p * 5.2 - vec2(uTime * 0.012, uTime * 0.014);
  float cA = texture2D(uCausticMap, cUv1).r;
  float cB = texture2D(uCausticMap, cUv2).r;
  float pat = pow(clamp(cA * 0.62 + cB * 0.48, 0.0, 1.0), 1.45);
  // Subtle contact shadow directly beneath horizontal watch case & bracelet
  float contactShadow = 1.0 - smoothstep(0.02, 0.16, length(p * vec2(0.85, 2.1)));
  vec3 studioFloor = mix(vec3(0.84, 0.90, 0.96), vec3(1.04, 1.06, 1.08), pat * causticFade);
  studioFloor = mix(studioFloor, vec3(0.46, 0.54, 0.64), contactShadow * 0.52);
  // Full 1.0 opacity over inner watch footprint prevents submerged bracelet HDR highlights bleeding through on 9:16 portrait
  float floorAlpha = edgeFade * smoothstep(0.01, 0.12, uOpacity);
  gl_FragColor = vec4(studioFloor, floorAlpha);
  #include <colorspace_fragment>
}
`;

export const StudioEnvironments: React.FC<StudioEnvironmentsProps> = ({
  timelineRef,
  elapsedClockRef,
}) => {
  const { scene, gl, camera } = useThree();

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

  const floorCausticTex = useMemo(() => createCausticTexture(), []);

  const floorUniforms = useMemo(
    () => ({
      uOpacity: { value: 1.0 },
      uTime: { value: 0 },
      uExposure: { value: 1.02 },
      uBaseColor: { value: new THREE.Color('#C4DCEB') },
      uCausticMap: { value: floorCausticTex },
    }),
    [floorCausticTex]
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
    // Pre-compile engineering shadow catcher & floor materials on mount to avoid mid-scroll compile stall
    const ef = engFloorRef.current;
    if (ef) {
      const prev = ef.visible;
      ef.visible = true;
      try {
        gl.compile(scene, camera);
      } catch {
        // Ignore unmount compile error
      }
      ef.visible = prev;
    }
    return () => {
      floorCausticTex.dispose();
      backdropMat.dispose();
      envDomeMat.dispose();
      floorCausticMat.dispose();
    };
  }, [gl, scene, camera, floorCausticTex, backdropMat, envDomeMat, floorCausticMat]);

  useFrame(() => {
    const ev = timelineRef.current;
    const t = elapsedClockRef.current;

    backdropUniforms.uTopColor.value.set(ev.bgTopColor);
    backdropUniforms.uBottomColor.value.set(ev.bgBottomColor);
    const splitFade =
      ev.waterVisible && ev.p < 0.865
        ? Math.min(1, Math.max(0, (ev.p - 0.755) / 0.022)) *
          (1 - Math.min(1, Math.max(0, (ev.p - 0.835) / 0.03)))
        : 0;
    backdropUniforms.uWaterSplitActive.value = splitFade;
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
        rimLightRef.current.intensity = ev.rimLightIntensity * 1.55;
        rimLightRef.current.color.set('#ffe2a8');
        rimLightRef.current.position.set(0.16, 0.09, -0.22);
      } else if (ev.p >= 0.59 && ev.p <= 0.72) {
        // Cool sapphire rim in Phase 07 outlines lugs, fluted bezel & bracelet cleanly without triggering bloom
        rimLightRef.current.intensity = Math.max(0.18, ev.rimLightIntensity * 0.36);
        rimLightRef.current.color.set('#58aae8');
        rimLightRef.current.position.set(0.20, 0.22, -0.26);
      } else if (ev.p >= 0.85) {
        rimLightRef.current.intensity = ev.rimLightIntensity * 1.45;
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
            intensity={1.55}
            color="#ffffff"
            position={[0, 8.2, 2.2]}
            rotation={[Math.PI / 2.2, 0, 0]}
            scale={[9.5, 1.8, 1]}
          />

          {/* Focused warm right accent strip for 18 ct yellow gold */}
          <Lightformer
            form="rect"
            intensity={1.30}
            color="#ffe0a0"
            position={[6.2, 4.4, 3.8]}
            rotation={[0.35, -Math.PI / 2.6, 0]}
            scale={[2.4, 5.6, 1]}
          />

          {/* Focused cool left accent strip */}
          <Lightformer
            form="rect"
            intensity={1.15}
            color="#dcf0ff"
            position={[-6.4, 4.2, 3.8]}
            rotation={[0.35, Math.PI / 2.6, 0]}
            scale={[2.4, 5.6, 1]}
          />
        </group>
      </Environment>

      {/* Backdrop Sphere */}
      <mesh material={backdropMat} renderOrder={-10}>
        <sphereGeometry args={[3.5, 32, 24]} />
      </mesh>

      {/* Phase 01 Dry Studio Tabletop Floor */}
      <mesh
        position={[0, -0.0108, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={floorCausticMat}
      >
        <planeGeometry args={[2.2, 2.2]} />
      </mesh>

      {/* Engineering White Studio Shadow Catcher */}
      <mesh
        ref={engFloorRef}
        position={[0, -0.046, 0]}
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
        shadow-mapSize-width={512}
        shadow-mapSize-height={512}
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
