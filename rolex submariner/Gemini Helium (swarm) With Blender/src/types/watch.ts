export const REQUIRED_NODE_NAMES = [
  'watchRoot',
  'case',
  'caseback',
  'caseGasket',
  'crystal',
  'cyclops',
  'bezelCarrier',
  'bezelInsert',
  'pip',
  'dial',
  'hourHand',
  'minuteHand',
  'secondsHand',
  'dateDisc',
  'crown',
  'stem',
  'tube',
  'seals',
  'mainplate',
  'calendar',
  'barrel',
  'gearTrain',
  'balance',
  'escapement',
  'bridges',
  'rotor',
  'braceletLinks',
  'clasp',
] as const;

export type RequiredNodeName = (typeof REQUIRED_NODE_NAMES)[number];

export type Vec3Tuple = [number, number, number];
export type QuatTuple = [number, number, number, number];

export type QualityPreset = 'low' | 'balanced' | 'high' | 'ultra';

export type CleanPlateName =
  | 'white_studio'
  | 'dry_navy'
  | 'black_lume'
  | 'split_air_water'
  | 'underwater_depth';

export type EnvironmentMode =
  | 'white_studio'
  | 'dry_blue'
  | 'dry_navy'
  | 'pure_white'
  | 'black_lume'
  | 'split_air_water'
  | 'underwater_depth';

export type CrownStateLabel =
  | 'sealed'
  | 'unscrewing'
  | 'unscrewed'
  | 'pulling'
  | 'setting'
  | 'pushing'
  | 'resealing';

export interface WatchManifestNode {
  parent?: string | null;
  pivot?: Vec3Tuple;
  pivot_watch?: Vec3Tuple;
  pivot_three?: Vec3Tuple;
  axis?: Vec3Tuple;
  axis_watch?: Vec3Tuple;
  axis_three?: Vec3Tuple;
  exploded_offset?: Vec3Tuple;
  exploded_offset_watch?: Vec3Tuple;
  exploded_offset_three?: Vec3Tuple;
  layer?: 'front' | 'rear' | 'crown' | 'core' | 'bracelet';
}

export interface WatchManifest {
  version?: string;
  reference?: string;
  caseDiameterMeters?: number;
  space?: 'three_yup' | 'blender_upright';
  nodes: Partial<Record<RequiredNodeName, WatchManifestNode>>;
  children?: Record<string, WatchManifestNode>;
  disclaimer?: string;
}

export interface MechanicalState {
  /** Whether the dial node is strictly fixed (always true). */
  dialFixed: true;
  /** Whether the Triplock crown is fully pushed in and screwed down. */
  crownSealed: boolean;
  crownState: CrownStateLabel;
  /** Crown pull displacement along +X in meters. */
  crownPullMeters: number;
  /** Crown spin angle around +X in radians. */
  crownSpinRad: number;
  /** Winding stem pull displacement along +X in meters. */
  stemPullMeters: number;
  /** Whether hacking seconds is active (true strictly during p≈0.23–0.28). */
  secondsHacked: boolean;
  /** Whether seconds hand is actively ticking right now. */
  secondsRunning: boolean;
  /** Current discrete date numeral (28, 29, or 30). */
  dateNumeral: number;
  /** Current date disc angle in radians around +Z. */
  dateDiscAngleRad: number;
  /** True only during crisp discrete date step snap transition. */
  dateStepping: boolean;
  /** Unidirectional CCW bezel click index (0..119). Never rotates CW on camera. */
  bezelClicks: number;
  /** Bezel angle in radians around +Z (positive CCW). */
  bezelAngleRad: number;
  /** Hour hand angle in radians around +Z (CW negative in right-handed +Z). */
  hourHandAngleRad: number;
  /** Minute hand angle in radians around +Z (strictly 12:1 linked to hour hand). */
  minuteHandAngleRad: number;
  /** Seconds hand angle in radians around +Z (8 bps quantized tick). */
  secondsHandAngleRad: number;
  /** Displayed time string HH:MM:SS for debug & manifest telemetry. */
  displayedTime: string;
  /** Balance wheel oscillation angle in radians (4 Hz). */
  balanceAngleRad: number;
  /** Escape wheel step angle in radians. */
  escapementAngleRad: number;
  /** Gear train illustrative rotation angle in radians. */
  gearTrainAngleRad: number;
  /** Mainspring barrel rotation angle in radians. */
  barrelAngleRad: number;
  /** Oscillating weight rotor angle in radians. */
  rotorAngleRad: number;
  /** Front axial explosion factor [0, 1]. */
  frontExplosion: number;
  /** Rear axial explosion factor [0, 1]. */
  rearExplosion: number;
  /** Crown radial explosion factor [0, 1]. */
  crownExplosion: number;
  /** Lume emission multiplier [0, 1]. */
  lumeIntensity: number;
  /** Water entry state. */
  isWet: boolean;
  /** Exact immersion ratio [0 (fully dry air), 1 (fully submerged)]. */
  immersion: number;
  /** Normalized bubble density [0, 1]. Strictly 0 at p = 1.00. */
  bubbleDensity: number;
}

