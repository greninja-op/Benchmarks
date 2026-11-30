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
  uCrystalRimBoost: { value: number };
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
  vec2 uv1 = p * 26.0 + vec2(t * 0.055, -t * 0.038);
  vec2 uv2 = p * 37.5 - vec2(t * 0.044, t * 0.052);
  float cA = texture2D(uCausticMap, uv1).r;
  float cB = texture2D(uCausticMap, uv2).r;
  return clamp(cA * 0.62 + cB * 0.50, 0.0, 1.0);
}
`;

const WATER_FRAGMENT_OUT = /* glsl */ `
if (uWaterActive > 0.5) {
  float surfY = watchWaveHeight(vWatchWorldPos.xz);
  if (vWatchWorldPos.y < surfY) {
    float subDepth = clamp((surfY - vWatchWorldPos.y) * 7.5, 0.0, 1.0);
    float upFacing = clamp(dot(normalize(vWatchWorldNormal), vec3(0.0, 0.82, 0.56)), 0.0, 1.0);
    float cVal = causticNetwork(vWatchWorldPos.xz + vWatchWorldPos.y * 0.24, uTime);
    vec3 absTint = mix(vec3(0.84, 0.94, 1.0), vec3(0.32, 0.68, 0.94), subDepth * 0.62 * max(uUnderwaterTint, 0.55));
    outgoingLight *= absTint;
    float cRibbon = pow(smoothstep(0.38, 0.94, cVal), 1.65);
    outgoingLight += vec3(0.24, 0.74, 0.98) * cRibbon * (0.16 + 0.65 * upFacing) * uCausticIntensity * uCausticMaterialGain;
    float meniscus = exp(-abs(vWatchWorldPos.y - surfY) * 650.0);
    outgoingLight += vec3(0.76, 0.95, 1.0) * meniscus * 0.42;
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
    uCrystalRimBoost: { value: 0 },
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

  // 1. 904L Oystersteel Brushed (authentic satin silver-platinum sheen with symmetric top/bottom studio reflections)
  const oystersteelBrushed = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#bcc6d2'),
    metalness: 1.0,
    roughness: 0.25,
    roughnessMap: brushedTex.roughnessMap,
    bumpMap: brushedTex.bumpMap,
    bumpScale: 0.000050,
    anisotropy: 0.16,
    anisotropyRotation: 0,
    envMapIntensity: 0.96,
  });

  // 2. 904L Oystersteel Mirror Polished (flanks, chamfers, crown guards, bezel retaining lip)
  const oystersteelPolished = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#d2dae4'),
    metalness: 1.0,
    roughness: 0.070,
    envMapIntensity: 1.12,
  });

  // 3. 18ct Yellow Gold Polished (warm liquid Rolex Rolesor gold)
  const yellowGoldPolished = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#f2c456'),
    metalness: 1.0,
    roughness: 0.070,
    envMapIntensity: 1.18,
  });

  // 4. 18ct Yellow Gold Fluted (crown side grooves & bezel coin valleys)
  const yellowGoldFluted = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#e5b240'),
    metalness: 1.0,
    roughness: 0.13,
    envMapIntensity: 1.16,
  });

  // 5. Deep Royal Blue Cerachrom Ceramic Bezel Insert with PVD gold graduations
  const cerachromBlue = new THREE.MeshPhysicalMaterial({
    map: bezelTex.map,
    metalnessMap: bezelTex.metalnessMap,
    roughnessMap: bezelTex.roughnessMap,
    bumpMap: bezelTex.bumpMap,
    bumpScale: 0.00018,
    metalness: 1.0, // modulated by metalnessMap (0.0 ceramic, 1.0 gold marks)
    roughness: 1.0, // modulated by roughnessMap (~0.04 ceramic, ~0.18 gold)
    clearcoat: 0.65,
    clearcoatRoughness: 0.018,
    reflectivity: 0.88,
    envMapIntensity: 0.64,
  });

  // 6. Royal Blue Sunray Dial (custom radial sunray specular fan shader)
  const sunrayDial = new THREE.MeshPhysicalMaterial({
    map: dialTex.map,
    roughnessMap: dialTex.roughnessMap,
    bumpMap: dialTex.bumpMap,
    bumpScale: 0.000042,
    metalness: 0.62,
    roughness: 0.20,
    clearcoat: 0.10,
    clearcoatRoughness: 0.04,
    envMapIntensity: 0.50,
  });

  // 7. Inner Engraved Rehaut Ring
  const rehautSteel = new THREE.MeshStandardMaterial({
    map: rehautTex,
    metalness: 0.96,
    roughness: 0.14,
    envMapIntensity: 1.16,
  });

  // 8. AR-coated Dielectric Sapphire Crystal (IOR 1.76, crisp optical clarity, exploded icy bevel edge)
  const sapphire = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#ffffff'),
    metalness: 0.0,
    roughness: 0.0,
    transmission: 0.996,
    ior: 1.76,
    thickness: 0.00075,
    specularIntensity: 0.34,
    clearcoat: 0.24,
    clearcoatRoughness: 0.02,
    attenuationColor: new THREE.Color('#e6f4ff'),
    attenuationDistance: 0.85,
    envMapIntensity: 0.38,
    depthWrite: false,
  });

  sapphire.customProgramCacheKey = () => 'submariner-sapphire-rim-v2';
  sapphire.onBeforeCompile = (shader) => {
    shader.uniforms.uCrystalRimBoost = sharedUniforms.uCrystalRimBoost;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vSapphireLocalPos;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvSapphireLocalPos = position;`);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nuniform float uCrystalRimBoost;\nvarying vec3 vSapphireLocalPos;`
      )
      .replace(
        '#include <opaque_fragment>',
        /* glsl */ `
        if (uCrystalRimBoost > 0.01) {
          float rNorm = clamp(length(vSapphireLocalPos.xy) / 0.01556, 0.0, 1.0);
          float bevelBand = smoothstep(0.88, 0.99, rNorm);
          float faceTint = smoothstep(0.65, 0.98, rNorm) * 0.08 + 0.02;
          float ndv = clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0);
          float fresRim = pow(1.0 - ndv, 2.6);
          // Crisp optical sapphire bevel edge contrast against #FFFFFF engineering background without milky disc
          vec3 glassEdgeCol = mix(vec3(0.76, 0.86, 0.95), vec3(0.22, 0.40, 0.60), bevelBand * 0.85 + fresRim * 0.45);
          outgoingLight = mix(outgoingLight, glassEdgeCol, clamp((faceTint + bevelBand * 0.72 + fresRim * 0.34) * uCrystalRimBoost, 0.0, 0.88));
        }
        #include <opaque_fragment>
        `
      );
  };

  // 9. Optical Convex Cyclops Lens (IOR 1.76, AR-coated Snell-law plano-convex ray convergence for ~2.2x date magnification)
  const sapphireCyclops = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#ffffff'),
    metalness: 0.0,
    roughness: 0.0,
    transmission: 0.996,
    ior: 1.76,
    thickness: 0.0028,
    specularIntensity: 0.72,
    clearcoat: 0.65,
    clearcoatRoughness: 0.015,
    attenuationColor: new THREE.Color('#eef7ff'),
    attenuationDistance: 0.90,
    envMapIntensity: 0.88,
    depthWrite: false,
  });

  sapphireCyclops.customProgramCacheKey = () => 'submariner-cyclops-snell-v7';
  sapphireCyclops.onBeforeCompile = (shader) => {
    shader.uniforms.uCrystalRimBoost = sharedUniforms.uCrystalRimBoost;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec3 vCycLocalPos;\nvarying vec3 vCycLocalNormal;\nvarying vec3 vCycCamLocal;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>\nvCycLocalPos = position;\nvCycLocalNormal = normal;\nvCycCamLocal = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;`
      );
    const patchedTransmissionPars = THREE.ShaderChunk.transmission_pars_fragment.replace(
      'vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, ior, modelMatrix );',
      /* glsl */ `
      // Strictly monotonic spherical-cap Snell refraction (eliminates oblique double-digit ghosting)
      vec3 viewLocal = normalize(vCycCamLocal - vCycLocalPos);
      float radialNorm = length(vec2(vCycLocalPos.x / 0.00265, vCycLocalPos.y / 0.00196));
      float bevelZone = smoothstep(0.76, 0.99, radialNorm);
      float assembledMask = 1.0 - smoothstep(0.05, 0.35, uCrystalRimBoost);
      vec3 domeNorm = normalize(vec3(vCycLocalPos.x * 210.0, vCycLocalPos.y * 210.0, 1.0));
      vec3 effNorm = normalize(mix(domeNorm, normalize(vCycLocalNormal), bevelZone * 0.35));
      vec3 refrLocal = refract(-viewLocal, effNorm, 1.0 / ior);
      if (length(refrLocal) < 0.01) refrLocal = -viewLocal;
      float distToDatePlane = (-0.00285 - vCycLocalPos.z) / min(-0.48, refrLocal.z);
      distToDatePlane = clamp(distToDatePlane, 0.0, 0.0044) * assembledMask;
      vec3 localExit = vCycLocalPos + refrLocal * distToDatePlane;
      // Smooth monotonic optical compression toward center without derivative reversal
      float centerWeight = pow(clamp(1.0 - radialNorm, 0.0, 1.0), 1.35) * assembledMask;
      localExit.xy *= (1.0 - 0.36 * centerWeight);
      vec3 worldExit = (modelMatrix * vec4(localExit, 1.0)).xyz;
      vec3 transmissionRay = worldExit - position;
      `
    );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nuniform float uCrystalRimBoost;\nvarying vec3 vCycLocalPos;\nvarying vec3 vCycLocalNormal;\nvarying vec3 vCycCamLocal;`
      )
      .replace('#include <transmission_pars_fragment>', patchedTransmissionPars)
      .replace(
        '#include <opaque_fragment>',
        /* glsl */ `
        float rEdge = length(vec2(vCycLocalPos.x / 0.00265, vCycLocalPos.y / 0.00196));
        float cycBevel = smoothstep(0.76, 0.98, rEdge);
        float ndvCyc = clamp(abs(dot(normalize(vCycLocalNormal), normalize(vCycCamLocal - vCycLocalPos))), 0.0, 1.0);
        float rimGlint = pow(1.0 - ndvCyc, 2.2) * cycBevel;
        if (uCrystalRimBoost > 0.01) {
          outgoingLight = mix(outgoingLight, vec3(0.55, 0.72, 0.88), cycBevel * 0.55 * uCrystalRimBoost);
        } else {
          // Subtle crisp glass bevel rim glint matching Rolex Cyclops sapphire reflection
          outgoingLight += vec3(0.45, 0.65, 0.88) * rimGlint * 0.42;
        }
        #include <opaque_fragment>
        `
      );
  };

  // 10. Chromalight Luminous Inserts (#56CFFF emissive calibrated so ACESFilmic retains vivid ice-blue hue)
  const chromalight = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#eef7ff'),
    emissive: new THREE.Color('#0ca6ff'),
    emissiveIntensity: 0,
    roughness: 0.24,
    metalness: 0.0,
  });

  // 11. Date Disc (31-day matte ivory-white ring)
  const dateWheel = new THREE.MeshStandardMaterial({
    map: dateTex,
    color: new THREE.Color('#ffffff'),
    roughness: 0.50,
    metalness: 0.04,
  });

  // 12. Black Viton/Rubber Seals & Gaskets
  const gasketRubber = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#13161b'),
    roughness: 0.60,
    metalness: 0.08,
  });

  // 13. Movement Materials (Calibre 3235 representative finish)
  const rhodiumPerlage = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#d2dae4'),
    bumpMap: moveTex.perlageBump,
    bumpScale: 0.00010,
    metalness: 0.95,
    roughness: 0.22,
    envMapIntensity: 1.38,
  });

  const rhodiumGeneve = new THREE.MeshStandardMaterial({
    map: moveTex.geneveMap,
    bumpMap: moveTex.geneveBump,
    bumpScale: 0.00009,
    metalness: 0.95,
    roughness: 0.18,
    envMapIntensity: 1.40,
  });

  const steelMovement = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#cfd7e0'),
    metalness: 0.96,
    roughness: 0.15,
    envMapIntensity: 1.36,
  });

  const gearBrass = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#f0c258'),
    metalness: 0.96,
    roughness: 0.13,
    envMapIntensity: 1.38,
  });

  const rubyJewel = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#bd0b3f'),
    metalness: 0.08,
    roughness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    reflectivity: 0.92,
  });

  const bluedHairspring = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#1e66cc'),
    metalness: 0.94,
    roughness: 0.12,
    envMapIntensity: 1.35,
  });

  // Dynamic radial sunray anisotropy + underwater split shader on dial (singularity-free local-space view vector)
  attachUnderwaterShader(sunrayDial, sharedUniforms, 0.14, (shader) => {
    shader.uniforms.uDialSheen = sharedUniforms.uDialSheen;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec2 vDialLocalXY;\nvarying vec2 vDialCamXY;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>\nvDialLocalXY = position.xy;\nvec3 camLocalDial = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;\nvDialCamXY = camLocalDial.xy;`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nuniform float uDialSheen;\nvarying vec2 vDialLocalXY;\nvarying vec2 vDialCamXY;`
      )
      .replace(
        '#include <lights_fragment_end>',
        /* glsl */ `
        #include <lights_fragment_end>
        {
          float rDial = length(vDialLocalXY);
          if (rDial > 0.0005 && uDialSheen > 0.005) {
            vec2 radialDir = normalize(vDialLocalXY);
            vec2 tangentDir = vec2(-radialDir.y, radialDir.x);
            vec2 lightAxis = normalize(vDialCamXY * 0.35 + vec2(0.45, 0.72));
            float fanA = pow(abs(dot(tangentDir, lightAxis)), 6.0);
            float fanB = pow(abs(dot(radialDir, vec2(-lightAxis.y, lightAxis.x))), 4.0);
            float sunSheen = (fanA * 0.26 + fanB * 0.16) * smoothstep(0.0005, 0.003, rDial) * uDialSheen;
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
  waterAffected.forEach((m) => {
    const gain = m === cerachromBlue ? 0.18 : m === dateWheel ? 0.10 : 0.24;
    attachUnderwaterShader(m, sharedUniforms, gain);
  });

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
