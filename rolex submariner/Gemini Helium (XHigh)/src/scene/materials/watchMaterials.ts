import * as THREE from 'three';
import { PALETTE } from '../constants';
import type { WatchTextureBundle } from '../textures';
import { applyUnderwaterShaderHook, type SharedWaterUniforms } from '../shaders/waterEffects';

export interface WatchMaterialBundle {
  steelBrushed: THREE.MeshPhysicalMaterial;
  steelPolished: THREE.MeshPhysicalMaterial;
  steelCaseback: THREE.MeshPhysicalMaterial;
  steelRehaut: THREE.MeshPhysicalMaterial;
  goldPolished: THREE.MeshPhysicalMaterial;
  goldBrushed: THREE.MeshPhysicalMaterial;
  goldCrownFace: THREE.MeshPhysicalMaterial;
  cerachromBezel: THREE.MeshPhysicalMaterial;
  sunrayDial: THREE.MeshPhysicalMaterial;
  dateDisc: THREE.MeshStandardMaterial;
  sapphireCrystal: THREE.MeshPhysicalMaterial;
  cyclopsShell: THREE.MeshPhysicalMaterial;
  chromalightLume: THREE.MeshStandardMaterial;
  rubberSeal: THREE.MeshStandardMaterial;
  mainplatePerlage: THREE.MeshPhysicalMaterial;
  bridgesGeneva: THREE.MeshPhysicalMaterial;
  rotorBrush: THREE.MeshPhysicalMaterial;
  brassGear: THREE.MeshPhysicalMaterial;
  nickelEscapement: THREE.MeshPhysicalMaterial;
  hairspringBlue: THREE.MeshPhysicalMaterial;
  rubyJewel: THREE.MeshPhysicalMaterial;
  bluedScrew: THREE.MeshPhysicalMaterial;
  claspPolished: THREE.MeshPhysicalMaterial;
  claspBrushed: THREE.MeshPhysicalMaterial;
  dispose: () => void;
}

