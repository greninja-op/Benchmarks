/**
 * AirPods Max Smart Case — procedural soft-touch microfiber case.
 * -----------------------------------------------------------------
 * Contract: createSmartCase(materials) -> { group, flap, flapClosedRotation,
 * flapOpenRotation, anchors:{flap,shell}, bounds:{width,height,depth} }
 *
 * Local space: origin at the case centre, front face +Z, +Y up, 1 unit = 1 cm.
 *
 * Construction (all custom parametric surfaces, no external assets):
 *   • seam curve  — closed silhouette of the widest section (max width).
 *   • front shell — height-field dome with a centre fold: narrow raised spine
 *                   flanked by two crease grooves, two big cup lobes either
 *                   side, top slot region and bottom V notch.
 *   • side band   — loft from the seam backwards/inwards to the mouth rim,
 *                   finishing in a rolled lip (rounded shell edge).
 *   • rim trim    — hairline colour-matched trim band inside the rolled lip.
 *   • lining      — inner cavity surface (wall thickness) + inner band, so the
 *                   case is hollow with an open back; lining shows through the
 *                   bottom notch.
 *   • flap        — padded panel conformal to the front shell (raised ~0.3 cm),
 *                   rounded hem all round, hidden underside, stitched border.
 *   • lining rim  — light inner-lining rim visible along the underside of each
 *                   lobe (rolled lining lip tucked under a trim welt).
 *
 * Only the shared materials passed in are used: caseBody, caseFlap, caseLining,
 * caseTrim, caseStitch. Nothing is cloned or recoloured and no DOM is touched.
 */

import * as THREE from 'three';

/* ================================================================== */
/*  shape tunables                                                     */
/* ================================================================== */

const HALF_W = 8.6;          // half width at the seam  -> width 17.2
const SEAM_Z = -0.02;        // z of the max-width seam ring
const DOME = 2.12;           // front dome amplitude
const BAND_OFF = 0.42;       // 2D inward offset of the side band at the mouth
const BAND_DEPTH = 2.12;     // z travel of the side band
const RIM_R = 0.12;          // rolled mouth lip radius
const WALL = 2 * RIM_R;      // shell wall thickness (== 2 * lip radius)
const BAND_RINGS = 10;
const FOLD_RINGS = 3;        // body side of the rolled lip
const TRIM_RINGS = 3;        // caseTrim hairline inside the lip
const INNER_RINGS = 8;

const FLAP_TOP = 5.13;
const FLAP_BOT = -0.27;
const FLAP_W = 7.40;
const FLAP_H = FLAP_TOP - FLAP_BOT;      // 5.40
const FLAP_CY = (FLAP_TOP + FLAP_BOT) / 2;
const FLAP_R_TOP = 0.62;
const FLAP_R_BOT = 1.30;
const HINGE_Y = FLAP_TOP;
const HINGE_Z = 0.17;
const FLAP_OPEN = -Math.PI * 0.62;

/* ================================================================== */
/*  maths helpers                                                      */
/* ================================================================== */

const clamp01 = (t) => (t < 0 ? 0 : t > 1 ? 1 : t);
const mix = (a, b, t) => a + (b - a) * t;
const ss = (t) => { const x = clamp01(t); return x * x * (3 - 2 * x); };

/** Fritsch–Carlson monotone cubic interpolation through [[x,y], ...]. */
function monotoneSpline(pts) {
  const n = pts.length;
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const h = new Array(n - 1);
  const d = new Array(n - 1);
  for (let i = 0; i < n - 1; i++) {
    h[i] = xs[i + 1] - xs[i];
    d[i] = (ys[i + 1] - ys[i]) / h[i];
  }
  const m = new Array(n);
  m[0] = 0;
  m[n - 1] = 0;
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) { m[i] = 0; continue; }
    const w1 = 2 * h[i] + h[i - 1];
    const w2 = h[i] + 2 * h[i - 1];
    m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]);
  }
  return function (x) {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0;
    while (i < n - 2 && x > xs[i + 1]) i++;
    const t = (x - xs[i]) / h[i];
    const t2 = t * t;
    const t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i]
      + (t3 - 2 * t2 + t) * h[i] * m[i]
      + (-2 * t3 + 3 * t2) * ys[i + 1]
      + (t3 - t2) * h[i] * m[i + 1];
  };
}

/* ================================================================== */
/*  silhouette (seam curve) — smooth even functions of |x|             */
/* ================================================================== */

