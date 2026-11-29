/**
 * procedural.js — AirPods Max showcase: pure canvas-2D procedural PBR textures.
 * ---------------------------------------------------------------------------
 * Deterministic, seeded, dependency-free. No DOM access at import time; every
 * function only touches document.createElement('canvas') when it runs.
 *
 * Architecture for the textiles
 *  - The knit/woven patterns are exactly periodic with one diamond cell, so the
 *    expensive fibre math (yarn cross sections, braids, over/under crossings,
 *    holes) is evaluated once into a small "cell block" patch (4x4 cells) with
 *    per-cell variation baked in.  The full-size map is then synthesised by
 *    bilinearly sampling that patch at a smoothly warped lattice coordinate and
 *    modulating it with non-periodic fields + per-texel fibre noise.  This keeps
 *    full 1:1 detail while staying fast, and the low-frequency warp removes the
 *    visible repetition.
 *
 * Conventions
 *  - Textile / grille / grain generators are seamlessly tileable in U & V.
 *    Exceptions: acousticMesh(letter='L'|'R') embosses a centred letter on a
 *    tileable ground, and contactShadow() is a one-off decal.
 *  - Albedo maps are neutral grey (the app tints them with the finish colour);
 *    they carry only weave shading/AO.  Normal maps are tangent space, OpenGL
 *    convention (+Y / green up), encoded around 0.5.  Roughness and alpha maps
 *    are grayscale (three.js samples G).
 *  - "Tile" = the design repeat; suggested physical repeats are in each doc
 *    comment and were matched to materials.js UV repeats.
 *
 * Exports (contract):
 *   canopyWeave(opts)               -> { map, normalMap, roughnessMap, alphaMap }
 *   cushionWeave(opts)              -> { map, normalMap, roughnessMap }
 *   acousticMesh({ letter, ...opts})-> { map, normalMap, roughnessMap }
 *   anodizedGrain(opts)             -> { normalMap, roughnessMap }
 *   brushedSteel(opts)              -> { normalMap, roughnessMap }
 *   perforatedGrille(opts)          -> { map, normalMap, roughnessMap, alphaMap }
 *   microfiber(opts)                -> { map, normalMap, roughnessMap }
 *   contactShadow(opts)             -> { map }
 *   heightToNormal(heightCanvas, strength) -> HTMLCanvasElement
 */

/* ============================================================================
 * 0.  Math helpers
 * ==========================================================================*/

const TAU = Math.PI * 2;

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const fract = (x) => x - Math.floor(x);

/** Hermite smoothstep; also works with e0 > e1. */
function smoothstep(e0, e1, x) {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}

/* ============================================================================
 * 1.  Deterministic hash + tileable value noise
 * ==========================================================================*/

function hashU(ix, iy, seed) {
  let h =
    Math.imul(ix | 0, 0x27d4eb2d) ^
    Math.imul(iy | 0, 0x165667b1) ^
    Math.imul(seed | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

/** Deterministic [0,1) random value on the integer lattice. */
function rand01(ix, iy, seed) {
  return hashU(ix, iy, seed) / 4294967296;
}

/** Tileable value noise; the lattice wraps every periodX/periodY cells. */
function noise2(x, y, periodX, periodY, seed) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);

  let x0 = xi % periodX;
  if (x0 < 0) x0 += periodX;
  let y0 = yi % periodY;
  if (y0 < 0) y0 += periodY;
  const x1 = x0 + 1 === periodX ? 0 : x0 + 1;
  const y1 = y0 + 1 === periodY ? 0 : y0 + 1;

  const a = rand01(x0, y0, seed);
  const b = rand01(x1, y0, seed);
  const c = rand01(x0, y1, seed);
  const d = rand01(x1, y1, seed);
  const ab = a + (b - a) * ux;
  const cd = c + (d - c) * ux;
  return ab + (cd - ab) * uy;
}

/** Tileable fractal value noise over the unit tile, u,v in [0,1). */
function fbm2(u, v, basePeriod, octaves, seed, gain = 0.5) {
  let amp = 1;
  let sum = 0;
  let norm = 0;
  let p = basePeriod;
  for (let o = 0; o < octaves; o++) {
    sum += amp * noise2(u * p, v * p, p, p, seed + o * 101);
    norm += amp;
    amp *= gain;
    p *= 2;
  }
  return sum / norm;
}

/**
 * Pre-render a smooth, tileable field on a POWER-OF-TWO resolution grid.
 * Power-of-two lets the hot samplers wrap with a cheap bit mask.
 */
function smoothFieldP2(res, seed, basePeriod, octaves, gain = 0.5) {
  const out = new Float32Array(res * res);
  for (let y = 0; y < res; y++) {
    const v = y / res;
    const row = y * res;
    for (let x = 0; x < res; x++) out[row + x] = fbm2(x / res, v, basePeriod, octaves, seed, gain);
  }
  return out;
}

/** Bilinear sample of a square power-of-two field; fx,fy in [0,res). */
function sampleFieldP2(field, res, fx, fy) {
  const mask = res - 1;
  const ix = fx | 0;
  const iy = fy | 0;
  const tx = fx - ix;
  const ty = fy - iy;
  const xa = ix & mask;
  const ya = iy & mask;
  const xb = (ix + 1) & mask;
  const yb = (iy + 1) & mask;
  const ia = ya * res + xa;
  const ib = ya * res + xb;
  const ic = yb * res + xa;
  const id = yb * res + xb;
  const a = field[ia];
  const b = field[ib];
  const c = field[ic];
  const d = field[id];
  return a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
}

/* ============================================================================
 * 2.  Canvas plumbing
 * ==========================================================================*/

function createCanvas(w, h = w) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas;
}

function ctx2d(canvas, readFrequently = false) {
  return readFrequently
    ? canvas.getContext('2d', { willReadFrequently: true })
    : canvas.getContext('2d');
}

/** Read the red channel of a canvas into a Float32Array in [0,1]. */
function canvasToField(canvas) {
  const w = canvas.width;
  const h = canvas.height;
  const data = ctx2d(canvas, true).getImageData(0, 0, w, h).data;
  const out = new Float32Array(w * h);
  for (let i = 0, j = 0; i < out.length; i++, j += 4) out[i] = data[j] / 255;
  return out;
}

/* ============================================================================
 * 3.  Height -> tangent-space normal
 * ==========================================================================*/

