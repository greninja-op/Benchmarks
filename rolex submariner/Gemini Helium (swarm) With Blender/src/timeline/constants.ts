import type { CleanPlateName, RequiredNodeName, Vec3Tuple } from '../types/watch';

export const CASE_DIAMETER_M = 0.041;
export const CASE_RADIUS_M = CASE_DIAMETER_M * 0.5;
export const LUG_TO_LUG_M = 0.0476;
export const LUG_WIDTH_M = 0.021;
export const SAPPHIRE_IOR = 1.76;
export const WATER_IOR = 1.333;
export const BLOOM_THRESHOLD = 1.05;

/** Calibre 3235 beat rate: 28,800 vph = 4 Hz = 8 ticks per second. */
export const BEATS_PER_SECOND = 8;
export const BALANCE_FREQ_HZ = 4;

/** Default watch dial time at rest (classic horology ~10:10:31). */
export const BASE_TIME_SECONDS = 10 * 3600 + 10 * 60 + 31;

/** Water plane world height in meters (kept cleanly below watch at p=0.72..0.80). */
export const WATER_LEVEL_Y = -0.028;

/** Total pinned scroll height in viewport heights (~14vh per brief: 12-16vh). */
export const SCROLL_VH_MULTIPLIER = 14;

export interface PhaseDefinition {
  index: number;
  id: string;
  name: string;
  shortLabel: string;
  range: [number, number];
  checkpoints: number[];
  isDarkBg: boolean;
  caption: string;
}

/** Exact 11 canonical phases from PDF pages 3–13. */
export const CANONICAL_PHASES: PhaseDefinition[] = [
  {
    index: 0,
    id: 'arrival',
    name: 'Arrival in the Studio',
    shortLabel: 'Arrival',
    range: [0.0, 0.1],
    checkpoints: [0.0, 0.03, 0.06, 0.1],
    isDarkBg: false,
    caption: 'Yellow Rolesor · 41 mm Oyster Case',
  },
  {
    index: 1,
    id: 'date_optics',
    name: 'Date & Sapphire Optics',
    shortLabel: 'Date Optics',
    range: [0.1, 0.18],
    checkpoints: [0.1, 0.12, 0.14, 0.16, 0.18],
    isDarkBg: true,
    caption: '2.5× Cyclops · Discrete Quick-Set Date',
  },
  {
    index: 2,
    id: 'crown_setting',
    name: 'Crown & Time Adjustment',
    shortLabel: 'Triplock',
    range: [0.18, 0.3],
    checkpoints: [0.18, 0.2, 0.21, 0.23, 0.26, 0.28, 0.3],
    isDarkBg: true,
    caption: 'Triplock Crown · Hacking Seconds · 12:1 Gearing',
  },
  {
    index: 3,
    id: 'bezel_transition',
    name: 'Bezel & Engineering Transition',
    shortLabel: 'Bezel',
    range: [0.3, 0.36],
    checkpoints: [0.3, 0.32, 0.34, 0.36],
    isDarkBg: false,
    caption: 'Cerachrom Insert · 120-Click Unidirectional CCW',
  },
  {
    index: 4,
    id: 'front_explosion',
    name: 'The Anatomy — Front Explosion',
    shortLabel: 'Front Stack',
    range: [0.36, 0.49],
    checkpoints: [0.36, 0.39, 0.4, 0.42, 0.46, 0.49],
    isDarkBg: false,
    caption: 'Axial Architecture · Full Bracelet Unclipped',
  },
  {
    index: 5,
    id: 'rear_reassembly',
    name: 'Rear Architecture & Reassembly',
    shortLabel: 'Rear & Seal',
    range: [0.49, 0.59],
    checkpoints: [0.49, 0.5, 0.52, 0.55, 0.58, 0.59],
    isDarkBg: false,
    caption: 'Approximated Calibre 3235 · Zero-Gap Reassembly',
  },
  {
    index: 6,
    id: 'chromalight',
    name: 'Chromalight — Light to Darkness',
    shortLabel: 'Chromalight',
    range: [0.59, 0.72],
    checkpoints: [0.59, 0.6, 0.63, 0.67, 0.7, 0.72],
    isDarkBg: true,
    caption: 'Selective Ice-Blue Lume (#56CFFF) · 28,800 vph',
  },
  {
    index: 7,
    id: 'pre_dive',
    name: 'Before the Dive — Dry Air',
    shortLabel: 'Pre-Dive',
    range: [0.72, 0.8],
    checkpoints: [0.72, 0.75, 0.77, 0.8],
    isDarkBg: false,
    caption: 'Crown Verified Sealed · Clear Air Gap',
  },
  {
    index: 8,
    id: 'impact',
    name: 'The Moment of Impact',
    shortLabel: 'Impact',
    range: [0.8, 0.87],
    checkpoints: [0.8, 0.82, 0.84, 0.87],
    isDarkBg: true,
    caption: 'Surface Entry · IOR 1.333 Split Optics',
  },
  {
    index: 9,
    id: 'depth',
    name: 'Depth & Performance',
    shortLabel: 'Depth',
    range: [0.87, 0.95],
    checkpoints: [0.87, 0.9, 0.93, 0.95],
    isDarkBg: true,
    caption: 'Cinematic Rating Visualization',
  },
  {
    index: 10,
    id: 'finale',
    name: 'The Final Signature',
    shortLabel: 'Finale',
    range: [0.95, 1.0],
    checkpoints: [0.95, 0.97, 0.99, 1.0],
    isDarkBg: true,
    caption: '126613LB · 300 m / 1,000 ft',
  },
];

