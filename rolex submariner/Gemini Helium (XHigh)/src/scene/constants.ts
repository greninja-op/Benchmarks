/**
 * Canonical metric dimensions and color palette for Rolex Submariner Date 126613LB.
 * Scale: 1 Three.js world unit = 1 meter (case diameter = 0.041 m per Brief p15).
 */

export const WATCH_DIM = {
  // Primary exterior (official 126613LB specs, meters)
  caseDiameter: 0.041,
  caseRadius: 0.0205,
  caseThickness: 0.0125,
  lugToLug: 0.0476,
  lugWidth: 0.021,

  // Case profile Z layers (center of middle case at z = 0, dial faces +Z, caseback faces -Z)
  caseFrontZ: 0.0038,
  caseBackZ: -0.0036,
  caseBackOuterZ: -0.0062,

  // Rehaut & dial
  dialRadius: 0.0156,
  dialZ: 0.0018,
  dialThickness: 0.00045,
  rehautInnerR: 0.0155,
  rehautOuterR: 0.01615,
  rehautBottomZ: 0.00202,
  rehautTopZ: 0.00405,

  // Bezel assembly
  bezelOuterR: 0.0206,
  bezelInnerR: 0.01585,
  bezelBottomZ: 0.00345,
  bezelTopZ: 0.00545,
  insertOuterR: 0.01975,
  insertInnerR: 0.0160,
  insertZ: 0.00535,
  pipRadius: 0.00105,
  pipRingRadius: 0.01788,
  bezelTeethCount: 120,

  // Crystal & Cyclops
  crystalRadius: 0.01615,
  crystalThickness: 0.0019,
  crystalBottomZ: 0.0040,
  crystalTopZ: 0.00595,
  cyclopsCenterX: 0.00955,
  cyclopsCenterY: 0.0,
  cyclopsWidth: 0.0068,
  cyclopsHeight: 0.0052,
  cyclopsThickness: 0.00155,

  // Date aperture (3 o'clock)
  dateWindowCenterX: 0.00955,
  dateWindowWidth: 0.0046,
  dateWindowHeight: 0.0032,
  dateDiscOuterR: 0.0145,
  dateDiscInnerR: 0.0074,
  dateDiscZ: 0.00125,

  // Hands stack (above dial face at z = dialZ + dialThickness/2 = 0.002025)
  hourHandZ: 0.00275,
  minuteHandZ: 0.00325,
  secondsHandZ: 0.00368,
  pinionRadius: 0.00105,

  // Crown & Triplock assembly (centered at +X axis, 3 o'clock)
  crownCenterX: 0.0246,
  crownOuterR: 0.00365,
  crownWidth: 0.0044,
  crownTubeR: 0.00215,
  crownTubeInnerX: 0.0185,
  crownTubeOuterX: 0.0235,
  crownFlutes: 24,
  crownUnscrewTravel: 0.0026,
  crownSettingPull: 0.0014,

  // Movement (Calibre 3235 representative geometry inside case cavity)
  movementRadius: 0.01425,
  calendarZ: 0.00072,
  mainplateZ: -0.0006,
  bridgesZ: -0.0020,
  barrelZ: -0.00135,
  gearTrainZ: -0.00155,
  balanceZ: -0.00235,
  escapementZ: -0.00205,
  rotorZ: -0.00315,

  // Bracelet (closed ergonomic oval loop along Y-Z plane)
  braceletLoopRadiusY: 0.0445,
  braceletLoopRadiusZ: 0.0315,
  braceletLoopCenterZ: -0.0315,
  braceletClaspZ: -0.063,
} as const;

export const PALETTE = {
  studioWhite: '#F7F8FA',
  studioIce: '#C4DCEB',
  dryBlue: '#102B46',
  dryNavy: '#081C30',
  engWhite: '#FFFFFF',
  charcoal: '#101820',
  lumeBlack: '#02060A',
  chromalightBlue: '#56CFFF',
  preDiveSky: '#DAE8F2',
  preDiveWater: '#0B4770',
  oceanBlue: '#07518A',
  oceanDepths: '#031B2C',
  inkDark: '#10283B',
  inkLight: '#F4F5F2',
  goldAccent: '#CBA66A',
  // Material base colors
  steelBrushed: '#C6CCD2',
  steelPolished: '#DCE1E6',
  yellowGold: '#E6C273',
  yellowGoldDeep: '#D4AC56',
  cerachromBlue: '#083A8A',
  dialBlue: '#052E72',
  rubyJewel: '#B81D52',
  bluedSteel: '#1B59B8',
  rubberSeal: '#14171B',
  rhodiumPlate: '#C9CDD3',
  brassGear: '#D8B364',
} as const;

/** Shared world-space waterline height (meters) during Pre-Dive & Water Impact */
export const WATER_LEVEL_Y = -0.022;

/** Scroll distance allocated across the master experience (viewport heights) */
export const TOTAL_SCROLL_VH = 1500;