/** Create a canvas + its ImageData so hot loops can write straight into it. */
function imageTarget(w, h = w) {
  const canvas = createCanvas(w, h);
  const ctx = ctx2d(canvas);
  const img = ctx.createImageData(w, h);
  return { canvas, ctx, img, data: img.data };
}

/** Commit a pre-filled ImageData target and hand back its canvas. */
function commitImage(t) {
  t.ctx.putImageData(t.img, 0, 0);
  return t.canvas;
}

/** Reusable large Float32Array scratch (keeps GC pressure low on repeated calls). */
let _heightScratch = null;
function heightScratch(len) {
  if (!_heightScratch || _heightScratch.length !== len) _heightScratch = new Float32Array(len);
  return _heightScratch;
}

/**
 * Convert a height field (0..1, row 0 = image top) into a tangent-space normal
 * map canvas.  Samples wrap, so tileable height fields give tileable normals.
 *
 * nx = -dH/du, ny = +dH/dv with v up the image (canvas rows grow downward, hence
 * the sign flip), nz = 1 — OpenGL style (+Y green).  `strength` scales the slope;
 * 2 is a good default for organic textile heights.
 */
function normalCanvasFromField(field, w, h, strength = 2) {
  const target = imageTarget(w, h);
  const out32 = new Uint32Array(target.data.buffer);
  const scale = 8 * strength;
  const wm1 = w - 1;
  const hm1 = h - 1;
  for (let y = 0; y < h; y++) {
    const row = y * w;
    const rowUp = (y === 0 ? hm1 : y - 1) * w;
    const rowDn = (y === hm1 ? 0 : y + 1) * w;
    for (let x = 0; x < w; x++) {
      const xl = x === 0 ? wm1 : x - 1;
      const xr = x === wm1 ? 0 : x + 1;
      const dx = (field[row + xr] - field[row + xl]) * 0.5;
      const dy = (field[rowDn + x] - field[rowUp + x]) * 0.5;
      const nx = -dx * scale;
      const ny = dy * scale;
      const inv = 1 / Math.sqrt(nx * nx + ny * ny + 1);
      const r = (nx * inv * 0.5 + 0.5) * 255;
      const g = (ny * inv * 0.5 + 0.5) * 255;
      const b = (inv * 0.5 + 0.5) * 255;
      out32[row + x] = (r | 0) | ((g | 0) << 8) | ((b | 0) << 16) | 0xff000000;
    }
  }
  return commitImage(target);
}

/**
 * Contract helper: height canvas (grayscale, red channel) -> normal map canvas.
 * Wraps at the edges (tileable) and supports non-square canvases.
 */
export function heightToNormal(heightCanvas, strength = 2) {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  return normalCanvasFromField(canvasToField(heightCanvas), w, h, strength);
}

/* ============================================================================
 * 4.  Knit weave core
 *
 *  A "plain weave net": two families of braided yarns run diagonally (+45 / -45),
 *  crossing over/under.  Lattice coordinate s = cells*(u-v) runs across family A,
 *  t = cells*(u+v) runs across family B.  Holes are the diamonds where both yarns
 *  are absent.
 * ==========================================================================*/

/** Crisp periodic bump used for the braid crowns (1 at phase .5, 0 at integers). */
function braidBump(phase) {
  const f = fract(phase);
  let tri = f < 0.5 ? f * 2 : (1 - f) * 2;
  tri = tri * tri * (3 - 2 * tri); // smooth the triangle
  return tri * tri * (3 - 2 * tri); // sharpen the crown
}

/**
 * Build the 4x4-cell pattern patch.  Channels: height, luminance, roughness, alpha.
 * Per-cell determinism (thickness, tone, braid phase, yarn bend) is baked here so
 * the final texture is not a single repeated cell.
 */
