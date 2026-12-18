import * as THREE from 'three';

export interface WatchTextureBundle {
  dialColor: THREE.CanvasTexture;
  dialRoughness: THREE.CanvasTexture;
  dialBump: THREE.CanvasTexture;
  dialMetalness: THREE.CanvasTexture;
  bezelColor: THREE.CanvasTexture;
  bezelMetalness: THREE.CanvasTexture;
  bezelRoughness: THREE.CanvasTexture;
  bezelBump: THREE.CanvasTexture;
  dateDiscColor: THREE.CanvasTexture;
  steelBrushedBump: THREE.CanvasTexture;
  steelBrushedRoughness: THREE.CanvasTexture;
  rehautBump: THREE.CanvasTexture;
  rehautColor: THREE.CanvasTexture;
  perlageBump: THREE.CanvasTexture;
  perlageRoughness: THREE.CanvasTexture;
  genevaBump: THREE.CanvasTexture;
  genevaRoughness: THREE.CanvasTexture;
  casebackBrushBump: THREE.CanvasTexture;
  casebackBrushRoughness: THREE.CanvasTexture;
  crownEngraveBump: THREE.CanvasTexture;
  claspEngraveBump: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('2D canvas context unavailable');
  return [c, ctx];
}

function configureTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  anisotropy = 8,
  wrapS: THREE.Wrapping = THREE.ClampToEdgeWrapping,
  wrapT: THREE.Wrapping = THREE.ClampToEdgeWrapping
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = anisotropy;
  tex.wrapS = wrapS;
  tex.wrapT = wrapT;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/** Deterministic PRNG for repeatable textures across reloads & QA runs */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Draw the classic 5-point watchmaker coronet vector silhouette */
