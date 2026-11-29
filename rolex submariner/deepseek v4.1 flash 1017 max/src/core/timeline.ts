import { Color, Vector3 } from "three";
import { sampleKeyed, track } from "./math";

/**
 * THE MASTER TIMELINE
 * -------------------
 * One normalized progress value p âˆˆ [0, 1] drives everything in the experience.
 * Every value below is authored against the production brief (PDF pages 3–13)
 * and the checkpoints listed there. All sampling is pure and deterministic, so
 * arbitrary seeking — forward, backward, random, reload-mid-page — resolves to
 * exactly the same camera, geometry, lighting and mechanical state.
 */

export type PhaseId =
  | "arrival"
  | "date"
  | "crown"
  | "bezel"
  | "front-explosion"
  | "rear-reassembly"
  | "chromalight"
  | "pre-dive"
  | "impact"
  | "depth"
  | "finale";

export interface Phase {
  id: PhaseId;
  index: number;
  title: string;
  start: number;
  end: number;
  pdfPage: number;
}

export const PHASES: readonly Phase[] = [
  { id: "arrival", index: 1, title: "Arrival in the studio", start: 0.0, end: 0.1, pdfPage: 3 },
  { id: "date", index: 2, title: "Date / sapphire optics", start: 0.1, end: 0.18, pdfPage: 4 },
  { id: "crown", index: 3, title: "Crown / time adjustment", start: 0.18, end: 0.3, pdfPage: 5 },
  { id: "bezel", index: 4, title: "Bezel / transition to engineering", start: 0.3, end: 0.36, pdfPage: 6 },
  { id: "front-explosion", index: 5, title: "The anatomy / front explosion", start: 0.36, end: 0.49, pdfPage: 7 },
  { id: "rear-reassembly", index: 6, title: "Rear architecture / reassembly", start: 0.49, end: 0.59, pdfPage: 8 },
  { id: "chromalight", index: 7, title: "Chromalight / light to darkness", start: 0.59, end: 0.72, pdfPage: 9 },
  { id: "pre-dive", index: 8, title: "Before the dive / dry air", start: 0.72, end: 0.8, pdfPage: 10 },
  { id: "impact", index: 9, title: "The moment of impact", start: 0.8, end: 0.87, pdfPage: 11 },
  { id: "depth", index: 10, title: "Depth / performance", start: 0.87, end: 0.95, pdfPage: 12 },
  { id: "finale", index: 11, title: "The final signature", start: 0.95, end: 1.0, pdfPage: 13 },
] as const;

export const phaseAt = (p: number): Phase => {
  for (let i = PHASES.length - 1; i >= 0; i--) if (p >= PHASES[i]!.start) return PHASES[i]!;
  return PHASES[0]!;
};

export const PHASE_BY_ID = Object.fromEntries(PHASES.map((ph) => [ph.id, ph])) as Record<PhaseId, Phase>;

/** Canonical checkpoints from the brief, plus the QA capture points. */
export interface Checkpoint {
  id: string;
  p: number;
  phase: PhaseId;
  label: string;
  pdfPage: number;
}

export const CHECKPOINTS: readonly Checkpoint[] = [
  { id: "p000-enter", p: 0.0, phase: "arrival", label: "Opening frame — watch below viewport", pdfPage: 3 },
  { id: "p030-rise", p: 0.03, phase: "arrival", label: "Rise — halfway", pdfPage: 3 },
  { id: "p060-hero", p: 0.06, phase: "arrival", label: "Settled hero composition", pdfPage: 3 },
  { id: "p100-dial", p: 0.1, phase: "date", label: "Full dial front-on / orbit begins", pdfPage: 4 },
  { id: "p120-date-focus", p: 0.12, phase: "date", label: "Date window primary focus", pdfPage: 4 },
  { id: "p140-date-29", p: 0.14, phase: "date", label: "Date 28 â†’ 29", pdfPage: 4 },
  { id: "p160-date-30", p: 0.16, phase: "date", label: "Date 29 â†’ 30", pdfPage: 4 },
  { id: "p180-crown-approach", p: 0.18, phase: "crown", label: "Pull back toward crown", pdfPage: 4 },
  { id: "p210-crown-unscrewed", p: 0.21, phase: "crown", label: "Crown unscrewed", pdfPage: 5 },
  { id: "p230-crown-pulled", p: 0.23, phase: "crown", label: "Crown pulled to setting position", pdfPage: 5 },
  { id: "p260-time-setting", p: 0.26, phase: "crown", label: "Crown rotation / linked hands / seconds stopped", pdfPage: 5 },
  { id: "p280-reseal", p: 0.28, phase: "crown", label: "Crown pushed and screwed down", pdfPage: 5 },
  { id: "p300-normal", p: 0.3, phase: "bezel", label: "Normal timekeeping resumes", pdfPage: 5 },
  { id: "p320-bezel-macro", p: 0.32, phase: "bezel", label: "Bezel macro / incremental rotation", pdfPage: 6 },
  { id: "p340-widen", p: 0.34, phase: "bezel", label: "Orbit and widen / environment to white", pdfPage: 6 },
  { id: "p360-side-rest", p: 0.36, phase: "front-explosion", label: "Vertical side rest, complete bracelet", pdfPage: 6 },
  { id: "p390-release", p: 0.39, phase: "front-explosion", label: "Crystal and bezel release", pdfPage: 7 },
  { id: "p420-layers", p: 0.42, phase: "front-explosion", label: "Hands, dial and calendar separation", pdfPage: 7 },
  { id: "p460-explosion", p: 0.46, phase: "front-explosion", label: "Full front explosion", pdfPage: 7 },
  { id: "p490-orbit", p: 0.49, phase: "rear-reassembly", label: "Orbit toward rear", pdfPage: 7 },
  { id: "p520-rear", p: 0.52, phase: "rear-reassembly", label: "Rear mechanical detail — rotor and gears", pdfPage: 8 },
  { id: "p550-reassembly", p: 0.55, phase: "rear-reassembly", label: "Reassembly begins", pdfPage: 8 },
  { id: "p580-seated", p: 0.58, phase: "rear-reassembly", label: "All components seated", pdfPage: 8 },
  { id: "p590-side-rest", p: 0.59, phase: "chromalight", label: "Vertical side rest", pdfPage: 8 },
  { id: "p630-dim", p: 0.63, phase: "chromalight", label: "Intermediate lighting reduction", pdfPage: 9 },
  { id: "p670-lume", p: 0.67, phase: "chromalight", label: "Near-black environment with visible lume", pdfPage: 9 },
  { id: "p700-hold", p: 0.7, phase: "chromalight", label: "Illuminated hold, seconds moving", pdfPage: 9 },
  { id: "p720-rise", p: 0.72, phase: "pre-dive", label: "Lighting begins returning", pdfPage: 9 },
  { id: "p750-wide", p: 0.75, phase: "pre-dive", label: "Wide three-quarter side view", pdfPage: 10 },
  { id: "p770-water", p: 0.77, phase: "pre-dive", label: "Water surface revealed below", pdfPage: 10 },
  { id: "p800-dry", p: 0.8, phase: "pre-dive", label: "Dry watch suspended above water", pdfPage: 10 },
  { id: "p820-contact", p: 0.82, phase: "impact", label: "First contact", pdfPage: 11 },
  { id: "p840-partial", p: 0.84, phase: "impact", label: "Partial immersion", pdfPage: 11 },
  { id: "p870-immersed", p: 0.87, phase: "impact", label: "Complete immersion", pdfPage: 11 },
  { id: "p900-depth", p: 0.9, phase: "depth", label: "Depth rating typography appears", pdfPage: 12 },
  { id: "p930-calm", p: 0.93, phase: "depth", label: "Caustics, bubbles dissipate", pdfPage: 12 },
  { id: "p950-rotate", p: 0.95, phase: "depth", label: "Begin frontal rotation", pdfPage: 12 },
  { id: "p970-half", p: 0.97, phase: "finale", label: "Halfway to front", pdfPage: 13 },
  { id: "p990-upright", p: 0.99, phase: "finale", label: "Upright pose, title appears", pdfPage: 13 },
  { id: "p100-final", p: 1.0, phase: "finale", label: "Final composition, ambient animation continues", pdfPage: 13 },
] as const;

