import * as THREE from 'three'
import { SAPPHIRE_IOR } from './optics'

/**
 * Shared shader uniforms driven per-frame by the water/environment system.
 * Every opaque watch material receives an onBeforeCompile injection so that
 * submersion, underwater attenuation and moving caustics are applied
 * consistently on a per-fragment, world-space basis (the portion of the watch
 * above the waterline stays in "air" look while the submerged part is treated
 * optically ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â brief pages 11 and 15).
 */
export interface SharedUniforms {
  uWaterY: { value: number }
  uUnderwaterMix: { value: number }
  uCausticStrength: { value: number }
  uCausticTint: { value: THREE.Color }
  uTime: { value: number }
  uWaterTint: { value: THREE.Color }
  uScatterColor: { value: THREE.Color }
  uScatterStrength: { value: number }
}

export const sharedUniforms: SharedUniforms = {
  uWaterY: { value: -0.05 },
  uUnderwaterMix: { value: 0 },
  uCausticStrength: { value: 0 },
  uCausticTint: { value: new THREE.Color('#9fd8ff') },
  uTime: { value: 0 },
  uWaterTint: { value: new THREE.Color(0.58, 0.76, 0.88) },
  uScatterColor: { value: new THREE.Color('#0a4a78') },
  uScatterStrength: { value: 0.04 },
}

const CAUSTIC_GLSL = /* glsl */ `
float subCausticPattern(vec2 p, float t) {
  float c = 0.0;
  c += sin(p.x * 9.0 + t * 1.15) * sin(p.y * 7.3 - t * 0.85);
  c += 0.7 * sin((p.x + p.y) * 6.2 - t * 1.6 + sin(p.y * 3.1 + t));
  c += 0.45 * sin(length(p) * 13.0 + t * 2.1);
  c = max(0.0, c * 0.5 + 0.5);
  return pow(c, 3.0);
}
`

const CAUSTIC_VERT = /* glsl */ `
  vec4 subWorld4 = modelMatrix * vec4( transformed, 1.0 );
  #ifdef USE_INSTANCING
    subWorld4 = modelMatrix * instanceMatrix * vec4( transformed, 1.0 );
  #endif
  vSubWorld = subWorld4.xyz;
`

const CAUSTIC_FRAG = /* glsl */ `
  float submerge = clamp( ( uWaterY - vSubWorld.y ) / 0.0015, 0.0, 1.0 ) * uUnderwaterMix;
  if ( submerge > 0.0001 ) {
    float depth = max( 0.0, uWaterY - vSubWorld.y );
    float atten = 1.0 - exp( -depth * 7.0 );
    vec3 outc = gl_FragColor.rgb;
    vec3 attenuated = outc * uWaterTint;
    vec3 scattered = uScatterColor * uScatterStrength * clamp( atten, 0.0, 1.0 );
    vec2 cp = vSubWorld.xz * 240.0 + vec2( vSubWorld.y * 70.0, vSubWorld.x * 12.0 );
    float caus = subCausticPattern( cp, uTime ) * uCausticStrength;
    vec3 res = mix( outc, attenuated + scattered, submerge * clamp( atten * 2.2, 0.0, 1.0 ) );
    res += uCausticTint * caus * submerge * ( 0.22 + 0.78 * clamp( atten, 0.0, 1.0 ) );
    gl_FragColor.rgb = res;
  }
`

