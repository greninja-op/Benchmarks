import * as THREE from 'three';
import {
  createBezelTextures,
  createBrushedSteelMaps,
  createCausticTexture,
  createDateDiscTexture,
  createDialTextures,
  createMovementMaps,
  createRehautTexture,
} from '../textures/proceduralTextures';

export interface SharedShaderUniforms {
  uWaterActive: { value: number };
  uWaterLevel: { value: number };
  uTime: { value: number };
  uImpactProgress: { value: number };
  uCausticIntensity: { value: number };
  uUnderwaterTint: { value: number };
  uDialSheen: { value: number };
  uCausticMap: { value: THREE.DataTexture };
}

export interface WatchMaterialLibrary {
  sharedUniforms: SharedShaderUniforms;
  oystersteelBrushed: THREE.MeshPhysicalMaterial;
  oystersteelPolished: THREE.MeshPhysicalMaterial;
  yellowGoldPolished: THREE.MeshPhysicalMaterial;
  yellowGoldFluted: THREE.MeshPhysicalMaterial;
  cerachromBlue: THREE.MeshPhysicalMaterial;
  sunrayDial: THREE.MeshPhysicalMaterial;
  rehautSteel: THREE.MeshStandardMaterial;
  sapphire: THREE.MeshPhysicalMaterial;
  sapphireCyclops: THREE.MeshPhysicalMaterial;
  chromalight: THREE.MeshStandardMaterial;
  dateWheel: THREE.MeshStandardMaterial;
  gasketRubber: THREE.MeshStandardMaterial;
  rhodiumPerlage: THREE.MeshStandardMaterial;
  rhodiumGeneve: THREE.MeshStandardMaterial;
  steelMovement: THREE.MeshStandardMaterial;
  gearBrass: THREE.MeshStandardMaterial;
  rubyJewel: THREE.MeshPhysicalMaterial;
  bluedHairspring: THREE.MeshPhysicalMaterial;
  dispose: () => void;
}

const WATER_VERTEX_PARS = /* glsl */ `
varying vec3 vWatchWorldPos;
varying vec3 vWatchWorldNormal;
`;

const WATER_VERTEX_MAIN = /* glsl */ `
vec4 watchLocalPos = vec4(transformed, 1.0);
vec3 watchLocalNorm = objectNormal;
#ifdef USE_INSTANCING
  watchLocalPos = instanceMatrix * watchLocalPos;
  watchLocalNorm = mat3(instanceMatrix) * watchLocalNorm;
#endif
vec4 watchWp = modelMatrix * watchLocalPos;
vWatchWorldPos = watchWp.xyz;
vWatchWorldNormal = normalize(mat3(modelMatrix) * watchLocalNorm);
`;

const WATER_FRAGMENT_PARS = /* glsl */ `
uniform float uWaterActive;
uniform float uWaterLevel;
uniform float uTime;
uniform float uImpactProgress;
uniform float uCausticIntensity;
uniform float uUnderwaterTint;
uniform sampler2D uCausticMap;
varying vec3 vWatchWorldPos;
varying vec3 vWatchWorldNormal;

float watchWaveHeight(vec2 xz) {
  float r = length(xz);
  float swell = sin(dot(xz, vec2(48.0, 29.0)) + uTime * 1.9) * 0.0008
              + sin(dot(xz, vec2(-37.0, 54.0)) - uTime * 1.55) * 0.0006;
  float ripple = 0.0;
  // Ripples only start after first contact (p >= 0.82 -> impactProgress >= 0.285)
  if (uImpactProgress > 0.285 && uImpactProgress < 0.98) {
    float pNorm = clamp((uImpactProgress - 0.285) / 0.695, 0.0, 1.0);
    float front = pNorm * 0.15;
    float band = exp(-pow((r - front) * 26.0, 2.0));
    ripple = sin((r - front) * 185.0) * band * 0.0038 * (1.0 - pNorm * 0.65);
  }
  return uWaterLevel + swell + ripple;
}

float causticNetwork(vec2 p, float t) {
  vec2 uv1 = p * 8.5 + vec2(t * 0.045, -t * 0.032);
  vec2 uv2 = p * 12.2 - vec2(t * 0.036, t * 0.041);
  float cA = texture2D(uCausticMap, uv1).r;
  float cB = texture2D(uCausticMap, uv2).r;
  return clamp(cA * 0.68 + cB * 0.52, 0.0, 1.0);
}
`;