export function drawCoronet(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  fillStyle: string
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.fillStyle = fillStyle;

  // Oval base ring
  ctx.beginPath();
  ctx.ellipse(0, 0.72, 0.56, 0.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Inner dark oval cutout? Drawn cleanly as full shape using stroke/composite
  const spikes: Array<[number, number, number, number]> = [
    [-0.95, -0.35, -0.45, 0.65],
    [-0.5, -0.78, -0.22, 0.62],
    [0.0, -0.96, 0.0, 0.60],
    [0.5, -0.78, 0.22, 0.62],
    [0.95, -0.35, 0.45, 0.65],
  ];

  for (const [tipX, tipY, baseX, baseY] of spikes) {
    ctx.beginPath();
    ctx.moveTo(baseX - 0.11, baseY);
    ctx.lineTo(tipX, tipY);
    ctx.lineTo(baseX + 0.11, baseY);
    ctx.closePath();
    ctx.fill();

    // Rounded pearl ball on tip
    ctx.beginPath();
    ctx.arc(tipX, tipY, 0.115, 0, Math.PI * 2);
    ctx.fill();
  }

  // Smooth connecting web
  ctx.beginPath();
  ctx.moveTo(-0.56, 0.72);
  ctx.quadraticCurveTo(0, 0.42, 0.56, 0.72);
  ctx.quadraticCurveTo(0, 0.94, -0.56, 0.72);
  ctx.fill();

  ctx.restore();
}

function buildDialTextures(): {
  color: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
  metalness: THREE.CanvasTexture;
} {
  const S = 2048;
  const C = S / 2;
  const R = S * 0.485;
  const rand = mulberry32(126613);

  const [cCol, ctxCol] = makeCanvas(S, S);
  const [cRgh, ctxRgh] = makeCanvas(S, S);
  const [cBmp, ctxBmp] = makeCanvas(S, S);
  const [cMet, ctxMet] = makeCanvas(S, S);

  // Base royal blue deep sunray metallic gradient
  const baseGrad = ctxCol.createRadialGradient(C, C, 0, C, C, R);
  baseGrad.addColorStop(0.0, '#09439e');
  baseGrad.addColorStop(0.32, '#063382');
  baseGrad.addColorStop(0.72, '#042563');
  baseGrad.addColorStop(1.0, '#021740');
  ctxCol.fillStyle = baseGrad;
  ctxCol.fillRect(0, 0, S, S);

  ctxRgh.fillStyle = '#3f3f3f'; // ~0.25 roughness
  ctxRgh.fillRect(0, 0, S, S);
  ctxBmp.fillStyle = '#808080';
  ctxBmp.fillRect(0, 0, S, S);
  ctxMet.fillStyle = '#dcdcdc'; // ~0.86 metallic sunray lacquer
  ctxMet.fillRect(0, 0, S, S);

  // Subtle broad sunburst directional sectors (characteristic blue flash)
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const w = 0.24 + 0.14 * Math.sin(i * 2.1);
    const sectorAlpha = i % 2 === 0 ? 0.11 : 0.045;
    ctxCol.save();
    ctxCol.translate(C, C);
    ctxCol.rotate(a);
    const lg = ctxCol.createLinearGradient(0, -R * w, 0, R * w);
    lg.addColorStop(0, 'rgba(38, 128, 255, 0)');
    lg.addColorStop(0.5, `rgba(54, 148, 255, ${sectorAlpha})`);
    lg.addColorStop(1, 'rgba(38, 128, 255, 0)');
    ctxCol.fillStyle = lg;
    ctxCol.beginPath();
    ctxCol.moveTo(0, 0);
    ctxCol.lineTo(R * 1.05, -R * w);
    ctxCol.lineTo(R * 1.05, R * w);
    ctxCol.closePath();
    ctxCol.fill();
    ctxCol.restore();
  }

  // Fine radial brushed sunray streaks (2,400 rays)
  ctxCol.save();
  ctxRgh.save();
  ctxBmp.save();
  ctxCol.translate(C, C);
  ctxRgh.translate(C, C);
  ctxBmp.translate(C, C);
  for (let i = 0; i < 2400; i++) {
    const ang = (i / 2400) * Math.PI * 2 + (rand() - 0.5) * 0.002;
    const v = rand();
    const bright = Math.pow(Math.abs(Math.sin(ang * 2 + 0.65)), 2.2);
    const alpha = 0.02 + v * 0.055 + bright * 0.06;
    ctxCol.strokeStyle =
      v > 0.45 ? `rgba(42, 130, 240, ${alpha})` : `rgba(1, 16, 48, ${alpha * 1.25})`;
    ctxCol.lineWidth = 1.0 + rand() * 1.2;
    ctxCol.beginPath();
    ctxCol.moveTo(Math.cos(ang) * 20, Math.sin(ang) * 20);
    ctxCol.lineTo(Math.cos(ang) * R, Math.sin(ang) * R);
    ctxCol.stroke();

    const rghVal = Math.round(48 + v * 46 + bright * 18);
    ctxRgh.strokeStyle = `rgb(${rghVal},${rghVal},${rghVal})`;
    ctxRgh.lineWidth = 1.2;
    ctxRgh.beginPath();
    ctxRgh.moveTo(Math.cos(ang) * 18, Math.sin(ang) * 18);
    ctxRgh.lineTo(Math.cos(ang) * R, Math.sin(ang) * R);
    ctxRgh.stroke();

    const bmpVal = Math.round(108 + v * 42);
    ctxBmp.strokeStyle = `rgb(${bmpVal},${bmpVal},${bmpVal})`;
    ctxBmp.lineWidth = 1.1;
    ctxBmp.beginPath();
    ctxBmp.moveTo(Math.cos(ang) * 18, Math.sin(ang) * 18);
    ctxBmp.lineTo(Math.cos(ang) * R, Math.sin(ang) * R);
    ctxBmp.stroke();
  }
  ctxCol.restore();
  ctxRgh.restore();
  ctxBmp.restore();

  // Outer minute track (60 crisp white ticks)
  const tickOuter = R * 0.945;
  const tickInnerMinor = R * 0.878;
  const tickInnerMajor = R * 0.858;
  ctxCol.strokeStyle = '#F2F4F8';
  ctxRgh.strokeStyle = '#808080';
  ctxMet.strokeStyle = '#262626';
  for (let m = 0; m < 60; m++) {
    // Small clear zone around 6 o'clock for SWISS MADE
    if (m === 29 || m === 31) continue;
    const isFive = m % 5 === 0;
    const ang = (m / 60) * Math.PI * 2 - Math.PI / 2;
    ctxCol.lineWidth = isFive ? 11 : 6.5;
    ctxCol.beginPath();
    ctxCol.moveTo(C + Math.cos(ang) * (isFive ? tickInnerMajor : tickInnerMinor), C + Math.sin(ang) * (isFive ? tickInnerMajor : tickInnerMinor));
    ctxCol.lineTo(C + Math.cos(ang) * tickOuter, C + Math.sin(ang) * tickOuter);
    ctxCol.stroke();

    ctxMet.lineWidth = isFive ? 12 : 7;
    ctxMet.beginPath();
    ctxMet.moveTo(C + Math.cos(ang) * (isFive ? tickInnerMajor : tickInnerMinor), C + Math.sin(ang) * (isFive ? tickInnerMajor : tickInnerMinor));
    ctxMet.lineTo(C + Math.cos(ang) * tickOuter, C + Math.sin(ang) * tickOuter);
    ctxMet.stroke();
  }

  // Dial typography (non-metallic crisp pad-printed white ink)
  const drawText = (
    text: string,
    x: number,
    y: number,
    font: string,
    tracking = 0
  ) => {
    ctxCol.save();
    ctxMet.save();
    ctxRgh.save();
    ctxCol.font = font;
    ctxMet.font = font;
    ctxRgh.font = font;
    ctxCol.textAlign = 'center';
    ctxCol.textBaseline = 'middle';
    ctxMet.textAlign = 'center';
    ctxMet.textBaseline = 'middle';
    ctxRgh.textAlign = 'center';
    ctxRgh.textBaseline = 'middle';
    ctxCol.fillStyle = '#F5F6F8';
    ctxMet.fillStyle = '#181818';
    ctxRgh.fillStyle = '#999999';

    if (tracking === 0) {
      ctxCol.fillText(text, x, y);
      ctxMet.fillText(text, x, y);
      ctxRgh.fillText(text, x, y);
    } else {
      const chars = text.split('');
      const widths = chars.map((ch) => ctxCol.measureText(ch).width);
      const total = widths.reduce((a, b) => a + b, 0) + tracking * (chars.length - 1);
      let cur = x - total / 2;
      chars.forEach((ch, idx) => {
        const cx = cur + widths[idx] / 2;
        ctxCol.fillText(ch, cx, y);
        ctxMet.fillText(ch, cx, y);
        ctxRgh.fillText(ch, cx, y);
        cur += widths[idx] + tracking;
      });
    }
    ctxCol.restore();
    ctxMet.restore();
    ctxRgh.restore();
  };

  // Upper dial block
  drawText('ROLEX', C, C - R * 0.34, '600 84px "Bodoni Moda", Georgia, serif', 14);
  drawText('OYSTER PERPETUAL DATE', C, C - R * 0.255, '500 32px "Inter", Arial, sans-serif', 4.5);

  // Lower dial block
  drawText('SUBMARINER', C, C + R * 0.315, '600 50px "Inter", Arial, sans-serif', 7);
  drawText('1000ft = 300m', C, C + R * 0.382, 'italic 500 38px "Bodoni Moda", Georgia, serif', 2.5);
  drawText('SUPERLATIVE CHRONOMETER', C, C + R * 0.438, '500 26px "Inter", Arial, sans-serif', 2.5);
  drawText('OFFICIALLY CERTIFIED', C, C + R * 0.482, '500 26px "Inter", Arial, sans-serif', 2.5);

  // SWISS [coronet] MADE at 6 o'clock edge
  drawText('SWISS', C - 102, C + R * 0.905, '600 22px "Inter", Arial, sans-serif', 2);
  drawCoronet(ctxCol, C, C + R * 0.902, 18, '#F2F4F8');
  drawText('MADE', C + 100, C + R * 0.905, '600 22px "Inter", Arial, sans-serif', 2);

  // Subtle metallic bevel shadow under 12 o'clock coronet location
  drawCoronet(ctxCol, C, C - R * 0.47, 52, 'rgba(0,0,0,0.35)');

  return {
    color: configureTexture(cCol, true),
    roughness: configureTexture(cRgh, false),
    bump: configureTexture(cBmp, false),
    metalness: configureTexture(cMet, false),
  };
}