export function createWatchMaterials(
  tex: WatchTextureBundle,
  waterUniforms: SharedWaterUniforms
): WatchMaterialBundle {
  // Oystersteel 904L — finely brushed horizontal/vertical lug faces
  const steelBrushed = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#D5DCE2'),
    metalness: 0.96,
    roughness: 0.29,
    roughnessMap: tex.steelBrushedRoughness,
    bumpMap: tex.steelBrushedBump,
    bumpScale: 0.00018,
    envMapIntensity: 1.35,
    clearcoat: 0.08,
    clearcoatRoughness: 0.25,
  });

  // Oystersteel 904L — mirror polished case flanks & lug bevels
  const steelPolished = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#E3E8ED'),
    metalness: 0.99,
    roughness: 0.06,
    envMapIntensity: 1.55,
  });

  // Concentrically brushed screw-down caseback dome
  const steelCaseback = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#B5BDC6'),
    metalness: 0.94,
    roughness: 0.34,
    roughnessMap: tex.casebackBrushRoughness,
    bumpMap: tex.casebackBrushBump,
    bumpScale: 0.00028,
    envMapIntensity: 1.05,
  });

  // Inner rehaut engraved wall
  const steelRehaut = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#BFC7D0'),
    map: tex.rehautColor,
    metalness: 0.92,
    roughness: 0.28,
    bumpMap: tex.rehautBump,
    bumpScale: 0.00038,
    envMapIntensity: 1.1,
    side: THREE.DoubleSide,
  });

  // 18 ct yellow gold — rich warm honey-champagne polish (true Rolesor warmth!)
  const goldPolished = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#E3B652'),
    metalness: 0.96,
    roughness: 0.14,
    envMapIntensity: 1.18,
  });

  // 18 ct yellow gold — satin/brushed flanks
  const goldBrushed = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#CFA042'),
    metalness: 0.95,
    roughness: 0.28,
    bumpMap: tex.steelBrushedBump,
    bumpScale: 0.00014,
    envMapIntensity: 1.12,
  });

  // Crown face with embossed coronet & 3 Triplock dots
  const goldCrownFace = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#E0B24F'),
    metalness: 0.96,
    roughness: 0.2,
    bumpMap: tex.crownEngraveBump,
    bumpScale: 0.0009,
    envMapIntensity: 1.18,
  });

  // Glossy deep cobalt Cerachrom bezel insert with gold PVD recessed graduations
  const cerachromBezel = new THREE.MeshPhysicalMaterial({
    map: tex.bezelColor,
    metalnessMap: tex.bezelMetalness,
    metalness: 0.88,
    roughnessMap: tex.bezelRoughness,
    roughness: 1.0,
    bumpMap: tex.bezelBump,
    bumpScale: 0.00048,
    clearcoat: 0.88,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.05,
  });

  // Deep royal blue sunray lacquered dial
  const sunrayDial = new THREE.MeshPhysicalMaterial({
    map: tex.dialColor,
    metalnessMap: tex.dialMetalness,
    metalness: 0.86,
    roughnessMap: tex.dialRoughness,
    roughness: 1.0,
    bumpMap: tex.dialBump,
    bumpScale: 0.00028,
    clearcoat: 0.42,
    clearcoatRoughness: 0.15,
    envMapIntensity: 1.05,
  });

  // Satin white date disc
  const dateDisc = new THREE.MeshStandardMaterial({
    map: tex.dateDiscColor,
    color: new THREE.Color('#FFFFFF'),
    metalness: 0.04,
    roughness: 0.38,
    envMapIntensity: 0.6,
  });

  // Flat sapphire crystal (ultra-clear low-opacity specular shell — preserves deep royal blue dial!)
  const sapphireCrystal = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#F2F7FC'),
    metalness: 0.04,
    roughness: 0.02,
    transparent: true,
    opacity: 0.032,
    ior: 1.76,
    reflectivity: 1.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    envMapIntensity: 1.6,
    depthWrite: false,
  });

  // Curved beveled Cyclops rim shell (optical magnification handled by inner shader plane!)
  const cyclopsShell = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#E3F2FF'),
    metalness: 0.06,
    roughness: 0.025,
    transparent: true,
    opacity: 0.14,
    ior: 1.76,
    reflectivity: 1.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.015,
    envMapIntensity: 1.8,
    depthWrite: false,
  });

  // Chromalight luminous inserts ONLY — crisp white in daylight, #56CFFF in dark!
  const chromalightLume = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#E4E9EF'),
    emissive: new THREE.Color(PALETTE.chromalightBlue),
    emissiveIntensity: 0.0,
    metalness: 0.02,
    roughness: 0.55,
    toneMapped: false, // Allows selective Bloom threshold > 1.4 to glow ONLY lume!
  });

  // Triplock & caseback elastomer gaskets
  const rubberSeal = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#16191E'),
    metalness: 0.04,
    roughness: 0.72,
    envMapIntensity: 0.4,
  });

  // Calibre 3235 internal movement materials (deepened contrast against pure white studio!)
  const mainplatePerlage = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#AEB6BF'),
    metalness: 0.92,
    roughness: 0.42,
    roughnessMap: tex.perlageRoughness,
    bumpMap: tex.perlageBump,
    bumpScale: 0.00038,
    envMapIntensity: 1.05,
  });

  const bridgesGeneva = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#B5BDC6'),
    metalness: 0.94,
    roughness: 0.34,
    roughnessMap: tex.genevaRoughness,
    bumpMap: tex.genevaBump,
    bumpScale: 0.00042,
    envMapIntensity: 1.12,
  });

  const rotorBrush = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#B2BAC3'),
    metalness: 0.94,
    roughness: 0.28,
    roughnessMap: tex.casebackBrushRoughness,
    bumpMap: tex.casebackBrushBump,
    bumpScale: 0.00034,
    envMapIntensity: 1.12,
  });

  const brassGear = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#DDB662'),
    metalness: 0.98,
    roughness: 0.19,
    envMapIntensity: 1.45,
  });

  const nickelEscapement = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#C4CCD4'),
    metalness: 0.96,
    roughness: 0.22,
    envMapIntensity: 1.35,
  });

  const hairspringBlue = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#1858C8'),
    metalness: 0.92,
    roughness: 0.18,
    envMapIntensity: 1.5,
  });

  const rubyJewel = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#CF1757'),
    emissive: new THREE.Color('#380015'),
    emissiveIntensity: 0.35,
    metalness: 0.1,
    roughness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.4,
  });

  const bluedScrew = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#1E5FC9'),
    metalness: 0.96,
    roughness: 0.14,
    envMapIntensity: 1.5,
  });

  const claspPolished = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#E1E6EB'),
    metalness: 0.99,
    roughness: 0.08,
    bumpMap: tex.claspEngraveBump,
    bumpScale: 0.00035,
    envMapIntensity: 1.5,
  });

  const claspBrushed = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#D3D9E0'),
    metalness: 0.96,
    roughness: 0.28,
    roughnessMap: tex.steelBrushedRoughness,
    bumpMap: tex.steelBrushedBump,
    bumpScale: 0.00018,
    envMapIntensity: 1.35,
  });

  // Attach shared underwater world-space waterline hook to exterior & visible materials
  const hookList: Array<[THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial, string]> = [
    [steelBrushed, 'steel-b'],
    [steelPolished, 'steel-p'],
    [steelCaseback, 'steel-cb'],
    [steelRehaut, 'steel-rh'],
    [goldPolished, 'gold-p'],
    [goldBrushed, 'gold-b'],
    [goldCrownFace, 'gold-cf'],
    [cerachromBezel, 'cerachrom'],
    [sunrayDial, 'dial'],
    [dateDisc, 'date'],
    [rubberSeal, 'seal'],
    [claspPolished, 'clasp-p'],
    [claspBrushed, 'clasp-b'],
  ];
  for (const [mat, key] of hookList) {
    applyUnderwaterShaderHook(mat, waterUniforms, key);
  }

  const all: THREE.Material[] = [
    steelBrushed,
    steelPolished,
    steelCaseback,
    steelRehaut,
    goldPolished,
    goldBrushed,
    goldCrownFace,
    cerachromBezel,
    sunrayDial,
    dateDisc,
    sapphireCrystal,
    cyclopsShell,
    chromalightLume,
    rubberSeal,
    mainplatePerlage,
    bridgesGeneva,
    rotorBrush,
    brassGear,
    nickelEscapement,
    hairspringBlue,
    rubyJewel,
    bluedScrew,
    claspPolished,
    claspBrushed,
  ];

  return {
    steelBrushed,
    steelPolished,
    steelCaseback,
    steelRehaut,
    goldPolished,
    goldBrushed,
    goldCrownFace,
    cerachromBezel,
    sunrayDial,
    dateDisc,
    sapphireCrystal,
    cyclopsShell,
    chromalightLume,
    rubberSeal,
    mainplatePerlage,
    bridgesGeneva,
    rotorBrush,
    brassGear,
    nickelEscapement,
    hairspringBlue,
    rubyJewel,
    bluedScrew,
    claspPolished,
    claspBrushed,
    dispose: () => {
      all.forEach((m) => m.dispose());
    },
  };
}
