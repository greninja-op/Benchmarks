/* Master scroll timeline for Submariner 126613LB — single normalized progress p in [0,1].
 * Canonical phases per brief pp.3-13. All mechanical states derive from p so reverse scroll + random seek work.
 * Separate elapsed-time clock drives ambient motion (seconds hand, water, caustics).
 */

export type MechanicalState =
  | 'NORMAL_TIMEKEEPING' | 'DATE_SETTING' | 'CROWN_UNSCREWING'
  | 'TIME_SETTING' | 'CROWN_RESEALING' | 'BEZEL_ADJUSTMENT'
  | 'EXPLODED_INSPECTION' | 'REASSEMBLY' | 'LUME_DISPLAY'
  | 'PRE_DIVE' | 'WATER_ENTRY' | 'UNDERWATER' | 'FINALE';

export interface PhaseDef { id: string; start: number; end: number; state: MechanicalState; title: string; copy: string }

export const PHASES: PhaseDef[] = [
  { id: 'arrival', start: 0.0, end: 0.10, state: 'NORMAL_TIMEKEEPING', title: 'Arrival in the studio', copy: 'Dry white studio. The horizontal watch rises into the hero, crown centred.' },
  { id: 'date', start: 0.10, end: 0.18, state: 'DATE_SETTING', title: 'Date / sapphire optics', copy: 'Cyclops macro. Staged quick-set: 28 → 29 → 30. Dial stays fixed.' },
  { id: 'crown', start: 0.18, end: 0.30, state: 'TIME_SETTING', title: 'Crown / time adjustment', copy: 'Unscrew, pull, halt seconds, linked hour/minute response, reseal.' },
  { id: 'bezel', start: 0.30, end: 0.36, state: 'BEZEL_ADJUSTMENT', title: 'Ceramic bezel', copy: 'Unidirectional rotation in discrete clicks. Navy → white transition.' },
  { id: 'explode-front', start: 0.36, end: 0.49, state: 'EXPLODED_INSPECTION', title: 'Anatomy / front explosion', copy: 'Axial separation in white engineering studio. Full bracelet stays visible.' },
  { id: 'explode-rear', start: 0.49, end: 0.59, state: 'REASSEMBLY', title: 'Rear architecture / reassembly', copy: 'Rotor, bridges, barrel, gear train. Reverse along original paths.' },
  { id: 'lume', start: 0.59, end: 0.72, state: 'LUME_DISPLAY', title: 'Chromalight', copy: 'White → charcoal → black. Only inserts emit ice-blue #56CFFF.' },
  { id: 'predive', start: 0.72, end: 0.80, state: 'PRE_DIVE', title: 'Before the dive', copy: 'Dry watch suspended above a calm plane. Visible air gap — no droplets.' },
  { id: 'impact', start: 0.80, end: 0.87, state: 'WATER_ENTRY', title: 'Moment of impact', copy: 'Sealed watch crosses the surface: crown splash, ripples, bubble trail.' },
  { id: 'depth', start: 0.87, end: 0.95, state: 'UNDERWATER', title: 'Depth / performance', copy: '300 m / 1,000 ft. Caustics, fog, calming water. Cinematic rating, not a pressure test.' },
  { id: 'finale', start: 0.95, end: 1.0, state: 'FINALE', title: 'Final signature', copy: 'Upright front-on. SUBMARINER typography. Seconds + caustics stay alive.' },
];

