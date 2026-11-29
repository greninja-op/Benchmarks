/**
 * Small, dependency-free numeric helpers used by the timeline, mechanics and
 * rendering layers. Everything here is deterministic and allocation-free.
 */

export const clamp = (v: number, min = 0, max = 1): number => (v < min ? min : v > max ? max : v);

export const clamp01 = (v: number): number => clamp(v, 0, 1);

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Normalised position of `v` inside [a, b]; clamped to 0..1. */
export const normalize = (v: number, a: number, b: number): number => (b === a ? 0 : clamp01((v - a) / (b - a)));

export const smoothstep = (t: number): number => {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
};

export const smootherstep = (t: number): number => {
  const x = clamp01(t);
  return x * x * x * (x * (x * 6 - 15) + 10);
};

export const easeOutCubic = (t: number): number => 1 - Math.pow(1 - clamp01(t), 3);
export const easeInCubic = (t: number): number => Math.pow(clamp01(t), 3);
export const easeInOutCubic = (t: number): number => {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};
export const easeOutExpo = (t: number): number => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * clamp01(t)));
export const easeInOutSine = (t: number): number => -(Math.cos(Math.PI * clamp01(t)) - 1) / 2;

/** Fade in over [a,b], out over [c,d]. Returns 0..1. */
export const window4 = (v: number, a: number, b: number, c: number, d: number): number =>
  xfade(normalize(v, a, b), normalize(v, c, d));

const xfade = (inn: number, out: number): number => smoothstep(inn) * (1 - smoothstep(out));

/** Frame-rate independent exponential damping. `lambda` ~ 6..14 for scroll smoothing. */
export const damp = (current: number, target: number, lambda: number, dt: number): number =>
  current + (target - current) * (1 - Math.exp(-lambda * dt));

/** Linear interpolation between fixed [in, out] pairs for time-based ramps. */
export const ramp = (v: number, a: number, b: number): number => normalize(v, a, b);

/** Shortest signed angular difference, result in (-PI, PI]. */
export const angleDelta = (from: number, to: number): number => {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
};

/** Deterministic PRNG (mulberry32). Used for seeded particles, gradients and text layout. */
export const mulberry32 = (seed: number): (() => number) => {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

export type Keyframe = readonly [p: number, value: number];

/**
 * C1-continuous scalar track (piecewise cubic Hermite through keyframes).
 * Used for camera paths, watch poses and every continuous property of the master
 * timeline. Evaluates deterministically, so arbitrary seeking (forward, backward,
 * random) is guaranteed to produce identical values.
 */
export class Track {
  private readonly ps: number[];
  private readonly vs: number[];
  private readonly ms: number[];

  constructor(keys: readonly Keyframe[]) {
    if (keys.length === 0) throw new Error("Track requires at least one keyframe");
    this.ps = keys.map((k) => k[0]);
    this.vs = keys.map((k) => k[1]);
    this.ms = new Array(keys.length).fill(0);
    for (let i = 0; i < keys.length; i++) {
      const prev = Math.max(0, i - 1);
      const next = Math.min(keys.length - 1, i + 1);
      const dp = this.ps[next]! - this.ps[prev]!;
      this.ms[i] = dp <= 1e-9 ? 0 : (this.vs[next]! - this.vs[prev]!) / dp;
    }
    // flat tangents at the ends avoid overshoot beyond the authored range
    this.ms[0] = 0;
    this.ms[this.ms.length - 1] = 0;
  }

  sample(p: number): number {
    const ps = this.ps;
    const vs = this.vs;
    const n = ps.length;
    if (n === 1 || p <= ps[0]!) return vs[0]!;
    if (p >= ps[n - 1]!) return vs[n - 1]!;
    let lo = 0;
    let hi = n - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (ps[mid]! <= p) lo = mid;
      else hi = mid;
    }
    const p0 = ps[lo]!;
    const p1 = ps[hi]!;
    const h = p1 - p0;
    const t = (p - p0) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    const h00 = 2 * t3 - 3 * t2 + 1;
    const h10 = t3 - 2 * t2 + t;
    const h01 = -2 * t3 + 3 * t2;
    const h11 = t3 - t2;
    return h00 * vs[lo]! + h10 * h * this.ms[lo]! + h01 * vs[hi]! + h11 * h * this.ms[hi]!;
  }
}

/** Convenience: build a Track from [p, value] tuples. */
export const track = (keys: readonly Keyframe[]): Track => new Track(keys);

/** Interpolate through sparse keyed states with smootherstep easing. */
export const sampleKeyed = <T extends { p: number }>(
  keys: readonly T[],
  p: number,
  blend: (a: T, b: T, t: number, out: T) => void,
  out: T,
): T => {
  const n = keys.length;
  if (p <= keys[0]!.p || n === 1) {
    blend(keys[0]!, keys[0]!, 0, out);
    return out;
  }
  if (p >= keys[n - 1]!.p) {
    blend(keys[n - 1]!, keys[n - 1]!, 0, out);
    return out;
  }
  for (let i = 0; i < n - 1; i++) {
    const a = keys[i]!;
    const b = keys[i + 1]!;
    if (p >= a.p && p <= b.p) {
      blend(a, b, smootherstep(normalize(p, a.p, b.p)), out);
      return out;
    }
  }
  blend(keys[n - 1]!, keys[n - 1]!, 0, out);
  return out;
};

/** Format a normalized progress value like the QA manifests expect: 0.437 -> "0.437". */
export const fmtProgress = (p: number): string => clamp01(p).toFixed(3);

