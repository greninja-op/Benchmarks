export type FinishId = 'silver' | 'spaceGray' | 'skyBlue' | 'pink' | 'green';

export interface AirPodsFinish {
  id: FinishId;
  name: string;
  swatchTop: string;
  swatchBottom: string;
  /** Outer anodized aluminum ear cup shell */
  aluminum: string;
  aluminumMetalness: number;
  aluminumRoughness: number;
  /** Matte silicone headband sleeve */
  sleeve: string;
  /** Breathable knit-mesh canopy */
  canopy: string;
  /** Memory-foam diamond-knit ear cushion */
  cushion: string;
  /** Subtle darker inner woven L/R acoustic mesh */
  innerMesh: string;
  /** Molded inner acoustic baffle cavity */
  baffle: string;
  /** Smart Case soft-touch outer shell */
  caseOuter: string;
  /** Smart Case interior microfiber lining */
  caseLining: string;
  /** Very subtle studio tint bias */
  studioTint: string;
}

export const AIRPODS_FINISHES: AirPodsFinish[] = [
  {
    id: 'silver',
    name: 'Silver',
    swatchTop: '#eef0f3',
    swatchBottom: '#c9ccd2',
    aluminum: '#d7dadf',
    aluminumMetalness: 0.92,
    aluminumRoughness: 0.24,
    sleeve: '#eaecee',
    canopy: '#e0e3e7',
    cushion: '#e4e6ea',
    innerMesh: '#cfd2d8',
    baffle: '#c5c8ce',
    caseOuter: '#d5d8de',
    caseLining: '#9ea2ab',
    studioTint: '#f5f6f8',
  },
  {
    id: 'spaceGray',
    name: 'Space Gray',
    swatchTop: '#6b6f78',
    swatchBottom: '#34373d',
    aluminum: '#565a63',
    aluminumMetalness: 0.92,
    aluminumRoughness: 0.25,
    sleeve: '#34373e',
    canopy: '#41454d',
    cushion: '#373a41',
    innerMesh: '#24262b',
    baffle: '#4b5059',
    caseOuter: '#30333a',
    caseLining: '#1e2025',
    studioTint: '#eef0f4',
  },
  {
    id: 'skyBlue',
    name: 'Sky Blue',
    swatchTop: '#abc3d6',
    swatchBottom: '#325673',
    aluminum: '#9cb5c9',
    aluminumMetalness: 0.92,
    aluminumRoughness: 0.24,
    sleeve: '#264661',
    canopy: '#365b79',
    cushion: '#546f86',
    innerMesh: '#324c61',
    baffle: '#768ea3',
    caseOuter: '#2d506d',
    caseLining: '#1d354a',
    studioTint: '#eef3f7',
  },
  {
    id: 'pink',
    name: 'Pink',
    swatchTop: '#e7b5b0',
    swatchBottom: '#c96b63',
    aluminum: '#dfb0ab',
    aluminumMetalness: 0.91,
    aluminumRoughness: 0.24,
    sleeve: '#c4675f',
    canopy: '#cf746b',
    cushion: '#d47c73',
    innerMesh: '#9e544d',
    baffle: '#c5928c',
    caseOuter: '#c86a62',
    caseLining: '#8b4640',
    studioTint: '#f7f1f1',
  },
  {
    id: 'green',
    name: 'Green',
    swatchTop: '#c4cfc0',
    swatchBottom: '#637660',
    aluminum: '#b8c4b3',
    aluminumMetalness: 0.92,
    aluminumRoughness: 0.25,
    sleeve: '#566855',
    canopy: '#657863',
    cushion: '#738571',
    innerMesh: '#485747',
    baffle: '#95a392',
    caseOuter: '#596b57',
    caseLining: '#3c4a3b',
    studioTint: '#f1f4f0',
  },
];

export const DEFAULT_FINISH: AirPodsFinish = AIRPODS_FINISHES[0];