/** C2 clamped cubic spline (natural-curvature continuity, given end slopes). */
function clampedSpline(pts, m0, mN) {
  const n = pts.length;
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const h = new Array(n - 1);
  const d = new Array(n - 1);
  for (let i = 0; i < n - 1; i++) {
    h[i] = xs[i + 1] - xs[i];
    d[i] = (ys[i + 1] - ys[i]) / h[i];
  }
  // second derivatives M_i via Thomas algorithm
  const a = new Array(n).fill(0);
  const bb = new Array(n).fill(0);
  const c = new Array(n).fill(0);
  const r = new Array(n).fill(0);
  bb[0] = 2;
  c[0] = 1;
  r[0] = (6 / h[0]) * (d[0] - m0);
  for (let i = 1; i < n - 1; i++) {
    a[i] = h[i - 1];
    bb[i] = 2 * (h[i - 1] + h[i]);
    c[i] = h[i];
    r[i] = 6 * (d[i] - d[i - 1]);
  }
  a[n - 1] = 1;
  bb[n - 1] = 2;
  r[n - 1] = (6 / h[n - 2]) * (mN - d[n - 2]);
  const cp = new Array(n);
  const rp = new Array(n);
  cp[0] = c[0] / bb[0];
  rp[0] = r[0] / bb[0];
  for (let i = 1; i < n; i++) {
    const den = bb[i] - a[i] * cp[i - 1];
    cp[i] = c[i] / den;
    rp[i] = (r[i] - a[i] * rp[i - 1]) / den;
  }
  const M = new Array(n);
  M[n - 1] = rp[n - 1];
  for (let i = n - 2; i >= 0; i--) M[i] = rp[i] - cp[i] * M[i + 1];
  return function (x) {
    if (x <= xs[0]) return ys[0] + m0 * (x - xs[0]);
    if (x >= xs[n - 1]) return ys[n - 1] + mN * (x - xs[n - 1]);
    let i = 0;
    while (i < n - 2 && x > xs[i + 1]) i++;
    const hh = h[i];
    const xx = x - xs[i];
    const h1 = hh - xx;
    return (M[i] * h1 * h1 * h1 + M[i + 1] * xx * xx * xx) / (6 * hh)
      + (ys[i] - (M[i] * hh * hh) / 6) * (h1 / hh)
      + (ys[i + 1] - (M[i + 1] * hh * hh) / 6) * (xx / hh);
  };
}

const topFn = clampedSpline([
  [0, 5.06], [2.0, 5.06], [3.6, 5.02], [4.8, 4.92], [5.8, 4.70],
  [6.6, 4.32], [7.3, 3.74], [7.9, 2.98], [8.3, 2.00], [8.5, 1.15],
  [8.6, 0.55],
], 0, -8.5);

const botFn = clampedSpline([
  [0, -2.96], [0.3, -3.02], [0.6, -3.28], [0.95, -3.72], [1.3, -4.18],
  [1.7, -4.62], [2.2, -4.98], [2.9, -5.18], [3.7, -5.24], [4.6, -5.18],
  [5.4, -4.96], [6.1, -4.58], [6.8, -4.02], [7.4, -3.30], [7.9, -2.52],
  [8.3, -1.85], [8.5, -1.55], [8.6, -1.25],
], 0, 7.5);

function yTop(x) { return topFn(Math.min(Math.abs(x), HALF_W)); }
function yBot(x) { return botFn(Math.min(Math.abs(x), HALF_W)); }

/* lateral dome profile: author the profile directly, then divide out the
   rounded-edge falloff so the spline itself stays gentle.                 */
function profileFromTargets(targets) {
  const q = targets.map(([a, p]) => {
    const u = Math.min(a / HALF_W, 0.9997);
    return [a, p / Math.sqrt(1 - u * u)];
  });
  if (q[q.length - 1][0] < HALF_W) q.push([HALF_W, q[q.length - 1][1] * 0.55]);
  return monotoneSpline(q);
}

const qCrease = profileFromTargets([
  [0.0, 0.410], [0.09, 0.402], [0.20, 0.362], [0.30, 0.292], [0.40, 0.278],
  [0.52, 0.290], [0.70, 0.330], [1.00, 0.415], [1.5, 0.560], [2.1, 0.730],
  [2.8, 0.870], [3.5, 0.955], [4.2, 1.000], [5.0, 0.992], [5.8, 0.920],
  [6.6, 0.780], [7.3, 0.560], [7.9, 0.335], [8.3, 0.180], [8.5, 0.090],
]);
const qSmooth = profileFromTargets([
  [0.0, 0.400], [0.7, 0.402], [1.3, 0.460], [2.0, 0.590], [2.8, 0.760],
  [3.5, 0.900], [4.2, 0.995], [5.0, 1.000], [5.8, 0.940], [6.6, 0.800],
  [7.3, 0.570], [7.9, 0.340], [8.3, 0.180], [8.5, 0.090],
]);

