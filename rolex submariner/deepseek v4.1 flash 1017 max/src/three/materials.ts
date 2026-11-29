import {
  DoubleSide,
  FrontSide,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Vector2,
  type Material,
} from "three";
import {
  makeBrushedNormal,
  makeCircularBrushNormal,
  makeGenevaTexture,
  makePerlageTexture,
  makeSunrayNormal,
} from "./textures";
import { underwaterPatch } from "./shaderUniforms";

/**
 * Physical material library for the 126613LB.
 *
 * Steel is modelled as a brushed anisotropic metal with normal-mapped grain and
 * polished chamfers as a separate material. The gold is a warm 18 ct yellow gold
 * (not a flat yellow), the Cerachrom insert is a glossy dielectric with a
 * clearcoat, the dial is a metallic sunray finish driven by a radial normal map.
 */
export interface WatchMaterials {
  steelBrushed: MeshPhysicalMaterial;
  steelPolished: MeshPhysicalMaterial;
  steelCaseFlank: MeshPhysicalMaterial;
  goldPolished: MeshPhysicalMaterial;
  goldBrushed: MeshPhysicalMaterial;
  goldBezel: MeshPhysicalMaterial;
  goldDeep: MeshPhysicalMaterial;
  ceramicBlue: MeshPhysicalMaterial;
  sapphire: MeshPhysicalMaterial;
  sapphireLens: MeshPhysicalMaterial;
  dial: MeshPhysicalMaterial;
  dialPrint: MeshStandardMaterial;
  lume: MeshStandardMaterial;
  lumeFaint: MeshStandardMaterial;
  dateDisc: MeshStandardMaterial;
  gasket: MeshStandardMaterial;
  rubber: MeshStandardMaterial;
  rhodium: MeshPhysicalMaterial;
  rhodiumBrushed: MeshPhysicalMaterial;
  brass: MeshPhysicalMaterial;
  steelDark: MeshPhysicalMaterial;
  bluedSteel: MeshPhysicalMaterial;
  ruby: MeshPhysicalMaterial;
  screwSteel: MeshPhysicalMaterial;
  blackPolished: MeshPhysicalMaterial;
  whitePrint: MeshStandardMaterial;
  caseback: MeshPhysicalMaterial;
  movementPlate: MeshPhysicalMaterial;
}

const patchedRoots = new WeakSet<Material>();

const patch = <T extends MeshPhysicalMaterial | MeshStandardMaterial>(material: T, key: string): T => {
  material.onBeforeCompile = (shader) => underwaterPatch(shader);
  material.customProgramCacheKey = () => `sub-${key}-v1`;
  patchedRoots.add(material);
  return material;
};