function buildKnitPatch(cfg, q, perCell) {
  const { cells: n, seed } = cfg;
  const block = cfg.block;
  const width = cfg.width;
  const braidK = cfg.braidK;
  const braidAmp = cfg.braidAmp;
  const braidSkew = cfg.braidSkew;
  const bendAmp = cfg.bendAmp;
  const weaveAmp = cfg.weaveAmp;
  const holeIn = cfg.holeIn;
  const holeOut = cfg.holeOut;
  const alphaAmount = cfg.alphaAmount;
  const heightBase = cfg.heightBase;
  const heightGain = cfg.heightGain;
  const holeDrop = cfg.holeDrop;
  const toneVar = cfg.toneVar;

  const lumGap = cfg.lumGap;
  const lumYarn = cfg.lumYarn;
  const lumCrown = cfg.lumCrown;
  const lumHole = cfg.lumHole;
  const roughTop = cfg.roughTop;
  const roughValley = cfg.roughValley;
  const roughHole = cfg.roughHole;

  const data = new Float32Array(q * q * 4);

  let o = 0;
  for (let py = 0; py < q; py++) {
    const cv0 = (py + 0.5) / perCell;
    const kv = cv0 >= block ? block - 1 : cv0 | 0;
    const fv = cv0 - kv;
    for (let px = 0; px < q; px++) {
      const cu0 = (px + 0.5) / perCell;
      const ju = cu0 >= block ? block - 1 : cu0 | 0;
      const fu = cu0 - ju;

      // ---- per-cell yarn variation (16 unique cells per patch) -------------
      const hSeed = seed + ju * 73 + kv * 191;
      const vThick = rand01(ju, kv, hSeed + 11);
      const vTone = rand01(ju, kv, hSeed + 23);
      const vBraid = rand01(ju, kv, hSeed + 37);
      const vBend = rand01(ju, kv, hSeed + 53);

      // ---- lattice coordinates (cell units) --------------------------------
      const s = ju - kv + (fu - fv);
      const t = ju + kv + (fu + fv);

      // knit loops are curved: bend the yarn centrelines along the strand
      const bendS = bendAmp * Math.sin(TAU * (t + vBend * 0.83));
      const bendT = bendAmp * Math.sin(TAU * (s + vTone * 0.61));
      const ds = Math.abs(fract(s + 0.5 + bendS) - 0.5);
      const dt = Math.abs(fract(t + 0.5 + bendT) - 0.5);

      const wa = width * (0.88 + 0.24 * vThick);
      const wb = width * (1.12 - 0.24 * vThick);

      // rounded yarn cross-section
      let a = 0;
      if (ds < wa) {
        const d = ds / wa;
        a = Math.sqrt(1 - d * d);
      }
      let b = 0;
      if (dt < wb) {
        const d = dt / wb;
        b = Math.sqrt(1 - d * d);
      }

      // braided crown: chevron ridges running across each yarn
      const brA = a > 0 ? braidBump(t * braidK + braidSkew * (ds / wa) + vBraid) : 0;
      const brB = b > 0 ? braidBump(s * braidK + braidSkew * (dt / wb) + vTone) : 0;

      // ---- over / under weaving -------------------------------------------
      const over = ((Math.floor(s + 0.5) + Math.floor(t + 0.5)) & 1) !== 0;
      const cross = a * b > 0.09 ? Math.min(1, Math.min(a, b) * 3.2) : 0;
      let hA = a * (0.76 + braidAmp * brA);
      let hB = b * (0.76 + braidAmp * brB);
      if (over) hB = hB * (1 - 0.36 * cross) - 0.045 * cross;
      else hA = hA * (1 - 0.36 * cross) - 0.045 * cross;
      let yarn = hA > hB ? hA : hB;
      yarn += weaveAmp * cross * (over ? 1 : -1);
      if (yarn < 0) yarn = 0;

      // ---- openwork holes ---------------------------------------------------
      const holeDist = Math.max(Math.abs(ds - 0.5), Math.abs(dt - 0.5));
      const open = 1 - smoothstep(holeIn, holeOut, holeDist);

      // ---- height ----------------------------------------------------------
      let h = heightBase + yarn * heightGain - holeDrop * open;
      if (h > 1) h = 1;

      // ---- albedo (neutral, tinted by the material colour in the app) -----
      const crown = a * brA > b * brB ? a * brA : b * brB;
      let lum = lumGap + (lumYarn - lumGap) * smoothstep(0.0, 0.85, yarn) + lumCrown * crown * yarn;
      lum *= 1 - lumHole * open;
      lum *= 1 + (vTone - 0.5) * toneVar; // subtle per-yarn lot variation
      if (lum < 0.03) lum = 0.03;

      // ---- roughness: raised crowns glossier, valleys/holes matte ----------
      let rough = roughValley + (roughTop - roughValley) * smoothstep(0.0, 0.9, yarn);
      rough += roughHole * open;
      rough *= 0.97 + 0.06 * vBend;

      // ---- pin-hole alpha ---------------------------------------------------
      const alpha = 1 - alphaAmount * open;

      data[o++] = h;
      data[o++] = lum;
      data[o++] = rough;
      data[o++] = alpha;
    }
  }
  return data;
}

/* ---------------------------------------------------------------------------
 * 4b. Embossed woven letter geometry (Helvetica-Bold-like canvas paths)
 * -------------------------------------------------------------------------*/

/** Rasterise bold L / R as a coverage field; returns { res, soft, core }. */
function buildLetterFields(letter, scale = 0.58) {
  const res = 256;
  const canvas = createCanvas(res);
  const ctx = ctx2d(canvas, true);
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, res, res);
  ctx.fillStyle = '#ffffff';
  const capH = res * scale;
  const width = 0.735;
  ctx.save();
  ctx.translate((res - width * capH) / 2, (res - capH) / 2);
  ctx.scale(capH, capH);
  ctx.beginPath();
  if (letter === 'L') {
    ctx.moveTo(0, 0);
    ctx.lineTo(0.215, 0);
    ctx.lineTo(0.215, 0.8);
    ctx.lineTo(0.735, 0.8);
    ctx.lineTo(0.735, 1);
    ctx.lineTo(0, 1);
    ctx.closePath();
  } else {
    // stem
    ctx.moveTo(0, 0);
    ctx.lineTo(0.215, 0);
    ctx.lineTo(0.215, 1);
    ctx.lineTo(0, 1);
    ctx.closePath();
    // bowl outer
    ctx.moveTo(0.215, 0);
    ctx.lineTo(0.35, 0);
    ctx.bezierCurveTo(0.585, 0, 0.735, 0.1, 0.735, 0.285);
    ctx.bezierCurveTo(0.735, 0.475, 0.585, 0.575, 0.35, 0.575);
    ctx.lineTo(0.215, 0.575);
    ctx.closePath();
    // leg
    ctx.moveTo(0.315, 0.5);
    ctx.lineTo(0.475, 0.5);
    ctx.lineTo(0.735, 1.0);
    ctx.lineTo(0.505, 1.0);
    ctx.closePath();
    // counter (punched out by the even-odd fill rule)
    ctx.moveTo(0.345, 0.155);
    ctx.lineTo(0.4, 0.155);
    ctx.bezierCurveTo(0.55, 0.155, 0.585, 0.195, 0.585, 0.285);
    ctx.bezierCurveTo(0.585, 0.375, 0.55, 0.415, 0.4, 0.415);
    ctx.lineTo(0.345, 0.415);
    ctx.closePath();
  }
  ctx.fill('evenodd');
  ctx.restore();
  const mask = canvasToField(canvas);
  return {
    res,
    soft: boxBlurFloat(mask, res, res, 2, 3), // bevel shoulders (~8 px at 1024)
    core: boxBlurFloat(mask, res, res, 8, 3), // wide plateau mask
  };
}

/** Separable box blur (3 passes ≈ gaussian), clamped edges, small grids only. */
function boxBlurFloat(src, w, h, radius, passes = 3) {
  const r = Math.max(1, Math.round(radius));
  const inv = 1 / (2 * r + 1);
  let a = src.slice();
  const b = new Float32Array(w * h);

  for (let p = 0; p < passes; p++) {
    for (let y = 0; y < h; y++) {
      const row = y * w;
      let sum = 0;
      for (let k = -r; k <= r; k++) sum += a[row + (k < 0 ? 0 : k > w - 1 ? w - 1 : k)];
      for (let x = 0; x < w; x++) {
        b[row + x] = sum * inv;
        const xin = x + r + 1;
        const xout = x - r;
        sum += a[row + (xin > w - 1 ? w - 1 : xin)] - a[row + (xout < 0 ? 0 : xout)];
      }
    }
    const inv2 = inv;
    for (let x = 0; x < w; x++) {
      let sum = 0;
      for (let k = -r; k <= r; k++) sum += b[(k < 0 ? 0 : k > h - 1 ? h - 1 : k) * w + x];
      for (let y = 0; y < h; y++) {
        a[y * w + x] = sum * inv2;
        const yin = y + r + 1;
        const yout = y - r;
        sum += b[(yin > h - 1 ? h - 1 : yin) * w + x] - b[(yout < 0 ? 0 : yout) * w + x];
      }
    }
  }
  return a;
}

