import * as THREE from 'three';
import {
  makeBrushedGoldTexture,
  makeBrushedTexture,
  makeDialTexture,
  makeGenevaTexture,
  makeGlowTexture,
  makePerlageTexture,
  makeSunburstTexture,
} from './textures';

/**
 * Shared uniforms bridge the scroll timeline to every PBR material.
 * Water absorption is evaluated in world space against the shared y=0 surface,
 * so a partially immersed watch is treated correctly per fragment.
 */
export interface WatchUniforms {
  uTime: { value: number };
  uWaterMix: { value: number };
  uCaustic: { value: number };
  uWaterTint: { value: THREE.Color };
  uWaterFog: { value: THREE.Color };
  uDialBoost: { value: number };
}

export function createWatchUniforms(): WatchUniforms {
  return {
    uTime: { value: 0 },
    uWaterMix: { value: 0 },
    uCaustic: { value: 0 },
    uWaterTint: { value: new THREE.Color(0.62, 0.82, 0.98) },
    uWaterFog: { value: new THREE.Color(0x07518a) },
    uDialBoost: { value: 1 },
  };
}

export type MaterialRole = 'metal' | 'dial' | 'pearl' | 'default';

const CAUSTIC_GLSL = /* glsl */ `
float subCaustic(vec2 uv, float t) {
  float v = 0.0;
  vec2 p = uv;
  for (int i = 0; i < 3; i++) {
    p = mat2(0.80, -0.60, 0.60, 0.80) * p * 1.73 + vec2(0.31 + float(i) * 0.17, 0.13);
    float s1 = sin(p.x + t * 0.72 + sin(p.y * 1.37 + t * 0.43));
    float s2 = sin(p.y * 1.11 - t * 0.61 + sin(p.x * 1.21 - t * 0.37));
    float n = abs(s1 * s2);
    v += pow(1.0 - n, 2.4);
  }
  return v / 3.0;
}
`;

