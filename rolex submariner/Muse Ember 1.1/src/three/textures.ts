import * as THREE from 'three';

/** Deterministic PRNG so generated textures are identical every load. */
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvasTexture(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  draw(ctx);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function dataTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const tex = canvasTexture(w, h, draw);
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

/** Small Rolex-style crown glyph path, centered at (cx, cy), width `w`. */
function drawCrown(ctx: CanvasRenderingContext2D, cx: number, cy: number, w: number, color: string) {
  const h = w * 0.72;
  ctx.fillStyle = color;
  ctx.beginPath();
  // five-point coronet silhouette
  const pts: [number, number][] = [
    [-0.5, 0.36], [-0.46, -0.28], [-0.28, 0.02], [-0.14, -0.36],
    [0, -0.05], [0.14, -0.36], [0.28, 0.02], [0.46, -0.28], [0.5, 0.36],
  ];
  ctx.moveTo(cx + pts[0][0] * w, cy + pts[0][1] * h);
  for (const [x, y] of pts.slice(1)) ctx.lineTo(cx + x * w, cy + y * h);
  ctx.closePath();
  ctx.fill();
  // orb tips
  for (const [x, y] of [[-0.46, -0.34], [-0.14, -0.42], [0.14, -0.42], [0.46, -0.34]] as const) {
    ctx.beginPath();
    ctx.arc(cx + x * w, cy + y * h, w * 0.055, 0, Math.PI * 2);
    ctx.fill();
  }
  // base band
  ctx.fillRect(cx - w * 0.5, cy + h * 0.34, w, h * 0.14);
}

// ---------------------------------------------------------------------------
// Dial: royal-blue sunray base + printed text/minute track (2048²).
// Dial radius 0.0149 m maps to the full canvas; UVs are planar (x,y)/2r+0.5.
// ---------------------------------------------------------------------------
export interface DialTextures { map: THREE.Texture; roughnessMap: THREE.Texture; bumpMap: THREE.Texture }

export function makeDialTextures(): DialTextures {
  const S = 2048;
  const C = S / 2;
  const M = S / (2 * 0.0149); // px per meter
  const X = (x: number) => C + x * M;
  const Y = (y: number) => C - y * M;

  const streaks = (ctx: CanvasRenderingContext2D, alpha: number) => {
    const rnd = mulberry32(12345);
    for (let i = 0; i < 900; i++) {
      const a = rnd() * Math.PI * 2;
      const r0 = 60 + rnd() * 120;
      const r1 = 500 + rnd() * 500;
      const light = rnd() > 0.5;
      ctx.strokeStyle = light
        ? `rgba(190,215,255,${alpha * (0.4 + rnd() * 0.6)})`
        : `rgba(2,10,40,${alpha * (0.4 + rnd() * 0.6)})`;
      ctx.lineWidth = 1 + rnd() * 1.6;
      ctx.beginPath();
      ctx.moveTo(C + Math.cos(a) * r0, C + Math.sin(a) * r0);
      ctx.lineTo(C + Math.cos(a) * r1, C + Math.sin(a) * r1);
      ctx.stroke();
    }
  };

  const map = canvasTexture(S, S, (ctx) => {
    const g = ctx.createRadialGradient(C, C, 40, C, C, C);
    g.addColorStop(0, '#14509E');
    g.addColorStop(0.55, '#0C3C8C');
    g.addColorStop(1, '#072A68');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);
    streaks(ctx, 0.10);

    // minute track
    ctx.fillStyle = 'rgba(235,242,250,0.92)';
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2;
      const isFive = i % 5 === 0;
      const rIn = 0.01355 * M;
      const rOut = (isFive ? 0.01405 : 0.01385) * M;
      ctx.save();
      ctx.translate(C, C);
      ctx.rotate(a);
      ctx.fillRect(-(isFive ? 2.6 : 1.5), -rOut, isFive ? 5.2 : 3, rOut - rIn);
      ctx.restore();
    }

    const white = '#EAF1F8';
    ctx.fillStyle = white;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    drawCrown(ctx, X(0), Y(0.008), 0.0031 * M, white);
    ctx.font = `600 ${0.00205 * M}px Arial, sans-serif`;
    ctx.fillText('R O L E X', X(0), Y(0.00585));
    ctx.font = `500 ${0.00105 * M}px Arial, sans-serif`;
    ctx.fillText('PERPETUAL DATE', X(0), Y(0.0043));

    ctx.font = `600 ${0.0015 * M}px Arial, sans-serif`;
    ctx.fillText('SUBMARINER', X(0), Y(-0.0039));
    ctx.font = `italic 600 ${0.00145 * M}px Georgia, serif`;
    ctx.fillText('1000ft = 300m', X(0), Y(-0.0056));
    ctx.font = `500 ${0.00082 * M}px Arial, sans-serif`;
    ctx.fillText('SUPERLATIVE CHRONOMETER', X(0), Y(-0.00715));
    ctx.fillText('OFFICIALLY CERTIFIED', X(0), Y(-0.00835));

    ctx.font = `500 ${0.00062 * M}px Arial, sans-serif`;
    ctx.fillText('SWISS MADE', X(0), Y(-0.0139));
  });

  const rough = dataTexture(S, S, (ctx) => {
    ctx.fillStyle = '#6E6E6E';
    ctx.fillRect(0, 0, S, S);
    streaks(ctx, 0.35);
  });
  const bump = dataTexture(S, S, (ctx) => {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, S, S);
    streaks(ctx, 0.5);
  });
  return { map, roughnessMap: rough, bumpMap: bump };
}