/* ---------------------------------------------------------------------------
 * 4c. Full-size synthesis of a knit texture from its cell patch
 * -------------------------------------------------------------------------*/

/**
 * cfg: cells, block, width, braidK, braidAmp, braidSkew, bendAmp, weaveAmp,
 *      holeIn, holeOut, alphaAmount, heightBase, heightGain, holeDrop, toneVar,
 *      lumGap, lumYarn, lumCrown, lumHole, roughTop, roughValley, roughHole,
 *      lumDrift, warpAmp, fuzzAmp, seed, alpha (bool), letter ('L'|'R'|null),
 *      letterScale, normalStrength
 */
function knitTextureSet(size, cfg) {
  const S = size;
  const n = cfg.cells;
  const block = cfg.block;
  const q = Math.max(16, Math.round((S * block) / n));
  const perCell = q / block;
  const patch = buildKnitPatch(cfg, q, perCell);
  const warpAmp = cfg.warpAmp;
  const fuzzAmp = cfg.fuzzAmp;
  const lumDrift = cfg.lumDrift ?? 0.06;
  const seed = cfg.seed;
  const letter = cfg.letter ? buildLetterFields(cfg.letter, cfg.letterScale ?? 0.58) : null;
  const lres = letter ? letter.res : 0;
  const hasAlpha = cfg.alphaAmount > 0;

  // One smooth tileable warp field (see note in the module header); using a
  // single field keeps the hot loop cheap.  The warp is a gentle shear, which
  // is enough to break the lattice regularity organically.
  const warp = smoothFieldP2(64, seed + 71, 4, 3);

  const inv = 1 / S;
  const fieldScale = 64 * inv;

  const heightField = heightScratch(S * S);
  const mapT = imageTarget(S);
  const roughT = imageTarget(S);
  const alphaT = hasAlpha ? imageTarget(S) : null;
  const mapData = mapT.data;
  const roughData = roughT.data;
  const alphaData = alphaT ? alphaT.data : null;
  const qm1 = q - 1;

  for (let y = 0; y < S; y++) {
    const v = (y + 0.5) * inv;
    const fv = (y + 0.5) * fieldScale;
    const row = y * S;
    const lp = (y + 0.5) * inv * lres; // letter-mask v coordinate
    for (let x = 0; x < S; x++) {
      const u = (x + 0.5) * inv;
      const fu = (x + 0.5) * fieldScale;

      // ---- smooth warp ------------------------------------------------------
      const w = sampleFieldP2(warp, 64, fu, fv);
      const warpCell = warpAmp * (w - 0.5);

      // ---- warped cell coordinate ------------------------------------------
      let cu = n * u + warpCell;
      let cv = n * v - warpCell * 0.62;
      cu -= block * Math.floor(cu / block);
      cv -= block * Math.floor(cv / block);
      let fx = cu * perCell;
      let fy = cv * perCell;
      if (fx > q - 0.001) fx = q - 0.001;
      if (fy > q - 0.001) fy = q - 0.001;
      const x0 = fx | 0;
      const y0 = fy | 0;
      const ax = fx - x0;
      const ay = fy - y0;
      const x1 = x0 === qm1 ? 0 : x0 + 1;
      const y1 = y0 === qm1 ? 0 : y0 + 1;
      const i00 = (y0 * q + x0) << 2;
      const i10 = (y0 * q + x1) << 2;
      const i01 = (y1 * q + x0) << 2;
      const i11 = (y1 * q + x1) << 2;

      // bilinear sample of the 4-channel patch (height, lum, rough, alpha)
      const h0 = patch[i00] + (patch[i10] - patch[i00]) * ax;
      const h1 = patch[i01] + (patch[i11] - patch[i01]) * ax;
      let h = h0 + (h1 - h0) * ay;

      const l0 = patch[i00 + 1] + (patch[i10 + 1] - patch[i00 + 1]) * ax;
      const l1 = patch[i01 + 1] + (patch[i11 + 1] - patch[i01 + 1]) * ax;
      let lum = l0 + (l1 - l0) * ay;

      const r0 = patch[i00 + 2] + (patch[i10 + 2] - patch[i00 + 2]) * ax;
      const r1 = patch[i01 + 2] + (patch[i11 + 2] - patch[i01 + 2]) * ax;
      let rough = r0 + (r1 - r0) * ay;

      let alpha = 1;
      if (hasAlpha) {
        const a0 = patch[i00 + 3] + (patch[i10 + 3] - patch[i00 + 3]) * ax;
        const a1 = patch[i01 + 3] + (patch[i11 + 3] - patch[i01 + 3]) * ax;
        alpha = a0 + (a1 - a0) * ay;
      }

      // ---- embossed woven letter (acoustic inner panels only) --------------
      if (letter) {
        const lfu = u * lres;
        let lx = lfu | 0;
        let ly = lp | 0;
        let ltx = lfu - lx;
        let lty = lp - ly;
        const lx1 = (lx + 1) & (lres - 1);
        const ly1 = (ly + 1) & (lres - 1);
        const b00 = ly * lres + lx;
        const b10 = ly * lres + lx1;
        const b01 = ly1 * lres + lx;
        const b11 = ly1 * lres + lx1;
        const soft = letter.soft[b00] + (letter.soft[b10] - letter.soft[b00]) * ltx;
        const soft1 = letter.soft[b01] + (letter.soft[b11] - letter.soft[b01]) * ltx;
        const m = soft + (soft1 - soft) * lty;
        const coreA = letter.core[b00] + (letter.core[b10] - letter.core[b00]) * ltx;
        const coreB = letter.core[b01] + (letter.core[b11] - letter.core[b01]) * ltx;
        const core = coreA + (coreB - coreA) * lty;
        const edge = 4 * m * (1 - m);

        // Raised woven patch: the weave keeps running (slightly compressed), the
        // whole patch is lifted, and a shallow stitch groove frames its shoulder.
        // The letter stays low-contrast in albedo — it reads from the shading.
        h = (h - 0.03) * (0.60 + 0.10 * core) + 0.36 * core - 0.06 * edge;
        lum = lum * (0.93 + 0.13 * core) - 0.030 * edge;
        rough = rough - 0.08 * core + 0.05 * edge;
      }

      // ---- per-texel fibre fuzz (albedo/roughness only: keeps normals clean)
      const fuzz = rand01(x, y, seed + 7);
      lum *= 1 + fuzzAmp * (fuzz - 0.5);
      rough += 0.03 * (fuzz - 0.5);
      // very low frequency tone drift keeps the patch repetition from being
      // readable; kept subtle so the textile doesn't look dirty.
      lum *= 1 + (w - 0.5) * lumDrift;

      if (lum < 0.02) lum = 0.02;
      else if (lum > 0.98) lum = 0.98;
      if (rough < 0.1) rough = 0.1;
      else if (rough > 0.99) rough = 0.99;
      if (h > 1) h = 1;
      heightField[row + x] = h;

      const o = (row + x) << 2;
      const l8 = lum * 255;
      mapData[o] = l8;
      mapData[o + 1] = l8;
      mapData[o + 2] = l8;
      mapData[o + 3] = 255;

      const r8 = rough * 255;
      roughData[o] = r8;
      roughData[o + 1] = r8;
      roughData[o + 2] = r8;
      roughData[o + 3] = 255;

      if (alphaData) {
        const a8 = (alpha < 0 ? 0 : alpha > 1 ? 1 : alpha) * 255;
        alphaData[o] = a8;
        alphaData[o + 1] = a8;
        alphaData[o + 2] = a8;
        alphaData[o + 3] = 255;
      }
    }
  }

  return {
    map: commitImage(mapT),
    normalMap: normalCanvasFromField(heightField, S, S, cfg.normalStrength),
    roughnessMap: commitImage(roughT),
    alphaMap: alphaT ? commitImage(alphaT) : null,
  };
}