/** Marks a material to receive the shared underwater/caustic injection. */
export function applyWaterEffects(material: THREE.Material): THREE.Material {
  const m = material as THREE.MeshStandardMaterial
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uWaterY = sharedUniforms.uWaterY
    shader.uniforms.uUnderwaterMix = sharedUniforms.uUnderwaterMix
    shader.uniforms.uCausticStrength = sharedUniforms.uCausticStrength
    shader.uniforms.uCausticTint = sharedUniforms.uCausticTint
    shader.uniforms.uTime = sharedUniforms.uTime
    shader.uniforms.uWaterTint = sharedUniforms.uWaterTint
    shader.uniforms.uScatterColor = sharedUniforms.uScatterColor
    shader.uniforms.uScatterStrength = sharedUniforms.uScatterStrength
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSubWorld;')
      .replace('#include <project_vertex>', CAUSTIC_VERT + '\n#include <project_vertex>')
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vSubWorld;
        uniform float uWaterY; uniform float uUnderwaterMix; uniform float uCausticStrength;
        uniform vec3 uCausticTint; uniform float uTime; uniform vec3 uWaterTint;
        uniform vec3 uScatterColor; uniform float uScatterStrength;
        ${CAUSTIC_GLSL}`,
      )
      .replace('#include <dithering_fragment>', CAUSTIC_FRAG + '\n#include <dithering_fragment>')
  }
  m.customProgramCacheKey = () => 'submarine-water-' + m.uuid
  return m
}

export interface WatchMaterials {
  steelBrushed: THREE.MeshPhysicalMaterial
  steelPolished: THREE.MeshPhysicalMaterial
  steelMovement: THREE.MeshStandardMaterial
  rhodium: THREE.MeshStandardMaterial
  goldPolished: THREE.MeshPhysicalMaterial
  goldBrushed: THREE.MeshPhysicalMaterial
  goldHands: THREE.MeshPhysicalMaterial
  brassGears: THREE.MeshStandardMaterial
  ceramicBlue: THREE.MeshPhysicalMaterial
  ceramicBlueBright: THREE.MeshPhysicalMaterial
  dialSunray: THREE.MeshPhysicalMaterial
  lume: THREE.MeshStandardMaterial
  lumeSeconds: THREE.MeshStandardMaterial
  sapphire: THREE.MeshPhysicalMaterial
  cyclops: THREE.MeshPhysicalMaterial
  dateWheel: THREE.MeshStandardMaterial
  rubberSeal: THREE.MeshStandardMaterial
  ruby: THREE.MeshPhysicalMaterial
  darkInternal: THREE.MeshStandardMaterial
  brushedCaseback: THREE.MeshPhysicalMaterial
}

export function createWatchMaterials(sunrayTexture: THREE.Texture | null): WatchMaterials {
  const steelBrushed = applyWaterEffects(
    new THREE.MeshPhysicalMaterial({
      color: '#9fa6ae',
      metalness: 1,
      roughness: 0.42,
      
      envMapIntensity: 1.0,
    }),
  ) as THREE.MeshPhysicalMaterial

  const steelPolished = applyWaterEffects(
    new THREE.MeshPhysicalMaterial({
      color: '#e8ebef',
      metalness: 1,
      roughness: 0.09,
      clearcoat: 0.25,
      clearcoatRoughness: 0.18,
      envMapIntensity: 1.4,
    }),
  ) as THREE.MeshPhysicalMaterial

  const steelMovement = applyWaterEffects(
    new THREE.MeshStandardMaterial({ color: '#b9bec6', metalness: 1, roughness: 0.42, envMapIntensity: 0.9 }),
  ) as THREE.MeshStandardMaterial

  const rhodium = applyWaterEffects(
    new THREE.MeshStandardMaterial({ color: '#d8dde4', metalness: 1, roughness: 0.28, envMapIntensity: 1.0 }),
  ) as THREE.MeshStandardMaterial

  const goldPolished = applyWaterEffects(
    new THREE.MeshPhysicalMaterial({
      color: '#f2c979',
      metalness: 1,
      roughness: 0.13,
      clearcoat: 0.2,
      clearcoatRoughness: 0.2,
      envMapIntensity: 1.35,
    }),
  ) as THREE.MeshPhysicalMaterial

  const goldBrushed = applyWaterEffects(
    new THREE.MeshPhysicalMaterial({
      color: '#e2b968',
      metalness: 1,
      roughness: 0.32,
      envMapIntensity: 1.2,
    }),
  ) as THREE.MeshPhysicalMaterial

  const goldHands = applyWaterEffects(
    new THREE.MeshPhysicalMaterial({
      color: '#e9c477',
      metalness: 1,
      roughness: 0.14,
      clearcoat: 0.3,
      envMapIntensity: 1.4,
    }),
  ) as THREE.MeshPhysicalMaterial

  const brassGears = applyWaterEffects(
    new THREE.MeshStandardMaterial({ color: '#d3a94f', metalness: 1, roughness: 0.34, envMapIntensity: 1.0 }),
  ) as THREE.MeshStandardMaterial

  const ceramicBlue = applyWaterEffects(
    new THREE.MeshPhysicalMaterial({
      color: '#123d8c',
      metalness: 0,
      roughness: 0.07,
      clearcoat: 0.85,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.5,
      sheen: 0.2,
      sheenColor: new THREE.Color('#2a63c8'),
    }),
  ) as THREE.MeshPhysicalMaterial

  const ceramicBlueBright = ceramicBlue.clone()
  ceramicBlueBright.color = new THREE.Color('#123a8a')
  ceramicBlueBright.clearcoat = 0.65
  ceramicBlueBright.envMapIntensity = 0.85

  const dialSunray = applyWaterEffects(
    new THREE.MeshPhysicalMaterial({
      color: '#ffffff',
      map: sunrayTexture,
      roughnessMap: sunrayTexture,
      metalness: 0.42,
      roughness: 0.5,
      clearcoat: 0.55,
      clearcoatRoughness: 0.22,
      envMapIntensity: 1.15,
    }),
  ) as THREE.MeshPhysicalMaterial

  const lume = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    emissive: new THREE.Color('#56cfff'),
    emissiveIntensity: 0.0,
    roughness: 0.25,
    metalness: 0,
  })

  const lumeSeconds = lume.clone()

  const sapphire = new THREE.MeshPhysicalMaterial({
    color: '#f0f6fc',
    metalness: 0,
    roughness: 0.02,
    transparent: true,
    opacity: 0.18,
    transmission: 0.92,
    thickness: 0.002,
    ior: 1.76,
    envMapIntensity: 0.75,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    reflectivity: 0.8,
  })

  const cyclops = new THREE.MeshPhysicalMaterial({
    color: '#f5f9fd',
    metalness: 0,
    roughness: 0.015,
    transparent: true,
    opacity: 0.25,
    transmission: 0.94,
    thickness: 0.003,
    ior: 1.76,
    envMapIntensity: 0.9,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
  })

  const dateWheel = applyWaterEffects(
    new THREE.MeshStandardMaterial({ color: '#f4f4ef', metalness: 0, roughness: 0.55, envMapIntensity: 0.8 }),
  ) as THREE.MeshStandardMaterial

  const rubberSeal = applyWaterEffects(
    new THREE.MeshStandardMaterial({ color: '#15161a', metalness: 0, roughness: 0.72, envMapIntensity: 0.5 }),
  ) as THREE.MeshStandardMaterial

  const ruby = applyWaterEffects(
    new THREE.MeshPhysicalMaterial({
      color: '#9b1030',
      metalness: 0,
      roughness: 0.08,
      clearcoat: 1,
      clearcoatRoughness: 0.05,
      envMapIntensity: 1.3,
      transmission: 0.25,
      thickness: 0.0004,
    }),
  ) as THREE.MeshPhysicalMaterial

  const darkInternal = applyWaterEffects(
    new THREE.MeshStandardMaterial({ color: '#2c3036', metalness: 0.7, roughness: 0.6, envMapIntensity: 0.4 }),
  ) as THREE.MeshStandardMaterial

  const brushedCaseback = steelBrushed.clone()

  return {
    steelBrushed,
    steelPolished,
    steelMovement,
    rhodium,
    goldPolished,
    goldBrushed,
    goldHands,
    brassGears,
    ceramicBlue,
    ceramicBlueBright,
    dialSunray,
    lume,
    lumeSeconds,
    sapphire,
    cyclops,
    dateWheel,
    rubberSeal,
    ruby,
    darkInternal,
    brushedCaseback,
  }
}













