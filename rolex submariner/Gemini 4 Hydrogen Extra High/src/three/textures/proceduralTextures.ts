import * as THREE from 'three';

function createCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not create 2D canvas context');
  return [canvas, ctx];
}

function drawCoronet(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  color: string
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;

  // Base oval ring
  ctx.beginPath();
  ctx.ellipse(0, 14, 15, 3.9, 0, 0, Math.PI * 2);
  ctx.fill();

  // Five tapered prongs radiating upward
  const angles = [-0.46, -0.23, 0, 0.23, 0.46];
  const lengths = [34, 41, 45, 41, 34];
  angles.forEach((ang, idx) => {
    const len = lengths[idx]!;
    const tipX = Math.sin(ang) * len;
    const tipY = 12 - Math.cos(ang) * len;
    const baseX = Math.sin(ang) * 10.5;
    ctx.beginPath();
    ctx.moveTo(baseX - 2.1, 12);
    ctx.lineTo(tipX - 1.0, tipY + 2.4);
    ctx.lineTo(tipX + 1.0, tipY + 2.4);
    ctx.lineTo(baseX + 2.1, 12);
    ctx.closePath();
    ctx.fill();

    // Tip pearl
    ctx.beginPath();
    ctx.arc(tipX, tipY, 2.8, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.restore();
}

export interface DialTextures {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

export function createDialTextures(): DialTextures {
  const size = 2048;
  const [canvas, ctx] = createCanvas(size);
  const cx = size / 2;
  const cy = size / 2;
  const radius = size * 0.48;

  // Deep royal cobalt sunray base (calibrated so directional lighting & IBL produce rich Submariner blue)
  const radGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
  radGrad.addColorStop(0, '#0f56c6');
  radGrad.addColorStop(0.36, '#053287');
  radGrad.addColorStop(0.76, '#021b54');
  radGrad.addColorStop(1, '#010d2d');
  ctx.fillStyle = radGrad;
  ctx.fillRect(0, 0, size, size);

  // Fine radial sunray metallic striations
  ctx.save();
  ctx.translate(cx, cy);
  const rayCount = 4800;
  for (let i = 0; i < rayCount; i++) {
    const a = (i / rayCount) * Math.PI * 2;
    const lobe = Math.pow(Math.cos(a * 2 + 0.48), 2);
    const lobe2 = Math.pow(Math.sin(a * 4 - 0.35), 2);
    const micro = ((i * 73) % 13) / 13;
    const alphaLight = (0.06 + lobe * 0.25 + lobe2 * 0.08 + micro * 0.07).toFixed(3);
    const alphaDark = (0.26 - lobe * 0.12).toFixed(3);
    ctx.strokeStyle =
      i % 2 === 0
        ? `rgba(88, 176, 255, ${alphaLight})`
        : `rgba(1, 7, 22, ${alphaDark})`;
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * radius * 1.04, Math.sin(a) * radius * 1.04);
    ctx.stroke();
  }
  ctx.restore();

  // Subtle vignette under rehaut wall
  const edgeGrad = ctx.createRadialGradient(cx, cy, radius * 0.88, cx, cy, radius);
  edgeGrad.addColorStop(0, 'rgba(0,0,0,0)');
  edgeGrad.addColorStop(1, 'rgba(1,8,22,0.55)');
  ctx.fillStyle = edgeGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();

  // Minute track ticks (skip 6 o'clock SWISS MADE region slightly)
  ctx.save();
  ctx.translate(cx, cy);
  for (let m = 0; m < 60; m++) {
    if (m === 30) continue;
    const angle = (m / 60) * Math.PI * 2 - Math.PI / 2;
    const isFive = m % 5 === 0;
    const r0 = radius * (isFive ? 0.904 : 0.922);
    const r1 = radius * 0.968;
    ctx.strokeStyle = '#f2f5fa';
    ctx.lineWidth = isFive ? 4.6 : 2.5;
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * r0, Math.sin(angle) * r0);
    ctx.lineTo(Math.cos(angle) * r1, Math.sin(angle) * r1);
    ctx.stroke();
  }
  ctx.restore();

  // Upper signature typography (positioned cleanly above 10:10 hand sweep)
  drawCoronet(ctx, cx, cy - radius * 0.472, 1.75, '#f4f7fb');

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f4f7fb';

  ctx.font = '600 82px "Bodoni Moda", Georgia, serif';
  ctx.fillText('R O L E X', cx, cy - radius * 0.352);

  ctx.font = '500 28px "Inter", sans-serif';
  ctx.fillText('O Y S T E R   P E R P E T U A L   D A T E', cx, cy - radius * 0.282);

  // Lower signature typography
  ctx.font = '600 45px "Inter", sans-serif';
  ctx.fillText('S U B M A R I N E R', cx, cy + radius * 0.295);

  ctx.font = 'italic 400 37px "Inter", sans-serif';
  ctx.fillText('1000 ft = 300 m', cx, cy + radius * 0.358);

  ctx.font = '500 24px "Inter", sans-serif';
  ctx.fillText('SUPERLATIVE CHRONOMETER', cx, cy + radius * 0.422);
  ctx.fillText('OFFICIALLY CERTIFIED', cx, cy + radius * 0.466);

  // 6 o'clock SWISS [crown] MADE
  ctx.font = '500 20px "Inter", sans-serif';
  ctx.fillText('SWISS', cx - 64, cy + radius * 0.938);
  ctx.fillText('MADE', cx + 62, cy + radius * 0.938);
  drawCoronet(ctx, cx, cy + radius * 0.941, 0.44, '#f2f5fa');

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 16;
  map.needsUpdate = true;

  // Radial roughness & bump maps for realistic sunray brushing
  const [rCanvas, rCtx] = createCanvas(1024);
  rCtx.fillStyle = '#3c3c3c';
  rCtx.fillRect(0, 0, 1024, 1024);
  rCtx.save();
  rCtx.translate(512, 512);
  for (let i = 0; i < 2000; i++) {
    const a = (i / 2000) * Math.PI * 2;
    const g = 46 + ((i * 41) % 42);
    rCtx.strokeStyle = `rgb(${g},${g},${g})`;
    rCtx.lineWidth = 1.1;
    rCtx.beginPath();
    rCtx.moveTo(0, 0);
    rCtx.lineTo(Math.cos(a) * 512, Math.sin(a) * 512);
    rCtx.stroke();
  }
  rCtx.restore();

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.anisotropy = 16;
  roughnessMap.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(rCanvas);
  bumpMap.anisotropy = 16;
  bumpMap.needsUpdate = true;

  return { map, roughnessMap, bumpMap };
}

export interface BezelTextures {
  map: THREE.CanvasTexture;
  metalnessMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

export function createBezelTextures(): BezelTextures {
  const size = 2048;
  const [albedoC, aCtx] = createCanvas(size);
  const [metalC, mCtx] = createCanvas(size);
  const [roughC, rCtx] = createCanvas(size);
  const [bumpC, bCtx] = createCanvas(size);

  const cx = size / 2;
  const cy = size / 2;
  const rOuter = size * 0.485;
  const rInner = size * 0.392;
  const rMid = (rOuter + rInner) * 0.5;

  // Deep glossy royal cobalt Cerachrom (matches PDF pages 1, 4, 6, 17)
  const bg = aCtx.createRadialGradient(cx, cy, rInner, cx, cy, rOuter);
  bg.addColorStop(0, '#032066');
  bg.addColorStop(0.5, '#063896');
  bg.addColorStop(1, '#02174c');
  aCtx.fillStyle = bg;
  aCtx.fillRect(0, 0, size, size);

  // Dielectric ceramic = zero metalness (#000000), mirror polish (#0a0a0a), proud surface (#ebebeb)
  mCtx.fillStyle = '#000000';
  mCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#0a0a0a';
  rCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#ebebeb';
  bCtx.fillRect(0, 0, size, size);

  const drawMark = (drawFn: (ctx: CanvasRenderingContext2D) => void) => {
    aCtx.save();
    mCtx.save();
    rCtx.save();
    bCtx.save();
    aCtx.fillStyle = '#f2c75e';
    aCtx.strokeStyle = '#f2c75e';
    mCtx.fillStyle = '#ffffff';
    mCtx.strokeStyle = '#ffffff';
    rCtx.fillStyle = '#2e2e2e';
    rCtx.strokeStyle = '#2e2e2e';
    bCtx.fillStyle = '#323232';
    bCtx.strokeStyle = '#323232';

    drawFn(aCtx);
    drawFn(mCtx);
    drawFn(rCtx);
    drawFn(bCtx);

    aCtx.restore();
    mCtx.restore();
    rCtx.restore();
    bCtx.restore();
  };

  // 12 o'clock inverted triangle recess (pip gold frame sits cleanly centered inside at rMid)
  drawMark((ctx) => {
    ctx.translate(cx, cy - rMid);
    ctx.beginPath();
    ctx.moveTo(0, 86);
    ctx.lineTo(-82, -68);
    ctx.lineTo(82, -68);
    ctx.closePath();
    ctx.fill();
  });

  // Restore blue ceramic interior of 12 o'clock triangle leaving crisp bold gold outline centered around pip
  aCtx.save();
  aCtx.translate(cx, cy - rMid);
  aCtx.fillStyle = '#042874';
  aCtx.beginPath();
  aCtx.moveTo(0, 58);
  aCtx.lineTo(-54, -46);
  aCtx.lineTo(54, -46);
  aCtx.closePath();
  aCtx.fill();
  aCtx.restore();

  mCtx.save();
  mCtx.translate(cx, cy - rMid);
  mCtx.fillStyle = '#000000';
  mCtx.beginPath();
  mCtx.moveTo(0, 58);
  mCtx.lineTo(-54, -46);
  mCtx.lineTo(54, -46);
  mCtx.closePath();
  mCtx.fill();
  mCtx.restore();

  rCtx.save();
  rCtx.translate(cx, cy - rMid);
  rCtx.fillStyle = '#0d0d0d';
  rCtx.beginPath();
  rCtx.moveTo(0, 58);
  rCtx.lineTo(-54, -46);
  rCtx.lineTo(54, -46);
  rCtx.closePath();
  rCtx.fill();
  rCtx.restore();

  // Minute hash marks 1..14 (skip 0, 5, 10)
  for (let m = 1; m <= 14; m++) {
    if (m === 5 || m === 10) continue;
    const ang = (m / 60) * Math.PI * 2 - Math.PI / 2;
    drawMark((ctx) => {
      ctx.translate(cx, cy);
      ctx.rotate(ang + Math.PI / 2);
      ctx.fillRect(-5, -rMid - 28, 10, 56);
    });
  }

  // Baton rectangles at 5, 15, 25, 35, 45, 55
  [5, 15, 25, 35, 45, 55].forEach((m) => {
    const ang = (m / 60) * Math.PI * 2 - Math.PI / 2;
    drawMark((ctx) => {
      ctx.translate(cx, cy);
      ctx.rotate(ang + Math.PI / 2);
      ctx.fillRect(-13, -rMid - 34, 26, 68);
    });
  });

  // Engraved Arabic numerals: 10, 20, 30, 40, 50
  [10, 20, 30, 40, 50].forEach((m) => {
    const ang = (m / 60) * Math.PI * 2;
    drawMark((ctx) => {
      ctx.translate(cx, cy);
      ctx.rotate(ang);
      ctx.font = '700 88px "Inter", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(m), 0, -rMid);
    });
  });

  const makeTex = (canvas: HTMLCanvasElement, srgb: boolean) => {
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.anisotropy = 16;
    t.needsUpdate = true;
    return t;
  };

  return {
    map: makeTex(albedoC, true),
    metalnessMap: makeTex(metalC, false),
    roughnessMap: makeTex(roughC, false),
    bumpMap: makeTex(bumpC, false),
  };
}

export function createDateDiscTexture(): THREE.CanvasTexture {
  const size = 2048;
  const [canvas, ctx] = createCanvas(size);
  const cx = size / 2;
  const cy = size / 2;

  ctx.fillStyle = '#f6f5f0';
  ctx.fillRect(0, 0, size, size);

  // Subtle concentric ring bevel shading
  const ringGrad = ctx.createRadialGradient(cx, cy, size * 0.29, cx, cy, size * 0.49);
  ringGrad.addColorStop(0, '#dfded7');
  ringGrad.addColorStop(0.16, '#faf9f5');
  ringGrad.addColorStop(0.84, '#f8f7f2');
  ringGrad.addColorStop(1, '#dcdbd4');
  ctx.fillStyle = ringGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.49, 0, Math.PI * 2);
  ctx.fill();

  // Exact 10.2 mm radius matching date window center (0.0102 / 0.0135 * 0.485 = 0.3664)
  const rText = size * 0.3664;
  ctx.fillStyle = '#0a0d12';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // Crisp Rolex-proportioned numeral filling ~74% of 1.82mm aperture height (104px on 2048px disc)
  ctx.font = '600 104px "Inter", sans-serif';

  for (let day = 1; day <= 31; day++) {
    const offsetSteps = (day - 28 + 31) % 31;
    const threeTheta = (offsetSteps / 31) * Math.PI * 2;
    const px = cx + Math.cos(threeTheta) * rText;
    const py = cy - Math.sin(threeTheta) * rText;

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-threeTheta);
    ctx.fillText(String(day), 0, 1);
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 16;
  tex.needsUpdate = true;
  return tex;
}

export function createRehautTexture(): THREE.CanvasTexture {
  const w = 2048;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#cfd7e0';
  ctx.fillRect(0, 0, w, h);

  // Subtle vertical brushed sheen
  for (let x = 0; x < w; x += 2) {
    ctx.fillStyle = x % 4 === 0 ? 'rgba(255,255,255,0.10)' : 'rgba(25,38,54,0.06)';
    ctx.fillRect(x, 0, 1, h);
  }

  // Fine laser-engraved repeating R O L E X around mirror steel rehaut wall
  ctx.fillStyle = 'rgba(42, 56, 72, 0.36)';
  ctx.font = '500 22px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const repeats = 12;
  for (let i = 0; i < repeats; i++) {
    const x = ((i + 0.5) / repeats) * w;
    ctx.fillText('R O L E X', x, h * 0.52);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function createBrushedSteelMaps(): {
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const [canvas, ctx] = createCanvas(size);
  ctx.fillStyle = '#505050';
  ctx.fillRect(0, 0, size, size);

  // Fine directional linear satin brushing (along lug / Oyster bracelet link axis)
  for (let x = 0; x < size; x++) {
    const wave = Math.sin(x * 0.65) * 12 + Math.cos(x * 1.9) * 9;
    const v = Math.max(42, Math.min(138, Math.round(74 + wave + ((x * 53 + (x % 7) * 19) % 34))));
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, 0, 1, size);
  }

  const roughnessMap = new THREE.CanvasTexture(canvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(3, 3);
  roughnessMap.anisotropy = 16;

  const bumpMap = new THREE.CanvasTexture(canvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 3);
  bumpMap.anisotropy = 16;

  return { roughnessMap, bumpMap };
}

export function createMovementMaps(): {
  perlageBump: THREE.CanvasTexture;
  geneveMap: THREE.CanvasTexture;
  geneveBump: THREE.CanvasTexture;
} {
  // 1. Perlage engine-turned circular graining
  const pSize = 512;
  const [pCanvas, pCtx] = createCanvas(pSize);
  pCtx.fillStyle = '#909090';
  pCtx.fillRect(0, 0, pSize, pSize);
  for (let y = 0; y <= pSize; y += 22) {
    for (let x = 0; x <= pSize; x += 22) {
      const ox = (y / 22) % 2 === 0 ? x : x + 11;
      const g = pCtx.createRadialGradient(ox, y, 2, ox, y, 15);
      g.addColorStop(0, '#dfdfdf');
      g.addColorStop(0.5, '#686868');
      g.addColorStop(1, '#c8c8c8');
      pCtx.strokeStyle = g;
      pCtx.lineWidth = 1.8;
      for (let r = 3; r <= 14; r += 3) {
        pCtx.beginPath();
        pCtx.arc(ox, y, r, 0, Math.PI * 2);
        pCtx.stroke();
      }
    }
  }
  const perlageBump = new THREE.CanvasTexture(pCanvas);
  perlageBump.wrapS = THREE.RepeatWrapping;
  perlageBump.wrapT = THREE.RepeatWrapping;
  perlageBump.anisotropy = 8;

  // 2. Côtes de Genève stripes
  const gSize = 512;
  const [gCanvas, gCtx] = createCanvas(gSize);
  const stripeCount = 12;
  const sw = gSize / stripeCount;
  for (let i = 0; i < stripeCount; i++) {
    const grad = gCtx.createLinearGradient(i * sw, 0, (i + 1) * sw, 0);
    grad.addColorStop(0, '#6c7684');
    grad.addColorStop(0.32, '#e4eaf2');
    grad.addColorStop(0.74, '#aab5c4');
    grad.addColorStop(1, '#606a78');
    gCtx.fillStyle = grad;
    gCtx.fillRect(i * sw, 0, sw, gSize);
  }
  gCtx.strokeStyle = 'rgba(255,255,255,0.14)';
  gCtx.lineWidth = 1;
  for (let y = -gSize; y < gSize * 2; y += 3) {
    gCtx.beginPath();
    gCtx.moveTo(0, y);
    gCtx.lineTo(gSize, y - gSize * 0.25);
    gCtx.stroke();
  }

  const geneveMap = new THREE.CanvasTexture(gCanvas);
  geneveMap.colorSpace = THREE.SRGBColorSpace;
  geneveMap.wrapS = THREE.RepeatWrapping;
  geneveMap.wrapT = THREE.RepeatWrapping;
  geneveMap.anisotropy = 8;

  const geneveBump = new THREE.CanvasTexture(gCanvas);
  geneveBump.wrapS = THREE.RepeatWrapping;
  geneveBump.wrapT = THREE.RepeatWrapping;
  geneveBump.anisotropy = 8;

  return { perlageBump, geneveMap, geneveBump };
}

/**
 * Seamless periodic 256x256 domain-warped organic water caustic map
 * (flowing wave-refraction ribbons rather than straight polygonal Voronoi lines).
 */
export function createCausticTexture(): THREE.DataTexture {
  const size = 256;
  const cells = 6;
  const data = new Uint8Array(size * size * 4);

  const pts: Array<[number, number]> = [];
  for (let cy = 0; cy < cells; cy++) {
    for (let cx = 0; cx < cells; cx++) {
      const h1 = Math.sin(cx * 127.1 + cy * 311.7) * 43758.5453;
      const h2 = Math.sin(cx * 269.5 + cy * 183.3) * 43758.5453;
      pts.push([cx + 0.18 + 0.64 * (h1 - Math.floor(h1)), cy + 0.18 + 0.64 * (h2 - Math.floor(h2))]);
    }
  }

  const twoPi = Math.PI * 2;
  for (let py = 0; py < size; py++) {
    const v = py / size;
    for (let px = 0; px < size; px++) {
      const u = px / size;
      // Smooth periodic domain warp bends Voronoi cells into natural undulating water caustics
      const warpX = 0.24 * Math.sin(v * twoPi * 2.0 + Math.cos(u * twoPi)) + 0.11 * Math.cos(u * twoPi * 3.0);
      const warpY = 0.24 * Math.cos(u * twoPi * 2.0 - Math.sin(v * twoPi)) + 0.11 * Math.sin(v * twoPi * 3.0);
      const gx = (((u * cells + warpX) % cells) + cells) % cells;
      const gy = (((v * cells + warpY) % cells) + cells) % cells;
      const cx0 = Math.floor(gx);
      const cy0 = Math.floor(gy);

      let m1 = 99;
      let m2 = 99;
      for (let dy = -1; dy <= 1; dy++) {
        const ny = ((cy0 + dy) % cells + cells) % cells;
        const wy = cy0 + dy - ny;
        for (let dx = -1; dx <= 1; dx++) {
          const nx = ((cx0 + dx) % cells + cells) % cells;
          const wx = cx0 + dx - nx;
          const pt = pts[ny * cells + nx]!;
          const rx = pt[0] + wx - gx;
          const ry = pt[1] + wy - gy;
          const d = rx * rx + ry * ry;
          if (d < m1) {
            m2 = m1;
            m1 = d;
          } else if (d < m2) {
            m2 = d;
          }
        }
      }

      const edge = Math.sqrt(m2) - Math.sqrt(m1);
      const t = Math.max(0, Math.min(1, 1 - edge / 0.34));
      const softRibbon = Math.pow(t * t * (3 - 2 * t), 1.85);
      // Subtle secondary shimmer interference
      const shimmer = 0.5 + 0.5 * Math.sin(u * twoPi * 4.0 + v * twoPi * 3.0 + warpX * 4.0);
      const val = Math.round(Math.min(1, softRibbon * 0.85 + Math.pow(shimmer, 4.0) * 0.18) * 255);
      const idx = (py * size + px) * 4;
      data[idx] = val;
      data[idx + 1] = val;
      data[idx + 2] = val;
      data[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}