function buildBezelTextures(): {
  color: THREE.CanvasTexture;
  metalness: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const S = 2048;
  const C = S / 2;
  // UV space maps full square [-R, R] -> [0, S], where insertOuterR = 0.01975m
  const R_OUT = S * 0.49;
  const R_IN = R_OUT * (0.0160 / 0.01975);
  const R_MID = (R_OUT + R_IN) * 0.5;
  const BAND = R_OUT - R_IN;

  const [cCol, ctxCol] = makeCanvas(S, S);
  const [cMet, ctxMet] = makeCanvas(S, S);
  const [cRgh, ctxRgh] = makeCanvas(S, S);
  const [cBmp, ctxBmp] = makeCanvas(S, S);

  // High-gloss royal blue Cerachrom base
  const g = ctxCol.createRadialGradient(C, C, R_IN * 0.96, C, C, R_OUT * 1.02);
  g.addColorStop(0.0, '#042763');
  g.addColorStop(0.35, '#09439e');
  g.addColorStop(0.75, '#063382');
  g.addColorStop(1.0, '#031e50');
  ctxCol.fillStyle = g;
  ctxCol.fillRect(0, 0, S, S);

  ctxMet.fillStyle = '#181818'; // Dielectric ceramic
  ctxMet.fillRect(0, 0, S, S);
  ctxRgh.fillStyle = '#121212'; // Very glossy ~0.07 roughness
  ctxRgh.fillRect(0, 0, S, S);
  ctxBmp.fillStyle = '#b8b8b8'; // Raised top ceramic surface
  ctxBmp.fillRect(0, 0, S, S);

  const goldFill = '#E7C16C';
  const applyGold = (drawFn: (ctx: CanvasRenderingContext2D) => void) => {
    ctxCol.save();
    ctxCol.fillStyle = goldFill;
    drawFn(ctxCol);
    ctxCol.restore();

    ctxMet.save();
    ctxMet.fillStyle = '#FAFAFA';
    drawFn(ctxMet);
    ctxMet.restore();

    ctxRgh.save();
    ctxRgh.fillStyle = '#383838'; // ~0.22 satin gold inside engraving
    drawFn(ctxRgh);
    ctxRgh.restore();

    ctxBmp.save();
    ctxBmp.fillStyle = '#404040'; // Recessed engraving
    drawFn(ctxBmp);
    ctxBmp.restore();
  };

  // Inverted triangle at 12 o'clock (angle = -PI/2)
  applyGold((ctx) => {
    ctx.translate(C, C);
    ctx.beginPath();
    ctx.moveTo(0, -(R_IN + BAND * 0.14));
    ctx.lineTo(-BAND * 0.42, -(R_OUT - BAND * 0.11));
    ctx.lineTo(BAND * 0.42, -(R_OUT - BAND * 0.11));
    ctx.closePath();
    ctx.fill();
  });

  // 1-14 minute ticks (excluding 5 and 10 which get bar / numeral)
  for (let m = 1; m <= 14; m++) {
    if (m === 5 || m === 10) continue;
    const ang = (m / 60) * Math.PI * 2 - Math.PI / 2;
    applyGold((ctx) => {
      ctx.translate(C, C);
      ctx.rotate(ang);
      const w = 13;
      const r0 = R_IN + BAND * 0.25;
      const r1 = R_OUT - BAND * 0.22;
      ctx.fillRect(r0, -w / 2, r1 - r0, w);
    });
  }

  // Baton markers at 5, 15, 25, 35, 45, 55
  for (const m of [5, 15, 25, 35, 45, 55]) {
    const ang = (m / 60) * Math.PI * 2 - Math.PI / 2;
    applyGold((ctx) => {
      ctx.translate(C, C);
      ctx.rotate(ang);
      const w = 32;
      const r0 = R_IN + BAND * 0.19;
      const r1 = R_OUT - BAND * 0.16;
      ctx.fillRect(r0, -w / 2, r1 - r0, w);
    });
  }

  // Blocky geometric Rolex numerals at 10, 20, 30, 40, 50 (bottoms oriented toward dial center!)
  for (const m of [10, 20, 30, 40, 50]) {
    const ang = (m / 60) * Math.PI * 2 - Math.PI / 2;
    applyGold((ctx) => {
      ctx.translate(C, C);
      ctx.rotate(ang + Math.PI / 2); // local -Y points radially outward from center
      ctx.font = '700 132px "Inter", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.scale(1.16, 0.88);
      ctx.fillText(String(m), 0, -R_MID / 0.88);
    });
  }

  return {
    color: configureTexture(cCol, true),
    metalness: configureTexture(cMet, false),
    roughness: configureTexture(cRgh, false),
    bump: configureTexture(cBmp, false),
  };
}