const WATER_FRAGMENT_OUT = /* glsl */ `
if (uWaterActive > 0.5) {
  float surfY = watchWaveHeight(vWatchWorldPos.xz);
  if (vWatchWorldPos.y < surfY) {
    float subDepth = clamp((surfY - vWatchWorldPos.y) * 6.5, 0.0, 1.0);
    float upFacing = clamp(dot(normalize(vWatchWorldNormal), vec3(0.0, 0.90, 0.42)), 0.0, 1.0);
    float cVal = causticNetwork(vWatchWorldPos.xz + vWatchWorldPos.y * 0.34, uTime);
    vec3 absTint = mix(vec3(1.0), vec3(0.58, 0.82, 0.98), subDepth * 0.40 * max(uUnderwaterTint, 0.45));
    outgoingLight *= absTint;
    outgoingLight += vec3(0.24, 0.74, 1.0) * cVal * (0.12 + 0.56 * upFacing) * uCausticIntensity * uCausticMaterialGain;
    float meniscus = exp(-abs(vWatchWorldPos.y - surfY) * 820.0);
    outgoingLight += vec3(0.58, 0.88, 1.0) * meniscus * 0.24;
  }
}
`;

function attachUnderwaterShader(
  material: THREE.Material,
  sharedUniforms: SharedShaderUniforms,
  causticGain = 0.72,
  extraOnBeforeCompile?: (shader: THREE.WebGLProgramParametersWithUniforms) => void
) {
  material.customProgramCacheKey = () =>
    extraOnBeforeCompile
      ? `submariner-water-sunray-v4-${causticGain}`
      : `submariner-water-v4-${causticGain}`;

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWaterActive = sharedUniforms.uWaterActive;
    shader.uniforms.uWaterLevel = sharedUniforms.uWaterLevel;
    shader.uniforms.uTime = sharedUniforms.uTime;
    shader.uniforms.uImpactProgress = sharedUniforms.uImpactProgress;
    shader.uniforms.uCausticIntensity = sharedUniforms.uCausticIntensity;
    shader.uniforms.uUnderwaterTint = sharedUniforms.uUnderwaterTint;
    shader.uniforms.uCausticMap = sharedUniforms.uCausticMap;
    shader.uniforms.uCausticMaterialGain = { value: causticGain };

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${WATER_VERTEX_PARS}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n${WATER_VERTEX_MAIN}`);

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nuniform float uCausticMaterialGain;\n${WATER_FRAGMENT_PARS}`
      )
      .replace('#include <opaque_fragment>', `${WATER_FRAGMENT_OUT}\n#include <opaque_fragment>`);

    if (extraOnBeforeCompile) {
      extraOnBeforeCompile(shader);
    }
  };
}