/** Normalise a knit config: cells must be a multiple of the patch block. */
function knitConfig(cfg) {
  let block = cfg.block || 4;
  let cells = Math.round(cfg.cells);
  const rem = cells % block;
  if (rem) cells += block - rem;
  if (cells < block * 2) cells = block * 2;
  cfg.cells = cells;
  cfg.block = block;
  return cfg;
}

/* ============================================================================
 * 5.  Public knit generators
 * ==========================================================================*/

/**
 * Headband canopy: the open-air diamond knit over the AirPods Max headband.
 * Braided openwork mesh with visible over/under yarns, silk sheen variation and
 * pin-holes (~10-13% open alpha).  Soft relief (normal contrast kept low so the
 * knit reads as textile, not cables).
 * Tile ≈ 2.5 cm with 36 loom cells / 9 pattern blocks (materials.js uses repeat [6,5]).
 */
export function canopyWeave(opts = {}) {
  const size = Math.max(64, Math.round(opts.size ?? 1024));
  const cfg = knitConfig({
    seed: (opts.seed ?? 3001) | 0,
    cells: opts.cells ?? 36,
    block: 4,
    width: opts.width ?? 0.30,
    braidK: 3,
    braidAmp: opts.braidAmp ?? 0.17,
    braidSkew: 0.5,
    bendAmp: 0.028,
    weaveAmp: 0.035,
    holeIn: 0.135,
    holeOut: 0.205,
    alphaAmount: opts.alphaAmount ?? 0.98,
    heightBase: 0.22,
    heightGain: 0.62,
    holeDrop: 0.065,
    toneVar: 0.04,
    lumGap: 0.24,
    lumYarn: 0.80,
    lumCrown: 0.14,
    lumHole: 0.72,
    roughTop: 0.44,
    roughValley: 0.86,
    roughHole: 0.05,
    warpAmp: 0.16,
    fuzzAmp: 0.095,
    lumDrift: 0.07,
    normalStrength: opts.normalStrength ?? 1.05,
    alpha: true,
    letter: null,
  });
  const set = knitTextureSet(size, cfg);
  return {
    map: set.map,
    normalMap: set.normalMap,
    roughnessMap: set.roughnessMap,
    alphaMap: set.alphaMap,
  };
}

/**
 * Ear cushion knit: denser, smoother diamond knit (fine yarns, soft relief, opaque
 * cushion body).  48 loom cells / 12 pattern blocks per tile.
 * Tile ≈ 1.9 cm (materials.js uses repeat [10,2.4] around the cushion).
 */
export function cushionWeave(opts = {}) {
  const size = Math.max(64, Math.round(opts.size ?? 1024));
  const cfg = knitConfig({
    seed: (opts.seed ?? 4207) | 0,
    cells: opts.cells ?? 48,
    block: 4,
    width: opts.width ?? 0.345,
    braidK: 3,
    braidAmp: opts.braidAmp ?? 0.12,
    braidSkew: 0.65,
    bendAmp: 0.03,
    weaveAmp: 0.022,
    holeIn: 0.15,
    holeOut: 0.26,
    alphaAmount: 0,
    heightBase: 0.30,
    heightGain: 0.44,
    holeDrop: 0.02,
    toneVar: 0.035,
    lumGap: 0.46,
    lumYarn: 0.84,
    lumCrown: 0.08,
    lumHole: 0.20,
    roughTop: 0.54,
    roughValley: 0.90,
    roughHole: 0,
    warpAmp: 0.13,
    fuzzAmp: 0.08,
    lumDrift: 0.05,
    normalStrength: opts.normalStrength ?? 0.58,
    alpha: false,
    letter: null,
  });
  const set = knitTextureSet(size, cfg);
  return { map: set.map, normalMap: set.normalMap, roughnessMap: set.roughnessMap };
}

/**
 * Inner acoustic mesh: FINE flat woven acoustic fabric (~104 thread crossings per
 * tile — much finer than the cushion knit) with a subtle embossed woven L/R at
 * 58% of the tile height.  The letter is part of the surface: the weave continues
 * across a raised woven patch with a rounded bevel and a light stitch groove, so
 * it reads mostly from normal/roughness shading plus a small albedo shift.
 * Albedo stays mid/neutral so the material tint owns the colour.
 *
 * letter: 'L' | 'R' | null   (null = plain tileable weave panel)
 * Tile ≈ 5 cm of panel; materials.js maps it [1,1] onto the inner panel.
 */
