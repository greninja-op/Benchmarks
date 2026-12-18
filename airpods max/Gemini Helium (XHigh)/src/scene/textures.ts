import * as THREE from 'three';

export interface ProceduralTextureSet {
  aluminumNormal: THREE.CanvasTexture;
  aluminumRoughness: THREE.CanvasTexture;
  knitColor: THREE.CanvasTexture;
  knitNormal: THREE.CanvasTexture;
  knitRoughness: THREE.CanvasTexture;
  canopyColor: THREE.CanvasTexture;
  canopyAlpha: THREE.CanvasTexture;
  canopyNormal: THREE.CanvasTexture;
  innerMeshL: THREE.CanvasTexture;
  innerMeshR: THREE.CanvasTexture;
  innerMeshNormal: THREE.CanvasTexture;
  baffleGrilleColor: THREE.CanvasTexture;
  baffleGrilleNormal: THREE.CanvasTexture;
  baffleGrilleRoughness: THREE.CanvasTexture;
  basketVentColor: THREE.CanvasTexture;
  basketVentNormal: THREE.CanvasTexture;
  caseNormal: THREE.CanvasTexture;
  caseRoughness: THREE.CanvasTexture;
  pcbColor: THREE.CanvasTexture;
  pcbRoughness: THREE.CanvasTexture;
  driverConeColor: THREE.CanvasTexture;
  driverConeNormal: THREE.CanvasTexture;
  groundShadow: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function heightToNormalCanvas(
  height: Float32Array,
  width: number,
  heightPx: number,
  strength: number
): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(width, heightPx);
  const img = ctx.createImageData(width, heightPx);
  const data = img.data;

  const sample = (x: number, y: number): number => {
    const wx = ((x % width) + width) % width;
    const wy = ((y % heightPx) + heightPx) % heightPx;
    return height[wy * width + wx];
  };

