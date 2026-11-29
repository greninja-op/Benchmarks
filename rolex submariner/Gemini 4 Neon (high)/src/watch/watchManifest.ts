/**
 * Canonical real-world dimensions (in meters) and transform manifest
 * for the Rolex Submariner Date 126613LB (41 mm Yellow Rolesor).
 *
 * Coordinate convention in watchRoot local space:
 *   +X = 3 o'clock (crown side)
 *   -X = 9 o'clock
 *   +Y = 12 o'clock (top lug / bezel pearl)
 *   -Y = 6 o'clock (bottom lug)
 *   +Z = front (dial normal toward sapphire crystal)
 *   -Z = rear (toward screw-down caseback & bracelet loop)
 */

export const WATCH_SPECS = {
  reference: '126613LB',
  name: 'Submariner Date',
  calibre: 'Calibre 3235',
  frequencyVph: 28800, // 4 Hz => 8 ticks/second
  powerReserveHours: 70,
  waterResistanceMeters: 300,
  waterResistanceFeet: 1000,

  // Real-world dimensions in meters (case diameter = 0.041m)
  caseDiameter: 0.041,
  caseRadius: 0.0205,
  caseThickness: 0.0125,
  lugToLug: 0.048,
  lugWidth: 0.021,

  // Radial component dimensions
  bezelOuterRadius: 0.0206,
  bezelInsertOuterRadius: 0.0196,
  bezelInsertInnerRadius: 0.0153,
  crystalRadius: 0.01535,
  dialRadius: 0.0151,
  rehautInnerRadius: 0.0148,
  movementRadius: 0.0143, // Calibre 3235 diameter ~28.5mm

  // Axial Z coordinates (meters, relative to watchRoot center Z = 0)
  zCaseback: -0.0056,
  zCaseGasket: -0.0045,
  zRotor: -0.0034,
  zBridges: -0.0022,
  zGearTrain: -0.0014,
  zBalance: -0.0016,
  zEscapement: -0.0015,
  zBarrel: -0.0012,
  zMainplate: -0.0005,
  zCalendar: 0.0004,
  zDateDisc: 0.00095,
  zDial: 0.0016,
  zHourHand: 0.00235,
  zMinuteHand: 0.00285,
  zSecondsHand: 0.0033,
  zBezelCarrier: 0.0031,
  zBezelInsert: 0.00415,
  zCrystal: 0.00455,
  zCyclops: 0.00515,

  // Crown dimensions
  crownRadialX: 0.0203,
  crownRadius: 0.0035,
  crownLength: 0.0036,
  crownUnscrewTravel: 0.0021,
  crownPullTravel: 0.0014,

  // Date window location (3 o'clock)
  dateWindowX: 0.0103,
  dateWindowY: 0.0,
  dateWindowWidth: 0.0035,
  dateWindowHeight: 0.0027,
  dateDiscCount: 31,

  // Bracelet closed oval loop dimensions (in watchRoot local YZ plane)
  braceletLoopRadiusY: 0.032,
  braceletLoopDepthZ: 0.044,
} as const;

export type WatchNodeId =
  | 'watchRoot'
  | 'case'
  | 'caseback'
  | 'caseGasket'
  | 'crystal'
  | 'cyclops'
  | 'bezelCarrier'
  | 'bezelInsert'
  | 'pip'
  | 'dial'
  | 'hourHand'
  | 'minuteHand'
  | 'secondsHand'
  | 'dateDisc'
  | 'crown'
  | 'stem'
  | 'tube'
  | 'seals'
  | 'mainplate'
  | 'calendar'
  | 'barrel'
  | 'gearTrain'
  | 'balance'
  | 'escapement'
  | 'bridges'
  | 'rotor'
  | 'braceletLinks'
  | 'clasp';

