import * as THREE from 'three';

/**
 * Procedural, self-contained surface artwork for the 126613LB.
 * Everything is generated at runtime so the package has no binary texture
 * dependencies. Artwork is an independent interpretation, not Rolex artwork.
 */

const TAU = Math.PI * 2;

function seededRandom(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeCanvas(w: number, h = w) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { canvas: c, ctx: c.getContext('2d')! };
}

function finishTexture(
  canvas: HTMLCanvasElement,
  opts: { srgb?: boolean; repeat?: [number, number]; wrap?: THREE.Wrapping; anisotropy?: number } = {},
) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = opts.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = tex.wrapT = opts.wrap ?? THREE.RepeatWrapping;
  if (opts.repeat) tex.repeat.set(opts.repeat[0], opts.repeat[1]);
  tex.anisotropy = opts.anisotropy ?? 8;
  tex.needsUpdate = true;
  return tex;
}

/** Fine directional brushing. Used as roughness/bump modulation for Oystersteel. */
export function makeBrushedTexture(orientation: 'horizontal' | 'vertical' = 'horizontal', seed = 7) {
  const { canvas, ctx } = makeCanvas(512);
  const rnd = seededRandom(seed);
  ctx.fillStyle = '#8a8a8a';
  ctx.fillRect(0, 0, 512, 512);
  if (orientation === 'horizontal') {
    for (let i = 0; i < 1900; i++) {
      const y = rnd() * 512;
      const x = rnd() * 512;
      const len = 120 + rnd() * 440;
      const v = 92 + Math.floor(rnd() * 122);
      ctx.strokeStyle = `rgba(${v},${v},${v},${0.06 + rnd() * 0.13})`;
      ctx.lineWidth = 0.35 + rnd() * 1.15;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + len, y + (rnd() - 0.5) * 1.2);
      ctx.stroke();
    }
    for (let i = 0; i < 280; i++) {
      const y = rnd() * 512;
      const v = 45 + Math.floor(rnd() * 40);
      ctx.strokeStyle = `rgba(${v},${v},${v},0.09)`;
      ctx.lineWidth = 0.4 + rnd() * 0.8;
      ctx.beginPath();
      ctx.moveTo(rnd() * 512 - 200, y);
      ctx.lineTo(rnd() * 512 + 300, y);
      ctx.stroke();
    }
  } else {
    for (let i = 0; i < 1900; i++) {
      const x = rnd() * 512;
      const y = rnd() * 512;
      const len = 120 + rnd() * 440;
      const v = 92 + Math.floor(rnd() * 122);
      ctx.strokeStyle = `rgba(${v},${v},${v},${0.06 + rnd() * 0.13})`;
      ctx.lineWidth = 0.35 + rnd() * 1.15;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rnd() - 0.5) * 1.2, y + len);
      ctx.stroke();
    }
  }
  return finishTexture(canvas, { wrap: THREE.RepeatWrapping, anisotropy: 12 });
}

/** Circular satin brushing for the screw-down caseback and winding rotor. */
export function makeSunburstTexture(seed = 13) {
  const { canvas, ctx } = makeCanvas(1024);
  const rnd = seededRandom(seed);
  ctx.fillStyle = '#777';
  ctx.fillRect(0, 0, 1024, 1024);
  ctx.translate(512, 512);
  for (let i = 0; i < 1500; i++) {
    const a = rnd() * TAU;
    const r0 = rnd() * 190;
    const r1 = 480 + rnd() * 40;
    const g = 100 + Math.floor(rnd() * 117);
    ctx.strokeStyle = `rgba(${g},${g},${g},${0.05 + rnd() * 0.12})`;
    ctx.lineWidth = 0.35 + rnd() * 0.9;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
    ctx.stroke();
  }
  return finishTexture(canvas, { wrap: THREE.ClampToEdgeWrapping, anisotropy: 12 });
}

