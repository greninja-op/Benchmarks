import * as THREE from 'three';
import {
  createBezelInsertTextures,
  createBrushedMetalTexture,
  createDateDiscTexture,
  createMovementBridgeTexture,
  createRehautTexture,
  createSunrayDialTextures,
} from './proceduralTextures';

export interface WatchMaterialLibrary {
  brushedSteel: THREE.MeshPhysicalMaterial;
  polishedSteel: THREE.MeshPhysicalMaterial;
  polishedGold: THREE.MeshPhysicalMaterial;
  brushedGold: THREE.MeshPhysicalMaterial;
  blueCeramic: THREE.MeshPhysicalMaterial;
  sunrayDial: THREE.MeshPhysicalMaterial;
  sapphireCrystal: THREE.MeshPhysicalMaterial;
  cyclopsLens: THREE.MeshPhysicalMaterial;
  dateDiscMat: THREE.MeshStandardMaterial;
  chromalightLume: THREE.MeshStandardMaterial;
  rehautMat: THREE.MeshStandardMaterial;
  rubberGasket: THREE.MeshStandardMaterial;
  rhodiumBridge: THREE.MeshPhysicalMaterial;
  brassGear: THREE.MeshStandardMaterial;
  rubyJewel: THREE.MeshPhysicalMaterial;
  parachromBlue: THREE.MeshStandardMaterial;
  dispose: () => void;
}

/**
 * Constructs the complete PBR horological material library for the
 * Rolex Submariner Date 126613LB (Yellow Rolesor).
 */