export function acousticMesh({ letter = 'L', ...opts } = {}) {
  const size = Math.max(64, Math.round(opts.size ?? 1024));
  const plain = letter !== 'L' && letter !== 'R';
  const cfg = knitConfig({
    seed: (opts.seed ?? 5153) | 0,
    cells: opts.cells ?? 96,
    block: 8,
    width: opts.width ?? 0.29,
    braidK: 2,
    braidAmp: opts.braidAmp ?? 0.10,
    braidSkew: 0.6,
    bendAmp: 0.02,
    weaveAmp: 0.028,
    holeIn: 0.15,
    holeOut: 0.25,
    alphaAmount: 0,
    heightBase: 0.30,
    heightGain: 0.42,
    holeDrop: 0.03,
    toneVar: 0.045,
    lumGap: 0.32,
    lumYarn: 0.62,
    lumCrown: 0.09,
    lumHole: 0.26,
    roughTop: 0.56,
    roughValley: 0.92,
    roughHole: 0,
    warpAmp: 0.16,
    fuzzAmp: 0.09,
    lumDrift: 0.045,
    normalStrength: opts.normalStrength ?? (plain ? 0.9 : 1.25),
    alpha: false,
    letter: plain ? null : letter,
    letterScale: opts.letterScale ?? 0.58,
  });
  const set = knitTextureSet(size, cfg);
  return { map: set.map, normalMap: set.normalMap, roughnessMap: set.roughnessMap };
}

/* ============================================================================
 * 6.  Anodized aluminium micro grain (bead blasted)
 * ==========================================================================*/

/**
 * Extremely fine bead-blasted stipple for anodized aluminium: three stipple
 * scales + a very low frequency finish unevenness.  Deliberately subtle — the
 * app drives it with normalScale ~0.3.
 * Tile ≈ 1.3 cm (materials.js uses repeat [5,5] on the cups).
 */
export function anodizedGrain(opts = {}) {
  const size = Math.max(64, Math.round(opts.size ?? 512));
  const seed = (opts.seed ?? 6101) | 0;
  const S = size;
  const inv = 1 / S;

  // 3 stipple octaves baked into a 256 field, plus a 64 field for the uneven finish
  const stipple = smoothFieldP2(256, seed + 5, 128, 3, 0.6);
  const uneven = smoothFieldP2(64, seed + 19, 4, 2);

  const heightField = heightScratch(S * S);
  const roughT = imageTarget(S);
  const roughData = roughT.data;

  for (let y = 0; y < S; y++) {
    const v = (y + 0.5) * inv;
    const row = y * S;
    for (let x = 0; x < S; x++) {
      const u = (x + 0.5) * inv;
      const st = sampleFieldP2(stipple, 256, u * 256, v * 256);
      const un = sampleFieldP2(uneven, 64, u * 64, v * 64);
      const sparkle = rand01(x, y, seed + 303);

      let h = 0.5 + 0.30 * (st - 0.5) + 0.20 * (sparkle - 0.5) + 0.04 * (un - 0.5);
      heightField[row + x] = h;

      let rough = 0.40 + 0.02 * (un - 0.5) + 0.08 * (st - 0.5) + 0.03 * (sparkle - 0.5);
      if (rough < 0.2) rough = 0.2;
      else if (rough > 0.7) rough = 0.7;
      const r8 = rough * 255;
      const o = (row + x) << 2;
      roughData[o] = r8;
      roughData[o + 1] = r8;
      roughData[o + 2] = r8;
      roughData[o + 3] = 255;
    }
  }

  return {
    normalMap: normalCanvasFromField(heightField, S, S, opts.normalStrength ?? 0.30),
    roughnessMap: commitImage(roughT),
  };
}

/* ============================================================================
 * 7.  Brushed stainless steel (circumferential brush — horizontal in UV)
 * ==========================================================================*/

/**
 * Circumferential brushed steel: long fine horizontal brush lines (along +U)
 * with clustered drag variation.  Tile ≈ 1 cm; the app uses normalScale ~0.12.
 */
export function brushedSteel(opts = {}) {
  const size = Math.max(64, Math.round(opts.size ?? 512));
  const seed = (opts.seed ?? 7207) | 0;
  const S = size;
  const inv = 1 / S;

  // line intensity: many lines across V, slowly varying along U.
  // 64 x 512 field -> 1 px per line pair; the field wraps, so it tiles.
  const lineResX = 64;
  const lineResY = 512;
  const lines = new Float32Array(lineResX * lineResY);
  for (let y = 0; y < lineResY; y++) {
    const v = y / lineResY;
    const row = y * lineResX;
    for (let x = 0; x < lineResX; x++) {
      const u = x / lineResX;
      const s1 = noise2(u * 8, v * 256, 8, 256, seed);
      const s2 = noise2(u * 22, v * 512, 22, 512, seed + 101);
      const s3 = noise2(u * 64, v * 512, 64, 512, seed + 202);
      lines[row + x] = 0.5 + 0.52 * (s1 - 0.5) + 0.34 * (s2 - 0.5) + 0.18 * (s3 - 0.5);
    }
  }
  const drag = smoothFieldP2(32, seed + 307, 3, 2);

  const heightField = heightScratch(S * S);
  const roughT = imageTarget(S);
  const roughData = roughT.data;
  const lineMaskX = lineResX - 1;
  const lineMaskY = lineResY - 1;

  for (let y = 0; y < S; y++) {
    const v = (y + 0.5) * inv;
    const row = y * S;
    const ly = v * lineResY;
    const lyi = ly | 0;
    const lty = ly - lyi;
    const ly0 = lyi & lineMaskY;
    const ly1 = (lyi + 1) & lineMaskY;
    for (let x = 0; x < S; x++) {
      const u = (x + 0.5) * inv;
      const lx = u * lineResX;
      const lxi = lx | 0;
      const ltx = lx - lxi;
      const lx0 = lxi & lineMaskX;
      const lx1 = (lxi + 1) & lineMaskX;

      const n0 = lines[ly0 * lineResX + lx0];
      const n1 = lines[ly0 * lineResX + lx1];
      const n2 = lines[ly1 * lineResX + lx0];
      const n3 = lines[ly1 * lineResX + lx1];
      const line = n0 + (n1 - n0) * ltx + (n2 - n0) * lty + (n0 - n1 - n2 + n3) * ltx * lty;
      const dr = sampleFieldP2(drag, 32, u * 32, v * 32);

      let h = 0.5 + 0.55 * (line - 0.5) + 0.16 * (dr - 0.5);
      heightField[row + x] = h;

      let rough = 0.20 + 0.055 * (line - 0.5) + 0.06 * (dr - 0.5);
      if (rough < 0.08) rough = 0.08;
      else if (rough > 0.5) rough = 0.5;
      const r8 = rough * 255;
      const o = (row + x) << 2;
      roughData[o] = r8;
      roughData[o + 1] = r8;
      roughData[o + 2] = r8;
      roughData[o + 3] = 255;
    }
  }

  return {
    normalMap: normalCanvasFromField(heightField, S, S, opts.normalStrength ?? 0.9),
    roughnessMap: commitImage(roughT),
  };
}