/** Perlage (circular graining) for movement plates. */
export function makePerlageTexture() {
  const { canvas, ctx } = makeCanvas(1024);
  ctx.fillStyle = '#8f8f8f';
  ctx.fillRect(0, 0, 1024, 1024);
  const rnd = seededRandom(91);
  const step = 56;
  for (let gy = -1; gy < 20; gy++) {
    for (let gx = -1; gx < 20; gx++) {
      const cx = gx * step + (gy % 2 ? step / 2 : 0);
      const cy = gy * step;
      const r = 41;
      for (let k = 0; k < 14; k++) {
        const rr = 4 + k * 2.8;
        const tone = 110 + Math.round(rnd() * 85);
        const grd = ctx.createRadialGradient(cx - rr * 0.3, cy - rr * 0.3, 0, cx, cy, r);
        grd.addColorStop(0, `rgba(${tone},${tone},${tone},0.55)`);
        grd.addColorStop(0.8, `rgba(${tone - 35},${tone - 35},${tone - 35},0.12)`);
        grd.addColorStop(1, 'rgba(40,40,40,0.24)');
        ctx.strokeStyle = grd;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(cx, cy, rr, 0, TAU);
        ctx.stroke();
      }
    }
  }
  return finishTexture(canvas, { anisotropy: 8 });
}

/** Côtes de Genève striping for bridges and the automatic module. */
export function makeGenevaTexture() {
  const { canvas, ctx } = makeCanvas(512);
  const rnd = seededRandom(201);
  const g = ctx.createLinearGradient(0, 0, 512, 512);
  g.addColorStop(0, '#7f7f7f');
  g.addColorStop(0.5, '#b8b8b8');
  g.addColorStop(1, '#777');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);
  ctx.save();
  ctx.translate(256, 256);
  ctx.rotate(-Math.PI / 4);
  for (let x = -760; x < 760; x += 19) {
    const lg = ctx.createLinearGradient(x, 0, x + 19, 0);
    const a = 70 + rnd() * 20;
    const b = 195 + rnd() * 35;
    lg.addColorStop(0, `rgb(${a},${a},${a})`);
    lg.addColorStop(0.45, `rgb(${b},${b},${b})`);
    lg.addColorStop(1, `rgb(${a},${a},${a})`);
    ctx.fillStyle = lg;
    ctx.fillRect(x, -700, 19, 1400);
  }
  ctx.restore();
  return finishTexture(canvas, { anisotropy: 8 });
}