/**
 * Date disc texture: crisp 1..31 evenly distributed around radius matching
 * the 3 o'clock aperture. Index `d` sits at angle `((d - 1) / 31) * 2*PI`.
 * When `dateDisc.rotation.z = -((datePos - 1) / 31) * 2*PI`, numeral `datePos`
 * sits horizontally upright right inside the 3 o'clock aperture (+X)!
 */
function buildDateDiscTexture(): THREE.CanvasTexture {
  const S = 2048;
  const C = S / 2;
  // Matches dateDisc geometry outerR=0.0145, innerR=0.0074 mapped onto [0..S]
  // Exact center radius matches WATCH_DIM.cyclopsCenterX (0.00955 m)!
  const R_OUT = S * 0.49;
  const R_NUM = R_OUT * (0.00955 / 0.0145);

  const [c, ctx] = makeCanvas(S, S);
  ctx.fillStyle = '#F3F4F6';
  ctx.fillRect(0, 0, S, S);

  // Subtle concentric machining ring
  ctx.strokeStyle = 'rgba(0,0,0,0.035)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(C, C, R_OUT * 0.96, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#0C0E12';
  ctx.font = '600 96px "Inter", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let d = 1; d <= 31; d++) {
    const theta = ((d - 1) / 31) * Math.PI * 2; // canvas Y-down vs UV Y-up handled carefully!
    // In Three.js CanvasTexture, flipY = true so canvas top (y=0) maps to +Y.
    // Angle +theta CCW in world XY (+X = right, +Y = up) corresponds to -theta in canvas Y-down.
    const canvasAng = -theta;
    ctx.save();
    ctx.translate(C + Math.cos(canvasAng) * R_NUM, C + Math.sin(canvasAng) * R_NUM);
    ctx.rotate(canvasAng); // Keep numeral upright relative to 3 o'clock horizontal aperture!
    ctx.fillText(String(d), 0, 2);
    ctx.restore();
  }

  return configureTexture(c, true, 8);
}