/* ------------------------------------------------------------------------- */
/* Camera rig                                                                 */
/* ------------------------------------------------------------------------- */

interface CameraKey {
  p: number;
  pos: readonly [number, number, number];
  target: readonly [number, number, number];
  fov: number;
}

/**
 * Camera choreography, authored in metres. The watch lives at the origin of its
 * own root and is re-posed by `WATCH_KEYS`; both are world-space tracks so the
 * framing stays fully deterministic at any scroll position.
 */
const CAMERA_KEYS: readonly CameraKey[] = [
  // 01 — arrival: close three-quarter hero, crown centred low, bracelet runs out of frame
  { p: 0.0, pos: [0.012, 0.048, 0.086], target: [0.0, 0.004, 0.0], fov: 31 },
  { p: 0.03, pos: [0.012, 0.047, 0.086], target: [0.0, 0.004, 0.0], fov: 31 },
  { p: 0.06, pos: [0.011, 0.046, 0.086], target: [0.0, 0.004, 0.0], fov: 31 },
  { p: 0.085, pos: [0.008, 0.045, 0.09], target: [0.0, 0.001, 0.0], fov: 31 },
  { p: 0.1, pos: [0.004, 0.012, 0.1], target: [0.0, 0.0, 0.0], fov: 31 },
  // 02 — date optics: front-on dial, then a slow dolly to three o'clock
  { p: 0.12, pos: [0.004, 0.006, 0.098], target: [0.001, 0.0, 0.0], fov: 31 },
  { p: 0.135, pos: [0.015, 0.003, 0.072], target: [0.0105, 0.0, 0.001], fov: 29 },
  { p: 0.145, pos: [0.019, 0.0022, 0.06], target: [0.0112, 0.0, 0.0014], fov: 27 },
  { p: 0.165, pos: [0.0185, 0.0018, 0.058], target: [0.0112, 0.0, 0.0014], fov: 27 },
  { p: 0.18, pos: [0.03, 0.008, 0.085], target: [0.006, 0.0, 0.001], fov: 30 },
  // 03 — crown: orbit to the crown side, hands still visible, then macro
  { p: 0.21, pos: [0.058, 0.014, 0.055], target: [0.019, 0.0, 0.0], fov: 29 },
  { p: 0.23, pos: [0.066, 0.012, 0.046], target: [0.023, 0.0, 0.0], fov: 28 },
  { p: 0.26, pos: [0.052, 0.017, 0.064], target: [0.007, 0.0, 0.001], fov: 30 },
  { p: 0.28, pos: [0.051, 0.014, 0.06], target: [0.015, 0.0, 0.0], fov: 29 },
  { p: 0.3, pos: [0.038, 0.012, 0.076], target: [0.008, 0.0, 0.0], fov: 30 },
  // 04 — bezel: rise above the insert, then widen to the vertical side rest
  { p: 0.32, pos: [0.028, 0.062, 0.082], target: [0.0, 0.004, 0.002], fov: 29 },
  { p: 0.34, pos: [0.052, 0.04, 0.096], target: [0.0, 0.0, 0.0], fov: 31 },
  { p: 0.36, pos: [0.1, 0.032, 0.114], target: [0.004, -0.002, 0.0], fov: 32 },
  // 05 — front explosion: three-quarter side view so the axial layers read
  { p: 0.39, pos: [0.135, 0.038, 0.092], target: [0.0, -0.004, 0.004], fov: 32 },
  { p: 0.42, pos: [0.168, 0.042, 0.062], target: [0.0, -0.004, 0.01], fov: 33 },
  { p: 0.46, pos: [0.185, 0.045, 0.035], target: [0.0, -0.002, 0.018], fov: 34 },
  { p: 0.49, pos: [0.15, 0.044, 0.0], target: [0.0, 0.0, 0.008], fov: 34 },
  // 06 — rear: orbit around to the caseback side, then reassemble
  { p: 0.52, pos: [0.02, 0.036, -0.108], target: [0.0, -0.004, -0.026], fov: 33 },
  { p: 0.55, pos: [0.016, 0.038, -0.106], target: [0.0, -0.004, -0.014], fov: 32 },
  { p: 0.58, pos: [0.028, 0.036, -0.11], target: [0.0, -0.002, -0.006], fov: 32 },
  { p: 0.59, pos: [0.1, 0.03, 0.055], target: [0.0, -0.002, 0.0], fov: 33 },
  // 07 — chromalight: settle face-on, hold while the studio fades
  { p: 0.63, pos: [0.012, 0.008, 0.11], target: [0.0, 0.0, 0.0], fov: 31 },
  { p: 0.67, pos: [0.003, 0.004, 0.098], target: [0.0, 0.0, 0.0], fov: 31 },
  { p: 0.7, pos: [0.001, 0.003, 0.096], target: [0.0, 0.0, 0.0], fov: 31 },
  { p: 0.72, pos: [0.0, 0.004, 0.1], target: [0.0, 0.0, 0.0], fov: 31 },
  // 08 — dry pre-dive: pull back, raise the watch above the water plane
  { p: 0.75, pos: [0.085, 0.028, 0.15], target: [0.0, 0.035, 0.0], fov: 34 },
  { p: 0.77, pos: [0.093, 0.022, 0.142], target: [0.0, 0.048, 0.0], fov: 34 },
  { p: 0.8, pos: [0.102, 0.02, 0.148], target: [0.0, 0.05, 0.0], fov: 34 },
  // 09 — impact: side-on, waterline in view, full watch retained
  { p: 0.82, pos: [0.1, 0.016, 0.145], target: [0.0, 0.012, 0.0], fov: 34 },
  { p: 0.84, pos: [0.096, 0.012, 0.143], target: [0.0, -0.014, 0.0], fov: 34 },
  { p: 0.87, pos: [0.092, 0.009, 0.138], target: [0.0, -0.05, 0.0], fov: 34 },
  // 10 — depth: follow the watch below the surface, three-quarter
  { p: 0.9, pos: [0.062, -0.03, 0.126], target: [0.0, -0.086, 0.0], fov: 34 },
  { p: 0.93, pos: [0.054, -0.036, 0.13], target: [0.0, -0.096, 0.0], fov: 34 },
  { p: 0.95, pos: [0.05, -0.038, 0.128], target: [0.0, -0.1, 0.0], fov: 34 },
  // 11 — finale: upright, centred, entire bracelet visible
  { p: 0.97, pos: [0.03, -0.042, 0.148], target: [0.0, -0.098, 0.0], fov: 33 },
  { p: 0.99, pos: [0.004, -0.044, 0.14], target: [0.0, -0.094, 0.0], fov: 33 },
  { p: 1.0, pos: [0.0, -0.044, 0.14], target: [0.0, -0.094, 0.0], fov: 33 },
];