/** Deterministic sunray dial artwork + all applied-looking typography. */
export function makeDialTexture() {
  const SIZE = 2048;
  const { canvas, ctx } = makeCanvas(SIZE);
  const cx = SIZE / 2;
  const cy = SIZE / 2;
  const MM = 64; // pixels per millimetre (1024 px = 16 mm)
  const X = (mm: number) => cx + mm * MM;
  const Y = (mm: number) => cy - mm * MM;
  const R = (mm: number) => mm * MM;
  const rnd = seededRandom(126613);

  // Deep royal blue sunray field.
  const base = ctx.createRadialGradient(X(-2.4), Y(2.6), R(0.3), cx, cy, R(16.5));
  base.addColorStop(0, '#0c4d9c');
  base.addColorStop(0.22, '#083d84');
  base.addColorStop(0.52, '#062f70');
  base.addColorStop(0.78, '#04235a');
  base.addColorStop(1, '#02163c');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, SIZE, SIZE);

  // Finely rayed sunburst: thousands of tiny azimuthal striations.
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 2400; i++) {
    const a = (i / 2400) * TAU + (rnd() - 0.5) * 0.002;
    const inner = 16 + rnd() * 24;
    const outer = R(15.8);
    const lum = rnd();
    ctx.strokeStyle =
      lum > 0.52
        ? `rgba(128,197,255,${0.035 + rnd() * 0.085})`
        : `rgba(0,10,35,${0.05 + rnd() * 0.11})`;
    ctx.lineWidth = 0.6 + rnd() * 2.6;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
    ctx.lineTo(Math.cos(a) * outer, Math.sin(a) * outer);
    ctx.stroke();
  }
  // Broad directional sheen sweeping across the dial (static, secondary to shader sheen).
  const sheen = ctx.createLinearGradient(-R(9), R(7), R(10), -R(8));
  sheen.addColorStop(0, 'rgba(120,205,255,0)');
  sheen.addColorStop(0.36, 'rgba(105,188,255,0.08)');
  sheen.addColorStop(0.48, 'rgba(220,244,255,0.12)');
  sheen.addColorStop(0.6, 'rgba(88,172,244,0.07)');
  sheen.addColorStop(1, 'rgba(60,140,220,0)');
  ctx.fillStyle = sheen;
  ctx.beginPath();
  ctx.arc(0, 0, R(15.5), 0, TAU);
  ctx.fill();
  ctx.restore();

  // Outer minute track.
  ctx.save();
  ctx.translate(cx, cy);
  for (let m = 0; m < 60; m++) {
    const a = (m / 60) * TAU - Math.PI / 2;
    const isFive = m % 5 === 0;
    const r0 = R(13.62);
    const r1 = R(isFive ? 13.05 : 13.32);
    ctx.strokeStyle = 'rgba(224,238,250,0.86)';
    ctx.lineWidth = isFive ? 8 : 5.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
    ctx.stroke();
  }
  ctx.restore();

  const spaced = (
    text: string,
    x: number,
    y: number,
    spacing: number,
    font: string,
    color = 'rgba(238,246,252,0.97)',
  ) => {
    ctx.save();
    ctx.font = font;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    const widths = [...text].map((ch) => ctx.measureText(ch).width);
    const total = widths.reduce((a, b) => a + b, 0) + spacing * (text.length - 1);
    let px = x - total / 2;
    ctx.textAlign = 'left';
    [...text].forEach((ch, i) => {
      ctx.fillText(ch, px, y);
      px += widths[i] + spacing;
    });
    ctx.restore();
  };

  // Rolex-style five-point coronet, drawn as a crisp white mark.
  const crownAt = (x: number, y: number, s: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = 'rgba(241,248,253,0.97)';
    ctx.fillStyle = 'rgba(241,248,253,0.97)';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const tips = [-1, -0.48, 0, 0.48, 1].map((t, i) => ({
      x: t * 23 * s,
      y: -[0.0, 0.25, 0.34, 0.25, 0.0][i] * 23 * s - 11 * s,
    }));
    ctx.lineWidth = 4.6 * s;
    tips.forEach((t) => {
      ctx.beginPath();
      ctx.moveTo(0, 10 * s);
      ctx.quadraticCurveTo(t.x * 0.5, 2 * s, t.x, t.y);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(t.x, t.y - 3.2 * s, 4.1 * s, 0, TAU);
      ctx.fill();
    });
    ctx.beginPath();
    ctx.ellipse(0, 12.5 * s, 15.5 * s, 7.2 * s, 0, 0, TAU);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 12.5 * s, 8.5 * s, 3.6 * s, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  };

  crownAt(X(0), Y(8.28), 1.28);

  spaced('ROLEX', X(0), Y(6.72), 17, '600 142px "Bodoni Moda", Georgia, serif');
  spaced('PERPETUAL DATE', X(0), Y(5.45), 4.6, '500 48px Inter, Arial, sans-serif');

  spaced('SUBMARINER', X(0), Y(-6.32), 4.8, '500 75px Inter, Arial, sans-serif');
  ctx.save();
  ctx.font = 'italic 500 69px "Bodoni Moda", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(232,242,250,0.96)';
  ctx.fillText('1000ft = 300m', X(0), Y(-7.62));
  ctx.restore();
  spaced('SUPERLATIVE CHRONOMETER', X(0), Y(-8.72), 2.5, '400 35px Inter, Arial, sans-serif', 'rgba(230,241,250,0.9)');
  spaced('OFFICIALLY CERTIFIED', X(0), Y(-9.52), 3, '400 35px Inter, Arial, sans-serif', 'rgba(230,241,250,0.9)');
  spaced('SWISS MADE', X(0), Y(-12.92), 3.4, '500 27px Inter, Arial, sans-serif', 'rgba(225,237,247,0.9)');

  // Very subtle vignette to seat the printed field beneath the rehaut.
  const edge = ctx.createRadialGradient(cx, cy, R(11.8), cx, cy, R(15.2));
  edge.addColorStop(0, 'rgba(0,4,14,0)');
  edge.addColorStop(1, 'rgba(0,4,14,0.38)');
  ctx.fillStyle = edge;
  ctx.beginPath();
  ctx.arc(cx, cy, R(15.1), 0, TAU);
  ctx.fill();

  return finishTexture(canvas, { srgb: true, wrap: THREE.ClampToEdgeWrapping, anisotropy: 16 });
}

