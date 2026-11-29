import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping } from "three";

/**
 * Procedural, seamlessly tiling textures for the water surface.
 *
 * Everything is generated at runtime into an offscreen canvas — the experience
 * ships no external image assets. The value noise is *periodic* (the integer
 * lattice wraps at the tile border) so the resulting normal map tiles without a
 * seam when the water shaders scroll and repeat it.
 */

const hash2 = (x: number, y: number, seed: number): number => {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};

const smooth = (t: number): number => t * t * (3 - 2 * t);

/** Value noise on a lattice that wraps every `period` cells (seamless tile). */
const periodicNoise = (x: number, y: number, period: number, seed: number): number => {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = smooth(x - xi);
  const yf = smooth(y - yi);
  const p = Math.max(1, period | 0);
  const wrap = (v: number): number => ((v % p) + p) % p;
  const x0 = wrap(xi);
  const y0 = wrap(yi);
  const x1 = wrap(xi + 1);
  const y1 = wrap(yi + 1);
  const v00 = hash2(x0, y0, seed);
  const v10 = hash2(x1, y0, seed);
  const v01 = hash2(x0, y1, seed);
  const v11 = hash2(x1, y1, seed);
  return (v00 * (1 - xf) + v10 * xf) * (1 - yf) + (v01 * (1 - xf) + v11 * xf) * yf;
};

/** Seamless fbm: every octave doubles the lattice period, so the wrap is safe. */
const tileableFbm = (u: number, v: number, baseFreq: number, octaves: number, seed: number): number => {
  let sum = 0;
  let amp = 0.5;
  let freq = baseFreq;
  for (let o = 0; o < octaves; o++) {
    sum += periodicNoise(u * freq, v * freq, freq, seed + o * 101) * amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum;
};

const toTexture = (canvas: HTMLCanvasElement, srgb: boolean): CanvasTexture => {
  const texture = new CanvasTexture(canvas);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.anisotropy = 4;
  if (srgb) texture.colorSpace = "srgb" as CanvasTexture["colorSpace"];
  texture.needsUpdate = true;
  return texture;
};

export interface WaterNormalOptions {
  size?: number;
  seed?: number;
  baseFrequency?: number;
  octaves?: number;
  /**
   * Slope gain applied to the height derivative before encoding. Kept low
   * (≈ 20) so the encoded slopes stay well below saturation; the water shader
   * then scales them to the gentleness it wants. Oversaturated slopes were what
   * made an earlier pass look like white static rather than water.
   */
  strength?: number;
}

/**
 * Tangent-space normal map for capillary / wind ripples. Several octaves of
 * periodic value noise are differentiated into a slope field and encoded as an
 * RG normal, so the water fragment shader can chain two scrolling copies at
 * different scales without obvious tiling.
 */
export const makeWaterNormalTexture = (options: WaterNormalOptions = {}): CanvasTexture => {
  const size = options.size ?? 512;
  const seed = options.seed ?? 5;
  const baseFrequency = options.baseFrequency ?? 3;
  const octaves = options.octaves ?? 5;
  const strength = options.strength ?? 20;

  const heights = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      heights[y * size + x] = tileableFbm(x / size, v, baseFrequency, octaves, seed);
    }
  }

  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const img = ctx.createImageData(size, size);
  const at = (x: number, y: number): number =>
    heights[(((y % size) + size) % size) * size + (((x % size) + size) % size)]!;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * 0.5;
      const dy = (at(x, y + 1) - at(x, y - 1)) * 0.5;
      // encode normal: x-slope in R, z-slope in G (the surface lies in XZ)
      const nx = Math.max(-1, Math.min(1, -dx * strength));
      const ny = Math.max(-1, Math.min(1, -dy * strength));
      const nz = Math.sqrt(Math.max(0.0001, 1 - nx * nx - ny * ny));
      const i = (y * size + x) * 4;
      img.data[i] = Math.round((nx * 0.5 + 0.5) * 255);
      img.data[i + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      img.data[i + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return toTexture(canvas, false);
};

/**
 * Seamless lacy foam / surface-tension noise, used by the splash crown, the
 * waterline foam band and the ripple crests. R = mid-scale lace, G = a finer,
 * more broken version.
 */
export const makeFoamTexture = (size = 256, seed = 37): CanvasTexture => {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const coarse = tileableFbm(u, v, 4, 5, seed);
      const fine = tileableFbm(u, v, 9, 3, seed + 313);
      const lace = Math.min(1, Math.max(0, (coarse - 0.36) / 0.36));
      const broken = Math.min(1, Math.max(0, (fine - 0.32) / 0.38));
      const i = (y * size + x) * 4;
      img.data[i] = Math.round(lace * 255);
      img.data[i + 1] = Math.round(broken * 255);
      img.data[i + 2] = Math.round(((lace + broken) * 0.5) * 255);
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return toTexture(canvas, false);
};