const camX = track(CAMERA_KEYS.map((k) => [k.p, k.pos[0]] as const));
const camY = track(CAMERA_KEYS.map((k) => [k.p, k.pos[1]] as const));
const camZ = track(CAMERA_KEYS.map((k) => [k.p, k.pos[2]] as const));
const tgtX = track(CAMERA_KEYS.map((k) => [k.p, k.target[0]] as const));
const tgtY = track(CAMERA_KEYS.map((k) => [k.p, k.target[1]] as const));
const tgtZ = track(CAMERA_KEYS.map((k) => [k.p, k.target[2]] as const));
const camFov = track(CAMERA_KEYS.map((k) => [k.p, k.fov] as const));

export interface CameraSample {
  position: Vector3;
  target: Vector3;
  fov: number;
}

export const createCameraSample = (): CameraSample => ({
  position: new Vector3(),
  target: new Vector3(),
  fov: 30,
});

export const sampleCamera = (p: number, out: CameraSample): CameraSample => {
  out.position.set(camX.sample(p), camY.sample(p), camZ.sample(p));
  out.target.set(tgtX.sample(p), tgtY.sample(p), tgtZ.sample(p));
  out.fov = camFov.sample(p);
  return out;
};

/* ------------------------------------------------------------------------- */
/* Watch root pose                                                            */
/* ------------------------------------------------------------------------- */

/**
 * The watch root is posed with three intuitive channels:
 *  - spin (rz, degrees): rotates the crown around the dial axis (crown down/up)
 *  - tilt (rx, degrees): lays the dial back toward the viewer
 *  - yaw  (ry, degrees): turns the dial left/right
 * Composition order is Ry · Rx · Rz, so crown spin happens in the dial plane.
 */
interface WatchKey {
  p: number;
  pos: readonly [number, number, number];
  rx: number;
  ry: number;
  rz: number;
}

const WATCH_KEYS: readonly WatchKey[] = [
  // 01 — arrival: crown down-centred, dial laid back beneath the lens
  { p: 0.0, pos: [0.0, 0.0, 0.0], rx: -46, ry: 2, rz: -92 },
  { p: 0.03, pos: [0.0, 0.0, 0.0], rx: -46, ry: 2, rz: -92 },
  { p: 0.06, pos: [0.0, 0.0, 0.0], rx: -45, ry: 2, rz: -92 },
  { p: 0.095, pos: [0.0, 0.0, 0.0], rx: -8, ry: 0, rz: -14 },
  // 02 — date optics: square to the lens
  { p: 0.115, pos: [0.0, 0.0, 0.0], rx: 0, ry: 0, rz: 0 },
  { p: 0.18, pos: [0.0, 0.0, 0.0], rx: -3, ry: 6, rz: 0 },
  // 03 — crown: present the crown flank but keep the dial readable
  { p: 0.21, pos: [0.0, 0.0, 0.0], rx: -4, ry: 26, rz: 0 },
  { p: 0.23, pos: [0.0, 0.0, 0.0], rx: -4, ry: 32, rz: 0 },
  { p: 0.26, pos: [0.0, 0.0, 0.0], rx: -3, ry: 18, rz: 0 },
  { p: 0.28, pos: [0.0, 0.0, 0.0], rx: -3, ry: 24, rz: 0 },
  { p: 0.3, pos: [0.0, 0.0, 0.0], rx: 0, ry: 8, rz: 0 },
  // 04 — bezel: present the insert to the macro lens, then a three-quarter side rest
  { p: 0.32, pos: [0.0, 0.0, 0.0], rx: -10, ry: 2, rz: 0 },
  { p: 0.34, pos: [0.0, 0.0, 0.0], rx: -3, ry: -4, rz: 0 },
  { p: 0.36, pos: [0.004, 0.0, 0.0], rx: 0, ry: -12, rz: 0 },
  // 05 — front explosion: rotate slowly toward the camera as the layers release
  { p: 0.39, pos: [0.003, 0.0, 0.0], rx: 0, ry: 0, rz: 0 },
  { p: 0.42, pos: [0.001, 0.0, 0.0], rx: 0, ry: 15, rz: 0 },
  { p: 0.46, pos: [0.0, 0.0, 0.0], rx: 0, ry: 20, rz: 0 },
  { p: 0.49, pos: [0.0, 0.0, 0.0], rx: 0, ry: 20, rz: 0 },
  // 06 — rear explosion / reassembly
  { p: 0.52, pos: [0.0, 0.0, 0.0], rx: 0, ry: 0, rz: 0 },
  { p: 0.55, pos: [0.0, 0.0, 0.0], rx: 0, ry: 0, rz: 0 },
  { p: 0.58, pos: [0.0, 0.0, 0.0], rx: 0, ry: 0, rz: 0 },
  { p: 0.59, pos: [0.0, 0.0, 0.0], rx: 0, ry: -15, rz: 0 },
  // 07 — chromalight: face-on hold
  { p: 0.63, pos: [0.0, 0.0, 0.0], rx: -2, ry: -6, rz: 0 },
  { p: 0.67, pos: [0.0, 0.0, 0.0], rx: 0, ry: 0, rz: 0 },
  { p: 0.7, pos: [0.0, 0.0, 0.0], rx: 0, ry: 0, rz: 0 },
  { p: 0.72, pos: [0.0, 0.0, 0.0], rx: 0, ry: 0, rz: 0 },
  // 08 — dry pre-dive: raised, three-quarter side, complete bracelet in air
  { p: 0.75, pos: [0.0, 0.032, 0.0], rx: -10, ry: 38, rz: 0 },
  { p: 0.77, pos: [0.0, 0.048, 0.0], rx: -12, ry: 44, rz: 0 },
  { p: 0.8, pos: [0.0, 0.05, 0.0], rx: -12, ry: 44, rz: 0 },
  // 09 — impact: perpendicular descent through the surface
  { p: 0.82, pos: [0.0, 0.016, 0.0], rx: -8, ry: 36, rz: 0 },
  { p: 0.84, pos: [0.0, -0.014, 0.0], rx: -6, ry: 22, rz: 0 },
  { p: 0.87, pos: [0.0, -0.058, 0.0], rx: -4, ry: 18, rz: 0 },
  // 10 — depth: three-quarter underwater
  { p: 0.9, pos: [0.0, -0.086, 0.0], rx: -4, ry: 22, rz: 0 },
  { p: 0.93, pos: [0.0, -0.096, 0.0], rx: -2, ry: 14, rz: 0 },
  { p: 0.95, pos: [0.0, -0.1, 0.0], rx: 0, ry: 10, rz: 0 },
  // 11 — finale: upright front-on
  { p: 0.97, pos: [0.0, -0.1, 0.0], rx: 0, ry: 5, rz: 0 },
  { p: 0.99, pos: [0.0, -0.1, 0.0], rx: 0, ry: 1, rz: 0 },
  { p: 1.0, pos: [0.0, -0.1, 0.0], rx: 0, ry: 0, rz: 0 },
];