function buildBrushedSteelTextures(): {
  bump: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const S = 1024;
  const rand = mulberry32(904001);
  const [cBmp, ctxBmp] = makeCanvas(S, S);
  const [cRgh, ctxRgh] = makeCanvas(S, S);

  ctxBmp.fillStyle = '#808080';
  ctxBmp.fillRect(0, 0, S, S);
  ctxRgh.fillStyle = '#484848'; // ~0.28 brushed steel base roughness
  ctxRgh.fillRect(0, 0, S, S);

  // Fine directional vertical brushing (along lug / bracelet length)
  for (let i = 0; i < 4200; i++) {
    const x = rand() * S;
    const w = 0.6 + rand() * 1.4;
    const v = Math.round(92 + rand() * 68);
    ctxBmp.fillStyle = `rgba(${v},${v},${v},0.45)`;
    ctxBmp.fillRect(x, 0, w, S);

    const rv = Math.round(52 + rand() * 44);
    ctxRgh.fillStyle = `rgba(${rv},${rv},${rv},0.45)`;
    ctxRgh.fillRect(x, 0, w, S);
  }

  return {
    bump: configureTexture(cBmp, false, 8, THREE.RepeatWrapping, THREE.RepeatWrapping),
    roughness: configureTexture(cRgh, false, 8, THREE.RepeatWrapping, THREE.RepeatWrapping),
  };
}