const V_WARP = 0.918;
const V_POW = 0.62;

function latProfile(a, smooth) {
  const u = Math.min(Math.abs(a), HALF_W) / HALF_W;
  const q = smooth ? qSmooth(Math.abs(a)) : qCrease(Math.abs(a));
  return q * Math.sqrt(Math.max(0, 1 - u * u));
}

function vertProfile(v) {
  const w = Math.pow(clamp01(v), V_WARP);
  return Math.pow(Math.sin(Math.PI * w), V_POW);
}

/** height-field z of the front dome at world (x,y). */
function frontZ(x, y) {
  const yb = yBot(x);
  const yt = yTop(x);
  const v = (y - yb) / (yt - yb);
  return SEAM_Z + DOME * latProfile(x, false) * vertProfile(v);
}

/** smooth reference surface used to lay the flap on (no crease detail). */
function referenceZ(x, y) {
  const yb = yBot(x);
  const yt = yTop(x);
  const over = y - yt;
  const v = clamp01((y - yb) / (yt - yb));
  let z = SEAM_Z + DOME * latProfile(x, true) * vertProfile(v);
  if (over > 0) z = mix(z, SEAM_Z, ss(over / 0.42));
  if (y < yb) z = mix(z, SEAM_Z, ss((yb - y - 0.0) / 0.42));
  return z;
}

/* ================================================================== */
/*  generic mesh accumulation                                          */
/* ================================================================== */

class Builder {
  constructor() { this.pos = []; this.idx = []; }
  v(x, y, z) { this.pos.push(x, y, z); return this.pos.length / 3 - 1; }
  tri(a, b, c) { this.idx.push(a, b, c); }
  quad(a, b, c, d) { this.idx.push(a, b, c, b, d, c); }
  quadFlip(a, b, c, d) { this.idx.push(a, c, b, b, c, d); }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setIndex(this.idx);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }
}

/* ================================================================== */
/*  x sampling (clustered at centre fold, lobe peaks and outer edge)   */
/* ================================================================== */

function buildXs() {
  // pieces over |x|; generous density at the centre fold and at the edge.
  const pieces = [
    [0.0, 0.55, 24], [0.55, 1.80, 14], [1.80, 3.20, 12],
    [3.20, 5.60, 13], [5.60, 7.40, 17], [7.40, 8.20, 15], [8.20, 8.60, 14],
  ];
  const half = [0];
  for (const [a0, a1, n] of pieces) {
    for (let i = 1; i <= n; i++) half.push(a0 + (a1 - a0) * (i / n));
  }
  const xs = [];
  for (let i = half.length - 1; i >= 1; i--) xs.push(-half[i]);
  for (let i = 0; i < half.length; i++) xs.push(half[i]);
  return xs;
}

/* ================================================================== */
/*  outer shell: front patch + side band + rolled lip                  */
/* ================================================================== */