/* ============================================================================
 * 8.  Perforated baffle grille
 * ==========================================================================*/

/**
 * AirPods Max inner baffle grille: staggered array of rounded-oval holes through
 * a lightly brushed plate, with beveled rims (normal), dark interiors (map) and
 * crisp cut-outs (alpha).  Tileable.
 * Tile ≈ 6 cm of plate (materials.js maps it [1,1] over the baffle dish).
 */
export function perforatedGrille(opts = {}) {
  const size = Math.max(64, Math.round(opts.size ?? 1024));
  const seed = (opts.seed ?? 8311) | 0;
  const S = size;
  const inv = 1 / S;

  const cols = Math.max(2, Math.round(opts.cols ?? 24));
  const rows = Math.max(2, Math.round(opts.rows ?? 24));
  const pitchX = S / cols;
  const pitchY = S / rows;
  // even counts keep the staggered rows tileable
  const colsW = cols;
  const rowsW = rows;

  // per-hole deterministic variation, precomputed once
  const cellJX = new Float32Array(colsW * rowsW);
  const cellJY = new Float32Array(colsW * rowsW);
  const cellScale = new Float32Array(colsW * rowsW);
  const cellRound = new Float32Array(colsW * rowsW);
  for (let cy = 0; cy < rowsW; cy++) {
    for (let cx = 0; cx < colsW; cx++) {
      const k = cy * colsW + cx;
      cellJX[k] = (rand01(cx, cy, seed) - 0.5) * pitchX * 0.13;
      cellJY[k] = (rand01(cx, cy, seed + 71) - 0.5) * pitchY * 0.13;
      cellScale[k] = 0.93 + 0.12 * rand01(cx, cy, seed + 143);
      cellRound[k] = 0.30 + 0.16 * rand01(cx, cy, seed + 197);
    }
  }

  // one combined plate field: fine brushed grain + a slow plate undulation
  const grain = new Float32Array(128 * 128);
  for (let gy = 0; gy < 128; gy++) {
    for (let gx = 0; gx < 128; gx++) {
      grain[gy * 128 + gx] =
        0.72 * fbm2(gx / 128, gy / 128, 96, 2, seed + 5, 0.6) +
        0.28 * fbm2(gx / 128, gy / 128, 4, 2, seed + 13);
    }
  }

  const holeW = opts.holeWidth ?? 0.60;
  const holeH = opts.holeHeight ?? 0.66;
  const bevelPx = opts.bevel ?? Math.max(3, pitchX * 0.085);
  const plateH = 0.82;
  const floorH = 0.10;

  const heightField = heightScratch(S * S);
  const mapT = imageTarget(S);
  const roughT = imageTarget(S);
  const alphaT = imageTarget(S);
  const mapData = mapT.data;
  const roughData = roughT.data;
  const alphaData = alphaT.data;
  const halfX = pitchX * 0.5;
  const halfY = pitchY * 0.5;

  for (let y = 0; y < S; y++) {
    const v = (y + 0.5) * inv;
    const row = y * S;
    const cy = Math.floor(y / pitchY);
    const odd = cy & 1;
    const ky = cy % rowsW;
    for (let x = 0; x < S; x++) {
      const u = (x + 0.5) * inv;
      const cx = Math.floor((x - odd * halfX) / pitchX);
      const k = ky * colsW + (((cx % colsW) + colsW) % colsW);

      const scale = cellScale[k];
      const bx = pitchX * holeW * 0.5 * scale;
      const by = pitchY * holeH * 0.5 * scale;
      const rad = Math.min(bx, by) * (0.45 + cellRound[k]);

      let px = x - ((cx + 0.5 + odd * 0.5) * pitchX + cellJX[k]);
      let py = y - ((cy + 0.5) * pitchY + cellJY[k]);
      // local wrap so the tile seam continues the staggered row
      if (px > halfX) px -= pitchX;
      else if (px < -halfX) px += pitchX;
      if (py > halfY) py -= pitchY;
      else if (py < -halfY) py += pitchY;

      // rounded-oval signed distance (negative inside the hole)
      const qx = Math.abs(px) - bx + rad;
      const qy = Math.abs(py) - by + rad;
      const mx = qx > 0 ? qx : 0;
      const my = qy > 0 ? qy : 0;
      const ext = mx * mx + my * my;
      const sd = Math.min(qx > qy ? qx : qy, 0) + (ext > 0 ? Math.sqrt(ext) : 0) - rad;

      // ---- height: chamfer down into the hole -------------------------------
      const cham = sd > 0 ? smoothstep(bevelPx, 0, sd) : 1;
      const g = sampleFieldP2(grain, 128, u * 128, v * 128);
      const mo = g;
      const fine = rand01(x, y, seed + 6);
      const h =
        plateH -
        (plateH - floorH) * cham +
        0.028 * (g - 0.5) +
        0.05 * (mo - 0.5) +
        0.012 * (fine - 0.5);
      heightField[row + x] = h;

      // ---- alpha: crisp cut-outs (sd<0 inside the hole) ---------------------
      const alpha = smoothstep(-0.9, 0.9, sd);
      const o = (row + x) << 2;
      const a8 = alpha * 255;
      alphaData[o] = a8;
      alphaData[o + 1] = a8;
      alphaData[o + 2] = a8;
      alphaData[o + 3] = 255;

      // ---- albedo: plate, dark hole interior, contact ring at the rim -------
      const solid = smoothstep(-0.6, 0.6, sd);
      let lum = 0.055 + (0.60 - 0.055) * solid;
      const rimAO = solid * smoothstep(bevelPx * 2.2, 0, sd > 0 ? sd : 0);
      lum *= 1 - 0.34 * rimAO;
      lum += 0.06 * smoothstep(bevelPx * 1.15, bevelPx * 0.7, sd > 0 ? sd : 0) * (1 - rimAO);
      lum += 0.035 * (g - 0.5) + 0.03 * (mo - 0.5);
      if (lum < 0.02) lum = 0.02;
      else if (lum > 0.85) lum = 0.85;
      const l8 = lum * 255;
      mapData[o] = l8;
      mapData[o + 1] = l8;
      mapData[o + 2] = l8;
      mapData[o + 3] = 255;

      // ---- roughness: brushed plate, matte hole walls -----------------------
      let rough = 0.66 + (0.36 - 0.66) * solid + 0.12 * rimAO;
      rough += 0.04 * (g - 0.5);
      if (rough < 0.2) rough = 0.2;
      else if (rough > 0.9) rough = 0.9;
      const r8 = rough * 255;
      roughData[o] = r8;
      roughData[o + 1] = r8;
      roughData[o + 2] = r8;
      roughData[o + 3] = 255;
    }
  }

  return {
    map: commitImage(mapT),
    normalMap: normalCanvasFromField(heightField, S, S, opts.normalStrength ?? 1.25),
    roughnessMap: commitImage(roughT),
    alphaMap: commitImage(alphaT),
  };
}