function buildRehautTextures(): {
  color: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const W = 2048;
  const H = 256;
  const [cCol, ctxCol] = makeCanvas(W, H);
  const [cBmp, ctxBmp] = makeCanvas(W, H);

  ctxCol.fillStyle = '#BCC3CA';
  ctxCol.fillRect(0, 0, W, H);
  ctxBmp.fillStyle = '#909090';
  ctxBmp.fillRect(0, 0, W, H);

  // Subtle horizontal brushed sheen on inner rehaut
  const rand = mulberry32(444123);
  for (let y = 0; y < H; y += 2) {
    const v = Math.round(176 + (rand() - 0.5) * 26);
    ctxCol.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
    ctxCol.fillRect(0, y, W, 2);
  }

  // Engraved repeating ROLEX lettering around perimeter
  const unit = W / 10;
  ctxCol.font = '600 84px "Inter", Arial, sans-serif';
  ctxCol.fillStyle = '#737B84';
  ctxCol.textAlign = 'center';
  ctxCol.textBaseline = 'middle';
  ctxBmp.font = '600 84px "Inter", Arial, sans-serif';
  ctxBmp.fillStyle = '#383838';
  ctxBmp.textAlign = 'center';
  ctxBmp.textBaseline = 'middle';

  for (let i = 0; i < 10; i++) {
    const x = i * unit + unit * 0.5;
    if (i === 5) {
      drawCoronet(ctxCol, x, H * 0.52, 42, '#6A727B');
      drawCoronet(ctxBmp, x, H * 0.52, 42, '#353535');
    } else if (i === 0) {
      ctxCol.font = '600 56px "Inter", Arial, sans-serif';
      ctxBmp.font = '600 56px "Inter", Arial, sans-serif';
      ctxCol.fillText('8R27L419', x, H * 0.52);
      ctxBmp.fillText('8R27L419', x, H * 0.52);
      ctxCol.font = '600 84px "Inter", Arial, sans-serif';
      ctxBmp.font = '600 84px "Inter", Arial, sans-serif';
    } else {
      ctxCol.fillText('ROLEX', x, H * 0.52);
      ctxBmp.fillText('ROLEX', x, H * 0.52);
    }
  }

  return {
    color: configureTexture(cCol, true, 8, THREE.RepeatWrapping, THREE.ClampToEdgeWrapping),
    bump: configureTexture(cBmp, false, 8, THREE.RepeatWrapping, THREE.ClampToEdgeWrapping),
  };
}

