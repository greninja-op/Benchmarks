import * as THREE from 'three';

export type PhaseId =
  | 'PHASE_01_ARRIVAL'
  | 'PHASE_02_DATE_OPTICS'
  | 'PHASE_03_CROWN_SETTING'
  | 'PHASE_04_BEZEL_TRANSITION'
  | 'PHASE_05_FRONT_EXPLODED'
  | 'PHASE_06_REAR_REASSEMBLY'
  | 'PHASE_07_CHROMALIGHT'
  | 'PHASE_08_PRE_DIVE'
  | 'PHASE_09_WATER_IMPACT'
  | 'PHASE_10_UNDERWATER_DEPTH'
  | 'PHASE_11_FINAL_SIGNATURE';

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

export type EnvironmentMode =
  | 'WHITE_STUDIO'
  | 'BLUE_OPTICS'
  | 'NAVY_CROWN'
  | 'ENGINEERING_WHITE'
  | 'CHROMALIGHT_DARK'
  | 'PRE_DIVE_SPLIT'
  | 'UNDERWATER_OCEAN';

export interface TimelineEvaluation {
  p: number;
  phase: PhaseId;
  phaseLabel: string;
  mechanicalState: MechanicalState;
  environmentMode: EnvironmentMode;

  cameraPosition: [number, number, number];
  cameraTarget: [number, number, number];
  cameraFov: number;

  watchPosition: [number, number, number];
  watchQuaternion: [number, number, number, number];

  crownSealed: boolean;
  crownOutOffset: number;
  crownRotationRad: number;
  bezelAngleRad: number;
  dateDiscAngleRad: number;
  displayedDate: number;
  hourHandAngleRad: number;
  minuteHandAngleRad: number;
  secondsHandAngleRad: number;
  secondsHalted: boolean;
  movementRunning: boolean;

  explosionFactor: number;
  layerFactors: {
    crystal: number;
    bezel: number;
    hands: number;
    dial: number;
    calendar: number;
    movement: number;
    rear: number;
    crown: number;
  };
  annotationsOpacity: number;

  bgTopColor: string;
  bgBottomColor: string;
  studioLightIntensity: number;
  rimLightIntensity: number;
  envIntensity: number;
  exposure: number;
  lumeIntensity: number;
  bloomIntensity: number;
  floorCausticOpacity: number;

  waterVisible: boolean;
  waterSurfaceY: number;
  impactProgress: number;
  submersionDepth: number;
  underwaterTintFactor: number;
  causticIntensity: number;
  bubbleDensity: number;
  godRayIntensity: number;

  heroTitleOpacity: number;
  chapterCardOpacity: number;
  depthRatingOpacity: number;
  finaleTitleOpacity: number;
}

export const PHASE_RANGES: ReadonlyArray<{
  id: PhaseId;
  label: string;
  shortTitle: string;
  start: number;
  end: number;
  checkpoint: number;
}> = [
  { id: 'PHASE_01_ARRIVAL', label: '01 / Arrival in the Studio', shortTitle: 'Reveal', start: 0.0, end: 0.10, checkpoint: 0.06 },
  { id: 'PHASE_02_DATE_OPTICS', label: '02 / Date & Sapphire Optics', shortTitle: 'Cyclops', start: 0.10, end: 0.18, checkpoint: 0.14 },
  { id: 'PHASE_03_CROWN_SETTING', label: '03 / Triplock Crown & Setting', shortTitle: 'Crown', start: 0.18, end: 0.30, checkpoint: 0.25 },
  { id: 'PHASE_04_BEZEL_TRANSITION', label: '04 / Cerachrom Bezel', shortTitle: 'Bezel', start: 0.30, end: 0.36, checkpoint: 0.32 },
  { id: 'PHASE_05_FRONT_EXPLODED', label: '05 / Front Architecture', shortTitle: 'Anatomy', start: 0.36, end: 0.49, checkpoint: 0.46 },
  { id: 'PHASE_06_REAR_REASSEMBLY', label: '06 / Calibre 3235 & Reassembly', shortTitle: 'Calibre', start: 0.49, end: 0.59, checkpoint: 0.52 },
  { id: 'PHASE_07_CHROMALIGHT', label: '07 / Chromalight Display', shortTitle: 'Lume', start: 0.59, end: 0.72, checkpoint: 0.67 },
  { id: 'PHASE_08_PRE_DIVE', label: '08 / Dry Pre-Dive Preparation', shortTitle: 'Pre-Dive', start: 0.72, end: 0.80, checkpoint: 0.80 },
  { id: 'PHASE_09_WATER_IMPACT', label: '09 / Moment of Impact', shortTitle: 'Impact', start: 0.80, end: 0.87, checkpoint: 0.84 },
  { id: 'PHASE_10_UNDERWATER_DEPTH', label: '10 / Depth & Performance', shortTitle: '300 m', start: 0.87, end: 0.95, checkpoint: 0.91 },
  { id: 'PHASE_11_FINAL_SIGNATURE', label: '11 / The Submariner', shortTitle: 'Finale', start: 0.95, end: 1.00, checkpoint: 1.00 },
];