export interface EnvironmentState {
  mode: EnvironmentMode;
  bgTop: string;
  bgBottom: string;
  fogColor: string;
  fogDensity: number;
  keyIntensity: number;
  fillIntensity: number;
  rimIntensity: number;
  envIntensity: number;
  studioExposure: number;
  /** Faint dry caustic-like studio light projection at p=0..0.10 (NOT liquid). */
  dryHeroLightPattern: number;
  /** Underwater moving caustics intensity (strictly 0 when p <= 0.80). */
  waterCausticsIntensity: number;
  /** Visibility of shared horizontal water plane [0, 1]. */
  waterVisible: boolean;
  /** Water surface world Y coordinate in meters. */
  waterLevelY: number;
  /** Splash intensity [0, 1]. */
  splashIntensity: number;
  /** Ripple ring expansion [0, 1]. */
  rippleProgress: number;
  /** Underwater volumetric light shaft intensity [0, 1]. */
  lightShaftIntensity: number;
  /** Subtle dark scrim factor for text readability. */
  bloomIntensity: number;
}

export interface CameraState {
  position: Vec3Tuple;
  target: Vec3Tuple;
  fov: number;
}

export interface WatchPoseState {
  position: Vec3Tuple;
  quaternion: QuatTuple;
  scale: number;
}

export interface TimelineState {
  p: number;
  ambientTime: number;
  phaseIndex: number;
  phaseId: string;
  phaseName: string;
  phaseRange: [number, number];
  camera: CameraState;
  watchPose: WatchPoseState;
  mechanical: MechanicalState;
  environment: EnvironmentState;
  calloutMode: 'none' | 'front' | 'rear';
  calloutReveal: number;
}

export interface NodeTransformReport {
  localPosition: Vec3Tuple;
  localQuaternion: QuatTuple;
  localScale: Vec3Tuple;
  worldPosition: Vec3Tuple;
  worldQuaternion: QuatTuple;
  worldEulerDeg: Vec3Tuple;
}

export interface ProjectedBoundsReport {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  widthFrac: number;
  heightFrac: number;
  clipped: boolean;
  clippedEdges: Array<'left' | 'right' | 'top' | 'bottom'>;
  viewportWidth: number;
  viewportHeight: number;
}

export interface SubmarinerDebugState {
  p: number;
  ambientTime: number;
  frozenClock: boolean;
  phase: {
    index: number;
    id: string;
    name: string;
    range: [number, number];
  };
  mechanicalState: MechanicalState;
  camera: {
    pos: Vec3Tuple;
    target: Vec3Tuple;
    fov: number;
    matrix: number[];
    overrideActive: boolean;
  };
  nodes: Record<RequiredNodeName, NodeTransformReport>;
  projectedWatchBounds: ProjectedBoundsReport;
  lighting: EnvironmentState;
  materials: {
    lumeEmissiveStrength: number;
    lumeColor: string;
    sapphireIor: number;
    waterIor: number;
    bloomThreshold: number;
    bloomIntensity: number;
  };
  cleanPlate: CleanPlateName | null;
  watchVisible: boolean;
  quality: QualityPreset;
  isGlbLoaded: boolean;
  missingNodes: string[];
  fpsEstimate: number;
}

export interface SubmarinerDebugAPI {
  ready: boolean;
  seek: (p: number) => void;
  setClock: (seconds: number) => void;
  freezeClock: (freeze: boolean) => void;
  setForceLume: (value: number | null) => void;
  setCleanPlate: (envName: string | null) => void;
  setWatchVisible: (visible: boolean) => void;
  setQuality: (preset: QualityPreset) => void;
  setCameraOverride: (
    pos: Vec3Tuple | null,
    target?: Vec3Tuple | null,
    fov?: number | null,
  ) => void;
  getState: () => SubmarinerDebugState;
}

declare global {
  interface Window {
    __SUBMARINER_DEBUG__?: SubmarinerDebugAPI;
  }
}