const wPosX = track(WATCH_KEYS.map((k) => [k.p, k.pos[0]] as const));
const wPosY = track(WATCH_KEYS.map((k) => [k.p, k.pos[1]] as const));
const wPosZ = track(WATCH_KEYS.map((k) => [k.p, k.pos[2]] as const));
const wRx = track(WATCH_KEYS.map((k) => [k.p, k.rx] as const));
const wRy = track(WATCH_KEYS.map((k) => [k.p, k.ry] as const));
const wRz = track(WATCH_KEYS.map((k) => [k.p, k.rz] as const));

export interface WatchPose {
  position: Vector3;
  rx: number;
  ry: number;
  rz: number;
}

export const createWatchPose = (): WatchPose => ({ position: new Vector3(), rx: 0, ry: 0, rz: 0 });

export const sampleWatchPose = (p: number, out: WatchPose): WatchPose => {
  out.position.set(wPosX.sample(p), wPosY.sample(p), wPosZ.sample(p));
  out.rx = wRx.sample(p);
  out.ry = wRy.sample(p);
  out.rz = wRz.sample(p);
  return out;
};

/* ------------------------------------------------------------------------- */
/* Assembly / explosion                                                       */
/* ------------------------------------------------------------------------- */

const frontOpenTrack = track([
  [0.36, 0],
  [0.39, 0.14],
  [0.42, 0.58],
  [0.46, 1],
  [0.55, 1],
  [0.565, 0.86],
  [0.58, 0],
  [1, 0],
]);

const rearOpenTrack = track([
  [0.46, 0],
  [0.49, 0.08],
  [0.52, 0.85],
  [0.545, 1],
  [0.55, 1],
  [0.565, 0.82],
  [0.58, 0],
  [1, 0],
]);

const braceletSpreadTrack = track([
  [0.36, 0],
  [0.42, 0.1],
  [0.46, 0.18],
  [0.49, 0.36],
  [0.52, 0.95],
  [0.55, 1.0],
  [0.565, 0.8],
  [0.585, 0.12],
  [0.6, 0],
  [1, 0],
]);

export interface AssemblySample {
  frontOpen: number;
  rearOpen: number;
  spread: number;
}

export const sampleAssembly = (p: number, out: AssemblySample): AssemblySample => {
  out.frontOpen = frontOpenTrack.sample(p);
  out.rearOpen = rearOpenTrack.sample(p);
  out.spread = braceletSpreadTrack.sample(p);
  return out;
};

/* ------------------------------------------------------------------------- */
/* Environment                                                               */
/* ------------------------------------------------------------------------- */

export interface EnvironmentSample {
  /** Backdrop gradient (linear-ish vertical ramp through the backdrop shader). */
  bgTop: Color;
  bgBottom: Color;
  bgGlow: Color;
  /** Projected caustic-like light patterns on the backdrop. */
  wallCaustic: number;
  wallShafts: number;
  /** Light rig. */
  keyColor: Color;
  keyIntensity: number;
  fillColor: Color;
  fillIntensity: number;
  rimColor: Color;
  rimIntensity: number;
  ambientColor: Color;
  ambientIntensity: number;
  envIntensity: number;
  exposure: number;
  /** Post. */
  bloom: number;
  vignette: number;
  /** Lume. */
  lume: number;
  /** Water + underwater. */
  waterVisible: number;
  waterY: number;
  underwater: number;
  fogColor: Color;
  fogDensity: number;
  causticWatch: number;
  /** Ground contact shadow (engineering / studio phases). */
  groundShadow: number;
  /** Ambient dust motes / marine snow. */
  motes: number;
  /** Splash + ripple amplitude (impact phase). */
  splash: number;
  /** Chapter UI theme hint. */
  theme: "light" | "dark" | "deep";
}

export const createEnvironmentSample = (): EnvironmentSample => ({
  bgTop: new Color(),
  bgBottom: new Color(),
  bgGlow: new Color(),
  wallCaustic: 0,
  wallShafts: 0,
  keyColor: new Color(),
  keyIntensity: 1,
  fillColor: new Color(),
  fillIntensity: 0.5,
  rimColor: new Color(),
  rimIntensity: 1,
  ambientColor: new Color(),
  ambientIntensity: 0.4,
  envIntensity: 1,
  exposure: 1,
  bloom: 0,
  vignette: 0.25,
  lume: 0,
  waterVisible: 0,
  waterY: 0,
  underwater: 0,
  fogColor: new Color(),
  fogDensity: 0,
  causticWatch: 0,
  groundShadow: 0.4,
  motes: 0,
  splash: 0,
  theme: "light",
});

interface EnvKey {
  p: number;
  bgTop: string;
  bgBottom: string;
  bgGlow: string;
  wallCaustic: number;
  wallShafts: number;
  keyColor: string;
  keyIntensity: number;
  fillColor: string;
  fillIntensity: number;
  rimColor: string;
  rimIntensity: number;
  ambientColor: string;
  ambientIntensity: number;
  envIntensity: number;
  exposure: number;
  bloom: number;
  vignette: number;
  lume: number;
  waterVisible: number;
  underwater: number;
  fogColor: string;
  fogDensity: number;
  causticWatch: number;
  groundShadow: number;
  motes: number;
  splash: number;
  theme: "light" | "dark" | "deep";
}