function buildOuterShell() {
  const xs = buildXs();
  const NX = xs.length - 1;
  const NV = 40;
  const vs = [];
  for (let j = 0; j <= NV; j++) vs.push(0.5 - 0.5 * Math.cos((Math.PI * j) / NV));

  const b = new Builder();
  const grid = [];
  for (let i = 0; i <= NX; i++) {
    const x = xs[i];
    const yb = yBot(x);
    const yt = yTop(x);
    const row = [];
    for (let j = 0; j <= NV; j++) {
      const y = yb + vs[j] * (yt - yb);
      row.push(b.v(x, y, frontZ(x, y)));
    }
    grid.push(row);
  }
  // front patch triangles (normals +Z)
  for (let i = 0; i < NX; i++) {
    for (let j = 0; j < NV; j++) {
      b.quad(grid[i][j], grid[i + 1][j], grid[i][j + 1], grid[i + 1][j + 1]);
    }
  }

  /* ---- boundary loop, CCW seen from +Z --------------------------- */
  const loop = [];
  for (let i = 0; i <= NX; i++) loop.push(grid[i][0]);
  for (let j = 1; j <= NV; j++) loop.push(grid[NX][j]);
  for (let i = NX - 1; i >= 0; i--) loop.push(grid[i][NV]);
  for (let j = NV - 1; j >= 1; j--) loop.push(grid[0][j]);
  const L = loop.length;

  const loopXY = [];
  for (let k = 0; k < L; k++) {
    const p = loop[k];
    loopXY.push([b.pos[p * 3], b.pos[p * 3 + 1]]);
  }
  // mitered inward normal per loop vertex (CCW loop -> inward = (-ty, tx))
  const inN = [];
  for (let k = 0; k < L; k++) {
    const p = loopXY[(k - 1 + L) % L];
    const q = loopXY[(k + 1) % L];
    const tp = norm2(loopXY[k][0] - p[0], loopXY[k][1] - p[1]);
    const tn = norm2(q[0] - loopXY[k][0], q[1] - loopXY[k][1]);
    let a = [-tp[1], tp[0]];
    let c = [-tn[1], tn[0]];
    let nx = a[0] + c[0];
    let ny = a[1] + c[1];
    const nl = Math.hypot(nx, ny) || 1;
    nx /= nl; ny /= nl;
    const cosHalf = Math.max(0.30, nx * a[0] + ny * a[1]);
    inN.push([nx / cosHalf, ny / cosHalf]);
  }

  /** ring of the shell at (2D inward offset, z), built on the seam loop */
  function ring(off, z) {
    const r = [];
    for (let k = 0; k < L; k++) {
      r.push(b.v(loopXY[k][0] + inN[k][0] * off, loopXY[k][1] + inN[k][1] * off, z));
    }
    return r;
  }

  let prev = loop;
  const ringAppend = (next) => {
    for (let k = 0; k < L; k++) {
      const k1 = (k + 1) % L;
      b.tri(prev[k], next[k], next[k1]);
      b.tri(prev[k], next[k1], prev[k1]);
    }
    prev = next;
  };

  /* ---- side band ------------------------------------------------- */
  for (let r = 1; r <= BAND_RINGS; r++) {
    const w = r / BAND_RINGS;
    const off = BAND_OFF * Math.pow(ss(w), 2.0);
    const z = SEAM_Z - BAND_DEPTH * Math.pow(w, 0.92);
    ringAppend(ring(off, z));
  }
  /* ---- rolled lip : semicircular fold --------------------------- */
  const bandOff = BAND_OFF;
  const bandZ = SEAM_Z - BAND_DEPTH;
  const foldRing = (phi) => ring(bandOff + RIM_R * (1 - Math.cos(phi)), bandZ - RIM_R * Math.sin(phi));
  for (let r = 1; r <= FOLD_RINGS; r++) {
    ringAppend(foldRing((Math.PI * 0.47 * r) / FOLD_RINGS));
  }
  /* ---- hairline trim inside the lip ----------------------------- */
  const trimStart = Math.PI * 0.47;
  const tb = new Builder();
  const trimVertex = (phi) => {
    const rr = [];
    for (let k = 0; k < L; k++) {
      const off = bandOff + RIM_R * (1 - Math.cos(phi));
      const z = bandZ - RIM_R * Math.sin(phi);
      rr.push(tb.v(loopXY[k][0] + inN[k][0] * off, loopXY[k][1] + inN[k][1] * off, z));
    }
    return rr;
  };
  let tPrev = trimVertex(trimStart);
  for (let r = 1; r <= TRIM_RINGS; r++) {
    const phi = mix(trimStart, Math.PI, r / TRIM_RINGS);
    const next = trimVertex(phi);
    for (let k = 0; k < L; k++) {
      const k1 = (k + 1) % L;
      tb.tri(tPrev[k], next[k], next[k1]);
      tb.tri(tPrev[k], next[k1], tPrev[k1]);
    }
    tPrev = next;
  }

  return {
    bodyGeometry: b.geometry(),
    trimGeometry: tb.geometry(),
    loopXY,
    inN,
    L,

  };
}

function norm2(x, y) {
  const l = Math.hypot(x, y) || 1;
  return [x / l, y / l];
}

/* ================================================================== */
/*  inner lining (cavity walls + inner front)                          */
/* ================================================================== */

