import * as THREE from 'three';
import {
  makeDialTextures,
  makeBezelTexture,
  makeDateDiscTexture,
  makePerlageTexture,
  makeRotorTexture,
  makeBrushedTexture,
  makeCrownCapTexture,
} from './textures';

/** Shared shader uniforms for caustic injection (scene updates per frame). */
export const causticUniforms = {
  uCaustic: { value: 0 },
  uTime: { value: 0 },
};

const CAUSTIC_GLSL = /* glsl */ `
uniform float uCaustic;
uniform float uTime;
varying vec3 vCausticWorld;
float causticPattern(vec3 p, float t) {
  float c = 0.0;
  c += sin(p.x * 430.0 + t * 1.25 + sin(p.z * 310.0 + t * 0.7));
  c += sin(p.z * 370.0 - t * 1.05 + sin(p.y * 340.0 + t * 0.9));
  c += sin((p.x + p.z) * 260.0 + t * 0.6 + sin(p.y * 190.0 - t * 1.35));
  c = c / 3.0 * 0.5 + 0.5;
  return pow(c, 3.0);
}
`;

/** Inject moving caustic light into a MeshPhysicalMaterial (emissive term). */
function addCaustics(mat: THREE.MeshPhysicalMaterial) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uCaustic = causticUniforms.uCaustic;
    shader.uniforms.uTime = causticUniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCausticWorld;')
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
{
  vec4 wp4 = vec4( transformed, 1.0 );
  #ifdef USE_INSTANCING
    wp4 = instanceMatrix * wp4;
  #endif
  wp4 = modelMatrix * wp4;
  vCausticWorld = wp4.xyz;
}`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${CAUSTIC_GLSL}`)
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
  totalEmissiveRadiance += vec3(0.45, 0.72, 1.0) * causticPattern(vCausticWorld, uTime) * uCaustic * 0.38;`,
      );
  };
  mat.customProgramCacheKey = () => 'submariner-caustic-v1';
  return mat;
}

export interface WatchMaterials {
  steelBrushed: THREE.MeshPhysicalMaterial;
  steelPolished: THREE.MeshPhysicalMaterial;
  goldPolished: THREE.MeshPhysicalMaterial;
  goldSatin: THREE.MeshPhysicalMaterial;
  brass: THREE.MeshPhysicalMaterial;
  ceramicBlue: THREE.MeshPhysicalMaterial;
  dial: THREE.MeshPhysicalMaterial;
  lume: THREE.MeshStandardMaterial;
  sapphire: THREE.MeshPhysicalMaterial;
  cyclops: THREE.MeshPhysicalMaterial;
  blackRubber: THREE.MeshStandardMaterial;
  ruby: THREE.MeshPhysicalMaterial;
  bluedSteel: THREE.MeshPhysicalMaterial;
  mainplate: THREE.MeshPhysicalMaterial;
  bridgeSteel: THREE.MeshPhysicalMaterial;
  rotor: THREE.MeshPhysicalMaterial;
  dateDisc: THREE.MeshStandardMaterial;
  crownCap: THREE.MeshPhysicalMaterial;
  darkGap: THREE.MeshStandardMaterial;
}

let cache: WatchMaterials | null = null;

export function getWatchMaterials(): WatchMaterials {
  if (cache) return cache;
  const dialTex = makeDialTextures();
  const brushed = makeBrushedTexture();

  const steelBrushed = addCaustics(
    new THREE.MeshPhysicalMaterial({
      color: 0xb9bfc6,
      metalness: 1.0,
      roughness: 0.8,
      roughnessMap: brushed,
      bumpMap: brushed,
      bumpScale: 0.25,
      envMapIntensity: 0.6,
    }),
  );
  (steelBrushed as unknown as { anisotropy: number }).anisotropy = 0.7;

  const steelPolished = addCaustics(
    new THREE.MeshPhysicalMaterial({
      color: 0xe9edf1,
      metalness: 1.0,
      roughness: 0.08,
      envMapIntensity: 0.8,
    }),
  );

  const goldPolished = addCaustics(
    new THREE.MeshPhysicalMaterial({
      color: 0xe8b04b,
      metalness: 1.0,
      roughness: 0.2,
      envMapIntensity: 1.05,
    }),
  );

  const goldSatin = addCaustics(
    new THREE.MeshPhysicalMaterial({
      color: 0xdfa844,
      metalness: 1.0,
      roughness: 0.34,
      roughnessMap: brushed,
      envMapIntensity: 1.15,
    }),
  );

  const brass = addCaustics(
    new THREE.MeshPhysicalMaterial({
      color: 0xc9973f,
      metalness: 1.0,
      roughness: 0.38,
      envMapIntensity: 1.05,
    }),
  );

  const ceramicBlue = addCaustics(
    new THREE.MeshPhysicalMaterial({
      map: makeBezelTexture(),
      metalness: 0.0,
      roughness: 0.16,
      clearcoat: 1.0,
      clearcoatRoughness: 0.07,
      envMapIntensity: 1.05,
      side: THREE.DoubleSide,
    }),
  );

  const dial = addCaustics(
    new THREE.MeshPhysicalMaterial({
      map: dialTex.map,
      roughnessMap: dialTex.roughnessMap,
      bumpMap: dialTex.bumpMap,
      bumpScale: 0.3,
      metalness: 0.6,
      roughness: 0.46,
      clearcoat: 0.55,
      clearcoatRoughness: 0.22,
      envMapIntensity: 0.5,
    }),
  );

  const lume = new THREE.MeshStandardMaterial({
    color: 0xeef6ff,
    emissive: new THREE.Color('#56cfff'),
    emissiveIntensity: 0,
    roughness: 0.55,
    metalness: 0.0,
  });

  const sapphire = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 0,
    roughness: 0.06,
    transmission: 1.0,
    thickness: 0.0012,
    ior: 1.76,
    attenuationColor: new THREE.Color('#eaf4ff'),
    attenuationDistance: 0.06,
    clearcoat: 1,
    clearcoatRoughness: 0.16,
    envMapIntensity: 0.18,
    specularIntensity: 0.45,
  });

  const cyclops = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 0,
    roughness: 0.015,
    transmission: 1.0,
    thickness: 0.0032,
    ior: 1.76,
    attenuationColor: new THREE.Color('#eaf4ff'),
    attenuationDistance: 0.08,
    clearcoat: 1,
    clearcoatRoughness: 0.1,
    envMapIntensity: 0.35,
    specularIntensity: 0.8,
  });

  cache = {
    steelBrushed,
    steelPolished,
    goldPolished,
    goldSatin,
    brass,
    ceramicBlue,
    dial,
    lume,
    sapphire,
    cyclops,
    blackRubber: new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.88, metalness: 0 }),
    ruby: new THREE.MeshPhysicalMaterial({
      color: 0x9e0f33,
      roughness: 0.15,
      metalness: 0,
      clearcoat: 1,
      emissive: new THREE.Color('#2a000b'),
    }),
    bluedSteel: new THREE.MeshPhysicalMaterial({ color: 0x2e4fa3, metalness: 1, roughness: 0.3, envMapIntensity: 1.1 }),
    mainplate: new THREE.MeshPhysicalMaterial({
      map: makePerlageTexture(),
      metalness: 0.95,
      roughness: 0.44,
      envMapIntensity: 1.0,
    }),
    bridgeSteel: new THREE.MeshPhysicalMaterial({ color: 0xc9ced4, metalness: 1, roughness: 0.26, envMapIntensity: 1.15 }),
    rotor: new THREE.MeshPhysicalMaterial({ map: makeRotorTexture(), metalness: 0.95, roughness: 0.32, envMapIntensity: 1.1 }),
    dateDisc: new THREE.MeshStandardMaterial({ map: makeDateDiscTexture(), roughness: 0.62, metalness: 0.05 }),
    crownCap: new THREE.MeshPhysicalMaterial({ map: makeCrownCapTexture(), metalness: 1, roughness: 0.22, envMapIntensity: 1.25 }),
    darkGap: new THREE.MeshStandardMaterial({ color: 0x0b0d10, roughness: 0.9, metalness: 0.2 }),
  };
  return cache;
}