/** Exact 44 distinct numeric checkpoints (40 PDF sub-stops + 20, 40, 50, 60% deciles). */
export const ALL_44_CHECKPOINTS: number[] = [
  0, 3, 6, 10, 12, 14, 16, 18, 20, 21, 23, 26, 28, 30, 32, 34, 36, 39, 40, 42,
  46, 49, 50, 52, 55, 58, 59, 60, 63, 67, 70, 72, 75, 77, 80, 82, 84, 87, 90,
  93, 95, 97, 99, 100,
];

/** Shared boundary handoff stops between consecutive phases. */
export const PHASE_BOUNDARIES: number[] = [
  0.1, 0.18, 0.3, 0.36, 0.49, 0.59, 0.72, 0.8, 0.87, 0.95,
];

/** Exact default exploded offsets in Three.js Y-up Watch Space (+X=3h, +Y=12h, +Z=dial front, -Z=rear). */
export const DEFAULT_EXPLODED_OFFSETS: Record<RequiredNodeName, Vec3Tuple> = {
  watchRoot: [0, 0, 0],
  case: [0, 0, 0],
  braceletLinks: [0, 0, 0],
  clasp: [0, 0, 0],

  // Front axial stack (+Z toward viewer)
  cyclops: [0, 0, 0.068],
  crystal: [0, 0, 0.062],
  pip: [0, 0, 0.052],
  bezelInsert: [0, 0, 0.049],
  bezelCarrier: [0, 0, 0.040],
  secondsHand: [0, 0, 0.033],
  minuteHand: [0, 0, 0.029],
  hourHand: [0, 0, 0.025],
  dial: [0, 0, 0.019],
  dateDisc: [0, 0, 0.013],
  calendar: [0, 0, 0.008],

  // Crown/stem radial stack (+X out 3 o'clock)
  tube: [0.008, 0, 0],
  seals: [0.014, 0, 0],
  stem: [0.017, 0, 0],
  crown: [0.024, 0, 0],

  // Rear axial stack (-Z away from dial; rotor is REAR-MOST movement layer!)
  mainplate: [0, 0, -0.004],
  barrel: [0, 0, -0.012],
  gearTrain: [0, 0, -0.017],
  escapement: [0, 0, -0.022],
  balance: [0, 0, -0.027],
  bridges: [0, 0, -0.034],
  rotor: [0, 0, -0.044],
  caseGasket: [0, 0, -0.052],
  caseback: [0, 0, -0.060],
};

/** Layer stagger order for smooth mechanical separation. */
export const FRONT_LAYER_NODES: Array<{
  node: RequiredNodeName;
  start: number;
  end: number;
}> = [
  { node: 'cyclops', start: 0.0, end: 0.36 },
  { node: 'crystal', start: 0.0, end: 0.38 },
  { node: 'pip', start: 0.05, end: 0.44 },
  { node: 'bezelInsert', start: 0.05, end: 0.45 },
  { node: 'bezelCarrier', start: 0.1, end: 0.5 },
  { node: 'secondsHand', start: 0.18, end: 0.62 },
  { node: 'minuteHand', start: 0.22, end: 0.66 },
  { node: 'hourHand', start: 0.25, end: 0.7 },
  { node: 'dial', start: 0.3, end: 0.78 },
  { node: 'dateDisc', start: 0.38, end: 0.86 },
  { node: 'calendar', start: 0.46, end: 0.96 },
];

