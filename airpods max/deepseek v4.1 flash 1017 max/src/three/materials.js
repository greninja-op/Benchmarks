/* ============================================================
   PBR material system — studio-physical anodized aluminum,
   knit textiles, stainless steel, Smart Case microfiber.
   Includes the five-finish color morphing engine.
   ============================================================ */

import * as THREE from 'three';
import {
  canopyWeave,
  cushionWeave,
  acousticMesh,
  anodizedGrain,
  brushedSteel,
  perforatedGrille,
  microfiber,
  contactShadow,
} from './textures/procedural.js';

export const FINISHES = [
  {
    name: 'Silver',
    label: 'Silver',
    css: '#D9DAD9',
    alu: '#bdbebf',
    canopy: '#d2d2cd',
    cushion: '#ced0cb',
    inner: '#b4b5b0',
    foam: '#c8c9c4',
    trim: '#a9aaa5',
    caseBody: '#969793',
    caseLining: '#e4e4df',
    accent: '#f4f4f2',
    lightTint: '#f2f3f4',
  },
  {
    name: 'Space Gray',
    label: 'Space Gray',
    css: '#6E7073',
    alu: '#4a4b4e',
    canopy: '#3f4043',
    cushion: '#46474a',
    inner: '#3d3e41',
    foam: '#3a3b3e',
    trim: '#333438',
    caseBody: '#3b3c3f',
    caseLining: '#56575a',
    accent: '#8b8d90',
    lightTint: '#9aa0a8',
  },
  {
    name: 'Sky Blue',
    label: 'Sky Blue',
    css: '#B7CEDD',
    alu: '#8fb3c9',
    canopy: '#b2cbd9',
    cushion: '#a9c4d3',
    inner: '#7d9cae',
    foam: '#c2d6e0',
    trim: '#7e9aa9',
    caseBody: '#3a5a6e',
    caseLining: '#93adbc',
    accent: '#d4e6ef',
    lightTint: '#bcd8e8',
  },
  {
    name: 'Pink',
    label: 'Pink',
    css: '#EBC9CE',
    alu: '#dbb3b8',
    canopy: '#e8c4c7',
    cushion: '#e0bbbf',
    inner: '#b98f95',
    foam: '#ecd2d4',
    trim: '#c39aa0',
    caseBody: '#b98a91',
    caseLining: '#e8cccf',
    accent: '#f6e3e5',
    lightTint: '#f0d3d6',
  },
  {
    name: 'Green',
    label: 'Green',
    css: '#C7D5C4',
    alu: '#a9bda6',
    canopy: '#c3d3bf',
    cushion: '#b8cab5',
    inner: '#8fa28d',
    foam: '#cddac9',
    trim: '#96a893',
    caseBody: '#6e856c',
    caseLining: '#c9d5c5',
    accent: '#e3ebe0',
    lightTint: '#cfe0cb',
  },
];

const FINISH_COLORS = FINISHES.map((f) => {
  const o = {};
  for (const k of Object.keys(f)) {
    if (k === 'name' || k === 'label' || k === 'css') continue;
    o[k] = new THREE.Color(f[k]);
  }
  return o;
});

function tex(canvas, { srgb = false, repeat = [1, 1], wrap = THREE.RepeatWrapping, anisotropy = 8 } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = wrap;
  t.wrapT = wrap;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = anisotropy;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.needsUpdate = true;
  return t;
}

const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));

/**
 * Build every material for the model. Async so the loader can breathe
 * while the procedural textures are generated.
 */
