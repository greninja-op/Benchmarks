import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, SRGBColorSpace } from "three";

/** Deterministic value-noise used by every procedural texture (no external assets). */
const hash = (x: number, y: number, seed: number): number => {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};

const smooth = (t: number): number => t * t * (3 - 2 * t);

const valueNoise = (x: number, y: number, seed = 1): number => {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = smooth(x - xi);
  const yf = smooth(y - yi);
  const v00 = hash(xi, yi, seed);
  const v10 = hash(xi + 1, yi, seed);
  const v01 = hash(xi, yi + 1, seed);
  const v11 = hash(xi + 1, yi + 1, seed);
  return (v00 * (1 - xf) + v10 * xf) * (1 - yf) + (v01 * (1 - xf) + v11 * xf) * yf;
};

export const fbm = (x: number, y: number, octaves = 4, seed = 1): number => {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    sum += valueNoise(x * freq, y * freq, seed + i * 13) * amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum;
};

export const createCanvas = (width: number, height: number): HTMLCanvasElement => {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
};

const toTexture = (
  canvas: HTMLCanvasElement,
  opts: { repeat?: [number, number]; srgb?: boolean; mips?: boolean } = {},
): CanvasTexture => {
  const texture = new CanvasTexture(canvas);
  if (opts.srgb) texture.colorSpace = SRGBColorSpace;
  texture.wrapS = opts.repeat ? RepeatWrapping : texture.wrapS;
  texture.wrapT = opts.repeat ? RepeatWrapping : texture.wrapT;
  if (opts.repeat) texture.repeat.set(opts.repeat[0], opts.repeat[1]);
  texture.minFilter = opts.mips === false ? LinearFilter : LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
};

/**
 * Sunray dial: fine concentric radial brushing, encoded as a tangent-space
 * normal map. Combined with the physical environment it produces the fan-shaped
 * light response of a sunburst dial without any baked lighting.
 */