export const REAR_LAYER_NODES: Array<{
  node: RequiredNodeName;
  start: number;
  end: number;
}> = [
  { node: 'mainplate', start: 0.0, end: 0.5 },
  { node: 'barrel', start: 0.08, end: 0.62 },
  { node: 'gearTrain', start: 0.12, end: 0.68 },
  { node: 'escapement', start: 0.16, end: 0.74 },
  { node: 'balance', start: 0.2, end: 0.8 },
  { node: 'bridges', start: 0.25, end: 0.88 },
  { node: 'rotor', start: 0.3, end: 0.95 },
  { node: 'caseGasket', start: 0.36, end: 0.98 },
  { node: 'caseback', start: 0.4, end: 1.0 },
];

export interface CalloutSpec {
  id: string;
  node: RequiredNodeName;
  label: string;
  detail: string;
  group: 'front' | 'rear';
  side: 'left' | 'right';
  /** Anchor offset in node-local space (meters) for precise leader dot placement. */
  anchorOffset: Vec3Tuple;
  /** Stagger reveal threshold within phase [0, 1]. */
  revealAt: number;
  /** Preferred Y band fraction (0=top, 1=bottom) before collision avoidance. */
  preferredY: number;
}

/**
 * Projected 3D anchor HTML callouts.
 * Strictly uses verified horological names: "Triplock Crown", "Gear Train".
 * NEVER uses "Twinlock" or "Gate Train".
 */
export const CALLOUT_SPECS: CalloutSpec[] = [
  // Front Explosion (p = 0.39 - 0.49)
  {
    id: 'crystal',
    node: 'crystal',
    label: 'Sapphire Crystal',
    detail: 'IOR 1.76 · Flat · AR underside',
    group: 'front',
    side: 'left',
    anchorOffset: [0, 0.0145, 0],
    revealAt: 0.06,
    preferredY: 0.16,
  },
  {
    id: 'cyclops',
    node: 'cyclops',
    label: '2.5× Cyclops Lens',
    detail: 'Curved sapphire over 3:00 aperture',
    group: 'front',
    side: 'right',
    anchorOffset: [0.0086, 0.001, 0.001],
    revealAt: 0.12,
    preferredY: 0.22,
  },
  {
    id: 'bezelInsert',
    node: 'bezelInsert',
    label: 'Cerachrom Bezel Insert',
    detail: 'Royal blue ceramic · PVD gold scale',
    group: 'front',
    side: 'left',
    anchorOffset: [0, 0.0175, 0],
    revealAt: 0.2,
    preferredY: 0.32,
  },
  {
    id: 'bezelCarrier',
    node: 'bezelCarrier',
    label: 'Fluted Bezel Carrier',
    detail: '18 ct gold · 60 flutes · 120 clicks',
    group: 'front',
    side: 'left',
    anchorOffset: [-0.016, 0.008, 0],
    revealAt: 0.28,
    preferredY: 0.47,
  },
  {
    id: 'hands',
    node: 'minuteHand',
    label: '18 ct Gold Hands',
    detail: 'Mercedes hour · Sword min · Lollipop sec',
    group: 'front',
    side: 'left',
    anchorOffset: [0.009, 0.002, 0],
    revealAt: 0.4,
    preferredY: 0.62,
  },
  {
    id: 'dial',
    node: 'dial',
    label: 'Royal Blue Sunray Dial',
    detail: 'Fixed · Applied gold markers & Chromalight',
    group: 'front',
    side: 'left',
    anchorOffset: [-0.006, -0.011, 0],
    revealAt: 0.48,
    preferredY: 0.77,
  },
  {
    id: 'dateDisc',
    node: 'dateDisc',
    label: 'Date Disc (1–31)',
    detail: 'Discrete indexing · Unlit matte white',
    group: 'front',
    side: 'right',
    anchorOffset: [0.0105, -0.004, 0],
    revealAt: 0.56,
    preferredY: 0.4,
  },
  {
    id: 'calendar',
    node: 'calendar',
    label: 'Calendar Mechanism',
    detail: 'Quick-set star & jumper (approx.)',
    group: 'front',
    side: 'right',
    anchorOffset: [0.009, -0.011, 0],
    revealAt: 0.64,
    preferredY: 0.56,
  },
  {
    id: 'crown',
    node: 'crown',
    label: 'Triplock Crown',
    detail: 'Triple-waterproofness · 18 ct gold',
    group: 'front',
    side: 'right',
    anchorOffset: [0.0035, 0, 0],
    revealAt: 0.72,
    preferredY: 0.72,
  },

  // Rear Architecture (p = 0.49 - 0.55)
  {
    id: 'barrel',
    node: 'barrel',
    label: 'Mainspring Barrel',
    detail: '~70 h power reserve (approx.)',
    group: 'rear',
    side: 'left',
    anchorOffset: [-0.005, 0.006, 0],
    revealAt: 0.05,
    preferredY: 0.2,
  },
  {
    id: 'gearTrain',
    node: 'gearTrain',
    label: 'Gear Train',
    detail: 'Center, third & fourth wheels (approx.)',
    group: 'rear',
    side: 'left',
    anchorOffset: [0.0, -0.006, 0],
    revealAt: 0.16,
    preferredY: 0.36,
  },
  {
    id: 'escapement',
    node: 'escapement',
    label: 'Chronergy Escapement',
    detail: 'Skeletonized impulse geometry (approx.)',
    group: 'rear',
    side: 'left',
    anchorOffset: [0.006, -0.006, 0],
    revealAt: 0.28,
    preferredY: 0.54,
  },
  {
    id: 'balance',
    node: 'balance',
    label: 'Balance & Parachrom',
    detail: '4 Hz free-sprung · Blue hairspring',
    group: 'rear',
    side: 'left',
    anchorOffset: [-0.006, -0.007, 0],
    revealAt: 0.38,
    preferredY: 0.72,
  },
  {
    id: 'bridges',
    node: 'bridges',
    label: 'Calibre 3235 Bridges',
    detail: '31 jewels · Rhodium sunray (approx.)',
    group: 'rear',
    side: 'right',
    anchorOffset: [0.008, 0.009, 0],
    revealAt: 0.18,
    preferredY: 0.24,
  },
  {
    id: 'rotor',
    node: 'rotor',
    label: 'Perpetual Rotor',
    detail: 'Rear-most oscillating weight · Ball bearing',
    group: 'rear',
    side: 'right',
    anchorOffset: [0.011, 0.0, 0],
    revealAt: 0.32,
    preferredY: 0.44,
  },
  {
    id: 'caseGasket',
    node: 'caseGasket',
    label: 'Caseback Gasket',
    detail: 'Toroidal elastomer seal',
    group: 'rear',
    side: 'right',
    anchorOffset: [0.014, -0.006, 0],
    revealAt: 0.42,
    preferredY: 0.62,
  },
  {
    id: 'caseback',
    node: 'caseback',
    label: 'Oyster Caseback',
    detail: 'Solid 904L steel · 144 flutes',
    group: 'rear',
    side: 'right',
    anchorOffset: [0.015, -0.012, 0],
    revealAt: 0.5,
    preferredY: 0.78,
  },
];