/** One ivory date cell. 31 separate printed numerals; never morphed. */
export function makeDateCellTexture(day: number) {
  const { canvas, ctx } = makeCanvas(256, 208);
  const bg = ctx.createLinearGradient(0, 0, 256, 208);
  bg.addColorStop(0, '#fbfaf4');
  bg.addColorStop(0.6, '#f1eee3');
  bg.addColorStop(1, '#e4dfd0');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 208);
  // Fine inward bevel framing the aperture.
  ctx.strokeStyle = 'rgba(90,85,70,0.45)';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 248, 200);
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = 3;
  ctx.strokeRect(11, 11, 234, 186);
  ctx.fillStyle = '#0c0e10';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 160px Inter, Helvetica, Arial, sans-serif';
  ctx.fillText(String(day), 128, 110);
  return finishTexture(canvas, { srgb: true, wrap: THREE.ClampToEdgeWrapping, anisotropy: 8 });
}

/**
 * 31 separately printed dates packed into one atlas. The planes on the date
 * wheel each reference their own cell; the wheel indexes as a rigid body.
 */
export function makeDateAtlasTexture() {
  const COLS = 8;
  const ROWS = 4;
  const CW = 256;
  const CH = 196;
  const { canvas, ctx } = makeCanvas(COLS * CW, ROWS * CH);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  for (let day = 1; day <= 31; day++) {
    const idx = day - 1;
    const col = idx % COLS;
    const row = Math.floor(idx / COLS);
    const ox = col * CW;
    const oy = row * CH;
    const bg = ctx.createLinearGradient(ox, oy, ox + CW, oy + CH);
    bg.addColorStop(0, '#fdfcf7');
    bg.addColorStop(0.58, '#f4f1e7');
    bg.addColorStop(1, '#e7e1d2');
    ctx.fillStyle = bg;
    ctx.fillRect(ox, oy, CW, CH);
    ctx.strokeStyle = 'rgba(85,80,66,0.52)';
    ctx.lineWidth = 6;
    ctx.strokeRect(ox + 3, oy + 3, CW - 6, CH - 6);
    ctx.strokeStyle = 'rgba(255,255,255,0.68)';
    ctx.lineWidth = 2;
    ctx.strokeRect(ox + 9, oy + 9, CW - 18, CH - 18);
    ctx.fillStyle = '#0b0d0f';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 152px Inter, Helvetica, Arial, sans-serif';
    ctx.fillText(String(day), ox + CW / 2, oy + CH / 2 + 8);
  }
  return {
    texture: finishTexture(canvas, { srgb: true, wrap: THREE.ClampToEdgeWrapping, anisotropy: 8 }),
    cols: COLS,
    rows: ROWS,
  };
}

/** Gold-filled bezel numerals 10..50, transparent alpha atlas. */
export function makeBezelNumeralTexture(label: string) {
  const { canvas, ctx } = makeCanvas(320, 240);
  ctx.clearRect(0, 0, 320, 240);
  ctx.save();
  ctx.translate(160, 120);
  ctx.scale(1.14, 1);
  ctx.font = '700 184px Rajdhani, "Arial Narrow", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255,255,255,0.98)';
  ctx.fillText(label, 0, 10);
  ctx.restore();
  const tex = finishTexture(canvas, { srgb: true, wrap: THREE.ClampToEdgeWrapping, anisotropy: 8 });
  return tex;
}