// ---------------------------------------------------------------------------
// Cerachrom bezel insert wrap texture (u = around, v = across profile).
// Numerals at 10-minute marks; tops point outward (toward +v on profile).
// ---------------------------------------------------------------------------
export function makeBezelTexture(): THREE.Texture {
  const W = 4096;
  const H = 512;
  return canvasTexture(W, H, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#0E3B96');
    g.addColorStop(0.5, '#0B3284');
    g.addColorStop(1, '#071E56');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    const gold = '#E3B65B';
    ctx.fillStyle = gold;
    // 60 minute graduations
    for (let i = 0; i < 60; i++) {
      const x = (i / 60) * W;
      const isFive = i % 5 === 0;
      const wdt = isFive ? 13 : 6;
      const len = isFive ? 210 : 96;
      ctx.fillRect(x - wdt / 2, H * 0.16, wdt, len);
    }
    // numerals at 10..50 (60° apart). Pip occupies 0.
    ctx.font = `700 205px Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const numerals: [number, string][] = [[10, '10'], [20, '20'], [30, '30'], [40, '40'], [50, '50']];
    for (const [min, txt] of numerals) {
      const x = ((min / 60) * W + W) % W;
      // Lathe wrap mirrors glyphs when seen from outside — pre-mirror so
      // numerals read correctly on the finished bezel.
      ctx.save();
      ctx.translate(x, H * 0.66);
      ctx.scale(-1, 1);
      ctx.fillText(txt, 0, 0);
      ctx.restore();
    }
  });
}

// ---------------------------------------------------------------------------
// Date wheel: numerals 1..31 around the wheel. '28' sits at angle 0 (+X)
// when disc rotation = 0; rotation.z increases CCW to advance the date.
// ---------------------------------------------------------------------------
export function makeDateDiscTexture(): THREE.Texture {
  const S = 1024;
  const C = S / 2;
  // texture covers disc diameter 0.027 m; numerals at radius 0.0108 m
  const R = (0.0108 / 0.027) * S;
  return canvasTexture(S, S, (ctx) => {
    ctx.fillStyle = '#EDE9E1';
    ctx.beginPath();
    ctx.arc(C, C, C - 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(60,55,45,0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(C, C, R + 62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#14120E';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 92px Arial, sans-serif`;
    const step = (Math.PI * 2) / 31;
    for (let n = 1; n <= 31; n++) {
      const a = (n - 28) * step;
      const x = C + Math.cos(a) * R;
      const y = C - Math.sin(a) * R;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-a);
      ctx.fillText(String(n), 0, 0);
      ctx.restore();
    }
  });
}