export function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge0 === edge1) return x >= edge1 ? 1 : 0;
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export function smootherstep(edge0: number, edge1: number, x: number): number {
  if (edge0 === edge1) return x >= edge1 ? 1 : 0;
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * t * (t * (t * 6 - 15) + 10);
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function lerpVec3(
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  t: number
): [number, number, number] {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

const _cA = new THREE.Color();
const _cB = new THREE.Color();
const _cOut = new THREE.Color();

export function lerpColorHex(hexA: string, hexB: string, t: number): string {
  _cA.set(hexA);
  _cB.set(hexB);
  _cOut.copy(_cA).lerp(_cB, clamp01(t));
  // Preserve true sRGB hex so ShaderMaterial Color.set() does not apply double sRGB->Linear conversion
  return '#' + _cOut.getHexString(THREE.SRGBColorSpace);
}

function eulerXYZ(rxDeg: number, ryDeg: number, rzDeg: number): THREE.Quaternion {
  const e = new THREE.Euler(
    THREE.MathUtils.degToRad(rxDeg),
    THREE.MathUtils.degToRad(ryDeg),
    THREE.MathUtils.degToRad(rzDeg),
    'XYZ'
  );
  return new THREE.Quaternion().setFromEuler(e);
}

const Q_HERO_HORIZONTAL = new THREE.Quaternion()
  .setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2)
  .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -Math.PI / 2));

const Q_UPRIGHT = new THREE.Quaternion(0, 0, 0, 1);
// Negative Y rotation (-54 deg) points +Z crystal left-front (matching PDF p.7) and keeps +X crown/stem/seals prominently front-right!
const Q_SIDE_3Q_EXPLODE = eulerXYZ(0, -54, 0);
// Continuing around the rear (-54 -> -135 -> -218 deg = +142 deg) exposes -Z rear architecture (caseback, gasket, rotor, bridges, balance) with +X crown cleanly clear on outer left!
const Q_REAR_APPROACH = eulerXYZ(0, -135, 0);
const Q_REAR_3Q = eulerXYZ(5, 134, 0);
const Q_REAR_EXIT = eulerXYZ(0, 72, 0);
const Q_REAR_REST = eulerXYZ(0, 36, 0);
const Q_PRE_DIVE = eulerXYZ(-4, 24, -8);
const Q_IMPACT_TILT = eulerXYZ(6, 22, -16);
const Q_DEPTH_3Q = eulerXYZ(4, 24, -10);

interface KeyPose {
  p: number;
  camPos: [number, number, number];
  camTarget: [number, number, number];
  fov: number;
  watchPos: [number, number, number];
  watchQuat: THREE.Quaternion;
}

