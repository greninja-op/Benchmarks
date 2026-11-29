import * as THREE from 'three';
import { WATCH_SPECS } from './watchManifest';

function drawCoronet(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  fill: string
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = fill;
  ctx.strokeStyle = fill;

  // Base oval ellipse
  ctx.beginPath();
  ctx.ellipse(0, size * 0.36, size * 0.34, size * 0.11, 0, 0, Math.PI * 2);
  ctx.fill();

  // 5 prongs with pearl tips
  const prongs = [
    { bx: -0.26, tx: -0.46, ty: -0.34 },
    { bx: -0.13, tx: -0.23, ty: -0.50 },
    { bx: 0.0, tx: 0.0, ty: -0.58 },
    { bx: 0.13, tx: 0.23, ty: -0.50 },
    { bx: 0.26, tx: 0.46, ty: -0.34 },
  ];

  for (const pr of prongs) {
    ctx.beginPath();
    ctx.moveTo(pr.bx * size - size * 0.045, size * 0.33);
    ctx.lineTo(pr.tx * size, pr.ty * size);
    ctx.lineTo(pr.bx * size + size * 0.045, size * 0.33);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.arc(pr.tx * size, pr.ty * size - size * 0.045, size * 0.068, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export interface DialTextureSet {
  colorMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

/**
 * Generates high-resolution (2048x2048) Royal Blue Sunray Dial textures
 * matching Rolex Submariner Date 126613LB (41mm white dial text).
 */
export function createSunrayDialTextures(): DialTextureSet {
  const size = 2048;
  const cx = size / 2;
  const cy = size / 2;
  const R = size * 0.495;

  // 1. Color canvas
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  // Deep luminous royal sapphire blue radial base (rich jewel tone — never washed-out pastel!)
  const baseGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
  baseGrad.addColorStop(0.0, '#0E4EAE');
  baseGrad.addColorStop(0.42, '#083A8A');
  baseGrad.addColorStop(0.82, '#042560');
  baseGrad.addColorStop(1.0, '#02153B');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, size, size);

  // Authentic anisotropic double-bowtie sunray sheen + ultra-fine radial hairline rays
  for (let i = 0; i < 1440; i++) {
    const a = (i / 1440) * Math.PI * 2;
    const bowtie = Math.pow(Math.abs(Math.cos(a - Math.PI * 0.28)), 2.8);
    const jitter = Math.sin(i * 19.73) * 0.5 + 0.5;
    const alpha = 0.018 + bowtie * 0.16 + jitter * 0.025;
    ctx.strokeStyle =
      jitter > 0.40
        ? `rgba(72, 160, 255, ${alpha.toFixed(3)})`
        : `rgba(2, 14, 42, ${(alpha * 0.8).toFixed(3)})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R);
    ctx.stroke();
  }

  // Crisp white minute / second chapter ring
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 60; i++) {
    const angle = (i / 60) * Math.PI * 2 - Math.PI / 2;
    const isFive = i % 5 === 0;
    const rOuter = R * 0.962;
    const rInner = isFive ? R * 0.902 : R * 0.922;
    ctx.strokeStyle = 'rgba(244, 247, 250, 0.94)';
    ctx.lineWidth = isFive ? 6.5 : 3.6;
    ctx.lineCap = 'butt';
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * rInner, Math.sin(angle) * rInner);
    ctx.lineTo(Math.cos(angle) * rOuter, Math.sin(angle) * rOuter);
    ctx.stroke();
  }
  ctx.restore();

  // Authentic 126613LB white dial typography
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Coronet below 12 o'clock triangle
  drawCoronet(ctx, cx, cy - R * 0.43, R * 0.135, '#F2F5F8');

  // ROLEX
  ctx.fillStyle = '#F5F7FA';
  ctx.font = `600 ${Math.round(R * 0.115)}px "Bodoni Moda", Georgia, serif`;
  ctx.fillText('R O L E X', cx, cy - R * 0.285);

  // OYSTER PERPETUAL DATE
  ctx.font = `500 ${Math.round(R * 0.044)}px "Inter", Arial, sans-serif`;
  ctx.fillStyle = 'rgba(242, 245, 248, 0.94)';
  ctx.fillText('OYSTER PERPETUAL DATE', cx, cy - R * 0.195);

  // Lower dial lettering (above 6 o'clock baton)
  ctx.font = `600 ${Math.round(R * 0.064)}px "Inter", Arial, sans-serif`;
  ctx.fillStyle = '#F5F7FA';
  ctx.fillText('S U B M A R I N E R', cx, cy + R * 0.255);

  ctx.font = `italic 500 ${Math.round(R * 0.052)}px Georgia, serif`;
  ctx.fillText('1000ft = 300m', cx, cy + R * 0.335);

  ctx.font = `500 ${Math.round(R * 0.036)}px "Inter", Arial, sans-serif`;
  ctx.fillStyle = 'rgba(242, 245, 248, 0.92)';
  ctx.fillText('SUPERLATIVE CHRONOMETER', cx, cy + R * 0.415);
  ctx.fillText('OFFICIALLY CERTIFIED', cx, cy + R * 0.468);

  // SWISS [coronet] MADE at 6 o'clock perimeter
  ctx.font = `500 ${Math.round(R * 0.028)}px "Inter", Arial, sans-serif`;
  ctx.fillText('SWISS', cx - R * 0.105, cy + R * 0.92);
  drawCoronet(ctx, cx, cy + R * 0.915, R * 0.034, '#F2F5F8');
  ctx.fillText('MADE', cx + R * 0.105, cy + R * 0.92);

  // 2. Radial brushed bump & roughness map
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = 1024;
  roughCanvas.height = 1024;
  const rCtx = roughCanvas.getContext('2d')!;
  rCtx.fillStyle = '#585858';
  rCtx.fillRect(0, 0, 1024, 1024);

  for (let i = 0; i < 1200; i++) {
    const a = (i / 1200) * Math.PI * 2;
    const v = 55 + Math.floor((Math.sin(i * 31.17) * 0.5 + 0.5) * 75);
    rCtx.strokeStyle = `rgb(${v},${v},${v})`;
    rCtx.lineWidth = 1.2;
    rCtx.beginPath();
    rCtx.moveTo(512, 512);
    rCtx.lineTo(512 + Math.cos(a) * 512, 512 + Math.sin(a) * 512);
    rCtx.stroke();
  }

  const colorMap = new THREE.CanvasTexture(colorCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.anisotropy = 16;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(roughCanvas);
  bumpMap.anisotropy = 8;

  return { colorMap, roughnessMap, bumpMap };
}

export interface BezelTextureSet {
  colorMap: THREE.CanvasTexture;
  metalnessMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

/**
 * Generates high-resolution (2048x2048) Blue Cerachrom Bezel Insert textures
 * with recessed gold-PVD numerals (10, 20, 30, 40, 50), 0–15 minute graduations,
 * 5-minute batons, and 12 o'clock inverted triangle.
 */
export function createBezelInsertTextures(): BezelTextureSet {
  const size = 2048;
  const cx = size / 2;
  const cy = size / 2;
  const rOut = size * 0.5;
  const rIn = rOut * (WATCH_SPECS.bezelInsertInnerRadius / WATCH_SPECS.bezelInsertOuterRadius);
  const rMid = (rOut + rIn) * 0.5;
  const bandW = rOut - rIn;

  const colorCanvas = document.createElement('canvas');
  const metalCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');

  for (const c of [colorCanvas, metalCanvas, roughCanvas, bumpCanvas]) {
    c.width = size;
    c.height = size;
  }

  const cCtx = colorCanvas.getContext('2d')!;
  const mCtx = metalCanvas.getContext('2d')!;
  const rCtx = roughCanvas.getContext('2d')!;
  const bCtx = bumpCanvas.getContext('2d')!;

  // Deep jewel-like royal sapphire ceramic fills (never pale periwinkle!)
  const cerGrad = cCtx.createRadialGradient(cx, cy, rIn, cx, cy, rOut);
  cerGrad.addColorStop(0.0, '#04235E');
  cerGrad.addColorStop(0.5, '#052A70');
  cerGrad.addColorStop(1.0, '#031947');
  cCtx.fillStyle = cerGrad;
  cCtx.fillRect(0, 0, size, size);

  mCtx.fillStyle = '#0A0A0A'; // Ceramic low metalness
  mCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = '#141414'; // Glossy mirror ceramic (roughness ~0.08)
  rCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#E8E8E8'; // Raised ceramic surface (engravings recessed darker)
  bCtx.fillRect(0, 0, size, size);

  // Helper to stamp engraved gold graduation on all 4 maps identically
  const stampGold = (drawFn: (ctx: CanvasRenderingContext2D) => void) => {
    cCtx.save();
    cCtx.fillStyle = '#DFBC6B';
    cCtx.strokeStyle = '#DFBC6B';
    drawFn(cCtx);
    cCtx.restore();

    mCtx.save();
    mCtx.fillStyle = '#F5F5F5'; // High metallic gold
    mCtx.strokeStyle = '#F5F5F5';
    drawFn(mCtx);
    mCtx.restore();

    rCtx.save();
    rCtx.fillStyle = '#484848'; // Satin engraved gold (roughness ~0.28)
    rCtx.strokeStyle = '#484848';
    drawFn(rCtx);
    rCtx.restore();

    bCtx.save();
    bCtx.fillStyle = '#202020'; // Deeply engraved recess
    bCtx.strokeStyle = '#202020';
    drawFn(bCtx);
    bCtx.restore();
  };

  // 12 o'clock inverted triangle (at -PI/2 in canvas coordinates where Y goes down)
  stampGold((ctx) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.beginPath();
    ctx.moveTo(0, -(rIn + bandW * 0.14));
    ctx.lineTo(-bandW * 0.44, -(rOut - bandW * 0.12));
    ctx.lineTo(bandW * 0.44, -(rOut - bandW * 0.12));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  });

  // 1-minute hash marks from 1 to 14 (skip 0, 5, 10)
  for (let m = 1; m <= 14; m++) {
    if (m % 5 === 0) continue;
    const angle = (m / 60) * Math.PI * 2 - Math.PI / 2;
    stampGold((ctx) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle + Math.PI / 2);
      const w = bandW * 0.085;
      const h = bandW * 0.56;
      ctx.fillRect(-w / 2, -(rMid + h / 2), w, h);
      ctx.restore();
    });
  }

  // 5-minute batons (5, 15, 25, 35, 45, 55)
  for (const m of [5, 15, 25, 35, 45, 55]) {
    const angle = (m / 60) * Math.PI * 2 - Math.PI / 2;
    stampGold((ctx) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle + Math.PI / 2);
      const w = bandW * 0.19;
      const h = bandW * 0.64;
      ctx.fillRect(-w / 2, -(rMid + h / 2), w, h);
      ctx.restore();
    });
  }

  // Bold Submariner numerals: 10, 20, 30, 40, 50
  for (const m of [10, 20, 30, 40, 50]) {
    const angle = (m / 60) * Math.PI * 2 - Math.PI / 2;
    stampGold((ctx) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle + Math.PI / 2);
      ctx.font = `700 ${Math.round(bandW * 0.68)}px "Inter", "Arial Narrow", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.scale(1.12, 0.96);
      ctx.fillText(String(m), 0, -rMid / 0.96);
      ctx.restore();
    });
  }

  const colorMap = new THREE.CanvasTexture(colorCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.anisotropy = 16;

  const metalnessMap = new THREE.CanvasTexture(metalCanvas);
  metalnessMap.anisotropy = 16;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.anisotropy = 16;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.anisotropy = 16;

  return { colorMap, metalnessMap, roughnessMap, bumpMap };
}

/**
 * Generates a 2048x2048 31-day date disc texture.
 * Each date 1..31 sits at exact radius dateWindowX so rotating the mesh
 * by (date - 1) * (2*PI/31) aligns that numeral squarely in the 3 o'clock window.
 */
export function createDateDiscTexture(): THREE.CanvasTexture {
  const size = 2048;
  const cx = size / 2;
  const cy = size / 2;
  const discOuterRadiusM = 0.0132;
  const rPx = (WATCH_SPECS.dateWindowX / discOuterRadiusM) * (size * 0.5);

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Matte pearl-white date disc surface
  ctx.fillStyle = '#F3F4F1';
  ctx.fillRect(0, 0, size, size);

  // Subtle concentric machining ring
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.04)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, rPx - 85, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, rPx + 85, 0, Math.PI * 2);
  ctx.stroke();

  const count = WATCH_SPECS.dateDiscCount;
  ctx.fillStyle = '#0D1117';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 118px "Inter", "Helvetica Neue", Arial, sans-serif`;

  for (let d = 1; d <= count; d++) {
    // Three.js UV maps canvas +X to mesh +X (3 o'clock) and canvas -Y to mesh +Y (12 o'clock).
    // When dateDisc rotates around +Z by +theta, a point initially at angle -theta in mesh space moves to angle 0 (+X, 3 o'clock).
    // In canvas coords (Y down), mesh angle -theta corresponds to canvas angle +theta!
    const theta = ((d - 1) / count) * Math.PI * 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(theta);
    // Draw horizontally upright at (+rPx, 0) so when rotated into 3 o'clock it reads straight!
    ctx.fillText(String(d), rPx, 3);
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 16;
  return tex;
}

/**
 * Generates high-contrast directional brushed 904L Oystersteel satin hairline texture
 * (returns color micro-variation + roughness + crisp bump map so steel NEVER looks like flat white plastic!).
 */
export function createBrushedMetalTexture(): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#92969C';
  ctx.fillRect(0, 0, size, size);

  // Fine continuous satin steel hairline grooves along U (horizontal)
  for (let y = 0; y < size; y++) {
    const r1 = ((Math.sin(y * 12.9898) * 43758.5453) % 1 + 1) % 1;
    const r2 = ((Math.sin(y * 78.233 + 1.3) * 19283.123) % 1 + 1) % 1;
    const shade = Math.round(108 + r1 * 68 + (r2 - 0.5) * 32);
    ctx.fillStyle = `rgb(${shade},${shade + 2},${shade + 5})`;
    ctx.fillRect(0, y, size, 1);
  }

  // Crisp micro-brushed directional streaks for authentic machined Swiss 904L sheen
  for (let i = 0; i < 2800; i++) {
    const y = (i * 97) % size;
    const x = (i * 251) % size;
    const w = 60 + (i * 43) % 340;
    const bright = i % 3 === 0;
    const v = bright ? 195 + (i % 50) : 65 + (i % 45);
    ctx.fillStyle = `rgba(${v},${v + 2},${v + 5},0.42)`;
    ctx.fillRect(x, y, w, 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 1);
  tex.anisotropy = 16;
  return tex;
}

/**
 * Generates engraved rehaut ring texture ("ROLEX ROLEX ROLEX...")
 */
export function createRehautTexture(): THREE.CanvasTexture {
  const w = 2048;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#D5D9DE';
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = '#6D747E';
  ctx.font = '600 42px "Inter", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const slots = 10;
  for (let i = 0; i < slots; i++) {
    const x = ((i + 0.5) / slots) * w;
    ctx.fillText('R O L E X', x, h * 0.52);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Generates Calibre 3235 representative movement bridge texture with
 * circular graining (perlage), sunray stripes, and engraved calibre markings.
 */
export function createMovementBridgeTexture(): THREE.CanvasTexture {
  const size = 1024;
  const cx = size / 2;
  const cy = size / 2;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#C9CFD6';
  ctx.fillRect(0, 0, size, size);

  // Subtle concentric sunray brushwork
  for (let r = 20; r < 500; r += 3) {
    const shade = 192 + Math.floor(Math.sin(r * 0.7) * 14);
    ctx.strokeStyle = `rgb(${shade},${shade + 2},${shade + 5})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Perlage overlapping circles around perimeter
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    const x = cx + Math.cos(a) * 395;
    const y = cy + Math.sin(a) * 395;
    ctx.strokeStyle = 'rgba(255,255,255,0.32)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, 28, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Gold-filled bridge engraving
  ctx.fillStyle = '#C8A352';
  ctx.font = '600 28px "Inter", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ROLEX · GENEVA · SWISS', cx, cy - 220);
  ctx.font = '600 24px "Inter", Arial, sans-serif';
  ctx.fillText('CAL. 3235 · THIRTY-ONE 31 JEWELS', cx, cy + 245);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}