export async function createMaterialKit({ renderer, onProgress = () => {} }) {
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  onProgress(0.02);
  await nextFrame();

  const WEAVE = canopyWeave();
  onProgress(0.18);
  await nextFrame();

  const CUSHION = cushionWeave();
  onProgress(0.3);
  await nextFrame();

  const ACOUSTIC_L = acousticMesh({ letter: 'L' });
  const ACOUSTIC_R = acousticMesh({ letter: 'R' });
  onProgress(0.42);
  await nextFrame();

  const GRAIN = anodizedGrain();
  const BRUSH = brushedSteel();
  onProgress(0.52);
  await nextFrame();

  const GRILLE = perforatedGrille();
  onProgress(0.62);
  await nextFrame();

  const MICRO = microfiber();
  onProgress(0.72);
  await nextFrame();

  const SHADOW = contactShadow();

  /* ------------------------------------------------------------------ */
  /* texture instances                                                    */
  /* ------------------------------------------------------------------ */
  const T = {
    canopyMap: tex(WEAVE.map, { srgb: true, repeat: [3, 2.5], anisotropy: maxAniso }),
    canopyNormal: tex(WEAVE.normalMap, { repeat: [3, 2.5], anisotropy: maxAniso }),
    canopyRough: tex(WEAVE.roughnessMap, { repeat: [3, 2.5], anisotropy: maxAniso }),
    canopyAlpha: tex(WEAVE.alphaMap, { repeat: [3, 2.5], anisotropy: maxAniso }),

    cushionMap: tex(CUSHION.map, { srgb: true, repeat: [4.5, 1.4], anisotropy: maxAniso }),
    cushionNormal: tex(CUSHION.normalMap, { repeat: [4.5, 1.4], anisotropy: maxAniso }),
    cushionRough: tex(CUSHION.roughnessMap, { repeat: [4.5, 1.4], anisotropy: maxAniso }),

    acousticLMap: tex(ACOUSTIC_L.map, { srgb: true, wrap: THREE.ClampToEdgeWrapping, anisotropy: maxAniso }),
    acousticLNormal: tex(ACOUSTIC_L.normalMap, { wrap: THREE.ClampToEdgeWrapping, anisotropy: maxAniso }),
    acousticLRough: tex(ACOUSTIC_L.roughnessMap, { wrap: THREE.ClampToEdgeWrapping, anisotropy: maxAniso }),
    acousticRMap: tex(ACOUSTIC_R.map, { srgb: true, wrap: THREE.ClampToEdgeWrapping, anisotropy: maxAniso }),
    acousticRNormal: tex(ACOUSTIC_R.normalMap, { wrap: THREE.ClampToEdgeWrapping, anisotropy: maxAniso }),
    acousticRRough: tex(ACOUSTIC_R.roughnessMap, { wrap: THREE.ClampToEdgeWrapping, anisotropy: maxAniso }),

    grainNormal: tex(GRAIN.normalMap, { repeat: [5, 5], anisotropy: maxAniso }),
    grainRough: tex(GRAIN.roughnessMap, { repeat: [5, 5], anisotropy: maxAniso }),

    brushNormal: tex(BRUSH.normalMap, { repeat: [2, 2], anisotropy: maxAniso }),
    brushRough: tex(BRUSH.roughnessMap, { repeat: [2, 2], anisotropy: maxAniso }),

    grilleMap: tex(GRILLE.map, { srgb: true, repeat: [1, 1], anisotropy: maxAniso }),
    grilleNormal: tex(GRILLE.normalMap, { repeat: [1, 1], anisotropy: maxAniso }),
    grilleAlpha: tex(GRILLE.alphaMap, { repeat: [1, 1], anisotropy: maxAniso }),
    grilleRough: tex(GRILLE.roughnessMap, { repeat: [1, 1], anisotropy: maxAniso }),

    microMap: tex(MICRO.map, { srgb: true, repeat: [3, 3], anisotropy: maxAniso }),
    microNormal: tex(MICRO.normalMap, { repeat: [3, 3], anisotropy: maxAniso }),
    microRough: tex(MICRO.roughnessMap, { repeat: [3, 3], anisotropy: maxAniso }),

    shadowMap: tex(SHADOW.map, { wrap: THREE.ClampToEdgeWrapping, anisotropy: maxAniso }),
  };
  T.shadowMap.repeat.set(1, 1);
  onProgress(0.8);
  await nextFrame();

  /* ------------------------------------------------------------------ */
  /* materials                                                           */
  /* ------------------------------------------------------------------ */
  const M = {};

  M.cupAluminum = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 0.9,
    roughness: 0.3,
    normalMap: T.grainNormal,
    normalScale: new THREE.Vector2(0.5, 0.5),
    envMapIntensity: 1.1,
  });

  M.controlButton = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 0.8,
    roughness: 0.4,
    normalMap: T.grainNormal,
    normalScale: new THREE.Vector2(0.2, 0.2),
    envMapIntensity: 0.95,
  });

  M.crownKnurl = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 0.86,
    roughness: 0.4,
    normalMap: T.grainNormal,
    normalScale: new THREE.Vector2(0.22, 0.22),
    envMapIntensity: 1.0,
  });

  M.crownCap = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 0.55,
    roughness: 0.6,
    normalMap: T.grainNormal,
    normalScale: new THREE.Vector2(0.28, 0.28),
    envMapIntensity: 0.5,
    side: THREE.DoubleSide,
  });

  M.cupInteriorDark = new THREE.MeshStandardMaterial({
    color: 0x151518,
    metalness: 0.25,
    roughness: 0.62,
    normalMap: T.grainNormal,
    normalScale: new THREE.Vector2(0.4, 0.4),
    side: THREE.DoubleSide,
  });

  M.seamDark = new THREE.MeshStandardMaterial({ color: 0x08080a, metalness: 0.2, roughness: 0.66 });

  M.micSlit = new THREE.MeshStandardMaterial({ color: 0x050506, metalness: 0.4, roughness: 0.35 });

  M.canopyKnit = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: T.canopyMap,
    normalMap: T.canopyNormal,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughnessMap: T.canopyRough,
    roughness: 0.9,
    metalness: 0,
    sheen: 0.28,
    sheenRoughness: 0.75,
    sheenColor: new THREE.Color(0xffffff),
    envMapIntensity: 0.75,
    side: THREE.DoubleSide,
  });

  M.canopyLiner = new THREE.MeshStandardMaterial({
    color: 0x1b1b1d,
    roughness: 0.96,
    metalness: 0,
    side: THREE.DoubleSide,
  });

  M.canopySmooth = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.8,
    metalness: 0.02,
    sheen: 0.06,
    sheenRoughness: 0.9,
    envMapIntensity: 0.55,
  });

  M.cushionKnit = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: T.cushionMap,
    normalMap: T.cushionNormal,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: T.cushionRough,
    roughness: 0.93,
    metalness: 0,
    sheen: 0.3,
    sheenRoughness: 0.7,
    sheenColor: new THREE.Color(0xffffff),
    envMapIntensity: 0.7,
  });

  M.cushionInnerL = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: T.acousticLMap,
    normalMap: T.acousticLNormal,
    normalScale: new THREE.Vector2(0.42, 0.42),
    roughnessMap: T.acousticLRough,
    roughness: 0.93,
    metalness: 0,
    sheen: 0.2,
    sheenRoughness: 0.85,
    envMapIntensity: 0.5,
  });

  M.cushionInnerR = M.cushionInnerL.clone();
  M.cushionInnerR.map = T.acousticRMap;
  M.cushionInnerR.normalMap = T.acousticRNormal;
  M.cushionInnerR.roughnessMap = T.acousticRRough;

  M.panelBacking = new THREE.MeshStandardMaterial({ color: 0x0d0d0f, roughness: 1, metalness: 0 });

  M.foamLight = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.96, metalness: 0 });

  M.stemSteel = new THREE.MeshPhysicalMaterial({
    color: 0xf4f5f6,
    metalness: 1,
    roughness: 0.075,
    normalMap: T.brushNormal,
    normalScale: new THREE.Vector2(0.12, 0.12),
    envMapIntensity: 1.45,
  });

  M.pivotSteel = new THREE.MeshPhysicalMaterial({
    color: 0xdcdde0,
    metalness: 1,
    roughness: 0.14,
    normalMap: T.brushNormal,
    normalScale: new THREE.Vector2(0.1, 0.1),
    envMapIntensity: 1.3,
  });

  M.driverCone = new THREE.MeshPhysicalMaterial({
    color: 0x17171a,
    metalness: 0.2,
    roughness: 0.72,
    normalMap: T.cushionNormal,
    normalScale: new THREE.Vector2(0.5, 0.5),
    clearcoat: 0.1,
    clearcoatRoughness: 0.5,
  });

  M.driverSurround = new THREE.MeshStandardMaterial({ color: 0x101012, roughness: 0.55, metalness: 0.1 });
  M.driverMetal = new THREE.MeshPhysicalMaterial({
    color: 0x9a9b9f,
    metalness: 1,
    roughness: 0.28,
    normalMap: T.brushNormal,
    normalScale: new THREE.Vector2(0.2, 0.2),
    envMapIntensity: 1.1,
  });
  M.driverMagnet = new THREE.MeshPhysicalMaterial({ color: 0x55565b, metalness: 0.92, roughness: 0.34 });
  M.bafflePlastic = new THREE.MeshStandardMaterial({
    color: 0x2c2c31,
    metalness: 0.15,
    roughness: 0.5,
    normalMap: T.grainNormal,
    normalScale: new THREE.Vector2(0.5, 0.5),
  });
  M.grillePerf = new THREE.MeshStandardMaterial({
    color: 0x161619,
    metalness: 0.28,
    roughness: 0.62,
    map: T.grilleMap,
    alphaMap: T.grilleAlpha,
    alphaTest: 0.4,
    normalMap: T.grilleNormal,
    normalScale: new THREE.Vector2(0.6, 0.6),
    roughnessMap: T.grilleRough,
    side: THREE.DoubleSide,
  });
  M.innerFelt = new THREE.MeshStandardMaterial({ color: 0x1d1d20, roughness: 1, metalness: 0 });
  M.pcbBlack = new THREE.MeshStandardMaterial({ color: 0x0d0d10, roughness: 0.52, metalness: 0.25 });
  M.pcbGreen = new THREE.MeshStandardMaterial({ color: 0x1a2b22, roughness: 0.55, metalness: 0.2 });
  M.chipBlack = new THREE.MeshPhysicalMaterial({
    color: 0x08080a,
    roughness: 0.28,
    metalness: 0.4,
    clearcoat: 0.5,
    clearcoatRoughness: 0.35,
  });
  M.copper = new THREE.MeshPhysicalMaterial({ color: 0xb87333, metalness: 1, roughness: 0.3 });
  M.magnetNeo = new THREE.MeshPhysicalMaterial({ color: 0x2c2c30, metalness: 0.9, roughness: 0.42 });
  M.magnetChrome = new THREE.MeshPhysicalMaterial({ color: 0xe6e7e9, metalness: 1, roughness: 0.1 });
  M.screwSteel = new THREE.MeshPhysicalMaterial({ color: 0xb7b8bb, metalness: 1, roughness: 0.22 });
  M.flexOrange = new THREE.MeshStandardMaterial({ color: 0xb2651f, roughness: 0.5, metalness: 0.15 });
  M.sensorGlass = new THREE.MeshPhysicalMaterial({
    color: 0x090a0c,
    metalness: 0.4,
    roughness: 0.06,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
  });

  M.caseBody = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: T.microMap,
    normalMap: T.microNormal,
    normalScale: new THREE.Vector2(0.6, 0.6),
    roughnessMap: T.microRough,
    roughness: 0.95,
    metalness: 0,
    sheen: 0.55,
    sheenRoughness: 0.7,
    sheenColor: new THREE.Color(0xffffff),
    clearcoat: 0.03,
    clearcoatRoughness: 0.7,
    envMapIntensity: 0.6,
  });
  M.caseFlap = M.caseBody.clone();
  M.caseLining = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: T.microMap,
    normalMap: T.microNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.95,
    metalness: 0,
    sheen: 0.5,
    sheenRoughness: 0.8,
    envMapIntensity: 0.5,
  });
  M.caseTrim = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 0.02,
    roughness: 0.48,
    sheen: 0.3,
    sheenRoughness: 0.5,
    envMapIntensity: 0.9,
  });
  M.caseStitch = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0 });

  /* color-morphing registry: material -> palette key (+ optional multiplier) */
  const tracks = [
    [M.cupAluminum, 'alu', 1],
    [M.controlButton, 'alu', 0.92],
    [M.crownKnurl, 'alu', 0.95],
    [M.crownCap, 'alu', 0.7],
    [M.canopyKnit, 'canopy', 1],
    [M.canopySmooth, 'canopy', 0.94],
    [M.cushionKnit, 'cushion', 1],
    [M.cushionInnerL, 'inner', 1],
    [M.cushionInnerR, 'inner', 1],
    [M.foamLight, 'foam', 1],
    [M.caseBody, 'caseBody', 1],
    [M.caseFlap, 'caseBody', 1],
    [M.caseLining, 'caseLining', 1],
    [M.caseTrim, 'trim', 1],
    [M.caseStitch, 'trim', 1],
  ];

  const tmpColor = new THREE.Color();
  const setFinish = (indexFloat) => {
    const count = FINISH_COLORS.length;
    let p = ((indexFloat % count) + count) % count;
    const i0 = Math.floor(p);
    const i1 = (i0 + 1) % count;
    const t = p - i0;
    const a = FINISH_COLORS[i0];
    const b = FINISH_COLORS[i1];
    for (const [mat, key, mul = 1] of tracks) {
      tmpColor.copy(a[key]).lerp(b[key], t).multiplyScalar(mul);
      mat.color.copy(tmpColor);
    }
    return FINISHES[Math.round(p) % count];
  };

  setFinish(0);

  M.__all = Object.values(M).filter((m) => m && m.isMaterial);
  M.__textures = T;

  return {
    materials: M,
    textures: T,
    finishes: FINISHES,
    setFinish,
    contactShadowTexture: T.shadowMap,
    colorwayName: FINISHES[0].name,
    dispose() {
      M.__all.forEach((m) => m.dispose());
      Object.values(T).forEach((t) => t.dispose && t.dispose());
    },
  };
}
