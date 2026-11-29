import { DEG } from "../three/spec";
import { track, normalize, smoothstep, clamp01 } from "./math";

/**
 * MECHANICAL STATE
 * ----------------
 * All demonstration states are derived from the master timeline (p) so reverse
 * scrolling and random seeks are exact. Only the continuous timekeeping hands
 * consume the free-running movement clock, which pauses while the crown is in
 * the time-setting position (hacking seconds) — matching real calibre 3235
 * behaviour and the mechanical rules on PDF page 16.
 */

export interface MechanicalSample {
  /** Radians, rotation about local +Z. Negative = clockwise as seen from the dial. */
  secondsAngle: number;
  minuteAngle: number;
  hourAngle: number;
  /** Date disc rotation (radians) and the integer date currently framed. */
  dateAngle: number;
  dateIndex: number; // 0 -> 28, 1 -> 29, 2 -> 30
  dateValue: number;
  /** Crown: 0 = fully sealed, 0.5 = unscrewed, 1 = pulled to setting position. */
  crownPull: number;
  crownSpin: number;
  /** Bezel rotation in radians (positive = counterclockwise from the dial side). */
  bezelAngle: number;
  /** 0..1 fraction of the movement that is visibly operating. */
  run: number;
  balanceAngle: number;
  rotorAngle: number;
  gearAngle: number;
  /** 1 while the seconds hand is advancing, 0 while hacked. */
  secondsRunning: number;
  /** Minutes added by the time-setting demonstration. */
  setOffsetMinutes: number;
  /** Movement clock value used for this sample. */
  clock: number;
  /** True while the crown is being manipulated (UI hint / validation). */
  crownOperation: boolean;
}

export const BASE_SECONDS = 10 * 3600 + 9 * 60 + 32; // 10:09:32, a classic display time

const DATE_STEP = (Math.PI * 2) / 31;

// Stepped date demonstration: 28 -> 29 -> 30 in two quick mechanical indexes.
const dateIndexTrack = track([
  [0.0, 0],
  [0.1375, 0],
  [0.1435, 1],
  [0.1575, 1],
  [0.1635, 2],
  [1.0, 2],
]);

// Crown: unscrew (rotate) -> pull -> hold -> push -> screw down.
const crownPullTrack = track([
  [0.0, 0],
  [0.203, 0],
  [0.213, 0.34],
  [0.225, 0.37],
  [0.231, 1],
  [0.272, 1],
  [0.283, 0],
  [1.0, 0],
]);

const crownSpinTrack = track([
  [0.0, 0],
  [0.203, 0],
  [0.213, 11.4],
  [0.225, 12.8],
  [0.231, 12.8],
  [0.275, 12.8],
  [0.283, 0],
  [1.0, 0],
]);

// Minutes added to the display during the demonstration.
const setOffsetTrack = track([
  [0.0, 0],
  [0.231, 0],
  [0.262, 48],
  [0.271, 48],
  [1.0, 48],
]);

// Movement operation factor: balance + train stop while hacked and while exploded.
const runTrack = track([
  [0.0, 1],
  [0.226, 1],
  [0.231, 0],
  [0.283, 0],
  [0.292, 1],
  [0.392, 1],
  [0.412, 0.0],
  [0.552, 0.0],
  [0.573, 0.85],
  [0.585, 1],
  [1.0, 1],
]);

// Unidirectional bezel: three half-minute clicks (6° each) counterclockwise,
// then it is reset to the pip-at-12 alignment while the bezel re-seats during
// reassembly (off the eye line at 55–58%).
const BEZEL_CLICKS: readonly { start: number; end: number; target: number }[] = [
  { start: 0.311, end: 0.316, target: 1 },
  { start: 0.3205, end: 0.3255, target: 2 },
  { start: 0.3305, end: 0.3355, target: 3 },
];
const BEZEL_RESET_START = 0.553;
const BEZEL_RESET_END = 0.578;

export const createMechanicalSample = (): MechanicalSample => ({
  secondsAngle: 0,
  minuteAngle: 0,
  hourAngle: 0,
  dateAngle: 0,
  dateIndex: 0,
  dateValue: 28,
  crownPull: 0,
  crownSpin: 0,
  bezelAngle: 0,
  run: 1,
  balanceAngle: 0,
  rotorAngle: 0,
  gearAngle: 0,
  secondsRunning: 1,
  setOffsetMinutes: 0,
  clock: 0,
  crownOperation: false,
});