export const CLEAN_PLATE_CONFIGS: Record<
  CleanPlateName,
  {
    bgTop: string;
    bgBottom: string;
    waterVisible: boolean;
    waterCausticsIntensity: number;
    lightShaftIntensity: number;
    fogColor: string;
    fogDensity: number;
    pEquivalent: number;
  }
> = {
  white_studio: {
    bgTop: '#F5F7FA',
    bgBottom: '#C4DCEB',
    waterVisible: false,
    waterCausticsIntensity: 0,
    lightShaftIntensity: 0,
    fogColor: '#E8EFF5',
    fogDensity: 0,
    pEquivalent: 0.06,
  },
  dry_navy: {
    bgTop: '#102B46',
    bgBottom: '#081C30',
    waterVisible: false,
    waterCausticsIntensity: 0,
    lightShaftIntensity: 0,
    fogColor: '#0A2036',
    fogDensity: 0,
    pEquivalent: 0.24,
  },
  black_lume: {
    bgTop: '#02060A',
    bgBottom: '#02060A',
    waterVisible: false,
    waterCausticsIntensity: 0,
    lightShaftIntensity: 0,
    fogColor: '#02060A',
    fogDensity: 0,
    pEquivalent: 0.68,
  },
  split_air_water: {
    bgTop: '#DAE8F2',
    bgBottom: '#0B4770',
    waterVisible: true,
    waterCausticsIntensity: 0.0,
    lightShaftIntensity: 0.0,
    fogColor: '#0B4770',
    fogDensity: 0.0,
    pEquivalent: 0.78,
  },
  underwater_depth: {
    bgTop: '#07518A',
    bgBottom: '#031B2C',
    waterVisible: true,
    waterCausticsIntensity: 0.75,
    lightShaftIntensity: 0.68,
    fogColor: '#042742',
    fogDensity: 1.1,
    pEquivalent: 0.92,
  },
};

export const DISCLAIMER_TEXT =
  'Independent concept — not affiliated with Rolex SA. Calibre 3235 geometry is an approximation.';

export const FOOTER_TAGLINE =
  'SUBMARINER / INDEPENDENT CONCEPT / PRODUCTION SPECIFICATION';