export const createMaterials = (): WatchMaterials => {
  const brushedNormal = makeBrushedNormal(1024, 0);
  const circularBrushNormal = makeCircularBrushNormal(1024);
  const sunrayNormal = makeSunrayNormal(2048);
  const perlage = makePerlageTexture(1024);
  const geneva = makeGenevaTexture(1024, 1024);

  const steelBrushed = patch(
    new MeshPhysicalMaterial({
      name: "steel-brushed",
      color: "#a8aeb5",
      metalness: 1,
      roughness: 0.34,
      anisotropy: 0.35,
      anisotropyRotation: Math.PI / 2,
      normalMap: brushedNormal,
      normalScale: new Vector2(0.32, 0.32),
      envMapIntensity: 1.15,
    }),
    "steel-brushed",
  );

  const steelPolished = patch(
    new MeshPhysicalMaterial({
      name: "steel-polished",
      color: "#c3c8cd",
      metalness: 1,
      roughness: 0.075,
      envMapIntensity: 1.3,
      clearcoat: 0.25,
      clearcoatRoughness: 0.08,
    }),
    "steel-polished",
  );

  const steelCaseFlank = patch(
    new MeshPhysicalMaterial({
      name: "steel-case-flank",
      color: "#b8bfc6",
      metalness: 1,
      roughness: 0.16,
      envMapIntensity: 1.25,
    }),
    "steel-flank",
  );

  const goldPolished = patch(
    new MeshPhysicalMaterial({
      name: "gold-polished",
      color: "#d2a659",
      metalness: 1,
      roughness: 0.1,
      envMapIntensity: 1.4,
    }),
    "gold-polished",
  );

  const goldBrushed = patch(
    new MeshPhysicalMaterial({
      name: "gold-brushed",
      color: "#cfa961",
      metalness: 1,
      roughness: 0.3,
      anisotropy: 0.3,
      normalMap: brushedNormal,
      envMapIntensity: 1.2,
    }),
    "gold-brushed",
  );

  const goldBezel = patch(
    new MeshPhysicalMaterial({
      name: "gold-bezel-teeth",
      color: "#d8b06a",
      metalness: 1,
      roughness: 0.14,
      envMapIntensity: 1.45,
    }),
    "gold-bezel",
  );

  const goldDeep = patch(
    new MeshPhysicalMaterial({
      name: "gold-deep",
      color: "#b98f4c",
      metalness: 1,
      roughness: 0.22,
      envMapIntensity: 1.2,
    }),
    "gold-deep",
  );

  const ceramicBlue = patch(
    new MeshPhysicalMaterial({
      name: "ceramic-blue",
      color: "#082c5c",
      metalness: 0.0,
      roughness: 0.065,
      clearcoat: 1,
      clearcoatRoughness: 0.035,
      ior: 1.58,
      envMapIntensity: 1.5,
      specularIntensity: 1,
    }),
    "ceramic-blue",
  );

  const sapphire = new MeshPhysicalMaterial({
    name: "sapphire-crystal",
    color: "#ffffff",
    metalness: 0,
    roughness: 0.012,
    transmission: 1,
    thickness: 0.00012,
    ior: 1.76,
    envMapIntensity: 0.5,
    attenuationColor: "#ffffff",
    attenuationDistance: 10,
    clearcoat: 0.18,
    clearcoatRoughness: 0.03,
    specularIntensity: 0.45,
    side: FrontSide,
  });

  const sapphireLens = new MeshPhysicalMaterial({
    name: "sapphire-cyclops",
    color: "#ffffff",
    metalness: 0,
    roughness: 0.008,
    transmission: 1,
    thickness: 0.0006,
    ior: 1.76,
    envMapIntensity: 1.05,
    attenuationColor: "#f4faff",
    attenuationDistance: 10,
    clearcoat: 0.55,
    clearcoatRoughness: 0.02,
    side: FrontSide,
  });

  const dial = patch(
    new MeshPhysicalMaterial({
      name: "dial-sunray",
      color: "#0a3470",
      metalness: 0.62,
      roughness: 0.38,
      clearcoat: 0.5,
      clearcoatRoughness: 0.24,
      normalMap: sunrayNormal,
      envMapIntensity: 1.4,
    }),
    "dial-sunray",
  );
  dial.normalScale.set(0.6, 0.6);

  const dialPrint = patch(
    new MeshStandardMaterial({
      name: "dial-printing",
      color: "#eef3f7",
      roughness: 0.5,
      metalness: 0.0,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
      side: DoubleSide,
    }),
    "dial-print",
  );

  const lume = patch(
    new MeshStandardMaterial({
      name: "chromalight",
      color: "#e9f7ff",
      roughness: 0.42,
      metalness: 0.0,
      emissive: "#56cfff",
      emissiveIntensity: 0,
    }),
    "lume",
  );

  const lumeFaint = patch(
    new MeshStandardMaterial({
      name: "chromalight-pip",
      color: "#eaf8ff",
      roughness: 0.38,
      metalness: 0.0,
      emissive: "#56cfff",
      emissiveIntensity: 0,
    }),
    "lume-faint",
  );

  const dateDisc = patch(
    new MeshStandardMaterial({
      name: "date-disc",
      color: "#f2f0e9",
      roughness: 0.55,
      metalness: 0.0,
    }),
    "date-disc",
  );

  const gasket = patch(
    new MeshStandardMaterial({
      name: "case-gasket",
      color: "#0a0b0c",
      roughness: 0.78,
      metalness: 0.04,
    }),
    "gasket",
  );

  const rubber = patch(
    new MeshStandardMaterial({
      name: "crown-gasket",
      color: "#101214",
      roughness: 0.62,
      metalness: 0.08,
    }),
    "rubber",
  );

  const rhodium = patch(
    new MeshPhysicalMaterial({
      name: "movement-rhodium",
      color: "#b9bcc1",
      metalness: 1,
      roughness: 0.24,
      envMapIntensity: 1.05,
      anisotropy: 0.15,
    }),
    "rhodium",
  );

  const rhodiumBrushed = patch(
    new MeshPhysicalMaterial({
      name: "movement-bridge",
      color: "#d8d9d4",
      metalness: 1,
      roughness: 0.32,
      map: geneva,
      anisotropy: 0.3,
      envMapIntensity: 1.25,
      normalMap: brushedNormal,
      normalScale: new Vector2(0.15, 0.15),
    }),
    "rhodium-brushed",
  );

  const brass = patch(
    new MeshPhysicalMaterial({
      name: "movement-brass",
      color: "#c8a260",
      metalness: 1,
      roughness: 0.28,
      envMapIntensity: 1.1,
    }),
    "brass",
  );

  const steelDark = patch(
    new MeshPhysicalMaterial({
      name: "movement-steel",
      color: "#8f959b",
      metalness: 1,
      roughness: 0.3,
      envMapIntensity: 1.0,
    }),
    "steel-dark",
  );

  const bluedSteel = patch(
    new MeshPhysicalMaterial({
      name: "blued-steel",
      color: "#2c4f86",
      metalness: 1,
      roughness: 0.16,
      envMapIntensity: 1.2,
    }),
    "blued-steel",
  );

  const ruby = patch(
    new MeshPhysicalMaterial({
      name: "ruby-jewel",
      color: "#8e1226",
      metalness: 0,
      roughness: 0.06,
      clearcoat: 1,
      clearcoatRoughness: 0.04,
      ior: 1.76,
      envMapIntensity: 1.4,
    }),
    "ruby",
  );

  const screwSteel = patch(
    new MeshPhysicalMaterial({
      name: "screw-steel",
      color: "#c6cacd",
      metalness: 1,
      roughness: 0.19,
      envMapIntensity: 1.2,
    }),
    "screw-steel",
  );

  const blackPolished = patch(
    new MeshPhysicalMaterial({
      name: "black-polished",
      color: "#0b0c0e",
      metalness: 0.2,
      roughness: 0.09,
      clearcoat: 1,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.1,
    }),
    "black-polished",
  );

  const whitePrint = patch(
    new MeshStandardMaterial({
      name: "white-print",
      color: "#f2f4f5",
      roughness: 0.5,
      metalness: 0,
    }),
    "white-print",
  );

  const caseback = patch(
    new MeshPhysicalMaterial({
      name: "caseback",
      color: "#b2b8be",
      metalness: 1,
      roughness: 0.32,
      normalMap: circularBrushNormal,
      envMapIntensity: 1.15,
    }),
    "caseback",
  );

  const movementPlate = patch(
    new MeshPhysicalMaterial({
      name: "movement-mainplate",
      color: "#b6b4a8",
      metalness: 0.95,
      roughness: 0.4,
      map: perlage,
      envMapIntensity: 0.9,
    }),
    "movement-plate",
  );

  return {
    steelBrushed,
    steelPolished,
    steelCaseFlank,
    goldPolished,
    goldBrushed,
    goldBezel,
    goldDeep,
    ceramicBlue,
    sapphire,
    sapphireLens,
    dial,
    dialPrint,
    lume,
    lumeFaint,
    dateDisc,
    gasket,
    rubber,
    rhodium,
    rhodiumBrushed,
    brass,
    steelDark,
    bluedSteel,
    ruby,
    screwSteel,
    blackPolished,
    whitePrint,
    caseback,
    movementPlate,
  };
};

export const disposeMaterials = (materials: WatchMaterials): void => {
  for (const material of Object.values(materials)) {
    const m = material as MeshPhysicalMaterial;
    m.map?.dispose();
    m.normalMap?.dispose();
    m.roughnessMap?.dispose();
    m.metalnessMap?.dispose();
    m.alphaMap?.dispose();
    m.clearcoatNormalMap?.dispose();
    m.dispose();
  }
};