function buildLining(shell) {
  const { loopXY, inN, L } = shell;
  const b = new Builder();

  // ---- inner front patch: outer dome offset inward along its normal ----
  const xs = buildXs();
  const NX = xs.length - 1;
  // coarser rows, same columns
  const NV = 28;
  const vs = [];
  for (let j = 0; j <= NV; j++) vs.push(0.5 - 0.5 * Math.cos((Math.PI * j) / NV));

  const eps = 0.012;
  const surfaceNormal = (x, y) => {
    const dzdx = (frontZClamped(x + eps, y) - frontZClamped(x - eps, y)) / (2 * eps);
    const dzdy = (frontZClamped(x, y + eps) - frontZClamped(x, y - eps)) / (2 * eps);
    const n = new THREE.Vector3(-dzdx, -dzdy, 1).normalize();
    return n;
  };

  const grid = [];
  for (let i = 0; i <= NX; i++) {
    const x = xs[i];
    const yb = yBot(x);
    const yt = yTop(x);
    const row = [];
    for (let j = 0; j <= NV; j++) {
      const y = yb + vs[j] * (yt - yb);
      const z = frontZ(x, y);
      const n = surfaceNormal(x, y);
      row.push(b.v(x - n.x * WALL, y - n.y * WALL, z - n.z * WALL));
    }
    grid.push(row);
  }
  // inner front faces the cavity (-Z): flipped winding
  for (let i = 0; i < NX; i++) {
    for (let j = 0; j < NV; j++) {
      b.quadFlip(grid[i][j], grid[i + 1][j], grid[i][j + 1], grid[i + 1][j + 1]);
    }
  }

  // boundary loop of the inner patch (same order as the outer loop)
  const loop = [];
  for (let i = 0; i <= NX; i++) loop.push(grid[i][0]);
  for (let j = 1; j <= NV; j++) loop.push(grid[NX][j]);
  for (let i = NX - 1; i >= 0; i--) loop.push(grid[i][NV]);
  for (let j = NV - 1; j >= 1; j--) loop.push(grid[0][j]);

  // ---- inner band: from the inner seam back to the mouth rim --------
  let prev = loop;
  for (let r = 1; r <= INNER_RINGS; r++) {
    const w = r / INNER_RINGS;
    const off = WALL + BAND_OFF * Math.pow(ss(w), 2.0);
    const z = SEAM_Z - BAND_DEPTH * Math.pow(w, 0.92);
    const next = [];
    for (let k = 0; k < L; k++) {
      next.push(b.v(
        loopXY[k][0] + inN[k][0] * off,
        loopXY[k][1] + inN[k][1] * off,
        z,
      ));
    }
    // faces the cavity -> flipped winding
    for (let k = 0; k < L; k++) {
      const k1 = (k + 1) % L;
      b.idx.push(prev[k], next[k1], next[k], prev[k], prev[k1], next[k1]);
    }
    prev = next;
  }

  return b.geometry();
}

function frontZClamped(x, y) {
  return frontZ(
    Math.max(-HALF_W, Math.min(HALF_W, x)),
    Math.max(yBot(x), Math.min(yTop(x), y)),
  );
}

/* ================================================================== */
/*  flap — rounded padded panel, conformal to the reference surface    */
/* ================================================================== */