const DESKTOP_KEY_POSES: KeyPose[] = [
  // Phase 01: Hero Arrival (horizontal, crown centered facing camera, ~67 deg from front-on, entire crown uncropped)
  { p: 0.00, camPos: [0, 0.031, 0.074], camTarget: [0, -0.001, 0.001], fov: 28, watchPos: [0, 0, 0], watchQuat: Q_HERO_HORIZONTAL },
  { p: 0.06, camPos: [0, 0.031, 0.074], camTarget: [0, -0.001, 0.001], fov: 28, watchPos: [0, 0, 0], watchQuat: Q_HERO_HORIZONTAL },
  // Orbit toward upright full dial
  { p: 0.10, camPos: [0, 0.002, 0.094], camTarget: [0, 0, 0], fov: 31, watchPos: [0, 0, 0], watchQuat: Q_UPRIGHT },
  // Phase 02: Date & Sapphire Optics macro (Cyclops focal center framed cleanly with clear top-right studio margin)
  { p: 0.125, camPos: [0.0126, 0.0002, 0.041], camTarget: [0.0124, -0.0002, 0.0016], fov: 27, watchPos: [0, 0, 0], watchQuat: Q_UPRIGHT },
  { p: 0.165, camPos: [0.0128, 0.0000, 0.039], camTarget: [0.0126, -0.0002, 0.0016], fov: 27, watchPos: [0, 0, 0], watchQuat: Q_UPRIGHT },
  // Orbit cleanly to 3 o'clock crown side (~47 deg off front-on) hiding rear bracelet behind case while showing Coronet, helical threads & hands
  { p: 0.18, camPos: [0.036, 0.0006, 0.037], camTarget: [0.0160, 0, 0.0002], fov: 25.5, watchPos: [0, 0, 0], watchQuat: Q_UPRIGHT },
  // Phase 03: Crown & time setting macro (47 deg side-3/4 view: rear bracelet hidden cleanly behind case, helical steel threads + sculpted crown + dial hands clear)
  { p: 0.21, camPos: [0.038, -0.0004, 0.035], camTarget: [0.0178, 0.0003, -0.0004], fov: 22.8, watchPos: [0, 0, 0], watchQuat: Q_UPRIGHT },
  { p: 0.26, camPos: [0.038, -0.0004, 0.036], camTarget: [0.0180, 0.0003, -0.0004], fov: 22.8, watchPos: [0, 0, 0], watchQuat: Q_UPRIGHT },
  { p: 0.295, camPos: [0.036, 0.0028, 0.039], camTarget: [0.0125, 0.0022, 0.0008], fov: 27, watchPos: [0, 0, 0], watchQuat: Q_UPRIGHT },
  // Phase 04: Bezel close-up at 12 o'clock -> widen to vertical side-rest slightly right of center
  { p: 0.305, camPos: [0.0, 0.0185, 0.046], camTarget: [0.0, 0.0135, 0.002], fov: 30, watchPos: [0, 0, 0], watchQuat: Q_UPRIGHT },
  { p: 0.33, camPos: [0.0, 0.0195, 0.049], camTarget: [0.0, 0.0125, 0.002], fov: 30, watchPos: [0, 0, 0], watchQuat: Q_UPRIGHT },
  { p: 0.36, camPos: [0.0, 0.004, 0.236], camTarget: [0.0, 0.0, 0.0], fov: 34, watchPos: [0.008, 0, 0], watchQuat: Q_SIDE_3Q_EXPLODE },
  // Phase 05: Front Exploded View (full axial stack + crown + complete 88mm bracelet cleanly framed)
  { p: 0.42, camPos: [0.0, 0.006, 0.254], camTarget: [0.0, 0.0, 0.0], fov: 34, watchPos: [0.006, 0, 0], watchQuat: Q_SIDE_3Q_EXPLODE },
  { p: 0.465, camPos: [0.0, 0.008, 0.262], camTarget: [0.0, 0.0, 0.0], fov: 34, watchPos: [0.008, 0, 0], watchQuat: Q_SIDE_3Q_EXPLODE },
  // Phase 06: Rear Architecture & Reassembly (continuous orbit -54 -> -135 -> +142 -> +72 -> +36 -> 0 deg so crown sits cleanly outside left of case & rear rotor/bridges shine unobstructed)
  { p: 0.49, camPos: [0.002, 0.006, 0.254], camTarget: [0.0, 0.0, 0.0], fov: 34, watchPos: [0.002, 0, 0], watchQuat: Q_REAR_APPROACH },
  { p: 0.525, camPos: [0.0, 0.006, 0.256], camTarget: [0.0, 0.0, 0.0], fov: 34, watchPos: [0.004, 0, 0], watchQuat: Q_REAR_3Q },
  { p: 0.555, camPos: [0.0, 0.004, 0.240], camTarget: [0.0, 0.0, 0.0], fov: 34, watchPos: [0.002, 0, 0], watchQuat: Q_REAR_EXIT },
  { p: 0.59, camPos: [0.0, 0.002, 0.214], camTarget: [0.0, 0.0, 0.0], fov: 34, watchPos: [-0.004, 0, 0], watchQuat: Q_REAR_REST },
  // Phase 07: Chromalight (59.5%: face-on bright straight-on medium framing, steady hold)
  { p: 0.596, camPos: [0.0, 0.0, 0.132], camTarget: [0.0, 0.0, 0.0], fov: 33, watchPos: [0, 0, 0], watchQuat: Q_UPRIGHT },
  { p: 0.712, camPos: [0.0, 0.0, 0.132], camTarget: [0.0, 0.0, 0.0], fov: 33, watchPos: [0, 0, 0], watchQuat: Q_UPRIGHT },
  // Phase 08: Dry Pre-Dive (pulled back early by p=0.725 so full 88.4mm bracelet is unclipped; visible air gap above waterSurfaceY=-0.040)
  { p: 0.725, camPos: [0.0, -0.014, 0.212], camTarget: [0.0, -0.004, 0.0], fov: 34, watchPos: [0, 0.022, 0], watchQuat: Q_PRE_DIVE },
  { p: 0.755, camPos: [0.0, -0.018, 0.216], camTarget: [0.0, -0.006, 0.0], fov: 34, watchPos: [0, 0.025, 0], watchQuat: Q_PRE_DIVE },
  { p: 0.80, camPos: [0.0, -0.021, 0.218], camTarget: [0.0, -0.006, 0.0], fov: 34, watchPos: [0, 0.025, 0], watchQuat: Q_PRE_DIVE },
  // Phase 09: Moment of Impact (waterline at y = -0.040; watch bottom at y - 0.0442 -> contact at y = +0.004)
  { p: 0.82, camPos: [0.0, -0.020, 0.200], camTarget: [0.0, -0.017, 0.0], fov: 33, watchPos: [0, 0.004, 0], watchQuat: Q_IMPACT_TILT },
  { p: 0.84, camPos: [0.0, -0.030, 0.194], camTarget: [0.0, -0.033, 0.0], fov: 33, watchPos: [0, -0.036, 0], watchQuat: Q_IMPACT_TILT },
  { p: 0.87, camPos: [0.0, -0.094, 0.188], camTarget: [0.0, -0.100, 0.0], fov: 33, watchPos: [0, -0.104, 0], watchQuat: Q_DEPTH_3Q },
  // Phase 10: Underwater Depth & Performance (deep below surface -0.040, commanding left framing, full bracelet uncropped)
  { p: 0.905, camPos: [0.016, -0.136, 0.178], camTarget: [0.016, -0.140, 0.0], fov: 33, watchPos: [0, -0.142, 0], watchQuat: Q_DEPTH_3Q },
  { p: 0.95, camPos: [0.016, -0.162, 0.175], camTarget: [0.016, -0.166, 0.0], fov: 33, watchPos: [0, -0.168, 0], watchQuat: Q_DEPTH_3Q },
  // Phase 11: Final Signature (deep ocean, perfectly upright front-on, level eye-line with complete visible bracelet)
  { p: 0.988, camPos: [0.016, -0.180, 0.174], camTarget: [0.016, -0.180, 0.0], fov: 32, watchPos: [0, -0.180, 0], watchQuat: Q_UPRIGHT },
  { p: 1.00, camPos: [0.016, -0.180, 0.174], camTarget: [0.016, -0.180, 0.0], fov: 32, watchPos: [0, -0.180, 0], watchQuat: Q_UPRIGHT },
];