export function createWatchMaterials(): WatchMaterialLibrary {
  const causticTex = createCausticTexture();
  const sharedUniforms: SharedShaderUniforms = {
    uWaterActive: { value: 0 },
    uWaterLevel: { value: -0.036 },
    uTime: { value: 0 },
    uImpactProgress: { value: 0 },
    uCausticIntensity: { value: 0 },
    uUnderwaterTint: { value: 0 },
    uDialSheen: { value: 1 },
    uCausticMap: { value: causticTex },
  };

  const dialTex = createDialTextures();
  const bezelTex = createBezelTextures();
  const dateTex = createDateDiscTexture();
  const rehautTex = createRehautTexture();
  const brushedTex = createBrushedSteelMaps();
  const moveTex = createMovementMaps();

  const disposables: Array<{ dispose: () => void }> = [
    causticTex,
    dialTex.map,
    dialTex.roughnessMap,
    dialTex.bumpMap,
    bezelTex.map,
    bezelTex.metalnessMap,
    bezelTex.roughnessMap,
    bezelTex.bumpMap,
    dateTex,
    rehautTex,
    brushedTex.roughnessMap,
    brushedTex.bumpMap,
    moveTex.perlageBump,
    moveTex.geneveMap,
    moveTex.geneveBump,
  ];

  // 1. 904L Oystersteel Brushed (satin directional grain, authentic silver-platinum metallic sheen)
  const oystersteelBrushed = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#d7dde3'),
    metalness: 1.0,
    roughness: 0.25,
    roughnessMap: brushedTex.roughnessMap,
    bumpMap: brushedTex.bumpMap,
    bumpScale: 0.000040,
    anisotropy: 0.72,
    anisotropyRotation: Math.PI / 2,
    envMapIntensity: 1.0,
  });

  // 2. 904L Oystersteel Mirror Polished (flanks, chamfers, crown guards, bezel retaining lip)
  const oystersteelPolished = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#e3e8ee'),
    metalness: 1.0,
    roughness: 0.06,
    envMapIntensity: 1.05,
  });

  // 3. 18ct Yellow Gold Polished (warm liquid Rolex Rolesor gold)
  const yellowGoldPolished = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#ebc05a'),
    metalness: 1.0,
    roughness: 0.085,
    envMapIntensity: 1.06,
  });

  // 4. 18ct Yellow Gold Fluted (crown side grooves & bezel coin valleys)
  const yellowGoldFluted = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#dba93d'),
    metalness: 1.0,
    roughness: 0.15,
    envMapIntensity: 1.04,
  });

  // 5. Deep Royal Blue Cerachrom Ceramic Bezel Insert with PVD gold graduations
  const cerachromBlue = new THREE.MeshPhysicalMaterial({
    map: bezelTex.map,
    metalnessMap: bezelTex.metalnessMap,
    roughnessMap: bezelTex.roughnessMap,
    bumpMap: bezelTex.bumpMap,
    bumpScale: 0.00014,
    metalness: 1.0, // modulated by metalnessMap (0.0 ceramic, 1.0 gold marks)
    roughness: 1.0, // modulated by roughnessMap (~0.05 ceramic, ~0.22 gold)
    clearcoat: 0.72,
    clearcoatRoughness: 0.025,
    reflectivity: 0.84,
    envMapIntensity: 0.40,
  });

  // 6. Royal Blue Sunray Dial (custom radial sunray specular fan shader)
  const sunrayDial = new THREE.MeshPhysicalMaterial({
    map: dialTex.map,
    roughnessMap: dialTex.roughnessMap,
    bumpMap: dialTex.bumpMap,
    bumpScale: 0.000032,
    metalness: 0.64,
    roughness: 0.24,
    clearcoat: 0.20,
    clearcoatRoughness: 0.045,
    envMapIntensity: 0.42,
  });

  // 7. Inner Engraved Rehaut Ring
  const rehautSteel = new THREE.MeshStandardMaterial({
    map: rehautTex,
    metalness: 0.96,
    roughness: 0.14,
    envMapIntensity: 1.12,
  });

  // 8. AR-coated Dielectric Sapphire Crystal (IOR 1.76, crisp native resolution, delicate icy bevel glint)
  const sapphire = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#ffffff'),
    metalness: 0.0,
    roughness: 0.0,
    transmission: 0.996,
    ior: 1.76,
    thickness: 0.00058,
    specularIntensity: 0.72,
    clearcoat: 0.64,
    clearcoatRoughness: 0.015,
    attenuationColor: new THREE.Color('#7bc0f2'),
    attenuationDistance: 0.014,
    envMapIntensity: 0.56,
    depthWrite: false,
  });

  // 9. Optical Convex Cyclops Lens (IOR 1.76, calibrated volume refraction thickness for true ~2.1x date magnification)
  const sapphireCyclops = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#ffffff'),
    metalness: 0.0,
    roughness: 0.0,
    transmission: 0.997,
    ior: 1.76,
    thickness: 0.0108,
    specularIntensity: 0.38,
    clearcoat: 0.62,
    clearcoatRoughness: 0.01,
    attenuationColor: new THREE.Color('#eef7ff'),
    attenuationDistance: 0.45,
    envMapIntensity: 0.34,
    depthWrite: false,
  });

  // 10. Chromalight Luminous Inserts (#56CFFF emissive gated strictly to dark phases)
  const chromalight = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#edf5fc'),
    emissive: new THREE.Color('#28baff'),
    emissiveIntensity: 0,
    roughness: 0.26,
    metalness: 0.0,
  });

  // 11. Date Disc (31-day matte ivory-white ring)
  const dateWheel = new THREE.MeshStandardMaterial({
    map: dateTex,
    color: new THREE.Color('#ffffff'),
    roughness: 0.52,
    metalness: 0.04,
  });

  // 12. Black Viton/Rubber Seals & Gaskets
  const gasketRubber = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#14171c'),
    roughness: 0.62,
    metalness: 0.06,
  });

  // 13. Movement Materials (Calibre 3235 representative finish)
  const rhodiumPerlage = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#cfd6de'),
    bumpMap: moveTex.perlageBump,
    bumpScale: 0.00007,
    metalness: 0.96,
    roughness: 0.24,
    envMapIntensity: 1.25,
  });

  const rhodiumGeneve = new THREE.MeshStandardMaterial({
    map: moveTex.geneveMap,
    bumpMap: moveTex.geneveBump,
    bumpScale: 0.00006,
    metalness: 0.96,
    roughness: 0.2,
    envMapIntensity: 1.3,
  });

  const steelMovement = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#cad2db'),
    metalness: 0.98,
    roughness: 0.16,
    envMapIntensity: 1.3,
  });

  const gearBrass = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#deb252'),
    metalness: 0.98,
    roughness: 0.14,
    envMapIntensity: 1.35,
  });

  const rubyJewel = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#c20d42'),
    metalness: 0.05,
    roughness: 0.06,
    transmission: 0.52,
    ior: 1.77,
    thickness: 0.001,
    clearcoat: 1.0,
  });

  const bluedHairspring = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#1e66cc'),
    metalness: 0.94,
    roughness: 0.12,
    envMapIntensity: 1.35,
  });

  // Dynamic radial sunray anisotropy + underwater split shader on dial (uDialSheen fades out in Chromalight darkness)
  attachUnderwaterShader(sunrayDial, sharedUniforms, 0.22, (shader) => {
    shader.uniforms.uDialSheen = sharedUniforms.uDialSheen;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec2 vDialLocalXY;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvDialLocalXY = position.xy;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float uDialSheen;\nvarying vec2 vDialLocalXY;`)
      .replace(
        '#include <lights_fragment_end>',
        /* glsl */ `
        #include <lights_fragment_end>
        {
          float rDial = length(vDialLocalXY);
          if (rDial > 0.0005 && uDialSheen > 0.005) {
            vec2 radialDir = normalize(vDialLocalXY);
            vec2 tangentDir = vec2(-radialDir.y, radialDir.x);
            vec3 viewDirXY = normalize(vec3(vViewPosition.xy, 0.001));
            float fanA = pow(abs(dot(tangentDir, normalize(vec2(0.55, 0.83)))), 7.0);
            float fanB = pow(abs(dot(radialDir, normalize(viewDirXY.xy + vec2(0.32, 0.48)))), 5.0);
            float sunSheen = (fanA * 0.28 + fanB * 0.22) * smoothstep(0.0005, 0.003, rDial) * uDialSheen;
            reflectedLight.directSpecular += vec3(0.08, 0.34, 0.82) * sunSheen;
          }
        }
        `
      );
  });

  const waterAffected: THREE.Material[] = [
    oystersteelBrushed,
    oystersteelPolished,
    yellowGoldPolished,
    yellowGoldFluted,
    cerachromBlue,
    rehautSteel,
    chromalight,
    dateWheel,
  ];
  waterAffected.forEach((m) => attachUnderwaterShader(m, sharedUniforms, 0.78));

  const allMaterials: THREE.Material[] = [
    oystersteelBrushed,
    oystersteelPolished,
    yellowGoldPolished,
    yellowGoldFluted,
    cerachromBlue,
    sunrayDial,
    rehautSteel,
    sapphire,
    sapphireCyclops,
    chromalight,
    dateWheel,
    gasketRubber,
    rhodiumPerlage,
    rhodiumGeneve,
    steelMovement,
    gearBrass,
    rubyJewel,
    bluedHairspring,
  ];

  return {
    sharedUniforms,
    oystersteelBrushed,
    oystersteelPolished,
    yellowGoldPolished,
    yellowGoldFluted,
    cerachromBlue,
    sunrayDial,
    rehautSteel,
    sapphire,
    sapphireCyclops,
    chromalight,
    dateWheel,
    gasketRubber,
    rhodiumPerlage,
    rhodiumGeneve,
    steelMovement,
    gearBrass,
    rubyJewel,
    bluedHairspring,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
      allMaterials.forEach((m) => m.dispose());
    },
  };
}