export function phaseAt(p: number): PhaseDef {
  for (const ph of PHASES) if (p >= ph.start && p <= ph.end + 1e-6) return ph;
  return PHASES[PHASES.length - 1];
}
export function mechStateAt(p: number): MechanicalState {
  if (p < 0.10) return 'NORMAL_TIMEKEEPING';
  if (p < 0.18) return 'DATE_SETTING';
  if (p < 0.21) return 'CROWN_UNSCREWING';
  if (p < 0.28) return 'TIME_SETTING';
  if (p < 0.30) return 'CROWN_RESEALING';
  if (p < 0.36) return 'BEZEL_ADJUSTMENT';
  if (p < 0.52) return 'EXPLODED_INSPECTION';
  if (p < 0.59) return 'REASSEMBLY';
  if (p < 0.72) return 'LUME_DISPLAY';
  if (p < 0.80) return 'PRE_DIVE';
  if (p < 0.87) return 'WATER_ENTRY';
  if (p < 0.95) return 'UNDERWATER';
  return 'FINALE';
}

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const smooth = (t: number) => t * t * (3 - 2 * t);
export function band(p: number, a: number, b: number): number {
  if (p <= a) return 0; if (p >= b) return 1; return smooth((p - a) / (b - a));
}
/** Explosion amount 0 assembled → 1 full, up then back down across 0.36–0.59 */
export function explodeAmount(p: number): number {
  if (p < 0.36) return 0;
  if (p < 0.46) return smooth((p - 0.36) / 0.10);
  if (p < 0.52) return 1;
  if (p < 0.59) return 1 - smooth((p - 0.52) / 0.07);
  return 0;
}
/** Crown travel 0 sealed → 1 unscrewed → 2 pulled (setting). Returns {spin, pull} */
export function crownAt(p: number): { spin: number; pull: number; setting: boolean } {
  if (p < 0.18) return { spin: 0, pull: 0, setting: false };
  if (p < 0.21) { const t = smooth((p - 0.18) / 0.03); return { spin: t * Math.PI * 4, pull: t * 0.35, setting: false }; }
  if (p < 0.23) { const t = smooth((p - 0.21) / 0.02); return { spin: Math.PI * 4, pull: 0.35 + t * 0.65, setting: t > 0.5 }; }
  if (p < 0.28) return { spin: Math.PI * 4 + (p - 0.23) * 220, pull: 1, setting: true };
  if (p < 0.30) { const t = smooth((p - 0.28) / 0.02); return { spin: Math.PI * 4 + 0.05 * 220 * (1 - t), pull: 1 - t, setting: false }; }
  return { spin: 0, pull: 0, setting: false };
}
/** Date disc index: 0 → 28, 1 → 29, 2 → 30 within 0.10–0.18 */
export function dateIndexAt(p: number): number {
  if (p < 0.13) return 0;
  if (p < 0.15) return smooth((p - 0.13) / 0.02);
  if (p < 0.155) return 1;
  if (p < 0.175) return 1 + smooth((p - 0.155) / 0.02);
  return 2;
}
/** Bezel rotation (radians, CCW positive) across 0.30–0.36 in discrete clicks */
export function bezelAt(p: number): number {
  if (p < 0.30) return 0;
  if (p > 0.36) return (Math.PI * 2) / 120 * 18; // 18 clicks ≈ 54°; dial stays fixed
  const t = (p - 0.30) / 0.06;
  const clicks = Math.floor(t * 18 + 1e-4);
  const frac = t * 18 - clicks;
  const eased = clicks + smooth(Math.min(1, frac * 3));
  return (Math.PI * 2 / 120) * Math.min(18, eased);
}
/** Lume intensity 0 → 1 across 0.59–0.72 */
export function lumeAt(p: number): number {
  if (p < 0.59) return 0;
  if (p < 0.67) return smooth((p - 0.59) / 0.08);
  if (p < 0.70) return 1;
  if (p < 0.72) return 1 - smooth((p - 0.70) / 0.02) * 0.9;
  return 0.05;
}
/** Water: surface y + watch immersion 0 dry → 1 submerged */
export function waterAt(p: number): { surfaceVisible: boolean; immersion: number; turbulence: number } {
  if (p < 0.75) return { surfaceVisible: false, immersion: 0, turbulence: 0 };
  if (p < 0.80) return { surfaceVisible: true, immersion: 0, turbulence: 0 };
  if (p < 0.87) return { surfaceVisible: true, immersion: smooth((p - 0.80) / 0.07), turbulence: Math.sin((p - 0.80) / 0.07 * Math.PI) };
  return { surfaceVisible: true, immersion: 1, turbulence: Math.max(0, 1 - (p - 0.87) / 0.06) * 0.7 };
}
/** Environment background lerp stops */
export function envAt(p: number): { top: string; bottom: string; fog: number; exposure: number } {
  // stops: 0 white, .18 blue #102B46, .30 navy #081C30, .36 white #F7F8FA, .59 white, .67 black, .72 light, .80 air #DAE8F2, .87 ocean, 1 deep
  if (p < 0.10) return { top: '#F5F7FA', bottom: '#C4DCEB', fog: 0.0, exposure: 1.05 };
  if (p < 0.18) return { top: '#1b3f63', bottom: '#102B46', fog: 0.1, exposure: 1.0 };
  if (p < 0.30) return { top: '#0e2438', bottom: '#081C30', fog: 0.12, exposure: 1.0 };
  if (p < 0.36) return { top: '#a9bed2', bottom: '#F7F8FA', fog: 0.02, exposure: 1.05 };
  if (p < 0.59) return { top: '#ffffff', bottom: '#eef1f4', fog: 0.0, exposure: 1.05 };
  if (p < 0.63) return { top: '#3a4552', bottom: '#101820', fog: 0.2, exposure: 0.8 };
  if (p < 0.67) return { top: '#05090d', bottom: '#02060A', fog: 0.35, exposure: 0.6 };
  if (p < 0.72) return { top: '#0a1218', bottom: '#02060A', fog: 0.3, exposure: 0.7 };
  if (p < 0.80) return { top: '#DAE8F2', bottom: '#9db9cf', fog: 0.05, exposure: 1.05 };
  if (p < 0.87) return { top: '#cfe3f2', bottom: '#0B4770', fog: 0.25, exposure: 1.0 };
  if (p < 0.95) return { top: '#07518A', bottom: '#062a45', fog: 0.5, exposure: 0.95 };
  return { top: '#0a3a5c', bottom: '#031B2C', fog: 0.55, exposure: 0.95 };
}

// Deterministic checkpoint list for QA capture
export const CHECKPOINTS = [0, 0.03, 0.06, 0.10, 0.12, 0.14, 0.16, 0.18, 0.21, 0.23, 0.26, 0.28, 0.30, 0.32, 0.34, 0.36, 0.39, 0.42, 0.46, 0.49, 0.52, 0.55, 0.58, 0.59, 0.63, 0.67, 0.70, 0.72, 0.75, 0.77, 0.80, 0.82, 0.84, 0.87, 0.90, 0.93, 0.95, 0.97, 0.99, 1.0];