/** Gold crown medallion on the winding crown cap. */
export function makeCrownCapTextures() {
  const SIZE = 768;
  const { canvas, ctx } = makeCanvas(SIZE);
  const c = SIZE / 2;
  const g = ctx.createRadialGradient(c - 120, c - 150, 20, c, c, 390);
  g.addColorStop(0, '#f6d999');
  g.addColorStop(0.35, '#e3b76b');
  g.addColorStop(0.7, '#c49247');
  g.addColorStop(1, '#8f6328');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, SIZE, SIZE);
  // Fine circular brushing on the medallion.
  ctx.save();
  ctx.translate(c, c);
  const rnd = seededRandom(55);
  for (let i = 0; i < 420; i++) {
    const r = 40 + rnd() * 320;
    ctx.strokeStyle = `rgba(${rnd() > 0.5 ? '255,238,190' : '90,60,20'},${0.04 + rnd() * 0.08})`;
    ctx.lineWidth = 0.5 + rnd() * 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, r, rnd() * TAU, rnd() * TAU + 0.5 + rnd());
    ctx.stroke();
  }
  ctx.restore();

  const drawCrown = (stroke: string, fill: string, offset = 0) => {
    ctx.save();
    ctx.translate(c, c + 30 + offset);
    ctx.strokeStyle = stroke;
    ctx.fillStyle = fill;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const baseY = 118;
    const tips = [
      { x: -132, y: -62 },
      { x: -68, y: -120 },
      { x: 0, y: -142 },
      { x: 68, y: -120 },
      { x: 132, y: -62 },
    ];
    ctx.lineWidth = 21;
    tips.forEach((t) => {
      ctx.beginPath();
      ctx.moveTo(0, baseY - 28);
      ctx.quadraticCurveTo(t.x * 0.48, 18, t.x, t.y);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(t.x, t.y - 12, 17, 0, TAU);
      ctx.fill();
      ctx.stroke();
    });
    ctx.beginPath();
    ctx.ellipse(0, baseY, 93, 36, 0, 0, TAU);
    ctx.lineWidth = 22;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, baseY, 44, 18, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  };
  // Engraved inner shadow then raised highlight.
  drawCrown('rgba(61,38,12,0.62)', 'rgba(61,38,12,0.62)', 7);
  drawCrown('rgba(255,233,177,0.98)', '#f4d28a', 0);
  ctx.strokeStyle = 'rgba(80,50,18,0.55)';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.arc(c, c, 364, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,236,188,0.56)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(c, c, 351, 0, TAU);
  ctx.stroke();
  const map = finishTexture(canvas, { srgb: true, wrap: THREE.ClampToEdgeWrapping, anisotropy: 16 });

  // Bump derived from luminance of the same mark.
  const { canvas: bc, ctx: bx } = makeCanvas(512);
  bx.fillStyle = '#777';
  bx.fillRect(0, 0, 512, 512);
  bx.save();
  bx.translate(256, 256 + 18);
  bx.strokeStyle = '#e8e8e8';
  bx.fillStyle = '#f0f0f0';
  bx.lineCap = 'round';
  bx.lineJoin = 'round';
  bx.lineWidth = 14;
  const tips = [
    { x: -88, y: -41 },
    { x: -45, y: -80 },
    { x: 0, y: -95 },
    { x: 45, y: -80 },
    { x: 88, y: -41 },
  ];
  tips.forEach((t) => {
    bx.beginPath();
    bx.moveTo(0, 60);
    bx.quadraticCurveTo(t.x * 0.48, 12, t.x, t.y);
    bx.stroke();
    bx.beginPath();
    bx.arc(t.x, t.y - 8, 11, 0, TAU);
    bx.fill();
  });
  bx.beginPath();
  bx.ellipse(0, 79, 62, 24, 0, 0, TAU);
  bx.stroke();
  bx.restore();
  bx.fillStyle = '#000';
  bx.beginPath();
  bx.arc(256, 256, 510, 0, TAU);
  bx.fill();
  const bump = finishTexture(bc, { srgb: false, wrap: THREE.ClampToEdgeWrapping });
  return { map, bump };
}