function buildPerlageTextures(): {
  bump: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const S = 1024;
  const [cBmp, ctxBmp] = makeCanvas(S, S);
  const [cRgh, ctxRgh] = makeCanvas(S, S);
  ctxBmp.fillStyle = '#787878';
  ctxBmp.fillRect(0, 0, S, S);
  ctxRgh.fillStyle = '#484848';
  ctxRgh.fillRect(0, 0, S, S);

  const step = 44;
  for (let y = 0; y <= S + step; y += step * 0.65) {
    for (let x = 0; x <= S + step; x += step * 0.65) {
      for (let r = step * 0.52; r > 3; r -= 4) {
        const shade = Math.round(92 + 54 * Math.sin(r * 0.8));
        ctxBmp.strokeStyle = `rgba(${shade},${shade},${shade},0.65)`;
        ctxBmp.lineWidth = 2.1;
        ctxBmp.beginPath();
        ctxBmp.arc(x, y, r, 0, Math.PI * 2);
        ctxBmp.stroke();

        const rv = Math.round(45 + 36 * Math.abs(Math.cos(r * 0.7)));
        ctxRgh.strokeStyle = `rgba(${rv},${rv},${rv},0.55)`;
        ctxRgh.lineWidth = 2.0;
        ctxRgh.beginPath();
        ctxRgh.arc(x, y, r, 0, Math.PI * 2);
        ctxRgh.stroke();
      }
    }
  }

  return {
    bump: configureTexture(cBmp, false, 4, THREE.RepeatWrapping, THREE.RepeatWrapping),
    roughness: configureTexture(cRgh, false, 4, THREE.RepeatWrapping, THREE.RepeatWrapping),
  };
}

function buildGenevaTextures(): {
  bump: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const S = 1024;
  const [cBmp, ctxBmp] = makeCanvas(S, S);
  const [cRgh, ctxRgh] = makeCanvas(S, S);
  ctxBmp.fillStyle = '#808080';
  ctxBmp.fillRect(0, 0, S, S);
  ctxRgh.fillStyle = '#404040';
  ctxRgh.fillRect(0, 0, S, S);

  const stripeW = 64;
  for (let x = 0; x < S; x += stripeW) {
    const g = ctxBmp.createLinearGradient(x, 0, x + stripeW, 0);
    g.addColorStop(0.0, '#5a5a5a');
    g.addColorStop(0.5, '#adadad');
    g.addColorStop(1.0, '#5a5a5a');
    ctxBmp.fillStyle = g;
    ctxBmp.fillRect(x, 0, stripeW, S);

    const gr = ctxRgh.createLinearGradient(x, 0, x + stripeW, 0);
    gr.addColorStop(0.0, '#2e2e2e');
    gr.addColorStop(0.5, '#646464');
    gr.addColorStop(1.0, '#2e2e2e');
    ctxRgh.fillStyle = gr;
    ctxRgh.fillRect(x, 0, stripeW, S);

    // Micro arc grain inside stripe
    for (let y = 0; y < S; y += 6) {
      ctxBmp.strokeStyle = 'rgba(255,255,255,0.06)';
      ctxBmp.beginPath();
      ctxBmp.arc(x + stripeW * 0.5, y + stripeW * 0.8, stripeW * 0.9, Math.PI * 1.15, Math.PI * 1.85);
      ctxBmp.stroke();
    }
  }

  return {
    bump: configureTexture(cBmp, false, 4, THREE.RepeatWrapping, THREE.RepeatWrapping),
    roughness: configureTexture(cRgh, false, 4, THREE.RepeatWrapping, THREE.RepeatWrapping),
  };
}