/* ============================================================================
 * 9.  Microfibre / suede (Smart Case)
 * ==========================================================================*/

/**
 * Soft matte microfibre/leather grain for the Smart Case: broad panel undulation,
 * pebbled micro-grain, sparse pores and a faint fibrous nap.  Low relief, high
 * roughness — reads as material, not noise.
 * Tile ≈ 5-6 cm of case (materials.js uses repeat [3,3]).
 */
export function microfiber(opts = {}) {
  const size = Math.max(64, Math.round(opts.size ?? 512));
  const seed = (opts.seed ?? 9403) | 0;
  const S = size;
  const inv = 1 / S;

  const panel = smoothFieldP2(64, seed + 3, 4, 3);
  const grain = smoothFieldP2(256, seed + 11, 40, 3, 0.62);
  const pores = smoothFieldP2(256, seed + 41, 170, 2);

  const heightField = heightScratch(S * S);
  const mapT = imageTarget(S);
  const roughT = imageTarget(S);
  const mapData = mapT.data;
  const roughData = roughT.data;

  for (let y = 0; y < S; y++) {
    const v = (y + 0.5) * inv;
    const row = y * S;
    for (let x = 0; x < S; x++) {
      const u = (x + 0.5) * inv;
      const pa = sampleFieldP2(panel, 64, u * 64, v * 64);
      const gr = sampleFieldP2(grain, 256, u * 256, v * 256);
      const po = sampleFieldP2(pores, 256, u * 256, v * 256);
      const pore = smoothstep(0.66, 0.88, po);
      const nap = rand01(x, y, seed + 51);

      let h = 0.5 + 0.30 * (pa - 0.5) + 0.20 * (gr - 0.5) - 0.15 * pore + 0.035 * (nap - 0.5);
      heightField[row + x] = h;

      let lum = 0.64 + 0.10 * (pa - 0.5) + 0.075 * (gr - 0.5) - 0.07 * pore + 0.022 * (nap - 0.5);
      if (lum < 0.35) lum = 0.35;
      else if (lum > 0.85) lum = 0.85;
      const o = (row + x) << 2;
      const l8 = lum * 255;
      mapData[o] = l8;
      mapData[o + 1] = l8;
      mapData[o + 2] = l8;
      mapData[o + 3] = 255;

      let rough = 0.80 - 0.055 * (gr - 0.5) + 0.045 * pore + 0.018 * (nap - 0.5);
      if (rough < 0.55) rough = 0.55;
      else if (rough > 0.95) rough = 0.95;
      const r8 = rough * 255;
      roughData[o] = r8;
      roughData[o + 1] = r8;
      roughData[o + 2] = r8;
      roughData[o + 3] = 255;
    }
  }

  return {
    map: commitImage(mapT),
    normalMap: normalCanvasFromField(heightField, S, S, opts.normalStrength ?? 0.8),
    roughnessMap: commitImage(roughT),
  };
}

/* ============================================================================
 * 10. Contact shadow decal (non-tiling)
 * ==========================================================================*/

/**
 * Soft elliptical contact-shadow decal: black RGB with a smooth alpha falloff
 * plus faint blotch/noise so it grounds the product without looking like a
 * clean radial gradient.  Non-tiling.
 */
export function contactShadow(opts = {}) {
  const size = Math.max(64, Math.round(opts.size ?? 512));
  const seed = (opts.seed ?? 10501) | 0;
  const S = size;
  const aspect = opts.aspect ?? 2.3;
  const opacity = opts.opacity ?? 0.6;
  const target = imageTarget(S);
  const data = target.data;

  const blotch = smoothFieldP2(128, seed, 6, 3);
  const cx = S * 0.5;
  const cy = S * 0.5;
  const ry = S * 0.47;
  const rx = ry * aspect;

  for (let y = 0; y < S; y++) {
    const row = y * S;
    const ny = (y + 0.5 - cy) / ry;
    for (let x = 0; x < S; x++) {
      const nx = (x + 0.5 - cx) / rx;
      let r = Math.sqrt(nx * nx + ny * ny);
      if (r > 1) r = 1;
      // dense core, very soft shoulder
      let a = 1 - r;
      a = a * a * (3 - 2 * a);
      a = Math.sqrt(a) * opacity; // soft long tail

      const b = sampleFieldP2(blotch, 128, x * 0.25, y * 0.25);
      a *= 0.93 + 0.14 * b;
      a += 0.01 * (rand01(x, y, seed + 31) - 0.5);
      if (a < 0) a = 0;
      else if (a > 1) a = 1;

      const o = (row + x) << 2;
      data[o] = 0;
      data[o + 1] = 0;
      data[o + 2] = 0;
      data[o + 3] = a * 255;
    }
  }
  return { map: commitImage(target) };
}