const _qA = new THREE.Quaternion();
const _qB = new THREE.Quaternion();
const _qOut = new THREE.Quaternion();

function sampleKeyPoses(p: number): {
  camPos: [number, number, number];
  camTarget: [number, number, number];
  fov: number;
  watchPos: [number, number, number];
  watchQuat: THREE.Quaternion;
} {
  const clamped = clamp01(p);
  const lastIdx = DESKTOP_KEY_POSES.length - 1;
  if (clamped <= DESKTOP_KEY_POSES[0]!.p) {
    const k = DESKTOP_KEY_POSES[0]!;
    return {
      camPos: [...k.camPos],
      camTarget: [...k.camTarget],
      fov: k.fov,
      watchPos: [...k.watchPos],
      watchQuat: k.watchQuat.clone(),
    };
  }
  if (clamped >= DESKTOP_KEY_POSES[lastIdx]!.p) {
    const k = DESKTOP_KEY_POSES[lastIdx]!;
    return {
      camPos: [...k.camPos],
      camTarget: [...k.camTarget],
      fov: k.fov,
      watchPos: [...k.watchPos],
      watchQuat: k.watchQuat.clone(),
    };
  }

  let i = 0;
  while (i < lastIdx && DESKTOP_KEY_POSES[i + 1]!.p < clamped) {
    i++;
  }
  const a = DESKTOP_KEY_POSES[i]!;
  const b = DESKTOP_KEY_POSES[i + 1]!;
  const span = Math.max(1e-6, b.p - a.p);
  const rawT = clamp01((clamped - a.p) / span);
  const t = rawT * rawT * (3 - 2 * rawT);

  _qA.copy(a.watchQuat);
  _qB.copy(b.watchQuat);
  _qOut.slerpQuaternions(_qA, _qB, t);

  return {
    camPos: lerpVec3(a.camPos, b.camPos, t),
    camTarget: lerpVec3(a.camTarget, b.camTarget, t),
    fov: lerp(a.fov, b.fov, t),
    watchPos: lerpVec3(a.watchPos, b.watchPos, t),
    watchQuat: _qOut.clone(),
  };
}