/** closed CCW rounded-rectangle outline sampled uniformly by arc length */
function roundedRectLoop(w, h, rt, rb, samples) {
  const segs = [];
  const push = (x, y) => segs.push([x, y]);
  const arc = (cx, cy, r, a0, a1, n) => {
    for (let i = 0; i <= n; i++) {
      const a = mix(a0, a1, i / n);
      push(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
  };
  const hw = w / 2;
  const hh = h / 2;
  const nA = 6;
  push(-hw + rb, -hh);
  push(hw - rb, -hh);
  arc(hw - rb, -hh + rb, rb, -Math.PI / 2, 0, nA);
  push(hw, hh - rt);
  arc(hw - rt, hh - rt, rt, 0, Math.PI / 2, nA);
  push(-hw + rt, hh);
  arc(-hw + rt, hh - rt, rt, Math.PI / 2, Math.PI, nA);
  push(-hw, -hh + rb);
  arc(-hw + rb, -hh + rb, rb, Math.PI, Math.PI * 1.5, nA);

  // arc-length resample
  const n = segs.length;
  const len = [0];
  for (let i = 1; i <= n; i++) {
    const a = segs[i - 1];
    const c = segs[i % n];
    len.push(len[i - 1] + Math.hypot(c[0] - a[0], c[1] - a[1]));
  }
  const total = len[n];
  const out = [];
  let k = 0;
  for (let s = 0; s < samples; s++) {
    const target = (s / samples) * total;
    while (k < n - 1 && len[k + 1] < target) k++;
    const t = (target - len[k]) / Math.max(1e-9, len[k + 1] - len[k]);
    const a = segs[k];
    const c = segs[(k + 1) % n];
    out.push([mix(a[0], c[0], t), mix(a[1], c[1], t)]);
  }
  return out;
}

const FLAP_PROFILE = [
  [1.000, 0.035],
  [0.994, 0.072],
  [0.984, 0.135],
  [0.972, 0.203],
  [0.959, 0.258],
  [0.945, 0.297],
  [0.931, 0.321],
  [0.918, 0.333],
  [0.906, 0.337],
  [0.897, 0.332],
  [0.890, 0.320],
  [0.883, 0.331],
  [0.874, 0.343],
  [0.855, 0.363],
  [0.825, 0.391],
  [0.780, 0.421],
  [0.720, 0.448],
  [0.645, 0.471],
  [0.560, 0.488],
  [0.465, 0.501],
  [0.360, 0.511],
  [0.250, 0.518],
  [0.140, 0.522],
  [0.050, 0.524],
];

function profileOff(rho) {
  const P = FLAP_PROFILE;
  if (rho >= P[0][0]) return P[0][1];
  for (let i = 1; i < P.length; i++) {
    if (rho >= P[i][0]) {
      const t = (P[i - 1][0] - rho) / (P[i - 1][0] - P[i][0]);
      return mix(P[i - 1][1], P[i][1], t);
    }
  }
  return P[P.length - 1][1];
}

function buildFlap() {
  const outline = roundedRectLoop(FLAP_W, FLAP_H, FLAP_R_TOP, FLAP_R_BOT, 120);
  const nS = outline.length;
  const rings = [];
  for (const [rho, off] of FLAP_PROFILE) {
    const ring = [];
    for (let s = 0; s < nS; s++) {
      const x = outline[s][0] * rho;
      const y = FLAP_CY + outline[s][1] * rho;
      ring.push([x, y, referenceZ(x, y) + off]);
    }
    rings.push(ring);
  }

  const b = new Builder();
  const ringIdx = rings.map((ring) => ring.map(([x, y, z]) => b.v(x, y, z)));

  // outer surface: rings run outward -> inward, outline CCW
  for (let r = 0; r < ringIdx.length - 1; r++) {
    for (let s = 0; s < nS; s++) {
      const s1 = (s + 1) % nS;
      b.tri(ringIdx[r][s], ringIdx[r][s1], ringIdx[r + 1][s]);
      b.tri(ringIdx[r][s1], ringIdx[r + 1][s1], ringIdx[r + 1][s]);
    }
  }
  // centre fan of the top surface
  const last = ringIdx[ringIdx.length - 1];
  const cz = referenceZ(0, FLAP_CY) + 0.5245;
  const cIdx = b.v(0, FLAP_CY, cz);
  for (let s = 0; s < nS; s++) {
    const s1 = (s + 1) % nS;
    b.tri(last[s], cIdx, last[s1]);
  }

  // ---- underside (closes the panel; visible only when the flap is open)
  const underRings = [1.0, 0.78, 0.5, 0.22];
  let prev = ringIdx[0];
  for (let u = 1; u < underRings.length; u++) {
    const rho = underRings[u];
    const next = [];
    for (let s = 0; s < nS; s++) {
      const x = outline[s][0] * rho;
      const y = FLAP_CY + outline[s][1] * rho;
      next.push(b.v(x, y, referenceZ(x, y) + 0.038 + 0.014 * (1 - rho)));
    }
    for (let s = 0; s < nS; s++) {
      const s1 = (s + 1) % nS;
      b.tri(prev[s], prev[s1], next[s]);
      b.tri(prev[s1], next[s1], next[s]);
    }
    prev = next;
  }
  const cu = b.v(0, FLAP_CY, referenceZ(0, FLAP_CY) + 0.058);
  for (let s = 0; s < nS; s++) {
    const s1 = (s + 1) % nS;
    b.tri(prev[s], prev[s1], cu);
  }

  const flapGeo = b.geometry();

  /* ---- stitched border: thin raised thread line on the top surface -- */
  const st = new Builder();
  const suture = roundedRectLoop(FLAP_W, FLAP_H, FLAP_R_TOP, FLAP_R_BOT, 160);
  const NS2 = suture.length;
  const LAT = 5;
  const rowIdx = [];
  for (let s = 0; s < NS2; s++) {
    const p = suture[s];
    // outward normal of the outline
    const pa = suture[(s - 1 + NS2) % NS2];
    const pb = suture[(s + 1) % NS2];
    const t = norm2(pb[0] - pa[0], pb[1] - pa[1]);
    const nOut = [t[1], -t[0]];
    const rho = 0.8900;
    const row = [];
    for (let l = 0; l < LAT; l++) {
      const u = (l / (LAT - 1)) * 2 - 1;     // -1..1 across the thread
      const lat = 0.026 * u;
      const x = p[0] * rho + nOut[0] * lat;
      const y = FLAP_CY + p[1] * rho + nOut[1] * lat;
      const z = referenceZ(x, y) + profileOff(rho) + 0.008 * Math.pow(1 - u * u, 0.75) - 0.0012;
      row.push(st.v(x, y, z));
    }
    rowIdx.push(row);
  }
  for (let s = 0; s < NS2; s++) {
    const s1 = (s + 1) % NS2;
    for (let l = 0; l < LAT - 1; l++) {
      // orientation: outward facing (+normal of flap)
      st.tri(rowIdx[s][l], rowIdx[s][l + 1], rowIdx[s1][l]);
      st.tri(rowIdx[s][l + 1], rowIdx[s1][l + 1], rowIdx[s1][l]);
    }
  }
  const stitchGeo = st.geometry();

  return { flapGeo, stitchGeo };
}

/* ================================================================== */
/*  lining rim crescents (pale lining lip along each lobe underside)   */
/* ================================================================== */

function buildCrests() {
  // path along the bottom contour of one lobe, then mirrored
  const path = [];
  const N = 84;
  const a0 = 1.02;
  const a1 = 6.98;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const a = mix(a0, a1, t);
    const eps = 0.02;
    const slope = (yBot(a + eps) - yBot(a - eps)) / (2 * eps);
    const n = norm2(-slope, 1);                       // inward (upwards) normal
    const d = 1.00 - 0.14 * Math.sin(Math.PI * t);
    path.push([a + n[0] * d, yBot(a) + n[1] * d]);
  }
  // resample by arc length for even spacing
  const resample = (pts, m) => {
    const L = [0];
    for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const total = L[L.length - 1];
    const out = [];
    let k = 0;
    for (let i = 0; i < m; i++) {
      const target = (i / (m - 1)) * total;
      while (k < pts.length - 2 && L[k + 1] < target) k++;
      const t = (target - L[k]) / Math.max(1e-9, L[k + 1] - L[k]);
      out.push([mix(pts[k][0], pts[k + 1][0], t), mix(pts[k][1], pts[k + 1][1], t)]);
    }
    return out;
  };
  const cl = resample(path, 74);
  const M = cl.length;
  const hw = [];
  for (let i = 0; i < M; i++) {
    const s = i / (M - 1);
    hw.push(0.47 * Math.pow(Math.sin(Math.PI * Math.max(0.0001, s)), 0.70));
  }
  // per-point frame (tangent + upper normal)
  const nrm = [];
  for (let i = 0; i < M; i++) {
    const p = cl[Math.max(0, i - 1)];
    const q = cl[Math.min(M - 1, i + 1)];
    const t = norm2(q[0] - p[0], q[1] - p[1]);
    let n = [-t[1], t[0]];
    // pick the side pointing towards the lobe centre
    const dx = 4.2 - cl[i][0], dy = -0.6 - cl[i][1];
    if (n[0] * dx + n[1] * dy < 0) n = [t[1], -t[0]];
    nrm.push(n);
  }

  const ribbon = new Builder();
  const welt = new Builder();
  const ringIdx = [], weltIdx = [];

  for (const sign of [1, -1]) {

    // pale lining lip
    const LAT = 7;
    const grid = [];
    for (let i = 0; i < M; i++) {
      const row = [];
      for (let l = 0; l < LAT; l++) {
        const u = (l / (LAT - 1)) * 2 - 1;
        const x = sign * (cl[i][0] + nrm[i][0] * hw[i] * u);
        const y = cl[i][1] + nrm[i][1] * hw[i] * u;
        const zoff = (0.085 * Math.pow(Math.max(0, 1 - u * u), 0.72) - 0.030) * Math.pow(Math.sin(Math.PI * Math.max(0.0001, i / (M - 1))), 0.55);
        row.push(ribbon.v(x, y, frontZClamped(x, y) + zoff));
      }
      grid.push(row);
    }
    for (let i = 0; i < M - 1; i++) {
      for (let l = 0; l < LAT - 1; l++) {
        const a = grid[i][l], c = grid[i + 1][l], d2 = grid[i][l + 1], e = grid[i + 1][l + 1];
        if (sign > 0) ribbon.quad(a, c, d2, e);
        else ribbon.quad(a, d2, c, e);
      }
    }
    // trim welt over the upper edge of the lip
    const WL = 7;
    const wgrid = [];
    for (let i = 0; i < M; i++) {
      const row = [];
      for (let l = 0; l < WL; l++) {
        const u = (l / (WL - 1)) * 2 - 1;
        const lat = hw[i] * 1.06 + u * 0.17;
        const x = sign * (cl[i][0] + nrm[i][0] * lat);
        const y = cl[i][1] + nrm[i][1] * lat;
        const rad = 0.105 * Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0.0001, i / (M - 1)))), 0.45);
        const zoff = (rad * Math.pow(Math.max(0, 1 - u * u), 0.6) - 0.035) * Math.pow(Math.sin(Math.PI * Math.max(0.0001, i / (M - 1))), 0.35);
        row.push(welt.v(x, y, frontZClamped(x, y) + zoff));
      }
      wgrid.push(row);
    }
    for (let i = 0; i < M - 1; i++) {
      for (let l = 0; l < WL - 1; l++) {
        const a = wgrid[i][l], c = wgrid[i + 1][l], d2 = wgrid[i][l + 1], e = wgrid[i + 1][l + 1];
        if (sign > 0) welt.quad(a, c, d2, e);
        else welt.quad(a, d2, c, e);
      }
    }
  }
  return { lipGeometry: ribbon.geometry(), weltGeometry: welt.geometry() };
}