const bezelAngleAt = (p: number): number => {
  let angle = 0;
  for (const step of BEZEL_CLICKS) {
    const t = smoothstep(normalize(p, step.start, step.end));
    angle = Math.max(angle, t * 6 * DEG * step.target);
  }
  if (p >= BEZEL_RESET_START) {
    const reset = smoothstep(normalize(p, BEZEL_RESET_START, BEZEL_RESET_END));
    angle *= 1 - reset;
  }
  return angle;
};

const secondsRunningAt = (p: number): number => (p >= 0.227 && p <= 0.284 ? 0 : 1);

/**
 * Sample the complete mechanical state for a timeline position.
 * `clock` is the free-running movement clock in seconds (paused externally while
 * the crown is pulled). The function is pure: same (p, clock) => same output.
 */
export const sampleMechanics = (p: number, clock: number, out: MechanicalSample): MechanicalSample => {
  const offsetMinutes = setOffsetTrack.sample(p);
  const secondsRunning = secondsRunningAt(p);
  const display = BASE_SECONDS + clock + offsetMinutes * 60;

  const secondsContinuous = ((display % 60) + 60) % 60;
  // 28,800 vph = 8 beats per second, each beat = 1/8 of a second (0.75°).
  const steppedSeconds = secondsRunning > 0.5 ? Math.floor(secondsContinuous * 8) / 8 : secondsContinuous;
  const minutesContinuous = ((display / 60) % 60 + 60) % 60;
  const hoursContinuous = ((display / 3600) % 12 + 12) % 12;
  out.secondsAngle = -steppedSeconds * 6 * DEG;
  out.minuteAngle = -minutesContinuous * 6 * DEG;
  out.hourAngle = -hoursContinuous * 30 * DEG;
  out.setOffsetMinutes = offsetMinutes;

  const dateIndex = Math.max(0, Math.min(2, dateIndexTrack.sample(p)));
  out.dateIndex = dateIndex;
  out.dateValue = 28 + Math.round(dateIndex);
  // A real date disc advances one position per day; the demo indexes it quickly.
  out.dateAngle = -(dateIndex + 27) * DATE_STEP;

  // Clamp demonstration channels: the track interpolant can undershoot on the
  // long flat sections, and a crown that is not fully seated before the dive is
  // a mechanical-continuity failure.
  const sealed = p >= 0.292 || p <= 0.2;
  out.crownPull = sealed ? 0 : Math.max(0, Math.min(1, crownPullTrack.sample(p)));
  out.crownSpin = sealed ? 0 : crownSpinTrack.sample(p) + offsetMinutes * 0.012;
  out.bezelAngle = Math.max(0, Math.min(18 * DEG, bezelAngleAt(p)));

  const run = Math.max(0, Math.min(1, runTrack.sample(p)));
  out.run = run;
  out.secondsRunning = secondsRunning;
  out.clock = clock;

  const balanceHz = 3.2;
  out.balanceAngle = Math.sin(clock * Math.PI * 2 * balanceHz) * 2.9 * run;
  out.rotorAngle = Math.sin(clock * 0.32 + 0.6) * 1.25 * Math.max(run, 0);
  out.gearAngle = clock * 0.75 * run;
  out.crownOperation = p > 0.2 && p < 0.295;
  return out;
};

/** Human-readable mechanical state used by the debug API and QA manifests. */
export const mechanicalStateName = (p: number): string => {
  if (p >= 0.8 && p < 0.87) return "WATER_ENTRY";
  if (p >= 0.87 && p < 0.95) return "UNDERWATER";
  if (p >= 0.95) return "FINALE";
  if (p >= 0.72) return p >= 0.8 ? "WATER_ENTRY" : "PRE_DIVE";
  if (p >= 0.59) return "LUME_DISPLAY";
  if (p >= 0.55 && p < 0.59) return "REASSEMBLY";
  if (p >= 0.36) return "EXPLODED_INSPECTION";
  if (p >= 0.3) return "BEZEL_ADJUSTMENT";
  if (p >= 0.227 && p <= 0.284) return "TIME_SETTING";
  if (p >= 0.2 && p < 0.227) return "CROWN_UNSCREWING";
  if (p >= 0.284 && p < 0.3) return "CROWN_RESEALING";
  if (p >= 0.1 && p < 0.18) return "DATE_SETTING";
  return "NORMAL_TIMEKEEPING";
};

export { clamp01, normalize };