/**
 * Environment states A–E from PDF p.14. Transitions are authored as continuous
 * intensity/colour ramps — never as background swaps.
 */
const ENV_KEYS: readonly EnvKey[] = [
  {
    // A — white studio, ice-blue tonal gradients
    p: 0.0,
    bgTop: "#F7F8FA",
    bgBottom: "#DCE8F2",
    bgGlow: "#FFFFFF",
    wallCaustic: 0.16,
    wallShafts: 0,
    keyColor: "#FFF6EC",
    keyIntensity: 2.1,
    fillColor: "#CFE3F4",
    fillIntensity: 0.9,
    rimColor: "#FFFFFF",
    rimIntensity: 1.4,
    ambientColor: "#E8F1F8",
    ambientIntensity: 0.5,
    envIntensity: 1.05,
    exposure: 1.0,
    bloom: 0,
    vignette: 0.16,
    lume: 0,
    waterVisible: 0,
    underwater: 0,
    fogColor: "#DCE8F2",
    fogDensity: 0,
    causticWatch: 0,
    groundShadow: 0.22,
    motes: 0,
    splash: 0,
    theme: "light",
  },
  {
    // B — dry blue studio
    p: 0.1,
    bgTop: "#102B46",
    bgBottom: "#081C30",
    bgGlow: "#2C5378",
    wallCaustic: 0.06,
    wallShafts: 0,
    keyColor: "#FFEFD8",
    keyIntensity: 1.45,
    fillColor: "#3D6F9E",
    fillIntensity: 0.6,
    rimColor: "#FFD79B",
    rimIntensity: 1.8,
    ambientColor: "#123452",
    ambientIntensity: 0.55,
    envIntensity: 0.78,
    exposure: 1.02,
    bloom: 0,
    vignette: 0.3,
    lume: 0,
    waterVisible: 0,
    underwater: 0,
    fogColor: "#0C2237",
    fogDensity: 0,
    causticWatch: 0,
    groundShadow: 0,
    motes: 0,
    splash: 0,
    theme: "dark",
  },
  {
    // B — dry navy (crown)
    p: 0.18,
    bgTop: "#081C30",
    bgBottom: "#040F1B",
    bgGlow: "#1E415F",
    wallCaustic: 0.1,
    wallShafts: 0,
    keyColor: "#FFF1DD",
    keyIntensity: 1.3,
    fillColor: "#2D5882",
    fillIntensity: 0.5,
    rimColor: "#FFC978",
    rimIntensity: 2.0,
    ambientColor: "#0A2036",
    ambientIntensity: 0.5,
    envIntensity: 0.62,
    exposure: 1.04,
    bloom: 0,
    vignette: 0.34,
    lume: 0,
    waterVisible: 0,
    underwater: 0,
    fogColor: "#0A1D31",
    fogDensity: 0.0,
    causticWatch: 0.15,
    groundShadow: 0,
    motes: 0.15,
    splash: 0,
    theme: "dark",
  },
  {
    p: 0.3,
    bgTop: "#0A2238",
    bgBottom: "#05121F",
    bgGlow: "#29506F",
    wallCaustic: 0.1,
    wallShafts: 0,
    keyColor: "#FFF1DD",
    keyIntensity: 1.3,
    fillColor: "#2D5882",
    fillIntensity: 0.5,
    rimColor: "#FFC978",
    rimIntensity: 1.9,
    ambientColor: "#0A2036",
    ambientIntensity: 0.5,
    envIntensity: 0.62,
    exposure: 1.03,
    bloom: 0,
    vignette: 0.32,
    lume: 0,
    waterVisible: 0,
    underwater: 0,
    fogColor: "#0A1D31",
    fogDensity: 0,
    causticWatch: 0.1,
    groundShadow: 0,
    motes: 0.1,
    splash: 0,
    theme: "dark",
  },
  {
    // transition into engineering white
    p: 0.345,
    bgTop: "#E8EDF2",
    bgBottom: "#DCE4EC",
    bgGlow: "#FFFFFF",
    wallCaustic: 0.05,
    wallShafts: 0,
    keyColor: "#FFF9F2",
    keyIntensity: 2.2,
    fillColor: "#E4EDF5",
    fillIntensity: 1.1,
    rimColor: "#FFFFFF",
    rimIntensity: 1.2,
    ambientColor: "#F0F4F8",
    ambientIntensity: 0.85,
    envIntensity: 1.1,
    exposure: 1.0,
    bloom: 0,
    vignette: 0.1,
    lume: 0,
    waterVisible: 0,
    underwater: 0,
    fogColor: "#E8EDF2",
    fogDensity: 0,
    causticWatch: 0,
    groundShadow: 0.4,
    motes: 0,
    splash: 0,
    theme: "light",
  },
  {
    // C — pure white engineering studio
    p: 0.36,
    bgTop: "#FFFFFF",
    bgBottom: "#F0F2F5",
    bgGlow: "#FFFFFF",
    wallCaustic: 0.0,
    wallShafts: 0,
    keyColor: "#FFFFFF",
    keyIntensity: 2.4,
    fillColor: "#EAF0F6",
    fillIntensity: 1.2,
    rimColor: "#FFFFFF",
    rimIntensity: 1.0,
    ambientColor: "#F2F5F8",
    ambientIntensity: 0.9,
    envIntensity: 1.15,
    exposure: 1.0,
    bloom: 0,
    vignette: 0.08,
    lume: 0,
    waterVisible: 0,
    underwater: 0,
    fogColor: "#FFFFFF",
    fogDensity: 0,
    causticWatch: 0,
    groundShadow: 0.55,
    motes: 0,
    splash: 0,
    theme: "light",
  },
  {
    p: 0.59,
    bgTop: "#FFFFFF",
    bgBottom: "#F1F3F6",
    bgGlow: "#FFFFFF",
    wallCaustic: 0.0,
    wallShafts: 0,
    keyColor: "#FFFFFF",
    keyIntensity: 2.3,
    fillColor: "#EAF0F6",
    fillIntensity: 1.15,
    rimColor: "#FFFFFF",
    rimIntensity: 1.0,
    ambientColor: "#F2F5F8",
    ambientIntensity: 0.85,
    envIntensity: 1.1,
    exposure: 1.0,
    bloom: 0,
    vignette: 0.1,
    lume: 0,
    waterVisible: 0,
    underwater: 0,
    fogColor: "#FFFFFF",
    fogDensity: 0,
    causticWatch: 0,
    groundShadow: 0.5,
    motes: 0,
    splash: 0,
    theme: "light",
  },
  {
    // D — chromalight darkness (mid)
    p: 0.63,
    bgTop: "#101820",
    bgBottom: "#05090D",
    bgGlow: "#16232E",
    wallCaustic: 0.0,
    wallShafts: 0,
    keyColor: "#BBD6EA",
    keyIntensity: 0.32,
    fillColor: "#274257",
    fillIntensity: 0.22,
    rimColor: "#9FC6E6",
    rimIntensity: 0.5,
    ambientColor: "#0B141B",
    ambientIntensity: 0.16,
    envIntensity: 0.3,
    exposure: 0.98,
    bloom: 0.24,
    vignette: 0.32,
    lume: 0.55,
    waterVisible: 0,
    underwater: 0,
    fogColor: "#05090D",
    fogDensity: 0,
    causticWatch: 0,
    groundShadow: 0,
    motes: 0,
    splash: 0,
    theme: "dark",
  },
  {
    // D — black
    p: 0.67,
    bgTop: "#02060A",
    bgBottom: "#010305",
    bgGlow: "#071019",
    wallCaustic: 0,
    wallShafts: 0,
    keyColor: "#7FA8C4",
    keyIntensity: 0.06,
    fillColor: "#12283A",
    fillIntensity: 0.1,
    rimColor: "#A8D4F2",
    rimIntensity: 0.16,
    ambientColor: "#03080C",
    ambientIntensity: 0.05,
    envIntensity: 0.1,
    exposure: 0.96,
    bloom: 0.92,
    vignette: 0.42,
    lume: 1,
    waterVisible: 0,
    underwater: 0,
    fogColor: "#010305",
    fogDensity: 0,
    causticWatch: 0,
    groundShadow: 0,
    motes: 0,
    splash: 0,
    theme: "deep",
  },
  {
    p: 0.7,
    bgTop: "#02060A",
    bgBottom: "#010305",
    bgGlow: "#071019",
    wallCaustic: 0,
    wallShafts: 0,
    keyColor: "#7FA8C4",
    keyIntensity: 0.06,
    fillColor: "#12283A",
    fillIntensity: 0.1,
    rimColor: "#A8D4F2",
    rimIntensity: 0.16,
    ambientColor: "#03080C",
    ambientIntensity: 0.05,
    envIntensity: 0.1,
    exposure: 0.96,
    bloom: 0.92,
    vignette: 0.42,
    lume: 1,
    waterVisible: 0,
    underwater: 0,
    fogColor: "#010305",
    fogDensity: 0,
    causticWatch: 0,
    groundShadow: 0,
    motes: 0,
    splash: 0,
    theme: "deep",
  },
  {
    // 08 — dry air, water plane revealed below the watch
    p: 0.74,
    bgTop: "#EAF2F9",
    bgBottom: "#D6E6F2",
    bgGlow: "#FFFFFF",
    wallCaustic: 0.1,
    wallShafts: 0,
    keyColor: "#FFF6EA",
    keyIntensity: 2.2,
    fillColor: "#CDE2F1",
    fillIntensity: 1.0,
    rimColor: "#FFFFFF",
    rimIntensity: 1.2,
    ambientColor: "#E4EFF7",
    ambientIntensity: 0.7,
    envIntensity: 1.05,
    exposure: 1.0,
    bloom: 0,
    vignette: 0.14,
    lume: 0,
    waterVisible: 0,
    underwater: 0,
    fogColor: "#D6E6F2",
    fogDensity: 0,
    causticWatch: 0.2,
    groundShadow: 0,
    motes: 0,
    splash: 0,
    theme: "light",
  },
  {
    p: 0.77,
    bgTop: "#DAE8F2",
    bgBottom: "#BBD6E7",
    bgGlow: "#FFFFFF",
    wallCaustic: 0.14,
    wallShafts: 0,
    keyColor: "#FFF7EC",
    keyIntensity: 2.3,
    fillColor: "#BFD9EB",
    fillIntensity: 1.0,
    rimColor: "#FFFFFF",
    rimIntensity: 1.1,
    ambientColor: "#DCEAF4",
    ambientIntensity: 0.65,
    envIntensity: 1.05,
    exposure: 1.0,
    bloom: 0,
    vignette: 0.12,
    lume: 0.05,
    waterVisible: 0.85,
    underwater: 0,
    fogColor: "#CFE3F0",
    fogDensity: 0,
    causticWatch: 0.3,
    groundShadow: 0,
    motes: 0,
    splash: 0,
    theme: "light",
  },
  {
    p: 0.8,
    bgTop: "#DAE8F2",
    bgBottom: "#A9C8DD",
    bgGlow: "#FFFFFF",
    wallCaustic: 0.16,
    wallShafts: 0,
    keyColor: "#FFF8EE",
    keyIntensity: 2.35,
    fillColor: "#B8D4E8",
    fillIntensity: 1.0,
    rimColor: "#FFFFFF",
    rimIntensity: 1.1,
    ambientColor: "#D8E7F2",
    ambientIntensity: 0.6,
    envIntensity: 1.0,
    exposure: 1.0,
    bloom: 0,
    vignette: 0.12,
    lume: 0,
    waterVisible: 1,
    underwater: 0,
    fogColor: "#BFD9E9",
    fogDensity: 0,
    causticWatch: 0.35,
    groundShadow: 0,
    motes: 0,
    splash: 0,
    theme: "light",
  },
  {
    // 09 — impact: air above, water below
    p: 0.84,
    bgTop: "#D7E6F1",
    bgBottom: "#7FA9C6",
    bgGlow: "#FFFFFF",
    wallCaustic: 0.3,
    wallShafts: 0.15,
    keyColor: "#FFF6E8",
    keyIntensity: 2.1,
    fillColor: "#A9CBE2",
    fillIntensity: 0.95,
    rimColor: "#FFFFFF",
    rimIntensity: 1.0,
    ambientColor: "#CFE2EE",
    ambientIntensity: 0.55,
    envIntensity: 0.95,
    exposure: 1.0,
    bloom: 0.08,
    vignette: 0.16,
    lume: 0,
    waterVisible: 1,
    underwater: 0,
    fogColor: "#8FB6CE",
    fogDensity: 0.05,
    causticWatch: 0.55,
    groundShadow: 0,
    motes: 0.2,
    splash: 1,
    theme: "light",
  },
  {
    p: 0.87,
    bgTop: "#4E7F9F",
    bgBottom: "#0B4770",
    bgGlow: "#BBD9EA",
    wallCaustic: 0.5,
    wallShafts: 0.45,
    keyColor: "#EAF7FF",
    keyIntensity: 1.6,
    fillColor: "#6DA8CC",
    fillIntensity: 0.8,
    rimColor: "#9FDFFF",
    rimIntensity: 0.8,
    ambientColor: "#1C5D86",
    ambientIntensity: 0.55,
    envIntensity: 0.75,
    exposure: 1.0,
    bloom: 0.12,
    vignette: 0.22,
    lume: 0,
    waterVisible: 1,
    underwater: 0.35,
    fogColor: "#0B4770",
    fogDensity: 0.18,
    causticWatch: 0.8,
    groundShadow: 0,
    motes: 0.55,
    splash: 0.7,
    theme: "dark",
  },
  {
    // 10 — underwater depth
    p: 0.9,
    bgTop: "#075E96",
    bgBottom: "#043A61",
    bgGlow: "#7FC6E8",
    wallCaustic: 0.85,
    wallShafts: 0.8,
    keyColor: "#D8F4FF",
    keyIntensity: 1.8,
    fillColor: "#2F87B8",
    fillIntensity: 0.85,
    rimColor: "#8CE0FF",
    rimIntensity: 0.7,
    ambientColor: "#0B4C74",
    ambientIntensity: 0.6,
    envIntensity: 0.7,
    exposure: 1.02,
    bloom: 0.1,
    vignette: 0.24,
    lume: 0,
    waterVisible: 1,
    underwater: 1,
    fogColor: "#054775",
    fogDensity: 0.34,
    causticWatch: 1,
    groundShadow: 0,
    motes: 0.8,
    splash: 0.2,
    theme: "deep",
  },
  {
    p: 0.93,
    bgTop: "#054A7E",
    bgBottom: "#031B2C",
    bgGlow: "#5FB7E4",
    wallCaustic: 0.6,
    wallShafts: 0.55,
    keyColor: "#D2F2FF",
    keyIntensity: 1.65,
    fillColor: "#1E7BAE",
    fillIntensity: 0.8,
    rimColor: "#86D8FF",
    rimIntensity: 0.65,
    ambientColor: "#063A5A",
    ambientIntensity: 0.58,
    envIntensity: 0.68,
    exposure: 1.03,
    bloom: 0.08,
    vignette: 0.26,
    lume: 0,
    waterVisible: 1,
    underwater: 1,
    fogColor: "#042F4C",
    fogDensity: 0.44,
    causticWatch: 0.8,
    groundShadow: 0,
    motes: 0.45,
    splash: 0,
    theme: "deep",
  },
  {
    p: 0.97,
    bgTop: "#04263D",
    bgBottom: "#031B2C",
    bgGlow: "#3E93C2",
    wallCaustic: 0.42,
    wallShafts: 0.3,
    keyColor: "#C8EDFF",
    keyIntensity: 1.6,
    fillColor: "#14648F",
    fillIntensity: 0.7,
    rimColor: "#7FD4FF",
    rimIntensity: 0.6,
    ambientColor: "#042B44",
    ambientIntensity: 0.55,
    envIntensity: 0.66,
    exposure: 1.04,
    bloom: 0.06,
    vignette: 0.28,
    lume: 0,
    waterVisible: 1,
    underwater: 1,
    fogColor: "#031F33",
    fogDensity: 0.42,
    causticWatch: 0.55,
    groundShadow: 0,
    motes: 0.2,
    splash: 0,
    theme: "deep",
  },
  {
    // 11 — final signature
    p: 1.0,
    bgTop: "#02202F",
    bgBottom: "#031B2C",
    bgGlow: "#2C7BA8",
    wallCaustic: 0.35,
    wallShafts: 0.22,
    keyColor: "#C4EBFF",
    keyIntensity: 1.55,
    fillColor: "#12618B",
    fillIntensity: 0.7,
    rimColor: "#79CEFB",
    rimIntensity: 0.55,
    ambientColor: "#03253C",
    ambientIntensity: 0.55,
    envIntensity: 0.64,
    exposure: 1.05,
    bloom: 0.05,
    vignette: 0.3,
    lume: 0,
    waterVisible: 1,
    underwater: 1,
    fogColor: "#031C2E",
    fogDensity: 0.4,
    causticWatch: 0.45,
    groundShadow: 0,
    motes: 0.12,
    splash: 0,
    theme: "deep",
  },
];

