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
  dialApertureBevel: THREE.MeshPhysicalMaterial;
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
    float upFacing = clamp(dot(normalize(vWatchWorldNormal), vec3(0.0, 0.72, 0.69)), 0.0, 1.0);
    vec2 cProj = vWatchWorldPos.xz * 0.75 + vec2(vWatchWorldPos.x * 0.34, vWatchWorldPos.y * 0.22);
    float cVal = causticNetwork(cProj, uTime);
    vec3 absTint = mix(vec3(0.84, 0.94, 1.0), vec3(0.34, 0.70, 0.95), subDepth * 0.56 * max(uUnderwaterTint, 0.55));
    outgoingLight *= absTint;
    float cRibbon = pow(smoothstep(0.42, 0.95, cVal), 1.8);
    outgoingLight += vec3(0.24, 0.74, 0.98) * cRibbon * (0.12 + 0.58 * upFacing) * uCausticIntensity * uCausticMaterialGain;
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
    bumpScale: 0.00024,
    metalness: 1.0, // modulated by metalnessMap (0.0 ceramic, 1.0 gold marks)
    roughness: 1.0, // modulated by roughnessMap (~0.025 ceramic, ~0.16 gold)
    clearcoat: 0.50,
    clearcoatRoughness: 0.022,
    reflectivity: 0.65,
    envMapIntensity: 0.88,
  });

  // 6. Royal Blue Sunray Dial (analytical radial micro-grain + anisotropic butterfly sheen)
  const sunrayDial = new THREE.MeshPhysicalMaterial({
    map: dialTex.map,
    roughnessMap: dialTex.roughnessMap,
    bumpMap: dialTex.bumpMap,
    bumpScale: 0.000046,
    metalness: 0.54,
    roughness: 0.25,
    clearcoat: 0.06,
    clearcoatRoughness: 0.04,
    envMapIntensity: 0.52,
  });

  // 6b. Dedicated Stepped Date Aperture Well (clean deep glossy royal cobalt — never samples bezel texture!)
  const dialApertureBevel = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#02184a'),
    metalness: 0.25,
    roughness: 0.16,
    clearcoat: 0.85,
    clearcoatRoughness: 0.04,
    envMapIntensity: 0.72,
  });

  // 7. Inner Engraved Rehaut Ring
  const rehautSteel = new THREE.MeshStandardMaterial({
    map: rehautTex,
    metalness: 0.96,
    roughness: 0.13,
    envMapIntensity: 1.24,
  });

  // 8. AR-coated Dielectric Sapphire Crystal (true IOR 1.76 physical Snell transmission + crisp exploded bevel silhouette)
  const sapphire = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#ffffff'),
    metalness: 0.0,
    roughness: 0.0,
    transmission: 0.996,
    ior: 1.76,
    thickness: 0.0008,
    reflectivity: 0.26,
    specularIntensity: 0.09,
    clearcoat: 0.06,
    clearcoatRoughness: 0.015,
    attenuationColor: new THREE.Color('#f4f9ff'),
    attenuationDistance: 1.5,
    envMapIntensity: 0.42,
    depthWrite: false,
  });

  sapphire.customProgramCacheKey = () => 'submariner-sapphire-snell-v7';
  sapphire.onBeforeCompile = (shader) => {
    shader.uniforms.uCrystalRimBoost = sharedUniforms.uCrystalRimBoost;
    shader.uniforms.uDialSheen = sharedUniforms.uDialSheen;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec3 vSapphireLocalPos;\nvarying vec3 vSapphireCamLocal;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>\nvSapphireLocalPos = position;\nvSapphireCamLocal = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;`
      );
    const patchedCrystalPars = THREE.ShaderChunk.transmission_pars_fragment.replace(
      'vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, ior, modelMatrix );',
      /* glsl */ `
      vec3 crysViewLocal = normalize(vSapphireCamLocal - vSapphireLocalPos);
      vec3 crysRefrLocal = refract(-crysViewLocal, vec3(0.0, 0.0, 1.0), 1.0 / ior);
      if (length(crysRefrLocal) < 0.01) crysRefrLocal = -crysViewLocal;
      float crysAssembled = 1.0 - smoothstep(0.05, 0.35, uCrystalRimBoost);
      float crysDepth = 0.00192 * crysAssembled;
      vec2 crysOffset = (crysRefrLocal.xy / max(0.35, abs(crysRefrLocal.z))) * crysDepth;
      vec3 crysLocalExit = vec3(vSapphireLocalPos.xy + crysOffset, vSapphireLocalPos.z - crysDepth);
      vec3 crysWorldExit = (modelMatrix * vec4(crysLocalExit, 1.0)).xyz;
      vec3 transmissionRay = crysWorldExit - position;
      `
    );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nuniform float uCrystalRimBoost;\nuniform float uDialSheen;\nvarying vec3 vSapphireLocalPos;\nvarying vec3 vSapphireCamLocal;`
      )
      .replace('#include <transmission_pars_fragment>', patchedCrystalPars)
      .replace(
        '#include <opaque_fragment>',
        /* glsl */ `
        float rNorm = clamp(length(vSapphireLocalPos.xy) / 0.01556, 0.0, 1.0);
        float bevelBand = smoothstep(0.90, 0.995, rNorm);
        float innerRim = smoothstep(0.945, 0.992, rNorm);
        float ndv = clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0);
        float fresRim = pow(1.0 - ndv, 2.2);
        if (uCrystalRimBoost > 0.01) {
          // High-contrast refractive sapphire edge & light glass glaze against #FFFFFF
          vec3 bodyGlass = vec3(0.42, 0.56, 0.70);
          vec3 edgeSteel = vec3(0.05, 0.11, 0.19);
          vec3 glassCol = mix(bodyGlass, edgeSteel, clamp(innerRim * 0.92 + fresRim * 0.45, 0.0, 1.0));
          float rimAlpha = clamp((bevelBand * 0.88 + fresRim * 0.38 + 0.12) * uCrystalRimBoost, 0.0, 0.94);
          outgoingLight = mix(outgoingLight, glassCol, rimAlpha);
        } else {
          // Studio-modulated AR sapphire edge bevel glint (drops cleanly to 0 in Chromalight darkness!)
          float litMask = smoothstep(0.04, 0.35, uDialSheen);
          outgoingLight += vec3(0.72, 0.88, 1.0) * bevelBand * (0.16 + fresRim * 0.28) * litMask;
        }
        #include <opaque_fragment>
        `
      );
  };

  // 9. Optical Convex Cyclops Lens (IOR 1.76, AR-coated Snell-law plano-convex ray convergence for ~2.3x date magnification)
  const sapphireCyclops = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#ffffff'),
    metalness: 0.0,
    roughness: 0.0,
    transmission: 0.996,
    ior: 1.76,
    thickness: 0.0010,
    specularIntensity: 0.42,
    clearcoat: 0.36,
    clearcoatRoughness: 0.012,
    attenuationColor: new THREE.Color('#eef7ff'),
    attenuationDistance: 0.90,
    envMapIntensity: 0.58,
    depthWrite: false,
  });

  sapphireCyclops.customProgramCacheKey = () => 'submariner-cyclops-snell-v13';
  sapphireCyclops.onBeforeCompile = (shader) => {
    shader.uniforms.uCrystalRimBoost = sharedUniforms.uCrystalRimBoost;
    shader.uniforms.uDialSheen = sharedUniforms.uDialSheen;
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
      // Continuous Snell-law refraction aligned seamlessly with the underlying sapphire crystal (IOR 1.76).
      vec3 viewLocal = normalize(vCycCamLocal - vCycLocalPos);
      float radialNorm = length(vec2(vCycLocalPos.x / 0.002875, vCycLocalPos.y / 0.002125));
      float bevelZone = smoothstep(0.84, 0.99, radialNorm);
      float assembledMask = 1.0 - smoothstep(0.05, 0.35, uCrystalRimBoost);
      vec3 domeNorm = normalize(vec3(vCycLocalPos.x * 162.0, vCycLocalPos.y * 162.0, 1.0));
      vec3 effNorm = normalize(mix(domeNorm, normalize(vCycLocalNormal), bevelZone * 0.25));
      vec3 refrLocal = refract(-viewLocal, effNorm, 1.0 / ior);
      if (length(refrLocal) < 0.01) refrLocal = -viewLocal;
      float viewAlignment = clamp(abs(viewLocal.z), 0.0, 1.0);
      float dzPath = 0.00210 * assembledMask;
      vec2 snellShift = (refrLocal.xy / max(0.38, abs(refrLocal.z))) * dzPath;
      float centerWeight = pow(clamp(1.0 - radialNorm * 0.94, 0.0, 1.0), 0.72) * assembledMask;
      float magFactor = mix(1.0, 0.43, centerWeight * smoothstep(0.34, 0.86, viewAlignment));
      vec3 localExit = vec3(
        vCycLocalPos.x * magFactor + snellShift.x,
        vCycLocalPos.y * magFactor + snellShift.y,
        vCycLocalPos.z - dzPath
      );
      vec3 worldExit = (modelMatrix * vec4(localExit, 1.0)).xyz;
      vec3 transmissionRay = worldExit - position;
      `
    );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nuniform float uCrystalRimBoost;\nuniform float uDialSheen;\nvarying vec3 vCycLocalPos;\nvarying vec3 vCycLocalNormal;\nvarying vec3 vCycCamLocal;`
      )
      .replace('#include <transmission_pars_fragment>', patchedTransmissionPars)
      .replace(
        '#include <opaque_fragment>',
        /* glsl */ `
        float rEdge = length(vec2(vCycLocalPos.x / 0.002875, vCycLocalPos.y / 0.002125));
        float cycBevel = smoothstep(0.82, 0.98, rEdge);
        float ndvCyc = clamp(abs(dot(normalize(vCycLocalNormal), normalize(vCycCamLocal - vCycLocalPos))), 0.0, 1.0);
        float rimGlint = pow(1.0 - ndvCyc, 2.0) * cycBevel;
        if (uCrystalRimBoost > 0.01) {
          outgoingLight = mix(outgoingLight, vec3(0.22, 0.36, 0.52), cycBevel * 0.72 * uCrystalRimBoost);
        } else {
          float litMaskCyc = smoothstep(0.04, 0.35, uDialSheen);
          outgoingLight += vec3(0.64, 0.84, 1.0) * (rimGlint * 0.55 + cycBevel * 0.08) * litMaskCyc;
        }
        #include <opaque_fragment>
        `
      );
  };

  // 10. Chromalight Luminous Inserts (#56CFFF ice-blue glow calibrated for ACESFilmic without clipping to white)
  const chromalight = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#f4f8fc'),
    emissive: new THREE.Color('#00b4ff'),
    emissiveIntensity: 0,
    roughness: 0.22,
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

  // Dynamic radial sunray anisotropy + infinite-resolution fragment micro-brush + underwater split shader
  attachUnderwaterShader(sunrayDial, sharedUniforms, 0.12, (shader) => {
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
          if (rDial > 0.00035 && uDialSheen > 0.005) {
            vec2 radialDir = normalize(vDialLocalXY);
            vec2 tangentDir = vec2(-radialDir.y, radialDir.x);
            vec2 lightAxis = normalize(vDialCamXY * 0.35 + vec2(0.42, 0.74));
            float ang = atan(vDialLocalXY.y, vDialLocalXY.x);
            float microBrush = 0.78
              + 0.13 * sin(ang * 260.0)
              + 0.09 * cos(ang * 540.0 + 1.2)
              + 0.05 * sin(ang * 980.0 - 0.7);
            float fanA = pow(abs(dot(tangentDir, lightAxis)), 5.5);
            float fanB = pow(abs(dot(radialDir, vec2(-lightAxis.y, lightAxis.x))), 4.5);
            float butterfly = (fanA * 0.42 + fanB * 0.24) * microBrush * smoothstep(0.00035, 0.0024, rDial) * uDialSheen;
            // Subtle shadow deepening outside the bright sunray quadrants for Rolex galvanic contrast
            float darkQuad = (1.0 - clamp(fanA + fanB, 0.0, 1.0)) * 0.22 * uDialSheen;
            reflectedLight.indirectDiffuse *= (1.0 - darkQuad);
            reflectedLight.directSpecular += vec3(0.08, 0.38, 0.96) * butterfly;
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
    dialApertureBevel,
    rehautSteel,
    chromalight,
    dateWheel,
  ];
  waterAffected.forEach((m) => {
    const gain = m === cerachromBlue ? 0.22 : m === dateWheel ? 0.10 : 0.28;
    attachUnderwaterShader(m, sharedUniforms, gain);
  });

  const allMaterials: THREE.Material[] = [
    oystersteelBrushed,
    oystersteelPolished,
    yellowGoldPolished,
    yellowGoldFluted,
    cerachromBlue,
    sunrayDial,
    dialApertureBevel,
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
    dialApertureBevel,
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