export function getPhaseForProgress(p: number): { id: PhaseId; label: string } {
  const cp = clamp01(p);
  for (let i = 0; i < PHASE_RANGES.length; i++) {
    const ph = PHASE_RANGES[i]!;
    if (cp <= ph.end || i === PHASE_RANGES.length - 1) {
      return { id: ph.id, label: ph.label };
    }
  }
  return { id: 'PHASE_01_ARRIVAL', label: '01 / Arrival in the Studio' };
}

export function evaluateTimeline(
  rawP: number,
  elapsedSeconds: number,
  entranceProgress: number = 1,
  aspect: number = 16 / 9
): TimelineEvaluation {
  const p = clamp01(rawP);
  const phaseInfo = getPhaseForProgress(p);
  const ent = clamp01(entranceProgress);

  const pose = sampleKeyPoses(p);

  const entranceEase = 1 - Math.pow(1 - ent, 3);
  const entranceLiftY = (1 - entranceEase) * -0.068 * (1 - smoothstep(0.0, 0.08, p));
  const watchPos: [number, number, number] = [
    pose.watchPos[0],
    pose.watchPos[1] + entranceLiftY,
    pose.watchPos[2],
  ];

  // Responsive framing for portrait/tablet screens without cropping bracelet or overlapping bottom typography
  let camPos: [number, number, number] = [...pose.camPos];
  let camTarget: [number, number, number] = [...pose.camTarget];
  let camFov = pose.fov;
  if (aspect < 1.15) {
    const portraitFactor = clamp01((1.15 - aspect) / 0.6);
    const distBoost = lerp(
      1.0,
      p >= 0.35 && p <= 0.60
        ? 1.98
        : p >= 0.87
          ? 1.88
          : p >= 0.72
            ? 1.66
            : p >= 0.10 && p <= 0.295
              ? 1.82
              : 1.50,
      portraitFactor
    );
    const dx = camPos[0] - camTarget[0];
    const dy = camPos[1] - camTarget[1];
    const dz = camPos[2] - camTarget[2];
    camPos = [
      camTarget[0] + dx * distBoost,
      camTarget[1] + dy * distBoost,
      camTarget[2] + dz * distBoost,
    ];
    camFov = pose.fov + portraitFactor * 5.5;

    if (p >= 0.87) {
      // Center watch horizontally in upper 62% of mobile viewport so typography sits cleanly below watch
      const recenter = portraitFactor * smoothstep(0.87, 0.94, p);
      camPos[0] = lerp(camPos[0], 0, recenter);
      camTarget[0] = lerp(camTarget[0], 0, recenter);
      const liftShift = portraitFactor * 0.028 * smoothstep(0.88, 0.97, p);
      camPos[1] -= liftShift * 0.5;
      camTarget[1] -= liftShift;
    }
  }

  // 2. Date demonstration (28 -> 29 -> 30)
  const step1 = smootherstep(0.134, 0.145, p);
  const step2 = smootherstep(0.154, 0.165, p);
  const dateSteps = step1 + step2;
  const displayedDate = dateSteps < 0.5 ? 28 : dateSteps < 1.5 ? 29 : 30;
  const dateDiscAngleRad = -dateSteps * ((Math.PI * 2) / 31);

  // 3. Crown unscrew / pull / time-setting / push / reseal (Phase 03: 0.18..0.30, sealed by 28%)
  const unscrewIn = smootherstep(0.184, 0.210, p);
  const pullIn = smootherstep(0.210, 0.230, p);
  const settingFrac = smootherstep(0.232, 0.268, p);
  const pushIn = smootherstep(0.268, 0.276, p);
  const screwBack = smootherstep(0.276, 0.285, p);

  const threadTravel = clamp01(unscrewIn - screwBack);
  const pullTravel = clamp01(pullIn - pushIn);
  const crownOutOffset = threadTravel * 0.0017 + pullTravel * 0.0016;
  const crownSealed = crownOutOffset < 1e-5;

  // -4.5 PI (-2.25 turns) rotates Coronet upright (+Y) in Phase 03 from its upright (+Z) Phase 01 rest pose, then returns to 0
  const unscrewSpin = -unscrewIn * (Math.PI * 4.5);
  const settingSpin = settingFrac * (Math.PI * 4);
  const resealSpin = screwBack * (Math.PI * 4.5);
  const crownRotationRad = unscrewSpin + settingSpin + resealSpin;

  const isTimeSetting = p >= 0.232 && p <= 0.268;
  const secondsHalted = isTimeSetting;

  // 4. Hands motion (linked 12:1 hour:minute gearing; 8-bps seconds hand; classic 10:10:37 balanced pose)
  const baseMinutes = 10 * 60 + 10;
  const demoMinuteDelta = settingFrac * 12;

  const ambientSeconds = secondsHalted ? 0 : elapsedSeconds;
  const tickedSeconds = Math.floor(ambientSeconds * 8) / 8;
  const baseSeconds = 37 + tickedSeconds;
  const secondsHandAngleRad = -(baseSeconds / 60) * Math.PI * 2;

  const totalMinutes = baseMinutes + demoMinuteDelta + tickedSeconds / 60;
  const minuteHandAngleRad = -(totalMinutes / 60) * Math.PI * 2;
  const hourHandAngleRad = -(totalMinutes / (12 * 60)) * Math.PI * 2;

  // 5. Unidirectional Cerachrom bezel (Phase 04: 0.30..0.36)
  let bezelClicks = 0;
  if (p >= 0.306 && p < 0.334) {
    const t = clamp01((p - 0.306) / (0.332 - 0.306));
    bezelClicks = Math.floor(t * 12.99);
  } else if (p >= 0.334 && p <= 0.355) {
    const t = smootherstep(0.334, 0.354, p);
    bezelClicks = Math.floor(lerp(12, 120, t));
  }
  const bezelAngleRad = (bezelClicks % 120) * ((Math.PI * 2) / 120);

  // 6. Explosion & Reassembly (Phase 05-06: 0.36..0.59)
  const explodeOpen = smootherstep(0.365, 0.455, p);
  const explodeClose = smootherstep(0.535, 0.582, p);
  const explosionFactor = clamp01(explodeOpen - explodeClose);

  const layerFactors = {
    crystal: clamp01(smootherstep(0.368, 0.435, p) - smootherstep(0.550, 0.582, p)),
    bezel: clamp01(smootherstep(0.372, 0.440, p) - smootherstep(0.546, 0.580, p)),
    hands: clamp01(smootherstep(0.382, 0.448, p) - smootherstep(0.542, 0.577, p)),
    dial: clamp01(smootherstep(0.388, 0.452, p) - smootherstep(0.538, 0.575, p)),
    calendar: clamp01(smootherstep(0.396, 0.456, p) - smootherstep(0.536, 0.572, p)),
    movement: clamp01(smootherstep(0.402, 0.460, p) - smootherstep(0.534, 0.570, p)),
    rear: clamp01(smootherstep(0.408, 0.462, p) - smootherstep(0.535, 0.578, p)),
    crown: clamp01(smootherstep(0.410, 0.462, p) - smootherstep(0.535, 0.580, p)),
  };

  const movementRunning = !secondsHalted && (explosionFactor < 0.05 || (p >= 0.495 && p <= 0.545));

  const frontAnnotations = smoothstep(0.395, 0.422, p) * (1 - smoothstep(0.472, 0.486, p));
  const rearAnnotations = smoothstep(0.506, 0.520, p) * (1 - smoothstep(0.538, 0.556, p));
  const annotationsOpacity = Math.max(frontAnnotations, rearAnnotations);

  // 7. Mechanical State classification
  let mechanicalState: MechanicalState = 'NORMAL_TIMEKEEPING';
  if (p >= 0.13 && p < 0.175) mechanicalState = 'DATE_SETTING';
  else if (p >= 0.185 && p < 0.232) mechanicalState = 'CROWN_UNSCREWING';
  else if (isTimeSetting) mechanicalState = 'TIME_SETTING';
  else if (p > 0.272 && p <= 0.299) mechanicalState = 'CROWN_RESEALING';
  else if (p >= 0.305 && p < 0.36) mechanicalState = 'BEZEL_ADJUSTMENT';
  else if (p >= 0.365 && p < 0.535) mechanicalState = 'EXPLODED_INSPECTION';
  else if (p >= 0.535 && p < 0.59) mechanicalState = 'REASSEMBLY';
  else if (p >= 0.59 && p < 0.72) mechanicalState = 'LUME_DISPLAY';
  else if (p >= 0.72 && p < 0.80) mechanicalState = 'PRE_DIVE';
  else if (p >= 0.80 && p < 0.87) mechanicalState = 'WATER_ENTRY';
  else if (p >= 0.87 && p < 0.95) mechanicalState = 'UNDERWATER';
  else if (p >= 0.95) mechanicalState = 'FINALE';

  // 8. Environment & Lighting Continuous Interpolation
  let environmentMode: EnvironmentMode = 'WHITE_STUDIO';
  if (p >= 0.10 && p < 0.18) environmentMode = 'BLUE_OPTICS';
  else if (p >= 0.18 && p < 0.34) environmentMode = 'NAVY_CROWN';
  else if (p >= 0.34 && p < 0.60) environmentMode = 'ENGINEERING_WHITE';
  else if (p >= 0.60 && p < 0.72) environmentMode = 'CHROMALIGHT_DARK';
  else if (p >= 0.72 && p < 0.86) environmentMode = 'PRE_DIVE_SPLIT';
  else if (p >= 0.86) environmentMode = 'UNDERWATER_OCEAN';

  let bgTopColor = '#F5F7FA';
  let bgBottomColor = '#C4DCEB';
  let studioLightIntensity = 1.05;
  let rimLightIntensity = 0.55;
  let envIntensity = 1.05;
  let exposure = 1.02;

  if (p < 0.10) {
    const t = smoothstep(0.08, 0.10, p);
    bgTopColor = lerpColorHex('#F5F7FA', '#102B46', t);
    bgBottomColor = lerpColorHex('#C4DCEB', '#0A1E33', t);
    studioLightIntensity = lerp(1.05, 0.90, t);
    envIntensity = lerp(1.06, 0.98, t);
  } else if (p < 0.18) {
    const t = smoothstep(0.16, 0.18, p);
    bgTopColor = lerpColorHex('#102B46', '#081C30', t);
    bgBottomColor = lerpColorHex('#0A1E33', '#04101D', t);
    studioLightIntensity = lerp(0.90, 0.82, t);
    rimLightIntensity = lerp(0.65, 1.18, t);
    envIntensity = 0.98;
  } else if (p < 0.36) {
    // Hold rich dry navy #081C30 through bezel demo (p=0.32), then smoothly transition to neutral white #FFFFFF
    const t = smoothstep(0.326, 0.350, p);
    bgTopColor = lerpColorHex('#081C30', '#FFFFFF', t);
    bgBottomColor = lerpColorHex('#04101D', '#F7F8FA', t);
    studioLightIntensity = lerp(0.82, 1.15, t);
    rimLightIntensity = lerp(1.18, 0.45, t);
    envIntensity = lerp(0.98, 1.12, t);
    exposure = lerp(1.02, 1.06, t);
  } else if (p < 0.59) {
    bgTopColor = '#FFFFFF';
    bgBottomColor = '#F5F7FA';
    studioLightIntensity = 1.15;
    rimLightIntensity = 0.45;
    envIntensity = 1.12;
    exposure = 1.06;
  } else if (p < 0.72) {
    const dimPhase = smoothstep(0.595, 0.655, p);
    const risePhase = smoothstep(0.70, 0.728, p);
    if (p < 0.635) {
      const t = smoothstep(0.595, 0.635, p);
      bgTopColor = lerpColorHex('#F7F8FA', '#101820', t);
      bgBottomColor = lerpColorHex('#EEF2F7', '#080D14', t);
    } else if (p < 0.70) {
      const t = smoothstep(0.635, 0.67, p);
      bgTopColor = lerpColorHex('#101820', '#02060A', t);
      bgBottomColor = lerpColorHex('#080D14', '#010306', t);
    } else {
      bgTopColor = lerpColorHex('#02060A', '#DAE8F2', risePhase);
      bgBottomColor = lerpColorHex('#010306', '#B9D4E7', risePhase);
    }
    const darkFactor = clamp01(dimPhase * (1 - risePhase));
    studioLightIntensity = lerp(1.12, 0.005, darkFactor);
    rimLightIntensity = lerp(0.45, 0.22, darkFactor);
    envIntensity = lerp(1.08, 0.068, darkFactor);
    exposure = lerp(1.04, 0.89, darkFactor);
  } else if (p < 0.80) {
    const t = smoothstep(0.72, 0.74, p);
    bgTopColor = lerpColorHex('#DAE8F2', '#DCEAF4', t);
    bgBottomColor = lerpColorHex('#B9D4E7', '#9EC4DE', t);
    studioLightIntensity = lerp(0.84, 0.88, t);
    rimLightIntensity = 0.52;
    envIntensity = 0.96;
    exposure = 1.01;
  } else if (p < 0.87) {
    const t = smoothstep(0.822, 0.87, p);
    bgTopColor = lerpColorHex('#DCEAF4', '#07518A', t);
    bgBottomColor = lerpColorHex('#0B4770', '#031B2C', t);
    studioLightIntensity = lerp(0.88, 0.78, t);
    rimLightIntensity = lerp(0.52, 0.78, t);
    envIntensity = lerp(0.96, 0.82, t);
    exposure = lerp(1.01, 0.99, t);
  } else {
    const t = smoothstep(0.87, 0.97, p);
    bgTopColor = lerpColorHex('#07518A', '#053A66', t);
    bgBottomColor = lerpColorHex('#042742', '#031B2C', t);
    studioLightIntensity = lerp(0.78, 0.70, t);
    rimLightIntensity = lerp(0.78, 0.92, t);
    envIntensity = lerp(0.78, 0.64, t);
    exposure = 0.99;
  }

  const lumeDarkCurve = smoothstep(0.605, 0.652, p) * (1 - smoothstep(0.702, 0.728, p));
  const bloomDarkCurve = smoothstep(0.638, 0.668, p) * (1 - smoothstep(0.695, 0.720, p));
  const underwaterLume = smoothstep(0.91, 0.98, p) * 0.22;
  const lumeIntensity = clamp01(lumeDarkCurve + underwaterLume);
  const bloomIntensity = bloomDarkCurve * 0.68;

  const floorCausticOpacity = smoothstep(0.55, 0.98, ent) * (1 - smoothstep(0.06, 0.10, p)) * 0.42;

  // 9. Water Simulation State
  const waterSurfaceY = -0.040;
  const waterVisible = p >= 0.755;
  const impactProgress = p >= 0.80 ? clamp01((p - 0.80) / (0.87 - 0.80)) : 0;
  const submersionDepth = waterVisible ? Math.max(0, waterSurfaceY - (watchPos[1] - 0.044)) : 0;
  const underwaterTintFactor = smoothstep(0.818, 0.87, p);

  // Bubbles start strictly AFTER first water contact (p = 0.82) and dissipate before calm finale
  const bubbleRise = smoothstep(0.822, 0.850, p);
  const bubbleFade = 1 - smoothstep(0.88, 0.955, p);
  const bubbleDensity = p >= 0.822 ? clamp01(bubbleRise * bubbleFade) : 0;

  // Caustics strong in Phase 10 depth exploration, calmer & softer in settled Phase 11 finale so watch stays crisp
  const causticRise = p >= 0.83 ? smoothstep(0.83, 0.885, p) * 1.15 : 0;
  const causticIntensity = causticRise * (1 - 0.58 * smoothstep(0.95, 0.99, p));
  const godRayIntensity = p >= 0.845 ? smoothstep(0.845, 0.90, p) * (1 - 0.25 * smoothstep(0.95, 1.0, p)) : 0;

  // 10. Typography visibility
  const heroTitleOpacity = ent * (1 - smoothstep(0.065, 0.095, p));
  const chapterCardOpacity =
    smoothstep(0.105, 0.12, p) *
    (1 - smoothstep(0.625, 0.650, p) * (1 - smoothstep(0.716, 0.724, p))) *
    (1 - smoothstep(0.848, 0.862, p));
  const depthRatingOpacity = smoothstep(0.885, 0.905, p) * (1 - smoothstep(0.945, 0.968, p));
  const finaleTitleOpacity = smoothstep(0.972, 0.990, p);

  return {
    p,
    phase: phaseInfo.id,
    phaseLabel: phaseInfo.label,
    mechanicalState,
    environmentMode,

    cameraPosition: camPos,
    cameraTarget: camTarget,
    cameraFov: camFov,

    watchPosition: watchPos,
    watchQuaternion: [pose.watchQuat.x, pose.watchQuat.y, pose.watchQuat.z, pose.watchQuat.w],

    crownSealed,
    crownOutOffset,
    crownRotationRad,
    bezelAngleRad,
    dateDiscAngleRad,
    displayedDate,
    hourHandAngleRad,
    minuteHandAngleRad,
    secondsHandAngleRad,
    secondsHalted,
    movementRunning,

    explosionFactor,
    layerFactors,
    annotationsOpacity,

    bgTopColor,
    bgBottomColor,
    studioLightIntensity,
    rimLightIntensity,
    envIntensity,
    exposure,
    lumeIntensity,
    bloomIntensity,
    floorCausticOpacity,

    waterVisible,
    waterSurfaceY,
    impactProgress,
    submersionDepth,
    underwaterTintFactor,
    causticIntensity,
    bubbleDensity,
    godRayIntensity,

    heroTitleOpacity,
    chapterCardOpacity,
    depthRatingOpacity,
    finaleTitleOpacity,
  };
}