const scratchEnv = {
  bgTop: new Color(),
  bgBottom: new Color(),
  bgGlow: new Color(),
  keyColor: new Color(),
  fillColor: new Color(),
  rimColor: new Color(),
  ambientColor: new Color(),
  fogColor: new Color(),
};

/** Interpolate two authored environment states with smootherstep easing. */
const ENV_KEYS_HELD: readonly EnvKey[] = [
  ENV_KEYS[0]!,
  { ...ENV_KEYS[0]!, p: 0.088 },
  ...ENV_KEYS.slice(1),
];

export const sampleEnvironment = (p: number, out: EnvironmentSample): EnvironmentSample => {
  sampleKeyed(
    ENV_KEYS_HELD,
    p,
    (a, b, t) => {
      out.bgTop.copy(scratchEnv.bgTop.set(a.bgTop)).lerp(scratchEnv.bgTop.set(b.bgTop), t);
      out.bgBottom.copy(scratchEnv.bgBottom.set(a.bgBottom)).lerp(scratchEnv.bgBottom.set(b.bgBottom), t);
      out.bgGlow.copy(scratchEnv.bgGlow.set(a.bgGlow)).lerp(scratchEnv.bgGlow.set(b.bgGlow), t);
      out.keyColor.copy(scratchEnv.keyColor.set(a.keyColor)).lerp(scratchEnv.keyColor.set(b.keyColor), t);
      out.fillColor.copy(scratchEnv.fillColor.set(a.fillColor)).lerp(scratchEnv.fillColor.set(b.fillColor), t);
      out.rimColor.copy(scratchEnv.rimColor.set(a.rimColor)).lerp(scratchEnv.rimColor.set(b.rimColor), t);
      out.ambientColor.copy(scratchEnv.ambientColor.set(a.ambientColor)).lerp(
        scratchEnv.ambientColor.set(b.ambientColor),
        t,
      );
      out.fogColor.copy(scratchEnv.fogColor.set(a.fogColor)).lerp(scratchEnv.fogColor.set(b.fogColor), t);
      out.wallCaustic = a.wallCaustic + (b.wallCaustic - a.wallCaustic) * t;
      out.wallShafts = a.wallShafts + (b.wallShafts - a.wallShafts) * t;
      out.keyIntensity = a.keyIntensity + (b.keyIntensity - a.keyIntensity) * t;
      out.fillIntensity = a.fillIntensity + (b.fillIntensity - a.fillIntensity) * t;
      out.rimIntensity = a.rimIntensity + (b.rimIntensity - a.rimIntensity) * t;
      out.ambientIntensity = a.ambientIntensity + (b.ambientIntensity - a.ambientIntensity) * t;
      out.envIntensity = a.envIntensity + (b.envIntensity - a.envIntensity) * t;
      out.exposure = a.exposure + (b.exposure - a.exposure) * t;
      out.bloom = a.bloom + (b.bloom - a.bloom) * t;
      out.vignette = a.vignette + (b.vignette - a.vignette) * t;
      out.lume = a.lume + (b.lume - a.lume) * t;
      out.waterVisible = a.waterVisible + (b.waterVisible - a.waterVisible) * t;
      out.underwater = a.underwater + (b.underwater - a.underwater) * t;
      out.fogDensity = a.fogDensity + (b.fogDensity - a.fogDensity) * t;
      out.causticWatch = a.causticWatch + (b.causticWatch - a.causticWatch) * t;
      out.groundShadow = a.groundShadow + (b.groundShadow - a.groundShadow) * t;
      out.motes = a.motes + (b.motes - a.motes) * t;
      out.splash = a.splash + (b.splash - a.splash) * t;
      out.theme = t < 0.5 ? a.theme : b.theme;
    },
    undefined as unknown as EnvKey,
  );
  // `sampleKeyed` needs a concrete out object for generic key types; we only use the blend.
  return out;
};