function enhanceMaterial<T extends THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial>(
  mat: T,
  role: MaterialRole,
  uniforms: WatchUniforms,
): T {
  const isDial = role === 'dial';
  mat.customProgramCacheKey = () => `submariner-${role}-v4`;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uTime: uniforms.uTime,
      uWaterMix: uniforms.uWaterMix,
      uCaustic: uniforms.uCaustic,
      uWaterTint: uniforms.uWaterTint,
      uWaterFog: uniforms.uWaterFog,
      uDialBoost: uniforms.uDialBoost,
    });
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vWPos;\nvarying vec3 vLocalPos;',
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vLocalPos = position;
        vec4 subWorld = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          subWorld = instanceMatrix * subWorld;
        #endif
        vWPos = (modelMatrix * subWorld).xyz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vWPos;
        varying vec3 vLocalPos;
        uniform float uTime;
        uniform float uWaterMix;
        uniform float uCaustic;
        uniform vec3 uWaterTint;
        uniform vec3 uWaterFog;
        uniform float uDialBoost;
        ${CAUSTIC_GLSL}`,
      )
      .replace(
        '#include <opaque_fragment>',
        `#include <opaque_fragment>
        ${
          isDial
            ? `
        {
          float dAng = atan(vLocalPos.y, vLocalPos.x);
          float dR = length(vLocalPos.xy);
          float dActive = smoothstep(0.0008, 0.0045, dR);
          vec3 toEye = normalize(cameraPosition - vWPos);
          float vAz = atan(toEye.y, toEye.x);
          // Radial brushed striations catch light in a view-dependent sweep.
          float sweep = pow(clamp(0.5 + 0.5 * cos(dAng - vAz * 1.35 + 0.65), 0.0, 1.0), 4.0);
          float rays = 0.5 + 0.5 * cos(dAng * 210.0 + sin(dAng * 9.0 + 0.3) * 1.1);
          float raysFine = pow(0.5 + 0.5 * cos(dAng * 430.0 + sin(dAng * 13.0) * 0.8), 2.0);
          vec3 sheenCol = mix(vec3(0.02, 0.075, 0.16), vec3(0.19, 0.46, 0.80), sweep);
          gl_FragColor.rgb *= (0.86 + 0.18 * rays * dActive + 0.07 * raysFine * dActive);
          gl_FragColor.rgb += sheenCol * (sweep * 0.46 + sweep * raysFine * 0.2) * dActive * uDialBoost;
        }`
            : ''
        }
        {
          float sub = smoothstep(0.006, -0.012, vWPos.y) * uWaterMix;
          if (sub > 0.001) {
            float depthAbs = clamp(-vWPos.y * 7.5, 0.0, 1.0);
            vec3 absorb = mix(vec3(1.0), uWaterTint, sub * (0.14 + 0.34 * depthAbs));
            gl_FragColor.rgb *= absorb;
            float c1 = subCaustic(vWPos.xy * 44.0 + vec2(vWPos.z * 17.0, vWPos.z * 8.0), uTime * 0.74);
            float c2 = subCaustic(vWPos.xz * 27.0 + vec2(vWPos.y * 14.0, 0.0), uTime * 0.51 + 2.1);
            float cau = (c1 * 0.62 + c2 * 0.38) * uCaustic * sub;
            float luma = max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b));
            gl_FragColor.rgb += cau * vec3(0.44, 0.84, 1.0) * (0.11 + 0.26 * luma);
            float dist = length(cameraPosition - vWPos);
            float fog = smoothstep(0.12, 1.35, dist) * sub * 0.42;
            vec3 fogCol = uWaterFog * (0.5 + 0.5 * exp(-depthAbs * 1.1));
            gl_FragColor.rgb = mix(gl_FragColor.rgb, fogCol, fog);
          }
        }`,
      );
  };
  mat.needsUpdate = true;
  return mat;
}

export interface WatchMaterials {
  steelBrushed: THREE.MeshPhysicalMaterial;
  steelPolished: THREE.MeshPhysicalMaterial;
  goldPolished: THREE.MeshPhysicalMaterial;
  goldBrushed: THREE.MeshPhysicalMaterial;
  goldSatin: THREE.MeshPhysicalMaterial;
  ceramic: THREE.MeshPhysicalMaterial;
  dial: THREE.MeshPhysicalMaterial;
  lume: THREE.MeshStandardMaterial;
  lumeSoft: THREE.MeshStandardMaterial;
  seal: THREE.MeshStandardMaterial;
  ruby: THREE.MeshPhysicalMaterial;
  blackenedSteel: THREE.MeshStandardMaterial;
  datePaper: THREE.MeshStandardMaterial;
  crystal: THREE.MeshPhysicalMaterial;
  lensGlass: THREE.MeshPhysicalMaterial;
  crystalGasket: THREE.MeshStandardMaterial;
  // Movement-side reusable finishes.
  movementSteel: THREE.MeshPhysicalMaterial;
  movementBrushed: THREE.MeshPhysicalMaterial;
  movementGold: THREE.MeshPhysicalMaterial;
  movementBrushedGold: THREE.MeshPhysicalMaterial;
  perlage: THREE.MeshPhysicalMaterial;
  geneva: THREE.MeshPhysicalMaterial;
  sunburstSteel: THREE.MeshPhysicalMaterial;
  sunburstGold: THREE.MeshPhysicalMaterial;
  all: THREE.Material[];
  glowTexture: THREE.Texture;
  dialTexture: THREE.Texture;
}

export function createWatchMaterials(uniforms: WatchUniforms): WatchMaterials {
  const brushed = makeBrushedTexture('horizontal', 7);
  brushed.repeat.set(2.5, 2.5);
  const brushedFine = makeBrushedTexture('horizontal', 19);
  brushedFine.repeat.set(4, 3);
  const brushedGold = makeBrushedGoldTexture();
  brushedGold.repeat.set(2, 2);
  const sunburst = makeSunburstTexture(13);
  const perlageTex = makePerlageTexture();
  const genevaTex = makeGenevaTexture();
  const dialTexture = makeDialTexture();
  const glowTexture = makeGlowTexture();
  const all: THREE.Material[] = [];

  const reg = <T extends THREE.Material>(m: T) => {
    all.push(m);
    return m;
  };

  const steelBrushed = reg(
    enhanceMaterial(
      new THREE.MeshPhysicalMaterial({
        name: 'Oystersteel_Brushed',
        color: 0xabb2ba,
        metalness: 1,
        roughness: 0.35,
        roughnessMap: brushed,
        bumpMap: brushed,
        bumpScale: 0.05,
        anisotropy: 0.42,
        anisotropyRotation: 0,
        envMapIntensity: 1.08,
      }),
      'metal',
      uniforms,
    ),
  );

  const steelPolished = reg(
    enhanceMaterial(
      new THREE.MeshPhysicalMaterial({
        name: 'Oystersteel_Polished',
        color: 0xe2e7eb,
        metalness: 1,
        roughness: 0.06,
        envMapIntensity: 1.32,
      }),
      'metal',
      uniforms,
    ),
  );

  const goldPolished = reg(
    enhanceMaterial(
      new THREE.MeshPhysicalMaterial({
        name: '18ct_YellowGold_Polished',
        color: 0xd6a04e,
        metalness: 1,
        roughness: 0.055,
        envMapIntensity: 1.4,
      }),
      'metal',
      uniforms,
    ),
  );

  const goldBrushed = reg(
    enhanceMaterial(
      new THREE.MeshPhysicalMaterial({
        name: '18ct_YellowGold_Brushed',
        color: 0xcf9d4f,
        metalness: 1,
        roughness: 0.28,
        roughnessMap: brushedGold,
        bumpMap: brushedGold,
        bumpScale: 0.035,
        anisotropy: 0.52,
        anisotropyRotation: 0,
        envMapIntensity: 1.22,
      }),
      'metal',
      uniforms,
    ),
  );

  const goldSatin = reg(
    enhanceMaterial(
      new THREE.MeshPhysicalMaterial({
        name: '18ct_YellowGold_Satin',
        color: 0xc7974e,
        metalness: 1,
        roughness: 0.42,
        envMapIntensity: 1.05,
      }),
      'metal',
      uniforms,
    ),
  );

  const ceramic = reg(
    enhanceMaterial(
      new THREE.MeshPhysicalMaterial({
        name: 'Blue_Cerachrom',
        color: 0x062c63,
        metalness: 0.12,
        roughness: 0.065,
        clearcoat: 1,
        clearcoatRoughness: 0.026,
        envMapIntensity: 1.32,
        specularIntensity: 1,
      }),
      'pearl',
      uniforms,
    ),
  );

  const dial = reg(
    enhanceMaterial(
      new THREE.MeshPhysicalMaterial({
        name: 'RoyalBlue_Sunray_Dial',
        color: 0xffffff,
        map: dialTexture,
        metalness: 0.3,
        roughness: 0.29,
        clearcoat: 0.32,
        clearcoatRoughness: 0.26,
        envMapIntensity: 0.86,
      }),
      'dial',
      uniforms,
    ),
  );

  const lume = reg(
    new THREE.MeshStandardMaterial({
      name: 'Chromalight_Lume',
      color: 0xe9eee9,
      roughness: 0.52,
      metalness: 0.0,
      emissive: new THREE.Color(0x56cfff),
      emissiveIntensity: 0,
    }),
  );

  const lumeSoft = reg(
    new THREE.MeshStandardMaterial({
      name: 'Chromalight_Pip',
      color: 0xeef2ee,
      roughness: 0.38,
      metalness: 0.0,
      emissive: new THREE.Color(0x56cfff),
      emissiveIntensity: 0,
    }),
  );

  const seal = reg(
    new THREE.MeshStandardMaterial({
      name: 'EPDM_Seals',
      color: 0x0a0c0f,
      roughness: 0.62,
      metalness: 0.06,
    }),
  );

  const ruby = reg(
    enhanceMaterial(
      new THREE.MeshPhysicalMaterial({
        name: 'Synthetic_Ruby_Jewel',
        color: 0xa7153c,
        metalness: 0.15,
        roughness: 0.1,
        clearcoat: 1,
        clearcoatRoughness: 0.06,
        emissive: new THREE.Color(0x35000c),
        emissiveIntensity: 0.35,
        envMapIntensity: 1.5,
      }),
      'pearl',
      uniforms,
    ),
  );

  const blackenedSteel = reg(
    new THREE.MeshStandardMaterial({
      name: 'Darkened_Steel',
      color: 0x1c2229,
      metalness: 0.9,
      roughness: 0.38,
    }),
  );

  const datePaper = reg(
    new THREE.MeshStandardMaterial({
      name: 'Date_Disc_Ivory',
      color: 0xffffff,
      roughness: 0.58,
      metalness: 0,
    }),
  );

  // Sapphire crystal optical overlay: a dielectric Fresnel/clearcoat shell with
  // sapphire IOR 1.76. Refraction/magnification at the date is carried by the
  // dedicated render-target Cyclops optics; keeping the main crystal out of the
  // transmission pass avoids a second full scene render and cuts draw calls in half.
  const crystal = reg(
    new THREE.MeshPhysicalMaterial({
      name: 'Sapphire_Crystal',
      color: 0x9fc6dd,
      metalness: 0,
      roughness: 0.018,
      ior: 1.76,
      clearcoat: 1,
      clearcoatRoughness: 0.012,
      envMapIntensity: 2.35,
      specularIntensity: 1.0,
      transparent: true,
      opacity: 0.22,
      blending: THREE.NormalBlending,
      depthWrite: false,
      side: THREE.FrontSide,
    }),
  );

  // Cyclops low-roughness optical glass; its magnification is supplied by a
  // dedicated render target camera behind an actual domed lens.
  const lensGlass = reg(
    new THREE.MeshPhysicalMaterial({
      name: 'Cyclops_Optical_Glass',
      color: 0xd9f4ff,
      metalness: 0,
      roughness: 0.018,
      ior: 1.76,
      clearcoat: 1,
      clearcoatRoughness: 0.01,
      envMapIntensity: 1.55,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
      side: THREE.FrontSide,
      blending: THREE.AdditiveBlending,
    }),
  );

  const crystalGasket = reg(
    new THREE.MeshStandardMaterial({
      name: 'Crystal_Gasket',
      color: 0x11161b,
      roughness: 0.5,
      metalness: 0.1,
    }),
  );

  const movementSteel = reg(
    enhanceMaterial(
      new THREE.MeshPhysicalMaterial({
        name: 'Movement_Nickel_Satin',
        color: 0xd3d8dd,
        metalness: 1,
        roughness: 0.23,
        envMapIntensity: 1.1,
      }),
      'metal',
      uniforms,
    ),
  );
  const movementBrushed = reg(
    enhanceMaterial(
      new THREE.MeshPhysicalMaterial({
        name: 'Movement_Geneva_Stripes',
        color: 0xd5dadd,
        metalness: 1,
        roughness: 0.3,
        roughnessMap: genevaTex,
        bumpMap: genevaTex,
        bumpScale: 0.12,
        envMapIntensity: 1.16,
      }),
      'metal',
      uniforms,
    ),
  );
  const movementGold = reg(
    enhanceMaterial(
      new THREE.MeshPhysicalMaterial({
        name: 'Movement_Gold',
        color: 0xe6b562,
        metalness: 1,
        roughness: 0.17,
        envMapIntensity: 1.4,
      }),
      'metal',
      uniforms,
    ),
  );
  const movementBrushedGold = reg(
    enhanceMaterial(
      new THREE.MeshPhysicalMaterial({
        name: 'Movement_Gold_Brushed',
        color: 0xdca956,
        metalness: 1,
        roughness: 0.25,
        roughnessMap: brushedGold,
        bumpMap: brushedGold,
        bumpScale: 0.04,
        envMapIntensity: 1.32,
      }),
      'metal',
      uniforms,
    ),
  );
  const perlage = reg(
    enhanceMaterial(
      new THREE.MeshPhysicalMaterial({
        name: 'Movement_Perlage',
        color: 0xc9ced3,
        metalness: 1,
        roughness: 0.34,
        roughnessMap: perlageTex,
        bumpMap: perlageTex,
        bumpScale: 0.09,
        envMapIntensity: 1.12,
      }),
      'metal',
      uniforms,
    ),
  );
  const geneva = movementBrushed;
  const sunburstSteel = reg(
    enhanceMaterial(
      new THREE.MeshPhysicalMaterial({
        name: 'Sunburst_Oystersteel',
        color: 0xe9ecef,
        metalness: 0.72,
        roughness: 0.33,
        roughnessMap: sunburst,
        bumpMap: sunburst,
        bumpScale: 0.045,
        envMapIntensity: 1.22,
      }),
      'metal',
      uniforms,
    ),
  );
  const sunburstGold = reg(
    enhanceMaterial(
      new THREE.MeshPhysicalMaterial({
        name: 'Sunburst_Gold',
        color: 0xddae65,
        metalness: 1,
        roughness: 0.24,
        roughnessMap: sunburst,
        bumpMap: sunburst,
        bumpScale: 0.04,
        envMapIntensity: 1.32,
      }),
      'metal',
      uniforms,
    ),
  );

  return {
    steelBrushed,
    steelPolished,
    goldPolished,
    goldBrushed,
    goldSatin,
    ceramic,
    dial,
    lume,
    lumeSoft,
    seal,
    ruby,
    blackenedSteel,
    datePaper,
    crystal,
    lensGlass,
    crystalGasket,
    movementSteel,
    movementBrushed,
    movementGold,
    movementBrushedGold,
    perlage,
    geneva,
    sunburstSteel,
    sunburstGold,
    all,
    glowTexture,
    dialTexture,
  };
}

let numeralMatCache: Map<string, THREE.MeshStandardMaterial> | null = null;

/** Gold-filled applied bezel numeral using a procedural alpha plate. */
export function getNumeralMaterial(label: string, texture: THREE.Texture) {
  if (!numeralMatCache) numeralMatCache = new Map();
  const existing = numeralMatCache.get(label);
  if (existing) return existing;
  const mat = new THREE.MeshStandardMaterial({
    name: `Bezel_Numeral_${label}`,
    color: 0xf6cf87,
    metalness: 0.94,
    roughness: 0.22,
    map: texture,
    alphaMap: texture,
    transparent: true,
    alphaTest: 0.16,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    envMapIntensity: 1.35,
  });
  numeralMatCache.set(label, mat);
  return mat;
}

export function disposeMaterials(m: WatchMaterials) {
  m.all.forEach((mat) => mat.dispose());
}
