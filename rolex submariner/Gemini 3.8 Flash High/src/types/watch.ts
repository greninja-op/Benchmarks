import * as THREE from 'three';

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

export interface CameraPose {
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
}

export interface WatchPose {
  position: [number, number, number];
  rotation: [number, number, number]; // Euler angles XYZ
  quaternion?: [number, number, number, number];
}

export interface ComponentExplodedOffsets {
  crystal: number;
  cyclops: number;
  bezel: number;
  bezelInsert: number;
  handsSeconds: number;
  handsMinute: number;
  handsHour: number;
  dial: number;
  dateDisc: number;
  calendarWheel: number;
  caseback: number;
  caseGasket: number;
  rotor: number;
  bridges: number;
  gearTrain: number;
  balanceWheel: number;
}

export interface EnvironmentState {
  bgColor: string;
  fogColor: string;
  fogNear: number;
  fogFar: number;
  lightIntensity: number;
  ambientIntensity: number;
  spotColor: string;
  envType: 'whiteStudio' | 'navyStudio' | 'engineeringWhite' | 'chromalightDark' | 'airWater' | 'deepOcean';
  lumeIntensity: number; // 0 to 1
  waterLevel: number; // Y position in world space
  waterOpacity: number;
  causticsIntensity: number;
}

export interface TimelineEvaluation {
  progress: number;
  phaseIndex: number;
  phaseName: string;
  mechanicalState: MechanicalState;
  camera: CameraPose;
  watch: WatchPose;
  explodedOffsets: ComponentExplodedOffsets;
  environment: EnvironmentState;
  dateNumber: number; // 28, 29, 30
  dateOffset: number; // continuous indexing position
  bezelRotation: number; // radians
  crownUnscrew: number; // 0 to 1
  crownPull: number; // 0 to 1
  crownTurn: number; // radians
  secondsStopped: boolean;
  handTimeOffset: number; // additional hours/minutes from time setting
  waterTransition: {
    contactProgress: number; // 0 before water, 0->1 during impact, 1 underwater
    splashIntensity: number;
    rippleRadius: number;
    submergedFraction: number; // 0 to 1
  };
  typography: {
    heroTitleOpacity: number;
    dateOpticsOpacity: number;
    crownInfoOpacity: number;
    bezelInfoOpacity: number;
    engineeringAnnotationOpacity: number;
    chromalightInfoOpacity: number;
    preDiveInfoOpacity: number;
    depthRatingOpacity: number;
    finalTitleOpacity: number;
  };
}

export interface AnnotationNode {
  id: string;
  title: string;
  subtitle: string;
  position: [number, number, number]; // 3D anchor
  phase: number;
}