/** The water plane's world height. Kept at 0 so rig heights read naturally. */
export const WATER_LEVEL = 0;

/* ------------------------------------------------------------------------- */
/* Chapter copy — live HTML typography                                       */
/* ------------------------------------------------------------------------- */

export interface Chapter {
  id: PhaseId;
  index: number;
  kicker: string;
  title: string;
  body: string;
  meta?: string;
  align: "left" | "right" | "center" | "bottom-left" | "bottom-right";
  /** progress window where the chapter is visible (in [a,b], out [c,d]) */
  visible: readonly [number, number, number, number];
  pdfPage: number;
}

export const CHAPTERS: readonly Chapter[] = [
  {
    id: "arrival",
    index: 1,
    kicker: "A journey into depth",
    title: "SUBMARINER",
    body: "Oystersteel and yellow gold. A blue sunray dial held beneath sapphire, built for the world below the surface.",
    meta: "Ref. 126613LB · 41 mm · Oystersteel & 18 ct yellow gold",
    align: "bottom-left",
    visible: [0.0, 0.012, 0.082, 0.11],
    pdfPage: 3,
  },
  {
    id: "date",
    index: 2,
    kicker: "02 — Optics",
    title: "The cyclops lens",
    body: "A sapphire lens, cut with a precise curvature, magnifies the date 2.5 times — an optical signature of the Oyster Perpetual Date.",
    meta: "Sapphire crystal · Cyclops lens · Instantaneous date",
    align: "right",
    visible: [0.108, 0.125, 0.168, 0.182],
    pdfPage: 4,
  },
  {
    id: "crown",
    index: 3,
    kicker: "03 — Seal",
    title: "Triplock",
    body: "The screw-down crown seals through three independent zones. Unscrewed, it sets the time; secured, it keeps 300 metres out.",
    meta: "Triplock crown · Screw-down tube · 28,800 vph",
    align: "right",
    visible: [0.19, 0.207, 0.282, 0.3],
    pdfPage: 5,
  },
  {
    id: "bezel",
    index: 4,
    kicker: "04 — Measure",
    title: "Cerachrom",
    body: "A unidirectional bezel in blue ceramic, its graduations filled with yellow gold, turns in exact half-minute increments.",
    meta: "Blue Cerachrom insert · 60-minute scale · Gold PVD numerals",
    align: "left",
    visible: [0.305, 0.32, 0.352, 0.365],
    pdfPage: 6,
  },
  {
    id: "front-explosion",
    index: 5,
    kicker: "05 — Anatomy",
    title: "The architecture within",
    body: "Crystal, bezel, hands and dial lift away in sequence, revealing the calendar work and the movement beneath.",
    meta: "Calibre 3235 · 31 jewels · Approximately 70-hour power reserve",
    align: "right",
    visible: [0.375, 0.392, 0.468, 0.49],
    pdfPage: 7,
  },
  {
    id: "rear-reassembly",
    index: 6,
    kicker: "06 — Assembly",
    title: "Every part in its place",
    body: "Caseback, gasket and rotor return along their original paths. The movement is seated, sealed and closed.",
    meta: "Screw-down caseback · Oyster case gasket · Perpetual rotor",
    align: "right",
    visible: [0.495, 0.512, 0.578, 0.592],
    pdfPage: 8,
  },
  {
    id: "chromalight",
    index: 7,
    kicker: "07 — Light",
    title: "Chromalight",
    body: "In darkness, the hour markers, hands and bezel pip release a long-lasting blue glow — light held for the descent.",
    meta: "Chromalight display · Blue emission · Up to 8 hours",
    align: "right",
    visible: [0.607, 0.625, 0.706, 0.718],
    pdfPage: 9,
  },
  {
    id: "pre-dive",
    index: 8,
    kicker: "08 — Air",
    title: "Before the surface breaks",
    body: "Sealed, dry and completely closed. The bracelet is fully visible above a calm water plane.",
    meta: "Crown sealed · 300 m / 1,000 ft water resistance",
    align: "left",
    visible: [0.73, 0.746, 0.788, 0.8],
    pdfPage: 10,
  },
  {
    id: "impact",
    index: 9,
    kicker: "09 — Entry",
    title: "The crossing",
    body: "First contact. The surface deforms, a splash crown rises, ripples expand outward and the watch passes beneath.",
    meta: "Water IOR 1.333",
    align: "left",
    visible: [0.806, 0.82, 0.858, 0.872],
    pdfPage: 11,
  },
  {
    id: "depth",
    index: 10,
    kicker: "10 — Depth",
    title: "300 m / 1,000 ft",
    body: "A cinematic descent through moving caustics and distance fog — a representation of an engineering rating, not a pressure test.",
    meta: "Water resistance · 300 metres / 1,000 feet",
    align: "center",
    visible: [0.878, 0.89, 0.938, 0.952],
    pdfPage: 12,
  },
  {
    id: "finale",
    index: 11,
    kicker: "11 — Signature",
    title: "SUBMARINER",
    body: "The dive ends where it began: perfectly upright, complete, and still alive.",
    meta: "Rolex Submariner Date · Ref. 126613LB · 300 m / 1,000 ft",
    align: "bottom-left",
    visible: [0.962, 0.978, 1.05, 1.06],
    pdfPage: 13,
  },
];

export const TOTAL_SCROLL_VH = 1400;

/** Chapter visibility alphas (current index and its opacity), computed cheaply per frame. */
export const sampleChapters = (p: number): number[] =>
  CHAPTERS.map((c) => {
    const [a, b, cc, d] = c.visible;
    return Math.max(0, Math.min(1, (p - a) / Math.max(1e-6, b - a))) * (1 - Math.max(0, Math.min(1, (p - cc) / Math.max(1e-6, d - cc))));
  });