export const makeSunrayNormal = (size = 2048): CanvasTexture => {
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext("2d")!;
  const img = ctx.createImageData(size, size);
  const cx = size / 2;
  const cy = size / 2;
  const radius = size / 2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const dx = x - cx;
      const dy = y - cy;
      const r = Math.sqrt(dx * dx + dy * dy) / radius;
      const theta = Math.atan2(dy, dx);
      // radial rays: high angular frequency, low radial frequency
      const rays = Math.sin(theta * 720 + fbm(Math.cos(theta) * 3 + r * 1.2, Math.sin(theta) * 3, 3) * 9);
      const brush = 0.55 * rays + 0.45 * Math.sin(theta * 180 + r * 4.0);
      // tangent direction is perpendicular to the radius
      const tx = -Math.sin(theta);
      const ty = Math.cos(theta);
      const strength = 0.32 * (0.35 + 0.65 * Math.min(1, r * 1.6));
      const nx = tx * brush * strength;
      const ny = ty * brush * strength;
      const nz = Math.sqrt(Math.max(0.0001, 1 - nx * nx - ny * ny));
      img.data[i] = Math.round((nx * 0.5 + 0.5) * 255);
      img.data[i + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      img.data[i + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return toTexture(canvas, { srgb: false });
};

/** Fine horizontal brush marks for Oystersteel (normal + roughness nuance). */
export const makeBrushedNormal = (size = 1024, angle = 0): CanvasTexture => {
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext("2d")!;
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const n = fbm(x * 0.006, y * 0.9, 3, 7) - 0.5;
      const nx = Math.cos(angle) * n * 0.12;
      const ny = Math.sin(angle) * n * 0.12;
      const nz = Math.sqrt(1 - nx * nx - ny * ny);
      img.data[i] = Math.round((nx * 0.5 + 0.5) * 255);
      img.data[i + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      img.data[i + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return toTexture(canvas, { repeat: [4, 4], mips: true });
};

/** Perlage (circular graining) used on the mainplate and bridges. */
export const makePerlageTexture = (size = 1024): CanvasTexture => {
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#b7b3a6";
  ctx.fillRect(0, 0, size, size);
  const step = 34;
  for (let y = 0; y < size + step; y += step) {
    for (let x = 0; x < size + step; x += step) {
      const ox = (y / step) % 2 === 0 ? 0 : step / 2;
      const cx = x + ox + (hash(x, y, 3) - 0.5) * 4;
      const cy = y + (hash(x, y, 5) - 0.5) * 4;
      const grad = ctx.createRadialGradient(cx - 4, cy - 4, 1, cx, cy, step * 0.62);
      grad.addColorStop(0, "rgba(255,255,255,0.55)");
      grad.addColorStop(0.55, "rgba(228,226,216,0.22)");
      grad.addColorStop(1, "rgba(70,70,64,0.28)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, step * 0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.09)";
      ctx.lineWidth = 1;
      for (let k = 0; k < 3; k++) {
        ctx.beginPath();
        ctx.arc(cx, cy, step * (0.12 + k * 0.16), 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }
  return toTexture(canvas, { repeat: [2, 2], srgb: true });
};

/** Côtes de Genève stripes for movement bridges. */
export const makeGenevaTexture = (width = 1024, height = 1024): CanvasTexture => {
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#c9c7bd";
  ctx.fillRect(0, 0, width, height);
  const stripes = 18;
  for (let i = -2; i < stripes + 2; i++) {
    const x = (i / stripes) * width * 1.4;
    const grad = ctx.createLinearGradient(x, 0, x + width * 0.055, height);
    grad.addColorStop(0, "rgba(255,255,255,0.0)");
    grad.addColorStop(0.24, "rgba(255,255,255,0.38)");
    grad.addColorStop(0.5, "rgba(84,84,78,0.22)");
    grad.addColorStop(0.78, "rgba(255,255,255,0.22)");
    grad.addColorStop(1, "rgba(255,255,255,0.0)");
    ctx.fillStyle = grad;
    ctx.save();
    ctx.translate(x, 0);
    ctx.transform(1, 0, -0.42, 1, 0, 0);
    ctx.fillRect(0, -height, width * 0.06, height * 3);
    ctx.restore();
  }
  return toTexture(canvas, { repeat: [1, 1], srgb: true });
};

/** Falloff gradient used for the ground contact shadow / atmospheric vignette. */
export const makeRadialAlphaTexture = (size = 512): CanvasTexture => {
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, "rgba(0,0,0,0.55)");
  grad.addColorStop(0.42, "rgba(0,0,0,0.3)");
  grad.addColorStop(0.75, "rgba(0,0,0,0.07)");
  grad.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return toTexture(canvas);
};

/** Circular concentric brushing for the caseback (normalised ring texture). */
export const makeCircularBrushNormal = (size = 1024): CanvasTexture => {
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext("2d")!;
  const img = ctx.createImageData(size, size);
  const cx = size / 2;
  const cy = size / 2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const dx = x - cx;
      const dy = y - cy;
      const theta = Math.atan2(dy, dx);
      const r = Math.sqrt(dx * dx + dy * dy) / (size / 2);
      const n = Math.sin(theta * 900 + r * 4 + fbm(r * 40, theta, 2) * 5) * 0.16;
      const tx = -Math.sin(theta);
      const ty = Math.cos(theta);
      const nz = Math.sqrt(Math.max(0.0001, 1 - n * n));
      img.data[i] = Math.round((tx * n * 0.5 + 0.5) * 255);
      img.data[i + 1] = Math.round((ty * n * 0.5 + 0.5) * 255);
      img.data[i + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return toTexture(canvas);
};

/** Convert a canvas to a data-url for SVG/Canvas composition (used by the date disc). */
export const createNoiseThumb = (seed = 1, size = 256): CanvasTexture => {
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext("2d")!;
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const v = Math.round(fbm(x * 0.02, y * 0.02, 4, seed) * 255);
      img.data[i] = v;
      img.data[i + 1] = v;
      img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return toTexture(canvas);
};
