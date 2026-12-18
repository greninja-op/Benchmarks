export type MechanicalState =
  | 'NORMAL_TIMEKEEPING'
  | 'DATE_SETTING'
  | 'CROWN_UNSCREWING'
  | 'TIME_SETTING'
  | 'CROWN_RESEALING'
  | 'BEZEL_ADJUSTMENT'
  | 'EXPLODED_INSPECTION'
  | 'REASSEMBLY'
  | 'LUME_DISPLAY'
  | 'PRE_DIVE'
  | 'WATER_ENTRY'
  | 'UNDERWATER'
  | 'FINALE';

export type PhaseId =
  | 'phase-01'
  | 'phase-02'
  | 'phase-03'
  | 'phase-04'
  | 'phase-05'
  | 'phase-06'
  | 'phase-07'
  | 'phase-08'
  | 'phase-09'
  | 'phase-10'
  | 'phase-11';

export type Vec3 = [number, number, number];
export type Quat = [number, number, number, number];

export interface PhaseDefinition {
  id: PhaseId;
  title: string;
  navLabel: string;
  start: number;
  end: number;
  pdfPage: number;
  captionTitle?: string;
  captionBody?: string;
  captionAlign?: 'left' | 'right' | 'top-left';
  isDark: boolean;
}

export interface AnnotationDef {
  id: string;
  view: 'front' | 'rear';
  nodeId: string;
  name: string;
  detail: string;
  localAnchor: Vec3;
  side: 'left' | 'right';
  /** Vertical lane ordering index (0 = top, increasing downward) to avoid overlaps */
  laneIndex: number;
  /** Stagger reveal threshold within phase progress */
  revealStart: number;
  revealEnd: number;
}

export interface EnvironmentState {
  bgTop: string;
  bgMid: string;
  bgBottom: string;
  exposure: number;
  keyIntensity: number;
  fillIntensity: number;
  rimIntensity: number;
  envIntensity: number;
  studioCausticStrength: number; // Dry subtle floor light in Phase 01 only
  shadowOpacity: number;
  fogColor: string;
  fogDensity: number;
  inkMode: 'dark' | 'light';
  skyMix: number; // 0 = studio dome, 1 = air/water split or underwater dome
}

export interface WaterState {
  visible: boolean;
  levelY: number;
  /** 0 before Phase 08 water reveal, ramps smoothly 0->1 in 0.75-0.78 */
  planeOpacity: number;
  /** Impact progress 0..1 anchored at p=0.82 first contact */
  impactAge: number;
  rippleStrength: number;
  splashStrength: number;
  bubbleDensity: number; // STRICTLY 0 in phases 01-08 and 0 at settled p=1.0
  causticsStrength: number; // Projected underwater caustics on watch & rays
  godRaysStrength: number;
  underwaterMaskActive: boolean; // False strictly before p=0.80
  cameraUnderwater: number; // 0 = camera in air, 1 = camera submerged
}

export interface MechanicalSnapshot {
  state: MechanicalState;
  /** Crown pull offset along local +X axis (meters) */
  crownPullOffset: number;
  /** Crown rotation around local X axis (radians) */
  crownRotation: number;
  /** Crown fully sealed flag (MUST be true before water entry p >= 0.80) */
  crownSealed: boolean;
  /** Bezel rotation around local Z axis (radians, counterclockwise positive) */
  bezelAngle: number;
  /** Date disc displayed numeral (continuous float during index, integer otherwise) */
  datePosition: number;
  /** Exact visible hand angles around local -Z (clockwise viewed from front) */
  hourAngle: number;
  minuteAngle: number;
  secondsAngle: number;
  secondsHalted: boolean;
  /** Balance wheel oscillation angle (radians) */
  balanceAngle: number;
  /** Gear train illustrative rotation angle (radians) */
  gearAngle: number;
  /** Automatic rotor swing angle (radians) */
  rotorAngle: number;
  /** Lume emissive strength 0..1 */
  lumeIntensity: number;
  /** Axial explosion factor 0 (assembled) .. 1 (full explosion) */
  explosionFactor: number;
  /** Per-group staggered explosion progress (0..1) */
  explosionGroups: {
    crystal: number;
    bezel: number;
    hands: number;
    dial: number;
    calendar: number;
    movement: number;
    crownLateral: number;
    caseback: number;
  };
}

export interface TypographyState {
  heroTitleOpacity: number;
  heroTitleOffsetY: number;
  finaleTitleOpacity: number;
  finaleTitleOffsetY: number;
  depthSpecOpacity: number;
  depthSpecOffsetY: number;
  activeCaptionPhase: PhaseId | null;
  captionOpacity: number;
  annotationsOpacity: number;
  annotationsView: 'front' | 'rear' | 'none';
}

export interface TimelineState {
  p: number;
  phase: PhaseDefinition;
  /** Entrance progress 0..1 (load-driven on arrival, 1.0 when settled or seeking) */
  entranceProgress: number;
  watchPosition: Vec3;
  watchQuaternion: Quat;
  cameraPosition: Vec3;
  cameraTarget: Vec3;
  cameraFov: number;
  /** Water surface/watch displacement offset during dive */
  environment: EnvironmentState;
  water: WaterState;
  mechanical: MechanicalSnapshot;
  typography: TypographyState;
}