function buildCasebackBrushTextures(): {
  bump: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const S = 1024;
  const C = S / 2;
  const rand = mulberry32(323500);
  const [cBmp, ctxBmp] = makeCanvas(S, S);
  const [cRgh, ctxRgh] = makeCanvas(S, S);

  ctxBmp.fillStyle = '#808080';
  ctxBmp.fillRect(0, 0, S, S);
  ctxRgh.fillStyle = '#484848';
  ctxRgh.fillRect(0, 0, S, S);

  for (let r = 8; r < C; r += 1.5) {
    const v = Math.round(98 + rand() * 58);
    ctxBmp.strokeStyle = `rgb(${v},${v},${v})`;
    ctxBmp.lineWidth = 1.4;
    ctxBmp.beginPath();
    ctxBmp.arc(C, C, r, 0, Math.PI * 2);
    ctxBmp.stroke();

    const rv = Math.round(48 + rand() * 40);
    ctxRgh.strokeStyle = `rgb(${rv},${rv},${rv})`;
    ctxRgh.lineWidth = 1.4;
    ctxRgh.beginPath();
    ctxRgh.arc(C, C, r, 0, Math.PI * 2);
    ctxRgh.stroke();
  }

  return {
    bump: configureTexture(cBmp, false, 8),
    roughness: configureTexture(cRgh, false, 8),
  };
}

function buildCrownFaceBump(): THREE.CanvasTexture {
  const S = 512;
  const C = S / 2;
  const [c, ctx] = makeCanvas(S, S);
  ctx.fillStyle = '#787878';
  ctx.fillRect(0, 0, S, S);

  // Subtle recessed dish ring near perimeter
  ctx.strokeStyle = '#555555';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(C, C, S * 0.44, 0, Math.PI * 2);
  ctx.stroke();

  // Raised Rolex coronet + 3 Triplock dots (center dot larger for yellow gold!)
  drawCoronet(ctx, C, C - 22, 128, '#FFFFFF');
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(C - 56, C + 128, 12, 0, Math.PI * 2);
  ctx.arc(C, C + 128, 17, 0, Math.PI * 2);
  ctx.arc(C + 56, C + 128, 12, 0, Math.PI * 2);
  ctx.fill();

  return configureTexture(c, false, 4);
}

function buildClaspBump(): THREE.CanvasTexture {
  const S = 512;
  const [c, ctx] = makeCanvas(S, S);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, S, S);
  drawCoronet(ctx, S / 2, S / 2, 108, '#EBEBEB');
  return configureTexture(c, false, 4);
}

export function createWatchTextures(): WatchTextureBundle {
  const dial = buildDialTextures();
  const bezel = buildBezelTextures();
  const dateDiscColor = buildDateDiscTexture();
  const steel = buildBrushedSteelTextures();
  const rehaut = buildRehautTextures();
  const perlage = buildPerlageTextures();
  const geneva = buildGenevaTextures();
  const caseback = buildCasebackBrushTextures();
  const crownEngraveBump = buildCrownFaceBump();
  const claspEngraveBump = buildClaspBump();

  const all: THREE.Texture[] = [
    dial.color,
    dial.roughness,
    dial.bump,
    dial.metalness,
    bezel.color,
    bezel.metalness,
    bezel.roughness,
    bezel.bump,
    dateDiscColor,
    steel.bump,
    steel.roughness,
    rehaut.color,
    rehaut.bump,
    perlage.bump,
    perlage.roughness,
    geneva.bump,
    geneva.roughness,
    caseback.bump,
    caseback.roughness,
    crownEngraveBump,
    claspEngraveBump,
  ];

  return {
    dialColor: dial.color,
    dialRoughness: dial.roughness,
    dialBump: dial.bump,
    dialMetalness: dial.metalness,
    bezelColor: bezel.color,
    bezelMetalness: bezel.metalness,
    bezelRoughness: bezel.roughness,
    bezelBump: bezel.bump,
    dateDiscColor,
    steelBrushedBump: steel.bump,
    steelBrushedRoughness: steel.roughness,
    rehautColor: rehaut.color,
    rehautBump: rehaut.bump,
    perlageBump: perlage.bump,
    perlageRoughness: perlage.roughness,
    genevaBump: geneva.bump,
    genevaRoughness: geneva.roughness,
    casebackBrushBump: caseback.bump,
    casebackBrushRoughness: caseback.roughness,
    crownEngraveBump,
    claspEngraveBump,
    dispose: () => {
      all.forEach((t) => t.dispose());
    },
  };
}
