import * as THREE from 'three';
import { PALETTE, WATER_LEVEL_Y } from '../scene/constants';
import type {
  MechanicalState,
  PhaseDefinition,
  PhaseId,
  Quat,
  TimelineState,
  Vec3,
} from './types';

export const PHASES: PhaseDefinition[] = [
  {
    id: 'phase-01',
    title: 'Arrival in the studio',
    navLabel: 'Arrival',
    start: 0.0,
    end: 0.1,
    pdfPage: 3,
    isDark: false,
  },
  {
    id: 'phase-02',
    title: 'Date and sapphire optics',
    navLabel: 'Optics',
    start: 0.1,
    end: 0.18,
    pdfPage: 4,
    captionTitle: 'Instantaneous clarity',
    captionBody:
      'A scratch-resistant sapphire crystal topped with the Cyclops lens magnifies the date aperture as the disc indexes beneath.',
    captionAlign: 'left',
    isDark: true,
  },
  {
    id: 'phase-03',
    title: 'Crown and time adjustment',
    navLabel: 'Crown',
    start: 0.18,
    end: 0.3,
    pdfPage: 5,
    captionTitle: 'Triplock precision',
    captionBody:
      'Unscrewing the triple-sealed yellow gold crown disengages the balance for stop-seconds time setting before sealing the case once more.',
    captionAlign: 'right',
    isDark: true,
  },
  {
    id: 'phase-04',
    title: 'Ceramic bezel',
    navLabel: 'Bezel',
    start: 0.3,
    end: 0.36,
    pdfPage: 6,
    captionTitle: 'Measured immersion',
    captionBody:
      'The unidirectional blue Cerachrom bezel turns in crisp counterclockwise increments while the sunray dial remains fixed.',
    captionAlign: 'left',
    isDark: true,
  },
  {
    id: 'phase-05',
    title: 'Front exploded anatomy',
    navLabel: 'Anatomy',
    start: 0.36,
    end: 0.49,
    pdfPage: 7,
    captionTitle: 'Every layer aligned',
    captionBody:
      'Crystal, bezel, hands, dial, calendar disc, and representative Calibre 3235 layers separate along their true assembly axes.',
    captionAlign: 'top-left',
    isDark: false,
  },
  {
    id: 'phase-06',
    title: 'Rear architecture and reassembly',
    navLabel: 'Calibre',
    start: 0.49,
    end: 0.59,
    pdfPage: 8,
    captionTitle: 'Mechanical heart',
    captionBody:
      'From the Perpetual rotor and Geneva-striped bridges to the free-sprung oscillator, every component retracts to its exact seated tolerance.',
    captionAlign: 'top-left',
    isDark: false,
  },
  {
    id: 'phase-07',
    title: 'Chromalight illumination',
    navLabel: 'Lume',
    start: 0.59,
    end: 0.72,
    pdfPage: 9,
    captionTitle: 'Long-lasting blue luminescence',
    captionBody:
      'Only the luminous hour markers, hands, and zero-marker pip emit Chromalight blue as the studio dims toward night.',
    captionAlign: 'left',
    isDark: true,
  },
  {
    id: 'phase-08',
    title: 'Before the dive',
    navLabel: 'Surface',
    start: 0.72,
    end: 0.8,
    pdfPage: 10,
    captionTitle: 'Sealed for the descent',
    captionBody:
      'With the Triplock crown locked down, the Oyster case holds dry in the air above calm water.',
    captionAlign: 'top-left',
    isDark: false,
  },
  {
    id: 'phase-09',
    title: 'The moment of impact',
    navLabel: 'Impact',
    start: 0.8,
    end: 0.87,
    pdfPage: 11,
    captionTitle: 'Breaking the surface',
    captionBody:
      'The complete watch crosses the waterline into refracted light, leaving a trailing crown of ripples and air.',
    captionAlign: 'left',
    isDark: true,
  },
  {
    id: 'phase-10',
    title: 'Depth and performance',
    navLabel: 'Depth',
    start: 0.87,
    end: 0.95,
    pdfPage: 12,
    isDark: true,
  },
  {
    id: 'phase-11',
    title: 'The final signature',
    navLabel: 'Finale',
    start: 0.95,
    end: 1.0,
    pdfPage: 13,
    isDark: true,
  },
];

// Reusable math helpers (zero allocations per hot frame where practical)
const DEG = Math.PI / 180;
const _qA = new THREE.Quaternion();
const _qB = new THREE.Quaternion();
const _qOut = new THREE.Quaternion();
const _eTmp = new THREE.Euler();
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _cA = new THREE.Color();
const _cB = new THREE.Color();