/* ================================================================== */
/*  main factory                                                       */
/* ================================================================== */

export function createSmartCase(materials) {
  const group = new THREE.Group();
  group.name = 'SmartCase';

  const shell = buildOuterShell();
  const liningGeo = buildLining(shell);
  const flapParts = buildFlap();
  const crests = buildCrests();

  const add = (geometry, material, name) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };

  const body = add(shell.bodyGeometry, materials.caseBody, 'case-body');
  add(shell.trimGeometry, materials.caseTrim, 'case-rim-trim');
  const lining = add(liningGeo, materials.caseLining, 'case-lining');
  add(crests.weltGeometry, materials.caseTrim, 'case-lining-welt');
  add(crests.lipGeometry, materials.caseLining, 'case-lining-rim');

  /* ---- articulated flap ---------------------------------------- */
  const flap = new THREE.Group();
  flap.name = 'case-flap-pivot';
  flap.position.set(0, HINGE_Y, HINGE_Z);
  const flapMesh = new THREE.Mesh(flapParts.flapGeo, materials.caseFlap);
  flapMesh.name = 'case-flap';
  flapMesh.position.set(0, -HINGE_Y, -HINGE_Z);
  flapMesh.castShadow = true;
  flapMesh.receiveShadow = true;
  const stitchMesh = new THREE.Mesh(flapParts.stitchGeo, materials.caseStitch);
  stitchMesh.name = 'case-flap-stitch';
  stitchMesh.position.set(0, -HINGE_Y, -HINGE_Z);
  flap.add(flapMesh, stitchMesh);
  group.add(flap);

  /* ---- anchors -------------------------------------------------- */
  const flapAnchor = new THREE.Object3D();
  flapAnchor.name = 'anchor-flap';
  flapAnchor.position.set(0, FLAP_CY - HINGE_Y, referenceZ(0, FLAP_CY) + 0.56);
  flap.add(flapAnchor);

  const shellAnchor = new THREE.Object3D();
  shellAnchor.name = 'anchor-shell';
  const sax = -3.3, say = -1.7;
  shellAnchor.position.set(sax, say, frontZ(sax, say) + 0.12);
  group.add(shellAnchor);

  /* ---- bounds (closed pose) ------------------------------------ */
  group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(group);
  const size = new THREE.Vector3();
  box.getSize(size);

  /* ---- small diagnostics for the lead -------------------------- */
  let tris = 0;
  group.traverse((o) => {
    if (o.isMesh && o.geometry.index) tris += o.geometry.index.count / 3;
  });
  group.userData.triangles = tris;
  const mouthZ = SEAM_Z - BAND_DEPTH;
  const rearZ = mouthZ - RIM_R;
  const innerApexZ = SEAM_Z + DOME - WALL;
  group.userData.cavity = {
    // clear inner envelope of the hollow shell (case-local, front +Z)
    innerApexZ,                 // most forward point of the cavity wall
    mouthZ,                     // z of the inner mouth rim
    rearZ,                      // z of the outer rolled lip (deepest point)
    cavityDepth: innerApexZ - rearZ,     // ~4.1 cm of clear depth
    widestHalfWidth: HALF_W - WALL,      // ~8.36 at the seam plane
    mouthHalfWidth: HALF_W - (WALL + BAND_OFF), // ~7.94 at the mouth
    wall: WALL,
    cupSpanNeeded: 16.8,
    note: 'front/back halves are a thin shell (0.24 wall); open back, no rear wall',
  };

  return {
    group,
    flap,
    flapClosedRotation: 0,
    flapOpenRotation: FLAP_OPEN,
    anchors: { flap: flapAnchor, shell: shellAnchor },
    bounds: {
      width: round3(size.x),
      height: round3(size.y),
      depth: round3(size.z),
    },
  };
}

function round3(v) { return Math.round(v * 1000) / 1000; }