// ---------------------------------------------------------------------------
// Movement finishes
// ---------------------------------------------------------------------------
export function makePerlageTexture(): THREE.Texture {
  const S = 1024;
  return canvasTexture(S, S, (ctx) => {
    ctx.fillStyle = '#AEB4BC';
    ctx.fillRect(0, 0, S, S);
    const rnd = mulberry32(777);
    const cell = 86;
    for (let row = 0; row * cell < S + cell; row++) {
      for (let col = 0; col * cell < S + cell; col++) {
        const cx = col * cell + (row % 2 ? cell / 2 : 0);
        const cy = row * cell;
        const g = ctx.createRadialGradient(cx - 12, cy - 12, 4, cx, cy, cell * 0.62);
        const l = 168 + Math.floor(rnd() * 22);
        g.addColorStop(0, `rgb(${l + 24},${l + 28},${l + 34})`);
        g.addColorStop(0.75, `rgb(${l},${l + 4},${l + 9})`);
        g.addColorStop(1, 'rgba(120,126,134,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, cell * 0.62, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  });
}

export function makeRotorTexture(): THREE.Texture {
  const W = 1024;
  const H = 512;
  return canvasTexture(W, H, (ctx) => {
    // Geneva stripes (strong contrast so they read at distance)
    for (let x = 0; x < W; x += 64) {
      const g = ctx.createLinearGradient(x, 0, x + 64, 0);
      g.addColorStop(0, '#8E959E');
      g.addColorStop(0.5, '#D8DEE4');
      g.addColorStop(1, '#79818A');
      ctx.fillStyle = g;
      ctx.fillRect(x, 0, 64, H);
    }
    ctx.fillStyle = 'rgba(48,54,62,0.95)';
    ctx.textAlign = 'center';
    ctx.font = `700 56px Arial, sans-serif`;
    ctx.fillText('ROLEX', W / 2, H * 0.44);
    ctx.font = `600 30px Arial, sans-serif`;
    ctx.fillText('PERPETUAL', W / 2, H * 0.53);
    drawCrown(ctx, W / 2, H * 0.31, 66, 'rgba(48,54,62,0.95)');
  });
}

export function makeBrushedTexture(): THREE.Texture {
  const S = 512;
  const tex = dataTexture(S, S, (ctx) => {
    ctx.fillStyle = '#8A8A8A';
    ctx.fillRect(0, 0, S, S);
    const rnd = mulberry32(4242);
    for (let i = 0; i < 2600; i++) {
      const y = rnd() * S;
      const x = rnd() * S;
      const len = 30 + rnd() * 160;
      const v = 105 + Math.floor(rnd() * 90);
      ctx.strokeStyle = `rgba(${v},${v},${v},${0.25 + rnd() * 0.4})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + len, y + (rnd() - 0.5) * 1.5);
      ctx.stroke();
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** Soft round bubble sprite (rim + highlight). */
export function makeBubbleSprite(): THREE.Texture {
  const S = 64;
  return canvasTexture(S, S, (ctx) => {
    const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
    g.addColorStop(0, 'rgba(200,230,255,0.05)');
    g.addColorStop(0.8, 'rgba(180,220,255,0.12)');
    g.addColorStop(0.95, 'rgba(230,245,255,0.75)');
    g.addColorStop(1, 'rgba(230,245,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.arc(23, 21, 5, 0, Math.PI * 2);
    ctx.fill();
  });
}

/** Irregular foam/splash blob alpha texture (white on transparent). */
export function makeFoamTexture(): THREE.Texture {
  const S = 256;
  return canvasTexture(S, S, (ctx) => {
    const rnd = mulberry32(31337);
    ctx.clearRect(0, 0, S, S);
    for (let i = 0; i < 900; i++) {
      const a = rnd() * Math.PI * 2;
      const r = Math.pow(rnd(), 0.55) * S * 0.46;
      const x = S / 2 + Math.cos(a) * r;
      const y = S / 2 + Math.sin(a) * r;
      const fall = 1 - r / (S * 0.5);
      const rad = 1.5 + rnd() * 6 * (0.35 + fall);
      ctx.fillStyle = `rgba(255,255,255,${(0.10 + rnd() * 0.5) * Math.max(0, fall)})`;
      ctx.beginPath();
      ctx.arc(x, y, rad, 0, Math.PI * 2);
      ctx.fill();
    }
    // brighter core ring where the case pierces the surface
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(S / 2, S / 2, S * 0.21, 0, Math.PI * 2);
    ctx.stroke();
  });
}

/** Crown emblem texture for the crown cap face. */
export function makeCrownCapTexture(): THREE.Texture {
  const S = 256;
  return canvasTexture(S, S, (ctx) => {
    const g = ctx.createRadialGradient(118, 110, 10, 128, 128, 130);
    g.addColorStop(0, '#F2CD77');
    g.addColorStop(0.7, '#DFAF4E');
    g.addColorStop(1, '#C99A3B');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);
    drawCrown(ctx, 128, 128, 104, '#8A6420');
  });
}