export function clamp01(x: number): number {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

export function rangeProgress(p: number, start: number, end: number): number {
  if (end <= start) return p >= end ? 1 : 0;
  return clamp01((p - start) / (end - start));
}

export function smoothstep(t: number): number {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
}

export function easeOutCubic(t: number): number {
  const c = clamp01(t);
  return 1 - Math.pow(1 - c, 3);
}

export function easeInOutCubic(t: number): number {
  const c = clamp01(t);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpVec3(a: Vec3, b: Vec3, t: number): Vec3 {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

function lerpHex(hexA: string, hexB: string, t: number): string {
  _cA.set(hexA);
  _cB.set(hexB);
  _cA.lerp(_cB, clamp01(t));
  return '#' + _cA.getHexString();
}

function eulerToQuat(rx: number, ry: number, rz: number, order: THREE.EulerOrder = 'XYZ'): Quat {
  _eTmp.set(rx, ry, rz, order);
  _qA.setFromEuler(_eTmp);
  return [_qA.x, _qA.y, _qA.z, _qA.w];
}

function composeHeroQuat(): Quat {
  // Matches PDF p1 & p3:
  // Start dial +Z, crown +X, 12 o'clock +Y.
  // First rotate -90 deg around Z -> crown points -Y, 12 points +X (right).
  // Then tilt -74 deg around world X -> crown centered right in foreground!
  const qZ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -90 * DEG);
  const qX = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -74 * DEG);
  const q = new THREE.Quaternion().multiplyQuaternions(qX, qZ);
  return [q.x, q.y, q.z, q.w];
}

function slerpQuat(a: Quat, b: Quat, t: number): Quat {
  _qA.set(a[0], a[1], a[2], a[3]);
  _qB.set(b[0], b[1], b[2], b[3]);
  _qOut.slerpQuaternions(_qA, _qB, clamp01(t));
  return [_qOut.x, _qOut.y, _qOut.z, _qOut.w];
}

export function getPhaseForProgress(p: number): PhaseDefinition {
  const c = clamp01(p);
  for (let i = PHASES.length - 1; i >= 0; i--) {
    if (c >= PHASES[i].start) return PHASES[i];
  }
  return PHASES[0];
}

// Canonical orientation quaternions
const Q_HERO = composeHeroQuat();
const Q_FRONT: Quat = [0, 0, 0, 1];
const Q_CROWN_VIEW = eulerToQuat(0.05, -0.58, 0.0, 'YXZ');
const Q_BEZEL_VIEW = eulerToQuat(0.18, 0.0, 0.0, 'YXZ');
// Front exploded: dial faces front-LEFT so crystal/bezel explode LEFT and caseback explodes RIGHT!
const Q_EXPLODE_FRONT = eulerToQuat(0.08, -0.96, 0.0, 'YXZ');
// Rear exploded: flatter rear 3/4 to reveal Perpetual rotor, bridges, gears & hairspring!
const Q_EXPLODE_REAR = eulerToQuat(0.12, -2.42, 0.0, 'YXZ');
const Q_PREDIVE = eulerToQuat(-0.08, -0.62, 0.04, 'YXZ');
const Q_UNDERWATER = eulerToQuat(-0.06, -0.44, 0.08, 'YXZ');

export interface EvaluateOptions {
  /** Ambient elapsed time in seconds (for 8 bps ticking & calm caustics) */
  elapsedSeconds: number;
  /** Load-driven entrance curve 0..1 (1.0 when settled or QA seeking) */
  entranceProgress?: number;
  /** Aspect ratio (width / height) for responsive camera framing */
  aspect?: number;
  /** Deterministic flag to freeze ambient motion for screenshot baselines */
  freezeAmbient?: boolean;
}

/**
 * Pure deterministic evaluator mapping normalized scroll progress `p` (0..1)
 * + ambient elapsed time -> complete camera, watch, mechanical, environment,
 * water, and typography state. Zero side effects; fully reversible & seekable.
 */
export function evaluateTimeline(rawP: number, opts: EvaluateOptions): TimelineState {
  const p = clamp01(rawP);
  const phase = getPhaseForProgress(p);
  const entrance = opts.entranceProgress ?? 1;
  const aspect = opts.aspect ?? 16 / 9;
  const isPortrait = aspect < 0.85;
  const wideScale = isPortrait ? Math.min(1.85, 1.08 / Math.max(aspect, 0.45)) : aspect < 1.25 ? 1.22 : 1.0;

  // Ambient ticking clock (8 beats per second = 28,800 vph Calibre 3235 sweep!)
  const tClock = opts.freezeAmbient ? 0 : opts.elapsedSeconds;
  const beatIndex = Math.floor(tClock * 8);
  const ambientSecondsAngle = (beatIndex / 8 / 60) * Math.PI * 2;

  // -------------------------------------------------------------------------
  // 1. WATCH TRANSFORM & CAMERA CHOREOGRAPHY
  // -------------------------------------------------------------------------
  let watchPos: Vec3 = [0, 0, 0];
  let watchQuat: Quat = Q_FRONT;
  let camPos: Vec3 = [0, 0, 0.11];
  let camTarget: Vec3 = [0, 0, 0];
  let camFov = isPortrait ? 38 : 30;

  if (p < 0.1) {
    // PHASE 01: Arrival in studio (0.00 -> 0.10)
    // Framed like PDF p1 & p3: entire gold crown centered in foreground, SUBMARINER above bezel!
    const scrollRise = p <= 0.06 ? easeOutCubic(rangeProgress(p, 0.0, 0.06)) : 1;
    const effectiveRise = Math.min(entrance, p < 0.06 ? scrollRise : 1);
    const orbitT = easeInOutCubic(rangeProgress(p, 0.065, 0.1));

    const startY = -0.068;
    const settledY = -0.0085;
    watchPos = lerpVec3([0, lerp(startY, settledY, effectiveRise), 0], [0, 0, 0], orbitT);
    watchQuat = slerpQuat(Q_HERO, Q_FRONT, orbitT);
    camPos = lerpVec3(
      [0.0, 0.011, 0.118 * wideScale],
      [0.0, 0.0, 0.098 * wideScale],
      orbitT
    );
    camTarget = lerpVec3([0, -0.001, 0.004], [0, 0, 0.003], orbitT);
  } else if (p < 0.18) {
    // PHASE 02: Date & sapphire optics (0.10 -> 0.18)
    const dollyIn = easeInOutCubic(rangeProgress(p, 0.1, 0.125));
    const pullBack = easeInOutCubic(rangeProgress(p, 0.168, 0.18));

    watchPos = [0, 0, 0];
    watchQuat = slerpQuat(Q_FRONT, Q_CROWN_VIEW, pullBack);

    const macroCam: Vec3 = [0.0058, 0.0002, 0.036 * (isPortrait ? 1.35 : 1.0)];
    const macroTarget: Vec3 = [0.0058, -0.0002, 0.0035];
    const startCam: Vec3 = [0, 0, 0.098 * wideScale];
    const startTarget: Vec3 = [0, 0, 0.003];
    const exitCam: Vec3 = [0.036 * wideScale, -0.002, 0.048 * wideScale];
    const exitTarget: Vec3 = [0.016, 0.0, 0.001];

    if (p < 0.168) {
      camPos = lerpVec3(startCam, macroCam, dollyIn);
      camTarget = lerpVec3(startTarget, macroTarget, dollyIn);
    } else {
      camPos = lerpVec3(macroCam, exitCam, pullBack);
      camTarget = lerpVec3(macroTarget, exitTarget, pullBack);
    }
  } else if (p < 0.3) {
    // PHASE 03: Crown & time adjustment (0.18 -> 0.30)
    const settleT = easeInOutCubic(rangeProgress(p, 0.18, 0.21));
    const exitT = easeInOutCubic(rangeProgress(p, 0.285, 0.3));

    watchPos = [0, 0, 0];
    watchQuat =
      p < 0.285
        ? Q_CROWN_VIEW
        : slerpQuat(Q_CROWN_VIEW, Q_BEZEL_VIEW, exitT);

    const startCam: Vec3 = [0.036 * wideScale, -0.002, 0.048 * wideScale];
    const crownCam: Vec3 = [0.036 * wideScale, -0.002, 0.046 * wideScale];
    const crownTarget: Vec3 = [0.0185, 0.0, 0.001];
    const bezelCam: Vec3 = [0.0, 0.017, 0.068 * wideScale];
    const bezelTarget: Vec3 = [0, 0.0135, 0.004];

    if (p < 0.285) {
      camPos = lerpVec3(startCam, crownCam, settleT);
      camTarget = lerpVec3([0.015, 0.0, 0.001], crownTarget, settleT);
    } else {
      camPos = lerpVec3(crownCam, bezelCam, exitT);
      camTarget = lerpVec3(crownTarget, bezelTarget, exitT);
    }
  } else if (p < 0.36) {
    // PHASE 04: Bezel & transition to upright engineering side rest (0.30 -> 0.36)
    const widenT = easeInOutCubic(rangeProgress(p, 0.328, 0.36));
    watchPos = lerpVec3([0, 0, 0], [0.014, 0.0, 0.015], widenT);
    watchQuat = slerpQuat(Q_BEZEL_VIEW, Q_EXPLODE_FRONT, widenT);
    camPos = lerpVec3(
      [0.0, 0.017, 0.056 * wideScale],
      [0.0, 0.004, 0.215 * wideScale],
      widenT
    );
    camTarget = lerpVec3([0, 0.0145, 0.004], [-0.006, 0.0, -0.01], widenT);
  } else if (p < 0.49) {
    // PHASE 05: Front exploded view (0.36 -> 0.49)
    const frameShift = easeInOutCubic(rangeProgress(p, 0.36, 0.43));
    const startRearOrbit = easeInOutCubic(rangeProgress(p, 0.465, 0.49));
    watchPos = lerpVec3([0.014, 0.0, 0.015], [0.022, 0.0, 0.008], frameShift);
    watchQuat = slerpQuat(Q_EXPLODE_FRONT, Q_EXPLODE_REAR, startRearOrbit * 0.45);
    camPos = lerpVec3(
      [0.0, 0.004, 0.215 * wideScale],
      [0.0, 0.008, 0.268 * wideScale],
      frameShift
    );
    camTarget = lerpVec3([-0.006, 0.0, -0.01], [-0.006, 0.0, -0.004], frameShift);
  } else if (p < 0.59) {
    // PHASE 06: Rear exploded view & reassembly (0.49 -> 0.59)
    const rearIn = easeInOutCubic(rangeProgress(p, 0.49, 0.515));
    const reassembleCam = easeInOutCubic(rangeProgress(p, 0.545, 0.585));

    if (p < 0.545) {
      watchPos = lerpVec3([0.022, 0.0, 0.008], [-0.012, 0.0, 0.006], rearIn);
      watchQuat = slerpQuat(
        slerpQuat(Q_EXPLODE_FRONT, Q_EXPLODE_REAR, 0.45),
        Q_EXPLODE_REAR,
        rearIn
      );
      camPos = lerpVec3(
        [0.0, 0.008, 0.268 * wideScale],
        [0.0, 0.006, 0.242 * wideScale],
        rearIn
      );
      camTarget = lerpVec3([-0.006, 0.0, -0.004], [0.004, 0.0, -0.004], rearIn);
    } else {
      watchPos = lerpVec3([-0.012, 0.0, 0.006], [0, 0, 0], reassembleCam);
      watchQuat = slerpQuat(Q_EXPLODE_REAR, Q_FRONT, reassembleCam);
      camPos = lerpVec3(
        [0.0, 0.006, 0.242 * wideScale],
        [0.0, 0.0, 0.145 * wideScale],
        reassembleCam
      );
      camTarget = lerpVec3([0.004, 0.0, -0.004], [0, 0, 0], reassembleCam);
    }
  } else if (p < 0.72) {
    // PHASE 07: Chromalight illumination (0.59 -> 0.72) — rock steady front-on hold
    const settleFront = easeInOutCubic(rangeProgress(p, 0.59, 0.61));
    watchPos = [0, 0, 0];
    watchQuat = Q_FRONT;
    camPos = lerpVec3([0, 0, 0.145 * wideScale], [0, 0, 0.112 * wideScale], settleFront);
    camTarget = [0, 0, 0];
  } else if (p < 0.8) {
    // PHASE 08: Dry pre-dive preparation (0.72 -> 0.80) — full bracelet dry above water!
    const pullT = easeInOutCubic(rangeProgress(p, 0.72, 0.785));
    // p=0.80 -> y=+0.032 (lowest bracelet ~ -0.0065 > -0.022 = 15.5 mm DRY air gap!)
    watchPos = lerpVec3([0, 0, 0], [0.0, 0.032, 0.0], pullT);
    watchQuat = slerpQuat(Q_FRONT, Q_PREDIVE, pullT);
    camPos = lerpVec3(
      [0, 0, 0.112 * wideScale],
      [0.0, 0.006, 0.245 * wideScale],
      pullT
    );
    camTarget = lerpVec3([0, 0, 0], [0.0, 0.004, -0.022], pullT);
  } else if (p < 0.87) {
    // PHASE 09: Water impact (0.80 -> 0.87) — watch drops cleanly through WATER_LEVEL_Y
    const dropT = easeInOutCubic(rangeProgress(p, 0.8, 0.87));
    const wy = lerp(0.032, -0.062, dropT);
    watchPos = [0, wy, 0];
    watchQuat = slerpQuat(Q_PREDIVE, Q_UNDERWATER, dropT);
    camPos = lerpVec3(
      [0.0, 0.006, 0.245 * wideScale],
      [0.0, -0.016, 0.228 * wideScale],
      dropT
    );
    camTarget = lerpVec3([0.0, 0.004, -0.022], [0.0, -0.024, -0.02], dropT);
  } else if (p < 0.95) {
    // PHASE 10: Underwater depth & performance (0.87 -> 0.95)
    const descendT = easeInOutCubic(rangeProgress(p, 0.87, 0.95));
    const sideShift = isPortrait ? 0.0 : -0.022;
    watchPos = [lerp(0.0, sideShift, descendT), lerp(-0.062, -0.095, descendT), 0];
    watchQuat = Q_UNDERWATER;
    camPos = [
      lerp(0.0, sideShift * 0.25, descendT),
      lerp(-0.016, -0.098, descendT),
      lerp(0.228 * wideScale, 0.195 * wideScale, descendT),
    ];
    camTarget = [
      lerp(0.0, 0.012 * (isPortrait ? 0 : 1), descendT),
      lerp(-0.024, -0.1, descendT),
      -0.018,
    ];
  } else {
    // PHASE 11: Final signature (0.95 -> 1.00) — upright centered, complete bracelet visible!
    const finaleT = easeInOutCubic(rangeProgress(p, 0.95, 0.992));
    const startShift = isPortrait ? 0.0 : -0.022;
    watchPos = [lerp(startShift, 0.0, finaleT), lerp(-0.095, -0.092, finaleT), 0];
    watchQuat = slerpQuat(Q_UNDERWATER, Q_FRONT, finaleT);
    camPos = [
      0,
      lerp(-0.098, -0.104, finaleT),
      lerp(0.195 * wideScale, 0.228 * wideScale, finaleT),
    ];
    camTarget = [
      lerp(0.012 * (isPortrait ? 0 : 1), 0, finaleT),
      lerp(-0.1, -0.108, finaleT),
      -0.015,
    ];
  }

  // -------------------------------------------------------------------------
  // 2. MECHANICAL STATE MACHINE (strictly derived from p)
  // -------------------------------------------------------------------------
  let mechState: MechanicalState = 'NORMAL_TIMEKEEPING';
  let crownPullOffset = 0;
  let crownRotation = 0;
  let crownSealed = true;
  let secondsHalted = false;
  let bezelAngle = 0;
  let datePosition = 28;

  // Base classic Rolex marketing hand pose: ~10:10:31 (keeps 12 coronet & 3 date clear!)
  const baseHourAngle = ((10 + 10 / 60) / 12) * Math.PI * 2;
  const baseMinuteAngle = (10 / 60) * Math.PI * 2;
  let hourAngle = baseHourAngle;
  let minuteAngle = baseMinuteAngle;
  let secondsAngle = (31 / 60) * Math.PI * 2 + ambientSecondsAngle;

  if (p >= 0.1 && p < 0.18) {
    mechState = 'DATE_SETTING';
    // Discrete physical indexing: 28 -> 29 at ~0.138, 29 -> 30 at ~0.158
    const snap1 = smoothstep(rangeProgress(p, 0.134, 0.145));
    const snap2 = smoothstep(rangeProgress(p, 0.154, 0.165));
    datePosition = 28 + snap1 + snap2;
  } else if (p >= 0.18) {
    datePosition = 28; // Reset cleanly to iconic 28 off-camera before dive/finale
  }

  if (p >= 0.18 && p < 0.3) {
    if (p < 0.21) {
      mechState = 'CROWN_UNSCREWING';
      const u = easeInOutCubic(rangeProgress(p, 0.185, 0.21));
      crownPullOffset = u * 0.0026;
      crownRotation = u * Math.PI * 4; // 2 full unscrew turns
      crownSealed = u < 0.02;
    } else if (p < 0.23) {
      mechState = 'CROWN_UNSCREWING';
      const u = easeInOutCubic(rangeProgress(p, 0.21, 0.23));
      crownPullOffset = lerp(0.0026, 0.0040, u);
      crownRotation = Math.PI * 4;
      crownSealed = false;
      secondsHalted = u > 0.5;
    } else if (p < 0.275) {
      mechState = 'TIME_SETTING';
      const u = easeInOutCubic(rangeProgress(p, 0.23, 0.275));
      crownPullOffset = 0.0040;
      crownRotation = Math.PI * 4 - u * Math.PI * 3.5;
      crownSealed = false;
      secondsHalted = true;
      // Linked gearing: minute advances +15 min (+PI/2), hour advances strictly 1:12 (+PI/24)!
      const minDelta = u * ((15 / 60) * Math.PI * 2);
      minuteAngle = baseMinuteAngle + minDelta;
      hourAngle = baseHourAngle + minDelta / 12;
      secondsAngle = (31 / 60) * Math.PI * 2; // Halted!
    } else {
      mechState = 'CROWN_RESEALING';
      const pushU = easeInOutCubic(rangeProgress(p, 0.275, 0.287));
      const screwU = easeInOutCubic(rangeProgress(p, 0.287, 0.299));
      const minDelta = (15 / 60) * Math.PI * 2;
      minuteAngle = baseMinuteAngle + minDelta;
      hourAngle = baseHourAngle + minDelta / 12;
      if (p < 0.287) {
        crownPullOffset = lerp(0.0040, 0.0026, pushU);
        crownRotation = Math.PI * 0.5;
        crownSealed = false;
        secondsHalted = true;
        secondsAngle = (31 / 60) * Math.PI * 2;
      } else {
        crownPullOffset = lerp(0.0026, 0.0, screwU);
        crownRotation = lerp(Math.PI * 0.5, -Math.PI * 3.5, screwU);
        crownSealed = screwU > 0.98;
      }
    }
  } else if (p >= 0.3) {
    // Keep slight adjusted time (10:25 -> actually gently return to 10:10 off-camera?
    // Better to preserve mechanical continuity: remain at 10:25!)
    const minDelta = (15 / 60) * Math.PI * 2;
    minuteAngle = baseMinuteAngle + minDelta;
    hourAngle = baseHourAngle + minDelta / 12;
    crownPullOffset = 0;
    crownSealed = true;
  }

  // Advance minute/hour hands very subtly with ambient clock when not stopped
  if (!secondsHalted && !opts.freezeAmbient) {
    const minAdv = (tClock / 3600) * Math.PI * 2;
    minuteAngle += minAdv;
    hourAngle += minAdv / 12;
  }

  // Phase 04 unidirectional counterclockwise discrete bezel click rotation
  if (p >= 0.3 && p < 0.36) {
    mechState = 'BEZEL_ADJUSTMENT';
    if (p < 0.335) {
      // 12 discrete 3-degree clicks (0 -> +36 deg CCW)
      const clickProgress = rangeProgress(p, 0.305, 0.33);
      const clickCount = Math.floor(clickProgress * 12);
      const frac = clickProgress * 12 - clickCount;
      const snap = smoothstep(Math.min(1, frac * 3.5));
      bezelAngle = (clickCount + snap) * 3 * DEG;
    } else {
      // Permissible unidirectional forward CCW reset around to 0 deg during pull-out
      const resetT = easeInOutCubic(rangeProgress(p, 0.335, 0.358));
      bezelAngle = lerp(36 * DEG, 360 * DEG, resetT);
      if (bezelAngle >= 359.9 * DEG) bezelAngle = 0;
    }
  }

  // Phases 05 & 06 exploded view & exact reversible reassembly
  const expCrystal =
    p < 0.49
      ? easeInOutCubic(rangeProgress(p, 0.365, 0.41))
      : 1 - easeInOutCubic(rangeProgress(p, 0.542, 0.582));
  const expBezel =
    p < 0.49
      ? easeInOutCubic(rangeProgress(p, 0.375, 0.42))
      : 1 - easeInOutCubic(rangeProgress(p, 0.542, 0.582));
  const expHands =
    p < 0.49
      ? easeInOutCubic(rangeProgress(p, 0.388, 0.432))
      : 1 - easeInOutCubic(rangeProgress(p, 0.542, 0.582));
  const expDial =
    p < 0.49
      ? easeInOutCubic(rangeProgress(p, 0.395, 0.438))
      : 1 - easeInOutCubic(rangeProgress(p, 0.542, 0.582));
  const expCalendar =
    p < 0.49
      ? easeInOutCubic(rangeProgress(p, 0.405, 0.448))
      : 1 - easeInOutCubic(rangeProgress(p, 0.542, 0.582));
  const expMovement =
    p < 0.49
      ? easeInOutCubic(rangeProgress(p, 0.412, 0.456))
      : 1 - easeInOutCubic(rangeProgress(p, 0.54, 0.58));
  const expCrownLat =
    p < 0.49
      ? easeInOutCubic(rangeProgress(p, 0.418, 0.458))
      : 1 - easeInOutCubic(rangeProgress(p, 0.542, 0.58));
  const expCaseback =
    p < 0.49
      ? easeInOutCubic(rangeProgress(p, 0.408, 0.452))
      : 1 - easeInOutCubic(rangeProgress(p, 0.542, 0.582));

  const explosionFactor = Math.max(expCrystal, expMovement, expCaseback);
  if (p >= 0.36 && p < 0.542) mechState = 'EXPLODED_INSPECTION';
  else if (p >= 0.542 && p < 0.59) mechState = 'REASSEMBLY';
  else if (p >= 0.59 && p < 0.72) mechState = 'LUME_DISPLAY';
  else if (p >= 0.72 && p < 0.8) mechState = 'PRE_DIVE';
  else if (p >= 0.8 && p < 0.87) mechState = 'WATER_ENTRY';
  else if (p >= 0.87 && p < 0.95) mechState = 'UNDERWATER';
  else if (p >= 0.95) mechState = 'FINALE';

  // Illustrative balance/gear/rotor motion (halted during time-setting & frozen baselines)
  const balanceAngle = secondsHalted ? 0 : Math.sin(tClock * Math.PI * 8) * 1.45;
  const gearAngle = secondsHalted ? 0 : tClock * 0.42;
  const rotorAngle =
    p >= 0.49 && p < 0.56
      ? Math.sin(rangeProgress(p, 0.49, 0.56) * Math.PI * 2) * 0.75 + Math.sin(tClock * 0.6) * 0.12
      : Math.sin(tClock * 0.4) * 0.08;

  // Chromalight lume intensity (ramps smoothly ONLY during Phase 07!)
  let lumeIntensity = 0;
  if (p >= 0.605 && p <= 0.725) {
    const fadeIn = smoothstep(rangeProgress(p, 0.605, 0.665));
    const fadeOut = smoothstep(rangeProgress(p, 0.704, 0.725));
    lumeIntensity = fadeIn * (1 - fadeOut);
  }

  // -------------------------------------------------------------------------
  // 3. ENVIRONMENT & LIGHTING INTERPOLATION (continuous, zero scene swaps)
  // -------------------------------------------------------------------------
  let bgTop: string = PALETTE.studioWhite;
  let bgMid: string = '#EBF2F7';
  let bgBottom: string = PALETTE.studioIce;
  let exposure = 0.96;
  let keyIntensity = 1.6;
  let fillIntensity = 0.62;
  let rimIntensity = 1.25;
  let envIntensity = 0.78;
  let studioCausticStrength = 0;
  let shadowOpacity = 0.24;
  let fogColor: string = PALETTE.studioWhite;
  let fogDensity = 0;
  let inkMode: 'dark' | 'light' = 'dark';
  let skyMix = 0;

  if (p < 0.095) {
    studioCausticStrength = lerp(0.75, 0.0, smoothstep(rangeProgress(p, 0.065, 0.095)));
    const darkT = smoothstep(rangeProgress(p, 0.075, 0.098));
    bgTop = lerpHex('#FAFCFE', '#143150', darkT);
    bgMid = lerpHex('#EEF4F9', '#0E263F', darkT);
    bgBottom = lerpHex('#C4DCEB', '#081C30', darkT);
    exposure = lerp(0.96, 0.96, darkT);
    envIntensity = lerp(0.82, 0.72, darkT);
    shadowOpacity = lerp(0.28, 0.0, darkT);
    inkMode = darkT > 0.45 ? 'light' : 'dark';
  } else if (p < 0.305) {
    // Dry blue / navy studio (#102B46 -> #081C30)
    const navyT = smoothstep(rangeProgress(p, 0.16, 0.21));
    bgTop = lerpHex('#153352', '#0B223A', navyT);
    bgMid = lerpHex('#0E2842', '#081C30', navyT);
    bgBottom = lerpHex('#081C30', '#04101C', navyT);
    keyIntensity = 1.55;
    fillIntensity = 0.45;
    rimIntensity = 1.75;
    envIntensity = 0.72;
    shadowOpacity = 0;
    inkMode = 'light';
  } else if (p < 0.36) {
    // Gradual navy -> engineering white transition (PDF p6)
    const whiteT = smoothstep(rangeProgress(p, 0.312, 0.354));
    bgTop = lerpHex('#0B223A', '#FFFFFF', whiteT);
    bgMid = lerpHex('#081C30', '#FAFBFC', whiteT);
    bgBottom = lerpHex('#04101C', '#F2F5F8', whiteT);
    keyIntensity = lerp(1.55, 1.65, whiteT);
    fillIntensity = lerp(0.45, 0.72, whiteT);
    rimIntensity = lerp(1.75, 1.15, whiteT);
    envIntensity = lerp(0.72, 0.8, whiteT);
    shadowOpacity = lerp(0, 0.2, whiteT);
    inkMode = whiteT > 0.52 ? 'dark' : 'light';
  } else if (p < 0.59) {
    // Pure white engineering studio (PDF p7 & p8 — NO dark background, NO water!)
    bgTop = '#FFFFFF';
    bgMid = '#FAFBFD';
    bgBottom = '#EEF2F6';
    exposure = 0.96;
    keyIntensity = 1.65;
    fillIntensity = 0.74;
    rimIntensity = 1.1;
    envIntensity = 0.8;
    shadowOpacity = 0.22;
    inkMode = 'dark';
  } else if (p < 0.72) {
    // Chromalight fade: #F7F8FA -> #101820 -> #02060A -> return (PDF p9)
    const dim = smoothstep(rangeProgress(p, 0.595, 0.665));
    const bright = smoothstep(rangeProgress(p, 0.703, 0.72));
    const d = dim * (1 - bright);
    bgTop = lerpHex('#F7F8FA', '#02060A', d);
    bgMid = lerpHex('#EEF2F6', '#040910', d);
    bgBottom = lerpHex('#E4EAF0', '#010306', d);
    exposure = lerp(0.96, 0.92, d);
    keyIntensity = lerp(1.6, 0.22, d);
    fillIntensity = lerp(0.68, 0.1, d);
    rimIntensity = lerp(1.15, 0.72, d);
    envIntensity = lerp(0.78, 0.22, d);
    shadowOpacity = lerp(0.18, 0.0, d);
    inkMode = d > 0.45 ? 'light' : 'dark';
  } else if (p < 0.8) {
    // Pre-dive dry air above calm water (PDF p10)
    const airT = smoothstep(rangeProgress(p, 0.72, 0.76));
    bgTop = lerpHex('#F7F8FA', '#E6F0F7', airT);
    bgMid = lerpHex('#EEF3F7', '#DAE8F2', airT);
    bgBottom = lerpHex('#E2EAF1', '#95BAD6', airT);
    exposure = 0.95;
    keyIntensity = 1.6;
    fillIntensity = 0.62;
    rimIntensity = 1.25;
    envIntensity = 0.78;
    shadowOpacity = lerp(0.18, 0.0, airT);
    skyMix = smoothstep(rangeProgress(p, 0.745, 0.78));
    inkMode = 'dark';
  } else if (p < 0.87) {
    // Water impact & entry (PDF p11)
    const subT = smoothstep(rangeProgress(p, 0.805, 0.868));
    bgTop = lerpHex('#DAE8F2', '#094B80', subT);
    bgMid = lerpHex('#77A9CC', '#05355E', subT);
    bgBottom = lerpHex('#083B60', '#031B2C', subT);
    exposure = lerp(0.95, 0.95, subT);
    keyIntensity = lerp(1.6, 1.45, subT);
    fillIntensity = lerp(0.6, 0.48, subT);
    rimIntensity = lerp(1.25, 1.65, subT);
    envIntensity = lerp(0.78, 0.74, subT);
    skyMix = 1;
    fogColor = PALETTE.oceanDepths;
    fogDensity = lerp(0.0, 0.65, subT);
    inkMode = subT > 0.3 ? 'light' : 'dark';
  } else {
    // Deep ocean & calm final signature (PDF p12 & p13)
    const deepT = smoothstep(rangeProgress(p, 0.87, 0.97));
    bgTop = lerpHex('#074B80', '#053156', deepT);
    bgMid = lerpHex('#05325A', '#031E34', deepT);
    bgBottom = lerpHex('#031B2C', '#010F1B', deepT);
    exposure = 0.96;
    keyIntensity = 1.45;
    fillIntensity = 0.48;
    rimIntensity = 1.75;
    envIntensity = 0.74;
    skyMix = 1;
    fogColor = '#031B2C';
    fogDensity = lerp(0.65, 0.32, deepT);
    inkMode = 'light';
  }

  // -------------------------------------------------------------------------
  // 4. WATER STATE (strictly absent before Phase 08; strictly dry air before p=0.80!)
  // -------------------------------------------------------------------------
  const waterVisible = p >= 0.745 && p < 0.985;
  const planeOpacity = waterVisible
    ? smoothstep(rangeProgress(p, 0.75, 0.785)) *
      (1 - smoothstep(rangeProgress(p, 0.895, 0.955)))
    : 0;
  const underwaterMaskActive = p >= 0.80;
  const impactAge = p >= 0.818 ? clamp01((p - 0.818) / 0.068) : 0;
  const rippleStrength =
    p >= 0.816 && p < 0.93
      ? Math.sin(clamp01((p - 0.816) / 0.025) * Math.PI * 0.5) *
        (1 - smoothstep(rangeProgress(p, 0.865, 0.93)))
      : 0;
  const splashStrength =
    p >= 0.818 && p < 0.868
      ? Math.sin(rangeProgress(p, 0.818, 0.868) * Math.PI)
      : 0;

  // Bubbles: ZERO in Phases 01-08, ZERO at settled finale p >= 0.975!
  let bubbleDensity = 0;
  if (p >= 0.818 && p < 0.972) {
    const bIn = smoothstep(rangeProgress(p, 0.818, 0.838));
    const bOut = smoothstep(rangeProgress(p, 0.885, 0.968));
    bubbleDensity = bIn * (1 - bOut);
  }

  const causticsStrength =
    p >= 0.82 ? lerp(0.35, 0.85, smoothstep(rangeProgress(p, 0.82, 0.9))) * (p > 0.95 ? 0.65 : 1.0) : 0;
  const godRaysStrength =
    p >= 0.84 ? smoothstep(rangeProgress(p, 0.84, 0.89)) * (p > 0.96 ? lerp(1, 0.62, rangeProgress(p, 0.96, 1)) : 1) : 0;
  const cameraUnderwater = smoothstep(rangeProgress(p, 0.845, 0.875));

  // -------------------------------------------------------------------------
  // 5. TYPOGRAPHY & OVERLAYS
  // -------------------------------------------------------------------------
  const heroFadeOut = smoothstep(rangeProgress(p, 0.068, 0.095));
  const heroTitleOpacity = entrance * (1 - heroFadeOut);
  const heroTitleOffsetY = (1 - entrance) * 18 - heroFadeOut * 28;

  const finaleIn = smoothstep(rangeProgress(p, 0.965, 0.992));
  const finaleTitleOpacity = finaleIn;
  const finaleTitleOffsetY = (1 - finaleIn) * 20;

  const depthIn = smoothstep(rangeProgress(p, 0.885, 0.905));
  const depthOut = smoothstep(rangeProgress(p, 0.942, 0.958));
  const depthSpecOpacity = depthIn * (1 - depthOut);
  const depthSpecOffsetY = (1 - depthIn) * 16 - depthOut * 16;

  let activeCaptionPhase: PhaseId | null = null;
  let captionOpacity = 0;
  if (phase.captionTitle) {
    activeCaptionPhase = phase.id;
    const cIn = smoothstep(rangeProgress(p, phase.start + 0.008, phase.start + 0.022));
    const cOut = smoothstep(rangeProgress(p, phase.end - 0.015, phase.end - 0.002));
    captionOpacity = cIn * (1 - cOut);
    // Keep Lume caption subtle near end of dark hold
    if (phase.id === 'phase-07') {
      captionOpacity *= 0.9;
    }
  }

  let annotationsView: 'front' | 'rear' | 'none' = 'none';
  let annotationsOpacity = 0;
  if (p >= 0.405 && p < 0.49) {
    annotationsView = 'front';
    const aIn = smoothstep(rangeProgress(p, 0.405, 0.425));
    const aOut = smoothstep(rangeProgress(p, 0.472, 0.489));
    annotationsOpacity = aIn * (1 - aOut);
  } else if (p >= 0.5 && p < 0.558) {
    annotationsView = 'rear';
    const aIn = smoothstep(rangeProgress(p, 0.5, 0.515));
    const aOut = smoothstep(rangeProgress(p, 0.542, 0.557));
    annotationsOpacity = aIn * (1 - aOut);
  }

  // Keep helper unused references clean
  void _vA;
  void _vB;

  return {
    p,
    phase,
    entranceProgress: entrance,
    watchPosition: watchPos,
    watchQuaternion: watchQuat,
    cameraPosition: camPos,
    cameraTarget: camTarget,
    cameraFov: camFov,
    environment: {
      bgTop,
      bgMid,
      bgBottom,
      exposure,
      keyIntensity,
      fillIntensity,
      rimIntensity,
      envIntensity,
      studioCausticStrength,
      shadowOpacity,
      fogColor,
      fogDensity,
      inkMode,
      skyMix,
    },
    water: {
      visible: waterVisible,
      levelY: WATER_LEVEL_Y,
      planeOpacity,
      impactAge,
      rippleStrength,
      splashStrength,
      bubbleDensity,
      causticsStrength,
      godRaysStrength,
      underwaterMaskActive,
      cameraUnderwater,
    },
    mechanical: {
      state: mechState,
      crownPullOffset,
      crownRotation,
      crownSealed,
      bezelAngle,
      datePosition,
      hourAngle,
      minuteAngle,
      secondsAngle,
      secondsHalted,
      balanceAngle,
      gearAngle,
      rotorAngle,
      lumeIntensity,
      explosionFactor,
      explosionGroups: {
        crystal: expCrystal,
        bezel: expBezel,
        hands: expHands,
        dial: expDial,
        calendar: expCalendar,
        movement: expMovement,
        crownLateral: expCrownLat,
        caseback: expCaseback,
      },
    },
    typography: {
      heroTitleOpacity,
      heroTitleOffsetY,
      finaleTitleOpacity,
      finaleTitleOffsetY,
      depthSpecOpacity,
      depthSpecOffsetY,
      activeCaptionPhase,
      captionOpacity,
      annotationsOpacity,
      annotationsView,
    },
  };
}