/** Soft radial glow used for the restrained Chromalight bloom. */
export function makeGlowTexture() {
  const { canvas, ctx } = makeCanvas(128);
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.18, 'rgba(180,235,255,0.85)');
  g.addColorStop(0.45, 'rgba(86,207,255,0.32)');
  g.addColorStop(1, 'rgba(86,207,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return finishTexture(canvas, { srgb: true, wrap: THREE.ClampToEdgeWrapping, anisotropy: 1 });
}

/** Fine brushed-gold roughness modulation. */
export function makeBrushedGoldTexture() {
  return makeBrushedTexture('horizontal', 31);
}

/** Equirectangular studio probes. These drive physically based metal reflections. */
export function makeStudioEnvCanvas(kind: 'studio' | 'navy' | 'dark' | 'ocean') {
  const W = 2048;
  const H = 1024;
  const rnd = seededRandom(4242);
  const { canvas, ctx } = makeCanvas(W, H);
  const rect = (x: number, y: number, w: number, h: number, color: string, blur = 20, r = 24) => {
    ctx.save();
    ctx.filter = `blur(${blur}px)`;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
    ctx.restore();
  };
  const glow = (x: number, y: number, r: number, color: string) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  };

  if (kind === 'studio') {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#f8fbff');
    bg.addColorStop(0.24, '#e4eff8');
    bg.addColorStop(0.4, '#8fa5b8');
    bg.addColorStop(0.49, '#40576b');
    bg.addColorStop(0.58, '#2c4052');
    bg.addColorStop(0.78, '#32495d');
    bg.addColorStop(0.92, '#536c81');
    bg.addColorStop(1, '#7d95a8');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    // Overhead softbox bank — broad white sources for sweeping highlights.
    rect(140, 74, 640, 250, 'rgba(255,255,255,1.0)', 34, 44);
    rect(910, 52, 520, 280, 'rgba(255,255,255,0.98)', 38, 46);
    rect(1620, 96, 380, 220, 'rgba(255,252,244,0.95)', 38, 46);
    // Narrow vertical strip lights and a warm card at the horizon.
    rect(365, 360, 150, 250, 'rgba(198,232,255,0.94)', 30, 30);
    rect(790, 390, 100, 240, 'rgba(255,255,255,0.96)', 22, 24);
    rect(1180, 356, 190, 250, 'rgba(211,239,255,0.86)', 34, 30);
    rect(1560, 340, 110, 280, 'rgba(255,235,202,0.93)', 24, 26);
    // Deep negative-fill cards create crisp dark bands in the polished bevels.
    // Broad rear-facing softbox (equirect u≈0.25) so the caseback and the back
    // of the bracelet read as bright Oystersteel in the engineering studio.
    rect(355, 298, 290, 310, 'rgba(238,246,255,0.96)', 34, 40);
    rect(720, 420, 120, 280, 'rgba(6,13,21,0.82)', 26, 24);
    rect(920, 440, 240, 280, 'rgba(4,10,17,0.92)', 34, 22);
    // Front/rear normal-incidence reflection zone (equirect u≈0.75): a broad
    // bright softbox so the sapphire, caseback and dial read cleanly in white.
    rect(1310, 236, 350, 356, 'rgba(245,250,255,0.96)', 38, 44);
    rect(1690, 430, 110, 280, 'rgba(6,14,22,0.84)', 28, 22);
    rect(40, 380, 220, 260, 'rgba(7,16,25,0.82)', 34, 24);
    rect(1740, 370, 250, 280, 'rgba(6,14,22,0.86)', 34, 24);
    // A low cool bounce so undersides never fall completely black.
    glow(1000, 780, 360, 'rgba(102,143,176,0.38)');
    glow(824, 210, 300, 'rgba(255,255,255,0.62)');
    glow(1520, 460, 260, 'rgba(255,228,184,0.35)');
    // Thin horizon highlight line (reads as a chrome-like streak along edges).
    rect(660, 472, 880, 15, 'rgba(255,255,255,0.82)', 8, 8);
  } else if (kind === 'navy') {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#06192c');
    bg.addColorStop(0.45, '#0b2b49');
    bg.addColorStop(0.58, '#091f36');
    bg.addColorStop(1, '#020b15');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    // Warm key strips that rake the gold case and crown.
    rect(220, 160, 560, 180, 'rgba(255,235,198,0.95)', 34, 44);
    rect(980, 120, 260, 320, 'rgba(255,218,160,0.72)', 40, 42);
    rect(1480, 260, 300, 130, 'rgba(255,239,210,0.92)', 26, 38);
    // Cool edge cards for steel.
    rect(650, 380, 120, 360, 'rgba(130,198,255,0.78)', 26, 28);
    rect(1220, 420, 170, 330, 'rgba(72,148,220,0.6)', 34, 28);
    rect(80, 470, 170, 240, 'rgba(52,118,185,0.48)', 32, 26);
    rect(1760, 500, 180, 260, 'rgba(118,182,240,0.55)', 32, 28);
    glow(640, 260, 430, 'rgba(255,214,153,0.24)');
    glow(1450, 270, 320, 'rgba(61,146,223,0.22)');
  } else if (kind === 'dark') {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#02060a');
    bg.addColorStop(0.5, '#050d14');
    bg.addColorStop(1, '#010305');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    rect(160, 160, 520, 70, 'rgba(90,147,178,0.58)', 38, 30);
    rect(980, 100, 110, 380, 'rgba(150,209,235,0.7)', 32, 36);
    rect(1560, 220, 350, 80, 'rgba(255,218,163,0.66)', 30, 30);
    rect(1420, 430, 150, 300, 'rgba(54,104,140,0.44)', 36, 30);
    glow(1040, 290, 250, 'rgba(86,172,216,0.3)');
    glow(430, 190, 240, 'rgba(118,177,207,0.2)');
  } else {
    // Ocean: luminous surface overhead, deep blue body, shafts.
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#9ee6ff');
    bg.addColorStop(0.13, '#3ba4dc');
    bg.addColorStop(0.32, '#0b65a2');
    bg.addColorStop(0.55, '#054b7d');
    bg.addColorStop(0.8, '#031f35');
    bg.addColorStop(1, '#010b14');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    // Broken surface light and caustic ribbons.
    for (let i = 0; i < 28; i++) {
      const x = rnd() * W;
      const y = 40 + rnd() * 220;
      const w = 80 + rnd() * 360;
      rect(x, y, w, 14 + rnd() * 34, `rgba(225,250,255,${0.28 + rnd() * 0.45})`, 16, 20);
    }
    for (let i = 0; i < 9; i++) {
      ctx.save();
      ctx.filter = 'blur(18px)';
      ctx.fillStyle = 'rgba(156,229,255,0.18)';
      const x = 120 + i * 215 + rnd() * 60;
      ctx.beginPath();
      ctx.moveTo(x, 60);
      ctx.lineTo(x + 150 + rnd() * 120, 60);
      ctx.lineTo(x + 450 + rnd() * 180, 760);
      ctx.lineTo(x + 300, 760);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    glow(1024, 100, 500, 'rgba(177,240,255,0.5)');
    rect(360, 360, 260, 120, 'rgba(68,174,229,0.42)', 42, 40);
    rect(1460, 380, 300, 140, 'rgba(58,160,216,0.38)', 42, 40);
  }
  return canvas;
}

export function makeEnvironmentMap(renderer: THREE.WebGLRenderer, kind: 'studio' | 'navy' | 'dark' | 'ocean') {
  const canvas = makeStudioEnvCanvas(kind);
  const tex = new THREE.CanvasTexture(canvas);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const rt = pmrem.fromEquirectangular(tex);
  tex.dispose();
  pmrem.dispose();
  return rt.texture;
}

/** Soft deterministic grain tile layered over gradients via CSS. */
export function makeGrainDataUrl() {
  const { canvas, ctx } = makeCanvas(160);
  const img = ctx.createImageData(160, 160);
  const rnd = seededRandom(9);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 128 + Math.floor((rnd() - 0.5) * 110);
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL('image/png');
}