export function createWatchMaterials(): WatchMaterialLibrary {
  const dialTex = createSunrayDialTextures();
  const bezelTex = createBezelInsertTextures();
  const dateTex = createDateDiscTexture();
  const brushedTex = createBrushedMetalTexture();
  const rehautTex = createRehautTexture();
  const bridgeTex = createMovementBridgeTexture();

  // 1. 904L Oystersteel — True heavy machined satin-brushed stainless steel (cool silver-gunmetal sheen, crisp visible grain!)
  const brushedSteel = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#B4BDC8'),
    map: brushedTex,
    metalness: 0.98,
    roughness: 0.34,
    roughnessMap: brushedTex,
    bumpMap: brushedTex,
    bumpScale: 0.00018,
    clearcoat: 0.06,
    clearcoatRoughness: 0.25,
    envMapIntensity: 1.05,
  });

  // 2. 904L Oystersteel — Liquid-chrome mirror-polished case flanks, bevels & crown guards
  const polishedSteel = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#CCD3DC'),
    metalness: 1.0,
    roughness: 0.032,
    clearcoat: 0.12,
    clearcoatRoughness: 0.03,
    envMapIntensity: 1.18,
  });

  // 3. 18ct Yellow Gold — Deep burnished Rolex 18ct yellow gold (rich warm amber-bronze shadows + sparkling gold highlights!)
  const polishedGold = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#E2AC3A'),
    metalness: 1.0,
    roughness: 0.065,
    clearcoat: 0.14,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.18,
  });

  // 4. 18ct Yellow Gold — Fine satin brushed (crown emblem, movement balance)
  const brushedGold = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#D49E32'),
    metalness: 0.98,
    roughness: 0.24,
    bumpMap: brushedTex,
    bumpScale: 0.00008,
    envMapIntensity: 1.05,
  });

  // 5. Blue Cerachrom Bezel Insert — Deep jewel-sapphire glossy ceramic with gleaming gold-PVD engraved scale
  const blueCeramic = new THREE.MeshPhysicalMaterial({
    map: bezelTex.colorMap,
    metalnessMap: bezelTex.metalnessMap,
    roughnessMap: bezelTex.roughnessMap,
    bumpMap: bezelTex.bumpMap,
    bumpScale: 0.00028,
    metalness: 1.0,
    roughness: 1.0,
    clearcoat: 0.85,
    clearcoatRoughness: 0.05,
    ior: 1.85,
    envMapIntensity: 0.85,
  });

  // 6. Royal Blue Sunray Dial — Deep royal sapphire sunburst with rich metallic sweep (zero milky washout!)
  const sunrayDial = new THREE.MeshPhysicalMaterial({
    map: dialTex.colorMap,
    roughnessMap: dialTex.roughnessMap,
    bumpMap: dialTex.bumpMap,
    bumpScale: 0.00006,
    metalness: 0.56,
    roughness: 0.28,
    clearcoat: 0.24,
    clearcoatRoughness: 0.16,
    envMapIntensity: 0.78,
  });

  // 7. Flat Sapphire Crystal — Double-sided anti-reflective Rolex sapphire (crystal-clear view of deep blue dial!)
  const sapphireCrystal = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#FFFFFF'),
    metalness: 0.0,
    roughness: 0.015,
    ior: 1.76,
    reflectivity: 0.45,
    transparent: true,
    opacity: 0.016,
    clearcoat: 0.14,
    clearcoatRoughness: 0.02,
    envMapIntensity: 0.48,
    depthWrite: false,
  });

  // 8. Curved Plano-Convex Cyclops Lens — Genuine physical transmission refraction (IOR 1.76) magnifying physical dateDisc!
  const cyclopsLens = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#FFFFFF'),
    metalness: 0.0,
    roughness: 0.015,
    transmission: 0.98,
    ior: 1.76,
    thickness: 0.0032,
    attenuationColor: new THREE.Color('#F5FAFF'),
    attenuationDistance: 0.08,
    specularIntensity: 0.9,
    clearcoat: 0.75,
    clearcoatRoughness: 0.02,
    envMapIntensity: 1.25,
  });

  // 9. Physical 31-day Date Disc
  const dateDiscMat = new THREE.MeshStandardMaterial({
    map: dateTex,
    metalness: 0.04,
    roughness: 0.42,
    envMapIntensity: 0.85,
  });

  // 10. Chromalight Luminous Inserts — Crisp white in daylight, emissive ice-blue #56CFFF ONLY during LUME_DISPLAY!
  const chromalightLume = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#F4F7F4'),
    emissive: new THREE.Color('#56CFFF'),
    emissiveIntensity: 0.0, // Dynamically driven by timeline lumeIntensity!
    metalness: 0.0,
    roughness: 0.28,
    toneMapped: false, // Allows restrained selective bloom when emissiveIntensity > 1
  });

  // 11. Engraved Rehaut inner flange
  const rehautMat = new THREE.MeshStandardMaterial({
    map: rehautTex,
    metalness: 0.92,
    roughness: 0.22,
    side: THREE.DoubleSide,
    envMapIntensity: 1.2,
  });

  // 12. Matte black nitrile rubber O-ring gaskets (caseback + Triplock seals)
  const rubberGasket = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#14171C'),
    metalness: 0.02,
    roughness: 0.78,
    envMapIntensity: 0.4,
  });

  // 13. Rhodium-plated Calibre 3235 bridges & mainplate
  const rhodiumBridge = new THREE.MeshPhysicalMaterial({
    map: bridgeTex,
    color: new THREE.Color('#D7DCE2'),
    metalness: 0.94,
    roughness: 0.22,
    clearcoat: 0.1,
    envMapIntensity: 1.35,
  });

  // 14. Horological gilt brass gears & barrel
  const brassGear = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#D5AF5C'),
    metalness: 0.94,
    roughness: 0.24,
    envMapIntensity: 1.3,
  });

  // 15. Synthetic ruby pivot jewels
  const rubyJewel = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#C8104A'),
    emissive: new THREE.Color('#420214'),
    emissiveIntensity: 0.25,
    metalness: 0.05,
    roughness: 0.08,
    clearcoat: 1.0,
    ior: 1.77,
    envMapIntensity: 1.5,
  });

  // 16. Blue Parachrom hairspring
  const parachromBlue = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#1B6CE5'),
    metalness: 0.92,
    roughness: 0.18,
    envMapIntensity: 1.5,
  });

  const textures = [
    dialTex.colorMap,
    dialTex.roughnessMap,
    dialTex.bumpMap,
    bezelTex.colorMap,
    bezelTex.metalnessMap,
    bezelTex.roughnessMap,
    bezelTex.bumpMap,
    dateTex,
    brushedTex,
    rehautTex,
    bridgeTex,
  ];

  const materials = [
    brushedSteel,
    polishedSteel,
    polishedGold,
    brushedGold,
    blueCeramic,
    sunrayDial,
    sapphireCrystal,
    cyclopsLens,
    dateDiscMat,
    chromalightLume,
    rehautMat,
    rubberGasket,
    rhodiumBridge,
    brassGear,
    rubyJewel,
    parachromBlue,
  ];

  return {
    brushedSteel,
    polishedSteel,
    polishedGold,
    brushedGold,
    blueCeramic,
    sunrayDial,
    sapphireCrystal,
    cyclopsLens,
    dateDiscMat,
    chromalightLume,
    rehautMat,
    rubberGasket,
    rhodiumBridge,
    brassGear,
    rubyJewel,
    parachromBlue,
    dispose: () => {
      textures.forEach((t) => t.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