  for (let y = 0; y < heightPx; y++) {
    for (let x = 0; x < width; x++) {
      const tl = sample(x - 1, y - 1);
      const l = sample(x - 1, y);
      const bl = sample(x - 1, y + 1);
      const t = sample(x, y - 1);
      const b = sample(x, y + 1);
      const tr = sample(x + 1, y - 1);
      const r = sample(x + 1, y);
      const br = sample(x + 1, y + 1);

      const dX = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dY = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dZ = 1.0;

      const invLen = 1.0 / Math.sqrt(dX * dX + dY * dY + dZ * dZ);
      const idx = (y * width + x) * 4;
      data[idx] = Math.round((-dX * invLen * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((dY * invLen * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((dZ * invLen * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/** Deterministic fast hash noise in [0, 1] */
function hash2(x: number, y: number, seed = 1337): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  {
    repeatX = 1,
    repeatY = 1,
    srgb = false,
    wrap = THREE.RepeatWrapping as THREE.Wrapping,
    anisotropy = 8,
  } = {}
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = wrap;
  tex.wrapT = wrap;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildAluminumTextures(): {
  normal: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const size = 512;
  const h = new Float32Array(size * size);
  const [rc, rctx] = makeCanvas(size, size);
  const rImg = rctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Multi-scale isotropic bead-blast grain
      const n1 = hash2(x, y, 17);
      const n2 = hash2(x >> 1, y >> 1, 53);
      const n3 = hash2(x >> 2, y >> 2, 97);
      const val = n1 * 0.58 + n2 * 0.28 + n3 * 0.14;
      h[y * size + x] = val;

      // Subtle roughness variance around 0.90..1.0 to modulate base roughness 0.24
      const rv = Math.round((0.86 + val * 0.24) * 255);
      const idx = (y * size + x) * 4;
      const clamped = Math.min(255, rv);
      rImg.data[idx] = clamped;
      rImg.data[idx + 1] = clamped;
      rImg.data[idx + 2] = clamped;
      rImg.data[idx + 3] = 255;
    }
  }
  rctx.putImageData(rImg, 0, 0);
  const nCanvas = heightToNormalCanvas(h, size, size, 0.36);

  return {
    normal: finalizeTexture(nCanvas, { repeatX: 5, repeatY: 5 }),
    roughness: finalizeTexture(rc, { repeatX: 5, repeatY: 5 }),
  };
}

function buildKnitCushionTextures(): {
  color: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  // High-detail 3D woven diamond/ribbed knit matching AirPods Max reference macro
  const size = 512;
  const cellsX = 24;
  const cellsY = 24;
  const h = new Float32Array(size * size);

  const [cc, cctx] = makeCanvas(size, size);
  const cImg = cctx.createImageData(size, size);
  const [rc, rctx] = makeCanvas(size, size);
  const rImg = rctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const v = (y / size) * cellsY;
    for (let x = 0; x < size; x++) {
      const u = (x / size) * cellsX;
      // Offset alternating rows to create diagonal interlocked diamond mesh
      const row = Math.floor(v);
      const fu = (u + (row & 1 ? 0.5 : 0.0)) % 1.0;
      const fv = v % 1.0;

      // V-shaped interlocking yarn loops
      const dx = fu - 0.5;
      const dy = fv - 0.5;

      // Two crossing rounded ribs forming crisp diamond knit cell
      const ribA = Math.abs(Math.sin((fu + fv) * Math.PI));
      const ribB = Math.abs(Math.sin((fu - fv) * Math.PI));
      const threadTwist = 0.08 * Math.sin((fu * 3.0 + fv * 2.0) * Math.PI * 2.0);
      const cellMask = Math.max(ribA, ribB);

      // Deep pore eyelet in the center of each diamond
      const holeDist = Math.sqrt(dx * dx * 2.2 + dy * dy * 2.2);
      const pore = Math.min(1.0, Math.pow(holeDist / 0.42, 1.8));

      // Raised interlocking chevron yarns around the pore
      const strand = Math.pow(cellMask, 0.72) * (0.45 + 0.55 * pore);
      const fineFiber = (hash2(x, y, 211) - 0.5) * 0.06;
      const height = Math.max(0, Math.min(1, strand + threadTwist * cellMask + fineFiber));

      h[y * size + x] = height;

      // Neutral white albedo with crisp deep woven AO in pores (multiplies with finish color)
      const ao = 0.50 + height * 0.52;
      const cVal = Math.round(Math.min(255, Math.max(0, ao * 255)));
      const idx = (y * size + x) * 4;
      cImg.data[idx] = cVal;
      cImg.data[idx + 1] = cVal;
      cImg.data[idx + 2] = cVal;
      cImg.data[idx + 3] = 255;

      // Slightly higher sheen on rounded yarn crowns, very matte inside pores
      const rough = Math.round(Math.min(255, Math.max(0, (0.98 - height * 0.22) * 255)));
      rImg.data[idx] = rough;
      rImg.data[idx + 1] = rough;
      rImg.data[idx + 2] = rough;
      rImg.data[idx + 3] = 255;
    }
  }
  cctx.putImageData(cImg, 0, 0);
  rctx.putImageData(rImg, 0, 0);
  const nCanvas = heightToNormalCanvas(h, size, size, 2.35);

  return {
    color: finalizeTexture(cc, { repeatX: 7, repeatY: 3.5, srgb: true }),
    normal: finalizeTexture(nCanvas, { repeatX: 7, repeatY: 3.5 }),
    roughness: finalizeTexture(rc, { repeatX: 7, repeatY: 3.5 }),
  };
}

function buildCanopyTextures(): {
  color: THREE.CanvasTexture;
  alpha: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
} {
  // Breathable perforated knit-mesh headband canopy with solid woven border bands
  const w = 1024;
  const hPx = 512;
  const h = new Float32Array(w * hPx);

  const [cc, cctx] = makeCanvas(w, hPx);
  const cImg = cctx.createImageData(w, hPx);
  const [ac, actx] = makeCanvas(w, hPx);
  const aImg = actx.createImageData(w, hPx);

  const cols = 72;
  const rows = 26;

  for (let y = 0; y < hPx; y++) {
    const vNorm = y / hPx;
    const isBorder = vNorm < 0.095 || vNorm > 0.905;
    const borderSoft = isBorder
      ? 1.0
      : Math.max(0, 1.0 - Math.min(vNorm - 0.095, 0.905 - vNorm) / 0.035);

    const gy = vNorm * rows;
    const row = Math.floor(gy);
    const fy = (gy % 1.0) - 0.5;

    for (let x = 0; x < w; x++) {
      const uNorm = x / w;
      const gx = uNorm * cols + (row & 1 ? 0.5 : 0.0);
      const fx = (gx % 1.0) - 0.5;

      const dist = Math.sqrt(fx * fx * 1.15 + fy * fy * 0.95);
      // Taper holes smoothly toward the front/back edge sleeves
      const sleeveTaper = Math.sin(uNorm * Math.PI);
      const holeR = 0.25 + 0.06 * sleeveTaper;

      let alphaVal = 1.0;
      let heightVal = 0.72;
      if (!isBorder) {
        const edge = (dist - holeR) / 0.11;
        alphaVal = Math.max(0, Math.min(1, edge * 0.9 + 0.5 + borderSoft * 0.8));
        // Rounded knit bridge between perforations
        heightVal = alphaVal * (0.55 + 0.45 * Math.sin(Math.min(1, dist * 1.9) * Math.PI * 0.5));
      } else {
        // Subtle fine woven border grain
        const bWave = 0.5 + 0.5 * Math.sin(uNorm * cols * Math.PI * 2.0) * 0.12;
        heightVal = 0.78 + bWave * 0.18;
      }

      const grain = (hash2(x, y, 73) - 0.5) * 0.04;
      h[y * w + x] = Math.max(0, Math.min(1, heightVal + grain));

      const ao = isBorder ? 0.94 + grain : 0.62 + heightVal * 0.4;
      const cv = Math.round(Math.min(255, Math.max(0, ao * 255)));
      const av = Math.round(Math.min(255, Math.max(0, alphaVal * 255)));

      const idx = (y * w + x) * 4;
      cImg.data[idx] = cv;
      cImg.data[idx + 1] = cv;
      cImg.data[idx + 2] = cv;
      cImg.data[idx + 3] = 255;

      aImg.data[idx] = av;
      aImg.data[idx + 1] = av;
      aImg.data[idx + 2] = av;
      aImg.data[idx + 3] = 255;
    }
  }
  cctx.putImageData(cImg, 0, 0);
  actx.putImageData(aImg, 0, 0);
  const nCanvas = heightToNormalCanvas(h, w, hPx, 2.2);

  return {
    color: finalizeTexture(cc, { srgb: true, wrap: THREE.ClampToEdgeWrapping }),
    alpha: finalizeTexture(ac, { wrap: THREE.ClampToEdgeWrapping }),
    normal: finalizeTexture(nCanvas, { wrap: THREE.ClampToEdgeWrapping }),
  };
}

function buildInnerAcousticMesh(letter: 'L' | 'R'): {
  color: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
} {
  const size = 512;
  const [cc, cctx] = makeCanvas(size, size);

  // Offscreen mask for subtle darker woven "L" or "R" knitted inside the cup
  const [, mctx] = makeCanvas(size, size);
  mctx.fillStyle = '#000000';
  mctx.fillRect(0, 0, size, size);
  mctx.fillStyle = '#ffffff';
  mctx.font = '600 250px Inter, -apple-system, Helvetica Neue, sans-serif';
  mctx.textAlign = 'center';
  mctx.textBaseline = 'middle';
  mctx.fillText(letter, size / 2, size / 2 + 12);
  const maskData = mctx.getImageData(0, 0, size, size).data;

  const h = new Float32Array(size * size);
  const cImg = cctx.createImageData(size, size);
  const weaveCells = 64;

  for (let y = 0; y < size; y++) {
    const v = (y / size) * weaveCells;
    const row = Math.floor(v);
    for (let x = 0; x < size; x++) {
      const u = (x / size) * weaveCells + (row & 1 ? 0.5 : 0);
      const fu = u % 1.0;
      const fv = v % 1.0;
      const dx = fu - 0.5;
      const dy = fv - 0.5;
      const d = Math.sqrt(dx * dx + dy * dy);
      const thread = Math.min(1, d / 0.36);

      const idx = (y * size + x) * 4;
      const letterMask = maskData[idx] / 255;

      // Quantize letter subtly onto weave ribs so it reads clearly as knitted dark yarn!
      const knittedLetter = letterMask > 0.32 ? 1.0 : 0.0;
      h[y * size + x] = thread * 0.78 + knittedLetter * 0.16;

      // Clean mid-gray knit field with unmistakable darker woven "L" / "R" letter
      const shade = knittedLetter > 0.5 ? 0.24 + thread * 0.16 : 0.74 + thread * 0.24;
      const val = Math.round(Math.min(255, Math.max(0, shade * 255)));

      cImg.data[idx] = val;
      cImg.data[idx + 1] = val;
      cImg.data[idx + 2] = val;
      cImg.data[idx + 3] = 255;
    }
  }
  cctx.putImageData(cImg, 0, 0);
  const nCanvas = heightToNormalCanvas(h, size, size, 1.4);

  return {
    color: finalizeTexture(cc, { srgb: true, wrap: THREE.ClampToEdgeWrapping }),
    normal: finalizeTexture(nCanvas, { wrap: THREE.ClampToEdgeWrapping }),
  };
}

function buildBaffleGrilleTextures(): {
  color: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  // Exact honeycomb perforated speaker cavity matching detached reference image
  const size = 512;
  const h = new Float32Array(size * size);
  h.fill(0.88);

  const [cc, cctx] = makeCanvas(size, size);
  cctx.fillStyle = '#dadde2';
  cctx.fillRect(0, 0, size, size);

  const [rc, rctx] = makeCanvas(size, size);
  rctx.fillStyle = '#8e8e8e';
  rctx.fillRect(0, 0, size, size);

  // Draw rounded squircle acoustic pit depression
  const cx = size / 2;
  const cy = size / 2;
  const pitRx = size * 0.33;
  const pitRy = size * 0.38;

  const spacingX = 36;
  const spacingY = 31.2;
  const holeR = 13.0;

  // Build hexagonal perforated array clipped inside smooth squircle boundary
  const cImg = cctx.getImageData(0, 0, size, size);
  const rImg = rctx.getImageData(0, 0, size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = (x - cx) / pitRx;
      const ny = (y - cy) / pitRy;
      const pNorm = Math.pow(Math.pow(Math.abs(nx), 2.8) + Math.pow(Math.abs(ny), 2.8), 1 / 2.8);

      // Subtle dish depression inside squircle
      let heightVal = 0.88;
      let lum = 225;
      let rVal = 148;

      if (pNorm < 1.0) {
        heightVal = 0.84;
        lum = 212;
      } else if (pNorm < 1.12) {
        const rimT = (pNorm - 1.0) / 0.12;
        heightVal = 0.84 + Math.sin(rimT * Math.PI * 0.5) * 0.08;
        lum = 200 + rimT * 28;
      }

      // Hex hole proximity
      if (pNorm < 0.94) {
        let minHoleDist = 999;
        const approxRow = Math.round((y - cy) / spacingY);
        for (let r = approxRow - 1; r <= approxRow + 1; r++) {
          const hy = cy + r * spacingY;
          const xOff = (Math.abs(r) & 1) ? spacingX * 0.5 : 0;
          const approxCol = Math.round((x - cx - xOff) / spacingX);
          for (let c = approxCol - 1; c <= approxCol + 1; c++) {
            const hx = cx + c * spacingX + xOff;
            // Ensure hole center stays comfortably inside squircle
            const hnx = (hx - cx) / (pitRx * 0.88);
            const hny = (hy - cy) / (pitRy * 0.88);
            const hNorm = Math.pow(Math.pow(Math.abs(hnx), 2.8) + Math.pow(Math.abs(hny), 2.8), 1 / 2.8);
            if (hNorm <= 0.98) {
              const d = Math.hypot(x - hx, y - hy);
              if (d < minHoleDist) minHoleDist = d;
            }
          }
        }
        if (minHoleDist < holeR) {
          // Dark acoustic aperture inside hole with crisp beveled rim
          const edge = Math.min(1, (holeR - minHoleDist) / 2.2);
          heightVal = 0.06 + (1 - edge) * 0.55;
          lum = Math.round(18 + (1 - edge) * 95);
          rVal = 245;
        } else if (minHoleDist < holeR + 2.4) {
          // Slight chamfered highlight ring
          const bevel = (minHoleDist - holeR) / 2.4;
          heightVal = 0.65 + bevel * 0.19;
          lum = Math.round(175 + bevel * 42);
        }
      }

      h[y * size + x] = heightVal;
      const idx = (y * size + x) * 4;
      cImg.data[idx] = lum;
      cImg.data[idx + 1] = lum;
      cImg.data[idx + 2] = lum + (lum < 60 ? 3 : 0);
      cImg.data[idx + 3] = 255;

      rImg.data[idx] = rVal;
      rImg.data[idx + 1] = rVal;
      rImg.data[idx + 2] = rVal;
      rImg.data[idx + 3] = 255;
    }
  }
  cctx.putImageData(cImg, 0, 0);
  rctx.putImageData(rImg, 0, 0);
  const nCanvas = heightToNormalCanvas(h, size, size, 2.8);

  return {
    color: finalizeTexture(cc, { srgb: true, wrap: THREE.ClampToEdgeWrapping }),
    normal: finalizeTexture(nCanvas, { wrap: THREE.ClampToEdgeWrapping }),
    roughness: finalizeTexture(rc, { wrap: THREE.ClampToEdgeWrapping }),
  };
}

function buildBasketVentTextures(): {
  color: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
} {
  const size = 256;
  const h = new Float32Array(size * size);
  const [cc, cctx] = makeCanvas(size, size);
  const cImg = cctx.createImageData(size, size);

  const cells = 28;
  for (let y = 0; y < size; y++) {
    const v = (y / size) * cells;
    const r = Math.floor(v);
    for (let x = 0; x < size; x++) {
      const u = (x / size) * cells + (r & 1 ? 0.5 : 0);
      const dx = (u % 1) - 0.5;
      const dy = (v % 1) - 0.5;
      const d = Math.hypot(dx, dy);
      const isHole = d < 0.27;
      const ht = isHole ? 0.12 : 0.86;
      h[y * size + x] = ht;
      const lum = isHole ? 42 : 210;
      const idx = (y * size + x) * 4;
      cImg.data[idx] = lum;
      cImg.data[idx + 1] = lum;
      cImg.data[idx + 2] = lum;
      cImg.data[idx + 3] = 255;
    }
  }
  cctx.putImageData(cImg, 0, 0);
  return {
    color: finalizeTexture(cc, { repeatX: 3, repeatY: 1, srgb: true }),
    normal: finalizeTexture(heightToNormalCanvas(h, size, size, 1.8), { repeatX: 3, repeatY: 1 }),
  };
}

function buildCaseTextures(): {
  normal: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  // Subtle matte soft-touch polyurethane leather-grain texture matching Smart Case reference
  const size = 256;
  const h = new Float32Array(size * size);
  const [rc, rctx] = makeCanvas(size, size);
  const rImg = rctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const fine = hash2(x, y, 409);
      const pebble =
        Math.sin(x * 0.6 + fine * 1.4) * Math.sin(y * 0.6 + hash2(x, y, 503) * 1.4) * 0.5 + 0.5;
      const val = fine * 0.45 + pebble * 0.55;
      h[y * size + x] = val;

      const rv = Math.round((0.64 + val * 0.16) * 255);
      const idx = (y * size + x) * 4;
      rImg.data[idx] = rv;
      rImg.data[idx + 1] = rv;
      rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;
    }
  }
  rctx.putImageData(rImg, 0, 0);
  return {
    normal: finalizeTexture(heightToNormalCanvas(h, size, size, 0.55), { repeatX: 6, repeatY: 6 }),
    roughness: finalizeTexture(rc, { repeatX: 6, repeatY: 6 }),
  };
}

function buildPcbTextures(): {
  color: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const w = 512;
  const h = 256;
  const [cc, cctx] = makeCanvas(w, h);
  const [rc, rctx] = makeCanvas(w, h);

  // Dark matte black Apple PCB soldermask
  cctx.fillStyle = '#15181c';
  cctx.fillRect(0, 0, w, h);
  rctx.fillStyle = '#9a9a9a';
  rctx.fillRect(0, 0, w, h);

  // Fine copper/gold routed traces
  cctx.strokeStyle = '#333b3f';
  cctx.lineWidth = 1.5;
  for (let i = 0; i < 40; i++) {
    const y = 16 + i * 5.8;
    cctx.beginPath();
    cctx.moveTo(0, y);
    cctx.lineTo(140 + (i % 7) * 20, y);
    cctx.lineTo(180 + (i % 5) * 18, y + (i % 2 === 0 ? 12 : -12));
    cctx.lineTo(w, y + (i % 2 === 0 ? 12 : -12));
    cctx.stroke();
  }

  // Gold test vias & contact pads
  for (let i = 0; i < 90; i++) {
    const vx = Math.round(hash2(i, 1, 77) * w);
    const vy = Math.round(hash2(i, 2, 77) * h);
    cctx.fillStyle = i % 3 === 0 ? '#c9a65b' : '#967c44';
    cctx.beginPath();
    cctx.arc(vx, vy, 2.2, 0, Math.PI * 2);
    cctx.fill();

    rctx.fillStyle = '#2d2d2d';
    rctx.beginPath();
    rctx.arc(vx, vy, 2.6, 0, Math.PI * 2);
    rctx.fill();
  }

  // BGA IC packages & SMD caps
  for (let i = 0; i < 48; i++) {
    const rx = hash2(i, 11, 91) * (w - 30) + 10;
    const ry = hash2(i, 13, 91) * (h - 24) + 8;
    const rw = 6 + hash2(i, 17, 91) * 18;
    const rh = 4 + hash2(i, 19, 91) * 10;
    cctx.fillStyle = i % 5 === 0 ? '#262b33' : i % 4 === 0 ? '#a88a50' : '#4a4e54';
    cctx.fillRect(rx, ry, rw, rh);
    rctx.fillStyle = i % 4 === 0 ? '#323232' : '#707070';
    rctx.fillRect(rx, ry, rw, rh);
  }

  // Apple H1 gold accent badge on center chip
  cctx.fillStyle = '#202328';
  cctx.fillRect(w * 0.42, h * 0.3, 88, 72);
  cctx.strokeStyle = '#9b8451';
  cctx.lineWidth = 2;
  cctx.strokeRect(w * 0.42, h * 0.3, 88, 72);
  cctx.fillStyle = '#c5b07c';
  cctx.font = '600 22px Inter, sans-serif';
  cctx.textAlign = 'center';
  cctx.textBaseline = 'middle';
  cctx.fillText('H1', w * 0.42 + 44, h * 0.3 + 36);

  return {
    color: finalizeTexture(cc, { srgb: true }),
    roughness: finalizeTexture(rc),
  };
}

function buildDriverConeTextures(): {
  color: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
} {
  const size = 512;
  const cx = size / 2;
  const cy = size / 2;
  const h = new Float32Array(size * size);
  const [cc, cctx] = makeCanvas(size, size);
  const cImg = cctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x - cx) / (size * 0.5);
      const dy = (y - cy) / (size * 0.5);
      const r = Math.hypot(dx, dy);
      const a = Math.atan2(dy, dx);

      let ht = 0.5;
      let lum = 48;

      if (r > 0.72 && r < 0.94) {
        // Pleated rubber acoustic surround roll
        const roll = Math.sin(((r - 0.72) / 0.22) * Math.PI);
        ht = 0.5 + roll * 0.42;
        lum = Math.round(30 + roll * 34);
      } else if (r <= 0.72) {
        // Radial subtle carbon/woven diaphragm cone + dust cap dome
        const weave = Math.sin(a * 48) * 0.04 + Math.sin(r * 90) * 0.05;
        const dome = r < 0.32 ? Math.cos((r / 0.32) * Math.PI * 0.5) * 0.28 : 0;
        ht = 0.42 + weave + dome + (hash2(x, y, 31) - 0.5) * 0.04;
        lum = Math.round(44 + ht * 32);
      } else {
        ht = 0.65;
        lum = 28;
      }

      h[y * size + x] = ht;
      const idx = (y * size + x) * 4;
      cImg.data[idx] = lum;
      cImg.data[idx + 1] = lum;
      cImg.data[idx + 2] = lum + 2;
      cImg.data[idx + 3] = 255;
    }
  }
  cctx.putImageData(cImg, 0, 0);
  return {
    color: finalizeTexture(cc, { srgb: true, wrap: THREE.ClampToEdgeWrapping }),
    normal: finalizeTexture(heightToNormalCanvas(h, size, size, 1.5), {
      wrap: THREE.ClampToEdgeWrapping,
    }),
  };
}

function buildGroundShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size, size);
  const grad = ctx.createRadialGradient(size / 2, size / 2, 10, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(18, 22, 30, 0.38)');
  grad.addColorStop(0.45, 'rgba(18, 22, 30, 0.14)');
  grad.addColorStop(0.75, 'rgba(18, 22, 30, 0.04)');
  grad.addColorStop(1, 'rgba(18, 22, 30, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return finalizeTexture(canvas, { srgb: true, wrap: THREE.ClampToEdgeWrapping });
}

let cachedSet: ProceduralTextureSet | null = null;

export function getProceduralTextures(): ProceduralTextureSet {
  if (cachedSet) return cachedSet;

  const alu = buildAluminumTextures();
  const knit = buildKnitCushionTextures();
  const canopy = buildCanopyTextures();
  const meshL = buildInnerAcousticMesh('L');
  const meshR = buildInnerAcousticMesh('R');
  const baffle = buildBaffleGrilleTextures();
  const basketVent = buildBasketVentTextures();
  const caseTex = buildCaseTextures();
  const pcb = buildPcbTextures();
  const driver = buildDriverConeTextures();
  const groundShadow = buildGroundShadowTexture();

  cachedSet = {
    aluminumNormal: alu.normal,
    aluminumRoughness: alu.roughness,
    knitColor: knit.color,
    knitNormal: knit.normal,
    knitRoughness: knit.roughness,
    canopyColor: canopy.color,
    canopyAlpha: canopy.alpha,
    canopyNormal: canopy.normal,
    innerMeshL: meshL.color,
    innerMeshR: meshR.color,
    innerMeshNormal: meshR.normal,
    baffleGrilleColor: baffle.color,
    baffleGrilleNormal: baffle.normal,
    baffleGrilleRoughness: baffle.roughness,
    basketVentColor: basketVent.color,
    basketVentNormal: basketVent.normal,
    caseNormal: caseTex.normal,
    caseRoughness: caseTex.roughness,
    pcbColor: pcb.color,
    pcbRoughness: pcb.roughness,
    driverConeColor: driver.color,
    driverConeNormal: driver.normal,
    groundShadow,
    dispose() {
      const list = [
        alu.normal,
        alu.roughness,
        knit.color,
        knit.normal,
        knit.roughness,
        canopy.color,
        canopy.alpha,
        canopy.normal,
        meshL.color,
        meshR.color,
        meshR.normal,
        baffle.color,
        baffle.normal,
        baffle.roughness,
        basketVent.color,
        basketVent.normal,
        caseTex.normal,
        caseTex.roughness,
        pcb.color,
        pcb.roughness,
        driver.color,
        driver.normal,
        groundShadow,
      ];
      list.forEach((t) => t.dispose());
      cachedSet = null;
    },
  };

  return cachedSet;
}
