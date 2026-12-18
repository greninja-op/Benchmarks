export type StageId =
  | 'hero'
  | 'finishes'
  | 'controls'
  | 'canopy'
  | 'detach'
  | 'exploded'
  | 'case';

export interface CalloutState {
  crown: number;
  noiseControl: number;
  canopy: number;
  shell: number;
  chassis: number;
  electronics: number;
  driver: number;
  baffle: number;
  cushion: number;
}

export interface ChoreographedState {
  stage: StageId;
  cameraPos: [number, number, number];
  cameraTarget: [number, number, number];
  fov: number;
  headsetRot: [number, number, number];
  headsetPos: [number, number, number];
  cupSwivel: number;
  cupTilt: number;
  crownAngle: number;
  detachAmount: number;
  explodeAmount: number;
  caseY: number;
  caseOpacity: number;
  flapOpenAngle: number;
  headsetOffsetY: number;
  shadowOpacity: number;
  darkStageAmount: number;
  autoFinishCursor: number; // 0..4 across 5 AirPodsFinish entries
  callouts: CalloutState;
}

function clamp01(x: number): number {
  return Math.max(0, Math.min(1, x));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerp3(
  a: [number, number, number],
  b: [number, number, number],
  t: number
): [number, number, number] {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

/** Quintic smootherstep for buttery Apple keynote camera easing */
function ease(t: number): number {
  const c = clamp01(t);
  return c * c * c * (c * (c * 6 - 15) + 10);
}

function seg(p: number, start: number, end: number): number {
  return ease((p - start) / (end - start));
}

/** Smooth bell pulse rising from 0 -> 1 -> 0 across [inS, inE] -> [outS, outE] */
function windowPulse(p: number, inS: number, inE: number, outS: number, outE: number): number {
  if (p <= inS || p >= outE) return 0;
  if (p < inE) return seg(p, inS, inE);
  if (p > outS) return 1 - seg(p, outS, outE);
  return 1;
}

/** Magnetic snap curve with crisp late acceleration when closing */
function magneticSnap(t: number): number {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
}

interface Keyframe {
  p: number;
  cam: [number, number, number];
  tgt: [number, number, number];
  fov: number;
  rot: [number, number, number];
  pos: [number, number, number];
}

/**
 * Exact 7-stage single-model camera & pose spline:
 *  0.00 - 0.12 : Hero Entrance (iconic front-3/4 silhouette)
 *  0.12 - 0.26 : Dynamic Colorway Morphing (low gleaming sweep)
 *  0.26 - 0.44 : Macro Zoom Digital Crown & Noise Control Button
 *  0.44 - 0.58 : Breathable Knit-Mesh Canopy & Ear Cushion Macro
 *  0.58 - 0.72 : Magnetic Ear Cushion Detach & Snap-Back
 *  0.72 - 0.88 : Engineering 6-Layer Exploded View
 *  0.88 - 1.00 : Smart Case Finale (swivel flat, drop in, flap folds shut)
 */
const KEYFRAMES: Keyframe[] = [
  // Stage 1: Hero Entrance (generous whitespace above title AND below cups above copy!)
  {
    p: 0.0,
    cam: [0.0, 0.14, 6.22],
    tgt: [0.0, -0.05, 0.0],
    fov: 30,
    rot: [0.03, -0.16, 0.0],
    pos: [0.0, 0.18, 0.0],
  },
  {
    p: 0.10,
    cam: [0.22, 0.10, 5.75],
    tgt: [0.0, -0.02, 0.0],
    fov: 30,
    rot: [0.04, 0.12, 0.0],
    pos: [0.0, 0.12, 0.0],
  },
  // Stage 2: Colorway Morphing (cleanly shifted right so top-left copy sits on open studio!)
  {
    p: 0.17,
    cam: [0.62, 0.22, 4.35],
    tgt: [-0.36, 0.04, 0.0],
    fov: 32,
    rot: [0.02, 0.44, -0.02],
    pos: [0.10, -0.04, 0.0],
  },
  {
    p: 0.26,
    cam: [0.85, 0.34, 4.10],
    tgt: [-0.32, 0.06, 0.0],
    fov: 32,
    rot: [0.04, -0.36, 0.02],
    pos: [0.08, -0.02, 0.0],
  },
  // Stage 3: Extreme Macro — Digital Crown & Noise Control Button (shifted cleanly right of copy!)
  {
    p: 0.32,
    cam: [1.82, 0.72, 1.62],
    tgt: [0.34, 0.14, 0.18],
    fov: 28,
    rot: [0.0, -0.14, 0.0],
    pos: [0.0, -0.02, 0.0],
  },
  {
    p: 0.42,
    cam: [1.76, 0.68, 1.56],
    tgt: [0.34, 0.12, 0.16],
    fov: 27,
    rot: [0.02, -0.22, 0.0],
    pos: [0.0, -0.02, 0.0],
  },
  // Stage 4a: Breathable Knit-Mesh Canopy
  {
    p: 0.49,
    cam: [-0.30, 1.45, 2.25],
    tgt: [0.18, 0.76, 0.02],
    fov: 30,
    rot: [0.06, 0.26, 0.0],
    pos: [-0.14, -0.02, 0.0],
  },
  // Stage 4b: Close angle straight inside Right Ear Cushion showing diamond knit & woven "R"!
  {
    p: 0.56,
    cam: [-1.15, -0.18, 1.38],
    tgt: [0.62, -0.38, 0.16],
    fov: 31,
    rot: [0.0, -0.12, 0.0],
    pos: [-0.12, 0.02, 0.0],
  },
  // Stage 5: Magnetic Ear Cushion Detach & Snap-Back (wider frame showing fanned cushions beside honeycomb baffles!)
  {
    p: 0.62,
    cam: [0.0, 0.12, 5.45],
    tgt: [0.0, -0.12, 0.0],
    fov: 32,
    rot: [0.0, Math.PI, 0.0],
    pos: [0.0, 0.08, 0.0],
  },
  {
    p: 0.70,
    cam: [0.0, 0.12, 5.45],
    tgt: [0.0, -0.12, 0.0],
    fov: 32,
    rot: [0.0, Math.PI + 0.04, 0.0],
    pos: [0.0, 0.08, 0.0],
  },
  // Stage 6: Engineering 6-Layer Exploded View (generous headroom below title!)
  {
    p: 0.75,
    cam: [0.22, 0.12, 3.65],
    tgt: [-0.52, -0.22, 0.0],
    fov: 33,
    rot: [0.04, Math.PI + 0.20, 0.0],
    pos: [0.0, 0.0, 0.0],
  },
  {
    p: 0.84,
    cam: [0.28, 0.14, 3.72],
    tgt: [-0.52, -0.22, 0.0],
    fov: 33,
    rot: [0.03, Math.PI + 0.16, 0.0],
    pos: [0.0, 0.0, 0.0],
  },
  // Stage 7: Smart Case Finale (crisp neutral alignment, generous room below header & above dock)
  {
    p: 0.90,
    cam: [-0.72, 0.18, 4.95],
    tgt: [-0.42, 0.04, 0.0],
    fov: 31,
    rot: [0.0, 0.06, 0.0],
    pos: [0.18, -0.04, 0.0],
  },
  {
    p: 1.0,
    cam: [-0.68, 0.08, 4.65],
    tgt: [-0.44, 0.04, 0.0],
    fov: 31,
    rot: [0.02, 0.0, 0.0],
    pos: [0.18, -0.04, 0.0],
  },
];

function sampleKeyframes(p: number) {
  let a = KEYFRAMES[0];
  let b = KEYFRAMES[KEYFRAMES.length - 1];
  for (let i = 0; i < KEYFRAMES.length - 1; i++) {
    if (p >= KEYFRAMES[i].p && p <= KEYFRAMES[i + 1].p) {
      a = KEYFRAMES[i];
      b = KEYFRAMES[i + 1];
      break;
    }
  }
  const span = Math.max(0.0001, b.p - a.p);
  const t = ease((p - a.p) / span);
  return {
    cam: lerp3(a.cam, b.cam, t),
    tgt: lerp3(a.tgt, b.tgt, t),
    fov: lerp(a.fov, b.fov, t),
    rot: lerp3(a.rot, b.rot, t),
    pos: lerp3(a.pos, b.pos, t),
  };
}

export function getStageId(p: number): StageId {
  if (p < 0.12) return 'hero';
  if (p < 0.26) return 'finishes';
  if (p < 0.44) return 'controls';
  if (p < 0.58) return 'canopy';
  if (p < 0.72) return 'detach';
  if (p < 0.88) return 'exploded';
  return 'case';
}

export function computeChoreography(rawProgress: number): ChoreographedState {
  const p = clamp01(rawProgress);
  const k = sampleKeyframes(p);

  // Auto colorway morph strictly across 5 finishes during Stage 2 (0.12 -> 0.26)
  let autoFinishCursor = 0;
  if (p >= 0.12 && p <= 0.26) {
    autoFinishCursor = ((p - 0.12) / 0.14) * 4;
  } else if (p > 0.26) {
    // Stay gently on Sky Blue after Stage 2 morph? Or loop cleanly back to Silver -> Sky Blue hero
    autoFinishCursor = 2; // Sky Blue iconic anodized aluminum contrast for macro & Smart Case!
  }

  // Digital Crown spins cleanly across Stage 3 macro zoom
  const crownAngle = p < 0.26 ? 0 : p > 0.46 ? Math.PI * 3.5 : seg(p, 0.28, 0.43) * Math.PI * 3.5;

  // Stage 5: Ear cushions detach smoothly, pause to inspect honeycomb baffle, then magnetically snap back!
  let detachAmount = 0;
  if (p > 0.59 && p < 0.72) {
    if (p < 0.645) {
      detachAmount = ease((p - 0.59) / 0.055);
    } else if (p < 0.675) {
      detachAmount = 1.0;
    } else {
      detachAmount = 1.0 - magneticSnap((p - 0.675) / 0.042);
    }
  }

  // Stage 6: 6-layer horizontal engineering explosion + subtle cutaway outer shell
  const explodeAmount = windowPulse(p, 0.725, 0.77, 0.835, 0.875);

  // Stage 7: Ear cups swivel flat for detached showcase (Stage 5) and Smart Case entry (Stage 7)
  const detachSwivel = windowPulse(p, 0.575, 0.618, 0.70, 0.735);
  const caseSwivel = seg(p, 0.875, 0.912);
  const cupSwivel = Math.max(detachSwivel, caseSwivel);

  // Classic inward V-taper tilt when worn; straightens vertically when flat or exploded
  const flatFactor = Math.max(cupSwivel, explodeAmount);
  const cupTilt = lerp(0.255, 0.0, flatFactor);

  // Smart Case rises smoothly open, headphones glide downward inside, flap folds shut cleanly!
  const caseEnter = seg(p, 0.885, 0.925);
  const caseOpacity = seg(p, 0.885, 0.915);
  const caseY = lerp(-1.15, 0.0, caseEnter);

  // Headphones start lifted cleanly above open Smart Case, glide down into exact seating (`offsetY = 0`)
  const liftBeforeInsert = windowPulse(p, 0.88, 0.918, 0.918, 0.962);
  const headsetOffsetY = liftBeforeInsert * 0.98;

  // Magnetic top flap starts open (-102° / 1.78 rad) while headphones drop in, folds shut cleanly over seam!
  const flapOpenAngle = caseOpacity > 0.01 ? lerp(1.78, 0.0, seg(p, 0.955, 0.992)) : 1.78;

  // Dark neutral studio stage behind exploded view matching `cef2069f.jpg`
  const darkStageAmount = windowPulse(p, 0.715, 0.75, 0.855, 0.892);

  // Soft shadow fades cleanly during extreme macro & exploded view
  const shadowOpacity =
    0.42 *
    (1 - windowPulse(p, 0.27, 0.31, 0.55, 0.59)) *
    (1 - explodeAmount * 0.92);

  // Precision SVG Leader Line Opacities
  const callouts: CalloutState = {
    crown: windowPulse(p, 0.315, 0.34, 0.41, 0.438),
    noiseControl: windowPulse(p, 0.325, 0.35, 0.41, 0.438),
    canopy: windowPulse(p, 0.465, 0.49, 0.525, 0.55),
    shell: windowPulse(p, 0.762, 0.785, 0.822, 0.844),
    chassis: windowPulse(p, 0.766, 0.789, 0.822, 0.844),
    electronics: windowPulse(p, 0.77, 0.793, 0.822, 0.844),
    driver: windowPulse(p, 0.774, 0.797, 0.822, 0.844),
    baffle: windowPulse(p, 0.778, 0.801, 0.822, 0.844),
    cushion: windowPulse(p, 0.782, 0.805, 0.822, 0.844),
  };

  return {
    stage: getStageId(p),
    cameraPos: k.cam,
    cameraTarget: k.tgt,
    fov: k.fov,
    headsetRot: k.rot,
    headsetPos: k.pos,
    cupSwivel,
    cupTilt,
    crownAngle,
    detachAmount,
    explodeAmount,
    caseY,
    caseOpacity,
    flapOpenAngle,
    headsetOffsetY,
    shadowOpacity,
    darkStageAmount,
    autoFinishCursor,
    callouts,
  };
}