export interface ComponentManifestEntry {
  id: WatchNodeId;
  parent: string;
  label: string;
  subtitle: string;
  assembledPosition: [number, number, number];
  assembledRotation: [number, number, number];
  pivot: [number, number, number];
  localAxis: [number, number, number];
  /** Offset added when explosion factor = 1.0 (meters in watchRoot space) */
  explodedOffset: [number, number, number];
  /** Normalized explosion window [start, end] within explosion progress 0..1 */
  explosionWindow: [number, number];
  materialName: string;
  annotateInPhase?: 'front' | 'rear' | 'both';
}

export const COMPONENT_MANIFEST: Record<WatchNodeId, ComponentManifestEntry> = {
  watchRoot: {
    id: 'watchRoot',
    parent: 'Scene',
    label: 'Submariner Date 126613LB',
    subtitle: '41 mm Yellow Rolesor',
    assembledPosition: [0, 0, 0],
    assembledRotation: [0, 0, 0],
    pivot: [0, 0, 0],
    localAxis: [0, 0, 1],
    explodedOffset: [0, 0, 0],
    explosionWindow: [0, 1],
    materialName: 'group',
  },
  crystal: {
    id: 'crystal',
    parent: 'CrystalAssembly',
    label: 'Sapphire Crystal',
    subtitle: 'Scratch-resistant · Cyclops 2.5×',
    assembledPosition: [0, 0, WATCH_SPECS.zCrystal],
    assembledRotation: [0, 0, 0],
    pivot: [0, 0, 0],
    localAxis: [0, 0, 1],
    explodedOffset: [0, 0, 0.056],
    explosionWindow: [0.0, 0.45],
    materialName: 'sapphireCrystal',
    annotateInPhase: 'front',
  },
  cyclops: {
    id: 'cyclops',
    parent: 'CrystalAssembly',
    label: 'Cyclops Lens',
    subtitle: 'IOR 1.76 optical date magnifier',
    assembledPosition: [WATCH_SPECS.dateWindowX, 0, WATCH_SPECS.zCyclops],
    assembledRotation: [0, 0, 0],
    pivot: [0, 0, 0],
    localAxis: [0, 0, 1],
    explodedOffset: [0, 0, 0.056],
    explosionWindow: [0.0, 0.45],
    materialName: 'cyclopsLens',
  },
  bezelInsert: {
    id: 'bezelInsert',
    parent: 'BezelAssembly',
    label: 'Cerachrom Bezel',
    subtitle: 'Blue ceramic · Gold-coated 60-min scale',
    assembledPosition: [0, 0, WATCH_SPECS.zBezelInsert],
    assembledRotation: [0, 0, 0],
    pivot: [0, 0, 0],
    localAxis: [0, 0, 1],
    explodedOffset: [0, 0, 0.045],
    explosionWindow: [0.05, 0.50],
    materialName: 'blueCeramic',
    annotateInPhase: 'front',
  },
  pip: {
    id: 'pip',
    parent: 'BezelAssembly',
    label: 'Chromalight Zero Marker',
    subtitle: '18ct gold capsule · Luminous pearl',
    assembledPosition: [0, 0.01745, WATCH_SPECS.zBezelInsert + 0.00055],
    assembledRotation: [0, 0, 0],
    pivot: [0, 0, 0],
    localAxis: [0, 0, 1],
    explodedOffset: [0, 0, 0.045],
    explosionWindow: [0.05, 0.50],
    materialName: 'chromalightLume',
  },
  bezelCarrier: {
    id: 'bezelCarrier',
    parent: 'BezelAssembly',
    label: 'Fluted Bezel Ring',
    subtitle: '18ct yellow gold · 120-click unidirectional',
    assembledPosition: [0, 0, WATCH_SPECS.zBezelCarrier],
    assembledRotation: [0, 0, 0],
    pivot: [0, 0, 0],
    localAxis: [0, 0, 1],
    explodedOffset: [0, 0, 0.039],
    explosionWindow: [0.08, 0.54],
    materialName: 'polishedGold',
  },
  secondsHand: {
    id: 'secondsHand',
    parent: 'DialAssembly',
    label: 'Hands Set',
    subtitle: '18ct gold · Chromalight Mercedes hands',
    assembledPosition: [0, 0, WATCH_SPECS.zSecondsHand],
    assembledRotation: [0, 0, 0],
    pivot: [0, 0, 0],
    localAxis: [0, 0, -1],
    explodedOffset: [0, 0, 0.031],
    explosionWindow: [0.16, 0.65],
    materialName: 'polishedGold',
  },
  minuteHand: {
    id: 'minuteHand',
    parent: 'DialAssembly',
    label: 'Minute Hand',
    subtitle: 'Linked 12:1 gearing',
    assembledPosition: [0, 0, WATCH_SPECS.zMinuteHand],
    assembledRotation: [0, 0, 0],
    pivot: [0, 0, 0],
    localAxis: [0, 0, -1],
    explodedOffset: [0, 0, 0.029],
    explosionWindow: [0.18, 0.67],
    materialName: 'polishedGold',
  },
  hourHand: {
    id: 'hourHand',
    parent: 'DialAssembly',
    label: 'Hour Hand',
    subtitle: 'Mercedes-style 18ct gold',
    assembledPosition: [0, 0, WATCH_SPECS.zHourHand],
    assembledRotation: [0, 0, 0],
    pivot: [0, 0, 0],
    localAxis: [0, 0, -1],
    explodedOffset: [0, 0, 0.027],
    explosionWindow: [0.20, 0.69],
    materialName: 'polishedGold',
  },
  dial: {
    id: 'dial',
    parent: 'DialAssembly',
    label: 'Sunray Dial',
    subtitle: 'Royal blue radial finish · Applied gold markers',
    assembledPosition: [0, 0, WATCH_SPECS.zDial],
    assembledRotation: [0, 0, 0],
    pivot: [0, 0, 0],
    localAxis: [0, 0, 1],
    explodedOffset: [0, 0, 0.022],
    explosionWindow: [0.22, 0.72],
    materialName: 'sunrayDial',
    annotateInPhase: 'front',
  },
  dateDisc: {
    id: 'dateDisc',
    parent: 'DialAssembly',
    label: 'Date Disc',
    subtitle: '31-day instantaneous indexing ring',
    assembledPosition: [0, 0, WATCH_SPECS.zDateDisc],
    assembledRotation: [0, 0, 0],
    pivot: [0, 0, 0],
    localAxis: [0, 0, -1],
    explodedOffset: [0, 0, 0.0155],
    explosionWindow: [0.26, 0.76],
    materialName: 'dateDiscMat',
    annotateInPhase: 'front',
  },
  calendar: {
    id: 'calendar',
    parent: 'MovementAssembly',
    label: 'Calendar Mechanism',
    subtitle: 'Quick-set jumper & date bridge',
    assembledPosition: [0, 0, WATCH_SPECS.zCalendar],
    assembledRotation: [0, 0, 0],
    pivot: [0, 0, 0],
    localAxis: [0, 0, 1],
    explodedOffset: [0, 0, 0.010],
    explosionWindow: [0.30, 0.80],
    materialName: 'rhodiumBridge',
  },
  mainplate: {
    id: 'mainplate',
    parent: 'MovementAssembly',
    label: 'Calibre 3235',
    subtitle: 'Perpetual automatic · ~70 h power reserve',
    assembledPosition: [0, 0, WATCH_SPECS.zMainplate],
    assembledRotation: [0, 0, 0],
    pivot: [0, 0, 0],
    localAxis: [0, 0, 1],
    explodedOffset: [0, 0, 0.003],
    explosionWindow: [0.34, 0.84],
    materialName: 'rhodiumBridge',
    annotateInPhase: 'front',
  },
  barrel: {
    id: 'barrel',
    parent: 'MovementAssembly',
    label: 'Mainspring Barrel',
    subtitle: 'High-capacity 70-hour energy store',
    assembledPosition: [-0.0046, 0.0042, WATCH_SPECS.zBarrel],
    assembledRotation: [0, 0, 0],
    pivot: [0, 0, 0],
    localAxis: [0, 0, 1],
    explodedOffset: [0, 0, -0.009],
    explosionWindow: [0.35, 0.86],
    materialName: 'brassGear',
    annotateInPhase: 'rear',
  },
  gearTrain: {
    id: 'gearTrain',
    parent: 'MovementAssembly',
    label: 'Going Gear Train',
    subtitle: 'Center, third & fourth wheels',
    assembledPosition: [0, 0, WATCH_SPECS.zGearTrain],
    assembledRotation: [0, 0, 0],
    pivot: [0, 0, 0],
    localAxis: [0, 0, 1],
    explodedOffset: [0, 0, -0.011],
    explosionWindow: [0.36, 0.86],
    materialName: 'brassGear',
  },
  escapement: {
    id: 'escapement',
    parent: 'MovementAssembly',
    label: 'Chronergy Escapement',
    subtitle: 'High-efficiency skeletonized escape wheel',
    assembledPosition: [0.0052, -0.0036, WATCH_SPECS.zEscapement],
    assembledRotation: [0, 0, 0],
    pivot: [0, 0, 0],
    localAxis: [0, 0, 1],
    explodedOffset: [0, 0, -0.013],
    explosionWindow: [0.36, 0.87],
    materialName: 'brassGear',
  },
  balance: {
    id: 'balance',
    parent: 'MovementAssembly',
    label: 'Balance & Hairspring',
    subtitle: '28,800 vph (4 Hz) · Blue Parachrom',
    assembledPosition: [0.0032, -0.0068, WATCH_SPECS.zBalance],
    assembledRotation: [0, 0, 0],
    pivot: [0, 0, 0],
    localAxis: [0, 0, 1],
    explodedOffset: [0, 0, -0.015],
    explosionWindow: [0.38, 0.88],
    materialName: 'polishedGold',
    annotateInPhase: 'rear',
  },
  bridges: {
    id: 'bridges',
    parent: 'MovementAssembly',
    label: 'Movement Bridges',
    subtitle: 'Rhodium-plated · 31 synthetic ruby jewels',
    assembledPosition: [0, 0, WATCH_SPECS.zBridges],
    assembledRotation: [0, 0, 0],
    pivot: [0, 0, 0],
    localAxis: [0, 0, 1],
    explodedOffset: [0, 0, -0.021],
    explosionWindow: [0.36, 0.88],
    materialName: 'rhodiumBridge',
    annotateInPhase: 'rear',
  },
  rotor: {
    id: 'rotor',
    parent: 'MovementAssembly',
    label: 'Perpetual Rotor',
    subtitle: 'Bidirectional self-winding ball bearing',
    assembledPosition: [0, 0, WATCH_SPECS.zRotor],
    assembledRotation: [0, 0, 0],
    pivot: [0, 0, 0],
    localAxis: [0, 0, 1],
    explodedOffset: [0, 0, -0.029],
    explosionWindow: [0.30, 0.86],
    materialName: 'brushedSteel',
    annotateInPhase: 'rear',
  },
  case: {
    id: 'case',
    parent: 'CaseAssembly',
    label: 'Oyster Case',
    subtitle: '904L Oystersteel · Waterproof to 300 m',
    assembledPosition: [0, 0, 0],
    assembledRotation: [0, 0, 0],
    pivot: [0, 0, 0],
    localAxis: [0, 0, 1],
    explodedOffset: [0, 0, -0.015],
    explosionWindow: [0.25, 0.80],
    materialName: 'brushedSteel',
    annotateInPhase: 'front',
  },
  caseGasket: {
    id: 'caseGasket',
    parent: 'CaseAssembly',
    label: 'Caseback Gasket',
    subtitle: 'Hermetic high-pressure O-ring seal',
    assembledPosition: [0, 0, WATCH_SPECS.zCaseGasket],
    assembledRotation: [0, 0, 0],
    pivot: [0, 0, 0],
    localAxis: [0, 0, 1],
    explodedOffset: [0, 0, -0.038],
    explosionWindow: [0.22, 0.82],
    materialName: 'rubberGasket',
  },
  caseback: {
    id: 'caseback',
    parent: 'CaseAssembly',
    label: 'Screw-Down Caseback',
    subtitle: 'Hermetically fluted Oystersteel back',
    assembledPosition: [0, 0, WATCH_SPECS.zCaseback],
    assembledRotation: [0, 0, 0],
    pivot: [0, 0, 0],
    localAxis: [0, 0, 1],
    explodedOffset: [0, 0, -0.046],
    explosionWindow: [0.18, 0.78],
    materialName: 'brushedSteel',
    annotateInPhase: 'rear',
  },
  crown: {
    id: 'crown',
    parent: 'CrownAssembly',
    label: 'Triplock Crown',
    subtitle: '18ct yellow gold · Triple waterproofness',
    assembledPosition: [WATCH_SPECS.crownRadialX, 0, 0],
    assembledRotation: [0, 0, 0],
    pivot: [0, 0, 0],
    localAxis: [1, 0, 0],
    explodedOffset: [0.014, 0, -0.015],
    explosionWindow: [0.22, 0.75],
    materialName: 'polishedGold',
    annotateInPhase: 'front',
  },
  tube: {
    id: 'tube',
    parent: 'CrownAssembly',
    label: 'Crown Tube',
    subtitle: 'Threaded Oystersteel waterproof sleeve',
    assembledPosition: [WATCH_SPECS.crownRadialX - 0.0016, 0, 0],
    assembledRotation: [0, 0, 0],
    pivot: [0, 0, 0],
    localAxis: [1, 0, 0],
    explodedOffset: [0.006, 0, -0.015],
    explosionWindow: [0.24, 0.78],
    materialName: 'polishedSteel',
  },
  stem: {
    id: 'stem',
    parent: 'CrownAssembly',
    label: 'Winding Stem',
    subtitle: 'Couples crown to keyless works',
    assembledPosition: [WATCH_SPECS.crownRadialX - 0.0045, 0, 0],
    assembledRotation: [0, 0, 0],
    pivot: [0, 0, 0],
    localAxis: [1, 0, 0],
    explodedOffset: [0.010, 0, -0.015],
    explosionWindow: [0.24, 0.78],
    materialName: 'polishedSteel',
  },
  seals: {
    id: 'seals',
    parent: 'CrownAssembly',
    label: 'Triplock O-Ring Seals',
    subtitle: 'Three independent waterproof sealing zones',
    assembledPosition: [WATCH_SPECS.crownRadialX - 0.0012, 0, 0],
    assembledRotation: [0, 0, 0],
    pivot: [0, 0, 0],
    localAxis: [1, 0, 0],
    explodedOffset: [0.009, 0, -0.015],
    explosionWindow: [0.24, 0.78],
    materialName: 'rubberGasket',
  },
  braceletLinks: {
    id: 'braceletLinks',
    parent: 'BraceletAssembly',
    label: 'Oyster Bracelet',
    subtitle: 'Oystersteel & 18ct yellow gold three-piece links',
    assembledPosition: [0, 0, 0],
    assembledRotation: [0, 0, 0],
    pivot: [0, 0, 0],
    localAxis: [0, 0, 1],
    explodedOffset: [0, 0, -0.015],
    explosionWindow: [0.25, 0.80],
    materialName: 'brushedSteel',
  },
  clasp: {
    id: 'clasp',
    parent: 'BraceletAssembly',
    label: 'Oysterlock Clasp',
    subtitle: 'Folding safety clasp · Glidelock extension',
    assembledPosition: [0, 0, -WATCH_SPECS.braceletLoopDepthZ],
    assembledRotation: [0, 0, 0],
    pivot: [0, 0, 0],
    localAxis: [0, 0, 1],
    explodedOffset: [0, 0, -0.015],
    explosionWindow: [0.25, 0.80],
    materialName: 'brushedSteel',
  },
};
