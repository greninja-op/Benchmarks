import * as THREE from 'three'

/**
 * PBR material set for the Submariner Date 126613LB (yellow Rolesor).
 *
 * - brushed steel with anisotropy for case/bracelet outer links
 * - polished yellow gold for crown, bezel teeth accents? (no — gold for
 *   center links, hands, crown, hour-marker surrounds)
 * - glossy blue ceramic for the bezel insert
 * - dielectric sapphire (IOR 1.76) for crystal + Cyclops
 * - Chromalight-blue lume for the inserts only
 *
 * A procedural caustics term is injected into the metals/ceramic/dial via
 * onBeforeCompile so underwater light play is derived from a single shared
 * uniform state (fully reversible, driven by scroll progress).
 */

export const causticsUniforms = {
  uCausticsTime: { value: 0 },
  uCausticsIntensity: { value: 0 },
  uCausticsColor: { value: new THREE.Color('#7fd4ff') },
}

const CAUSTIC_GLSL = /* glsl */ `
float submarinerCaustic(vec2 p, float t) {
  vec2 i = p;
  float c = 1.0;
  float inten = 0.005;
  for (int n = 0; n < 4; n++) {
    float tt = t * (1.0 - (3.5 / float(n + 1)));
    i = p + vec2(cos(tt - i.x) + sin(tt + i.y), sin(tt - i.y) + cos(tt + i.x));
    c += 1.0 / length(vec2(p.x / (sin(i.x + tt) / inten), p.y / (cos(i.y + tt) / inten)));
  }
  c /= 4.0;
  c = 1.17 - pow(c, 1.4);
  return clamp(pow(abs(c), 8.0), 0.0, 1.0);
}
`

/** Injects world-space procedural caustics into a physical/standard material. */
export function applyCaustics(mat: THREE.Material, gain = 1): void {
  const gainUniform = { value: gain }
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uCausticsTime = causticsUniforms.uCausticsTime
    shader.uniforms.uCausticsIntensity = causticsUniforms.uCausticsIntensity
    shader.uniforms.uCausticsColor = causticsUniforms.uCausticsColor
    shader.uniforms.uCausticsGain = gainUniform

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        varying vec3 vCausticPos;`,
      )
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec4 causticWorld = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
        #else
          vec4 causticWorld = modelMatrix * vec4(transformed, 1.0);
        #endif
        vCausticPos = causticWorld.xyz;`,
      )

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        varying vec3 vCausticPos;
        uniform float uCausticsTime;
        uniform float uCausticsIntensity;
        uniform float uCausticsGain;
        uniform vec3 uCausticsColor;
        ${CAUSTIC_GLSL}`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        /* glsl */ `#include <emissivemap_fragment>
        {
          float causticV = submarinerCaustic(vCausticPos.xy * 55.0, uCausticsTime);
          totalEmissiveRadiance += uCausticsColor * causticV * uCausticsIntensity * uCausticsGain;
        }`,
      )
  }
  mat.customProgramCacheKey = () => 'caustics'
}

export function createMaterials() {
  const steel = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#c7ccd2'),
    metalness: 1,
    roughness: 0.34,
    anisotropy: 0.55,
    anisotropyRotation: Math.PI / 2,
  })
  applyCaustics(steel)

  const steelBright = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#d4d9de'),
    metalness: 1,
    roughness: 0.17,
  })
  applyCaustics(steelBright)

  const gold = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#f3c15f'),
    metalness: 1,
    roughness: 0.2,
  })
  applyCaustics(gold)

  const goldBrushed = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#eab84f'),
    metalness: 1,
    roughness: 0.3,
    anisotropy: 0.45,
    anisotropyRotation: Math.PI / 2,
  })
  applyCaustics(goldBrushed)

  const ceramic = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#0f5fae'),
    metalness: 0.08,
    roughness: 0.26,
    clearcoat: 0.7,
    clearcoatRoughness: 0.28,
  })
  applyCaustics(ceramic, 0.7)

  const sapphire = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#ffffff'),
    metalness: 0,
    roughness: 0.03,
    transmission: 1,
    ior: 1.76,
    thickness: 0.0016,
    specularIntensity: 1,
    envMapIntensity: 1.3,
  })

  const lume = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#dcedf8'),
    roughness: 0.55,
    metalness: 0,
    emissive: new THREE.Color('#56cfff'),
    emissiveIntensity: 0.12,
  })

  const rubber = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#14171c'),
    roughness: 0.94,
    metalness: 0,
  })

  const brass = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#c9a24b'),
    metalness: 1,
    roughness: 0.36,
  })
  applyCaustics(brass)

  const rhodium = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#d7dbe0'),
    metalness: 1,
    roughness: 0.3,
  })
  applyCaustics(rhodium)

  const darkMetal = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#6e7680'),
    metalness: 1,
    roughness: 0.42,
  })
  applyCaustics(darkMetal)

  const handSteel = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#e6e9ec'),
    metalness: 1,
    roughness: 0.12,
  })

  return {
    steel,
    steelBright,
    gold,
    goldBrushed,
    ceramic,
    sapphire,
    lume,
    rubber,
    brass,
    rhodium,
    darkMetal,
    handSteel,
  }
}

export type Materials = ReturnType<typeof createMaterials>
