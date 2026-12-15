/**
 * PROJECT SUBMARINER — deterministic, progress-driven water & VFX layer.
 *
 * Scope: standalone Three.js module (no React, no external textures/assets).
 * World units are metres; the water surface is the XZ plane at y = 0 and the
 * watch falls through the origin (0, 0, 0) in front of the camera (+Z).
 *
 * Everything that moves is a pure function of `(p, time, opts)`:
 *   - p        scroll progress in [0, 1] (the only input that drives splash choreography)
 *   - time     ambient clock in seconds (waves, plankton drift, bubble wobble, shimmer)
 *   - opts     watchCenterY / cameraY / surfaceVisible / underwater / splashBoost
 * No state accumulates between updates, so scrubbing backwards, jumping directly
 * to a progress value or re-rendering the same frame is pixel-stable.
 *
 * Layers (all children of `group`, all frustumCulled = false):
 *   1. surface       ShaderMaterial plane 5 m x 5 m, 144 x 144 segments, y = 0
 *                    procedural swell + Fresnel sky reflection + caustic web +
 *                    sun glints + expanding impact ripples + foam; dual-sided
 *                    (top view = air side, underside = Snell-window/TIR look).
 *   2. droplets      InstancedMesh, 224 glassy stretched water beads, analytic arcs.
 *   3. crown spikes  InstancedMesh, 64 foam horns leaning out of the impact ring.
 *   4. foam clumps   InstancedMesh, 44 frothy blobs at the crown base.
 *   5. foam ring     single torus, expanding broken foam rope on the surface.
 *   6. ripple rings  InstancedMesh, 5 additive rings riding the expanding crests.
 *   7. bubbles       InstancedMesh, 72 trail + 48 cloud = 120 glassy bubbles.
 *   8. particulates  Points, 160 soft drifting plankton motes (underwater only).
 *
 * Peak draw calls: 8. Peak triangles: ~72k. No per-frame allocations.
 */

import * as THREE from 'three';

export interface WaterFxOptions {
  /** Reduced motion: freezes ambient time-based motion at a composed phase. Progress-driven splash/ripples still follow p. */
  reduced?: boolean;
}

export interface WaterFxUpdate {
  /** World-space Y of the watch centre (drives the bubble trail placement). */
  watchCenterY: number;
  /** World-space Y of the camera eye (used to detect surface crossing / ordering). */
  cameraY: number;
  /** Whether the water surface should be shown (fade in/out is controlled by the caller). */
  surfaceVisible: boolean;
  /** True once the camera is under water (from p ≈ 0.87). */
  underwater: boolean;
  /** Optional 0..2 extra splash energy (clamped; never accumulated). */
  splashBoost?: number;
}

export interface WaterFx {
  readonly group: THREE.Group;
  readonly surface: THREE.Mesh;
  update(p: number, time: number, opts: WaterFxUpdate): void;
  dispose(): void;
  /** Upper-bound triangle count of every layer at full instance count (static geometry + instancing). */
  readonly triangleEstimate: number;
}

/* ------------------------------------------------------------------------- */
/* Choreography constants (progress p)                                        */
/* ------------------------------------------------------------------------- */

const FX_START = 0.70; // whole group hidden below this progress
const IMPACT_T0 = 0.813; // splash clock origin (first contact ≈ 0.82)
const SPLASH_TIME_SCALE = 5.2; // splash seconds per 1.0 of scroll progress
const SPLASH_END = 0.905; // droplets / crown fully gone by here
const SURFACE_SIZE = 5; // metres (span 5 m x 5 m)
const SURFACE_SEG = 144; // 144 x 144 quads → 41 472 triangles

const DROP_COUNT = 224;
const CROWN_COUNT = 64;
const CLUMP_COUNT = 44;
const RIPPLE_COUNT = 5;
const BUBBLE_TRAIL_COUNT = 72;
const BUBBLE_CLOUD_COUNT = 48;
const BUBBLE_COUNT = BUBBLE_TRAIL_COUNT + BUBBLE_CLOUD_COUNT;
const PARTICULATE_COUNT = 160;

const GRAVITY_DROP = 6.0; // m/s² — slightly slowed, cinematic water beads
const GRAVITY_CROWN = 3.6;
const GRAVITY_CLUMP = 2.2;

const TAU = Math.PI * 2;
const GOLDEN_ANGLE = 2.399963229728653;

/* ------------------------------------------------------------------------- */
/* Small math helpers                                                         */
/* ------------------------------------------------------------------------- */

function clamp01(x: number): number {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

function clamp(x: number, a: number, b: number): number {
  return x < a ? a : x > b ? b : x;
}

function smoothstep(a: number, b: number, x: number): number {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

function finite(x: number, fallback: number): number {
  return Number.isFinite(x) ? x : fallback;
}

/** Deterministic 32-bit PRNG (mulberry32) — used only at construction time. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Unit crown curtain: a flared, scalloped open shell (radius ≈ 0.62–1.0, height ≈ 0.65–1.0).
 * Scaled in JS to world metres; vertex tongues are added in the shader.
 */
function makeCrownSheetGeometry(): THREE.BufferGeometry {
  const segs = 56;
  const rows = 7;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= rows; j++) {
    const v = j / rows;
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const ang = u * TAU;
      const edge = 0.74 + 0.2 * Math.sin(ang * 5.0 + 0.8) + 0.1 * Math.sin(ang * 11.0 + 2.1);
      const rad =
        (0.62 + 0.38 * Math.pow(v, 1.35)) *
        (1.0 - 0.1 * v * v * v) *
        (1.0 + 0.06 * Math.sin(ang * 7.0 + v * 2.2));
      pos.push(Math.cos(ang) * rad, v * edge, Math.sin(ang) * rad);
      uv.push(u, v);
    }
  }
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < segs; i++) {
      const a = j * (segs + 1) + i;
      const b = a + 1;
      const c = a + segs + 1;
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

/**
 * Unit "water finger" for the crown: a bulbous teardrop that tapers to a soft tip
 * (base radius ≈ 0.59, tip radius 0.035, height 1). The crown vertex shader bends
 * it locally so the tongues read as curved liquid rather than straight needles.
 */
function makeCrownFingerGeometry(): THREE.BufferGeometry {
  const radial = 6;
  const rows = 6;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= rows; i++) {
    const t = i / rows;
    const r = 0.035 + Math.pow(1 - t, 0.62) * (0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, t * 1.55)));
    for (let j = 0; j <= radial; j++) {
      const ang = (j / radial) * TAU;
      pos.push(Math.cos(ang) * r, t, Math.sin(ang) * r);
    }
  }
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * (radial + 1) + j;
      const b = a + 1;
      const c = a + radial + 1;
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

interface DropParam {
  cosT: number;
  sinT: number;
  r0: number;
  vr: number;
  vy: number;
  birth: number;
  size: number;
  stretch: number;
  phase: number;
}

interface CrownParam {
  cosT: number;
  sinT: number;
  r0: number;
  vr: number;
  vy: number;
  birth: number;
  radius: number;
  height: number;
  life: number;
}

interface ClumpParam {
  cosT: number;
  sinT: number;
  r0: number;
  vr: number;
  vy: number;
  birth: number;
  size: number;
  life: number;
  axisX: number;
  axisY: number;
  axisZ: number;
  spin: number;
  phase: number;
}

interface TrailBubbleParam {
  cosT: number;
  sinT: number;
  x: number;
  z: number;
  birth: number;
  depth: number;
  rise: number;
  out: number;
  wobAmp: number;
  wobFreq: number;
  phase: number;
  size: number;
  life: number;
}

interface CloudBubbleParam {
  cosT: number;
  sinT: number;
  x: number;
  yOff: number;
  z: number;
  birth: number;
  out: number;
  rise: number;
  wobAmp: number;
  wobFreq: number;
  phase: number;
  size: number;
  life: number;
}

interface RippleParam {
  delay: number;
  base: number;
  speed: number;
  strength: number;
  phase: number;
}

const RIPPLES: readonly RippleParam[] = [
  { delay: 0.0, base: 0.03, speed: 3.55, strength: 0.6, phase: 0.0 },
  { delay: 0.006, base: 0.024, speed: 4.95, strength: 0.46, phase: 1.7 },
  { delay: 0.015, base: 0.028, speed: 3.8, strength: 0.52, phase: 3.1 },
  { delay: 0.024, base: 0.022, speed: 5.1, strength: 0.4, phase: 4.6 },
  { delay: 0.036, base: 0.028, speed: 4.05, strength: 0.46, phase: 5.9 },
];

/* ------------------------------------------------------------------------- */
/* GLSL building blocks                                                       */
/* ------------------------------------------------------------------------- */

const NOISE_GLSL = /* glsl */ `
float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
`;

/** Value noise with analytic gradient: returns (value, d/dx, d/dy). */
const NOISE_D_GLSL = /* glsl */ `
vec3 vnoiseD(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  vec2 du = 6.0 * f * (1.0 - f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  float k1 = b - a;
  float k2 = c - a;
  float k4 = a - b - c + d;
  return vec3(
    a + k1 * u.x + k2 * u.y + k4 * u.x * u.y,
    du * vec2(k1 + k4 * u.y, k2 + k4 * u.x)
  );
}
float fbm3(vec2 p) {
  float s = 0.0;
  float amp = 0.5;
  s += amp * vnoiseD(p).x;
  p = mat2(1.6, 1.2, -1.2, 1.6) * p + vec2(3.1, 7.2);
  amp *= 0.5;
  s += amp * vnoiseD(p).x;
  p = mat2(1.6, 1.2, -1.2, 1.6) * p + vec2(1.7, 4.3);
  amp *= 0.5;
  s += amp * vnoiseD(p).x;
  return s / 0.875;
}
`;

/**
 * Shared radial ripple profile (dimensionless, roughly in [-1.6, 1.6]).
 * Used both in the vertex displacement and in the fragment normal derivation so
 * the geometric swell and the shaded slope stay perfectly in sync.
 * uSplashAge is progress-based (p - IMPACT_T0): the rings move only when p moves.
 */
const RIPPLE_GLSL = /* glsl */ `
float rippleProfile(float r, float age) {
  float front1 = 0.028 + 3.4 * age;
  float front2 = 0.016 + 5.2 * age;
  float w1 = 0.062 + 0.55 * age;
  float w2 = 0.042 + 0.38 * age;
  float d1 = (r - front1) / w1;
  float d2 = (r - front2) / w2;
  float e1 = exp(-d1 * d1);
  float e2 = exp(-d2 * d2);
  float h = e1 * sin(44.0 * (r - front1));
  h += 0.55 * e2 * sin(68.0 * (r - front2) + 0.9);
  h *= 1.0 / (1.0 + 4.0 * r);
  // central gulp under the watch, then a small rebound shoulder
  h += -1.15 * exp(-r * r / 0.0017);
  h += 0.5 * exp(-pow((r - 0.065) / 0.04, 2.0)) * sin(34.0 * (r - 0.065));
  return h;
}
`;

/* ------------------------------------------------------------------------- */
/* 1. Water surface shaders                                                   */
/* ------------------------------------------------------------------------- */

const SURFACE_VERTEX = /* glsl */ `
uniform float uTime;
uniform float uImpact;
uniform float uSplashAge;
uniform float uSplashBoost;

varying vec3 vWorld;

${RIPPLE_GLSL}

void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  float r = length(wp.xz);

  // Gentle idle swell (kept below ~6 mm so it stays calm and never clips a low camera).
  float h = 0.0;
  h += 0.0032 * sin(dot(wp.xz, vec2(2.1, 1.4)) + uTime * 0.85);
  h += 0.0020 * sin(dot(wp.xz, vec2(-1.7, 2.7)) + uTime * 0.66 + 1.7);
  h += 0.0008 * sin(dot(wp.xz, vec2(4.3, -3.1)) + uTime * 1.25 + 0.6);

  // Impact swell: identical profile to the fragment slope field.
  float amp = uImpact * (0.014 + 0.005 * min(uSplashBoost, 2.0));
  h += amp * rippleProfile(r, uSplashAge);

  wp.y += clamp(h, -0.032, 0.04);
  vWorld = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const SURFACE_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uProgress;
uniform float uUnderwater;
uniform float uSurfaceOpacity;
uniform float uImpact;
uniform float uSplashAge;
uniform float uSplashBoost;
uniform vec3 uEye;
uniform vec3 uDeep;
uniform vec3 uMid;
uniform vec3 uTeal;
uniform vec3 uFoam;
uniform vec3 uSky;
uniform vec3 uNavy;

varying vec3 vWorld;

${NOISE_GLSL}
${NOISE_D_GLSL}
${RIPPLE_GLSL}

// Thin bright filaments where a slowly warped fbm crosses 0.5 (ridged zero-set web).
// High powers keep the threads crisp (a few millimetres); the low-power term adds
// a faint optical halo around the web.
float causticWeb(vec2 q, float t) {
  vec2 w = q + 0.055 * vec2(sin(q.y * 5.1 + t * 0.23), cos(q.x * 4.6 - t * 0.19));
  vec2 q1 = w * 2.55 + vec2(t * 0.040, -t * 0.030);
  vec2 q2 = w * 4.10 + vec2(-t * 0.030, t * 0.038) + vec2(7.3, 2.1);
  float a = fbm3(q1);
  float b = fbm3(q2);
  float l1 = clamp(1.0 - abs(2.0 * a - 1.0), 0.0, 1.0);
  float l2 = clamp(1.0 - abs(2.0 * b - 1.0), 0.0, 1.0);
  return pow(l1, 30.0) + 0.6 * pow(l2, 36.0) + 0.025 * pow(l1, 7.0);
}

void main() {
  vec2 q = vWorld.xz;
  float r = length(q);
  float t = uTime;

  vec3 toEye = cameraPosition - vWorld;
  float dist = length(toEye);
  vec3 V = toEye / max(dist, 0.0001);

  // Which side of the sheet are we looking at?  gl_FrontFacing flips as the
  // camera dips through y = 0; uUnderwater (from opts) forces the sea-side look.
  float backSide = gl_FrontFacing ? 0.0 : 1.0;
  float eyeBelow = smoothstep(0.02, -0.02, uEye.y);
  float below = clamp(max(uUnderwater, max(backSide, eyeBelow)), 0.0, 1.0);

  // ------------------------------------------------------------------ slope
  vec2 slope = vec2(0.0);

  // organic swell (analytic gradient noise, two scales)
  vec3 nA = vnoiseD(q * 2.25 + vec2(t * 0.080, t * 0.058));
  slope += nA.yz * (2.25 * 0.016);
  vec3 nB = vnoiseD(q * 5.9 + vec2(-t * 0.155, t * 0.118) + 11.0);
  slope += nB.yz * (5.9 * 0.0042);
  vec3 nC = vnoiseD(q * 14.0 + vec2(t * 0.34, -t * 0.26) + 5.0);
  slope += nC.yz * (14.0 * 0.0010);

  // directional wave trains (analytic derivative of a sum of sines)
  float ph;
  ph = dot(q, vec2(3.3, 1.9)) + t * 1.02;
  slope += vec2(3.3, 1.9) * (0.0125 * cos(ph));
  ph = dot(q, vec2(-2.4, 4.1)) + t * 0.83 + 1.6;
  slope += vec2(-2.4, 4.1) * (0.0115 * cos(ph));
  ph = dot(q, vec2(6.4, -4.7)) + t * 1.52 + 4.2;
  slope += vec2(6.4, -4.7) * (0.0034 * cos(ph));
  ph = dot(q, vec2(-8.8, -6.1)) + t * 1.95 + 2.3;
  slope += vec2(-8.8, -6.1) * (0.0019 * cos(ph));

  // expanding impact rings — radial derivative of rippleProfile
  const float EPS = 0.004;
  float rip = rippleProfile(r, uSplashAge);
  float dRip = clamp((rippleProfile(r + EPS, uSplashAge) - rip) / EPS, -16.0, 16.0);
  vec2 radDir = r > 0.0002 ? q / r : vec2(0.0);
  float impactSlope = uImpact * (0.019 + 0.006 * min(uSplashBoost, 2.0));
  slope += radDir * (impactSlope * dRip);

  // turbulent chop riding the impact, concentrated near the splash zone
  float chopEnv = uImpact * (0.22 + 0.78 * exp(-r * r / 0.055));
  vec3 nD = vnoiseD(q * 19.0 + vec2(t * 0.62, -t * 0.44) + 2.0);
  slope += nD.yz * (19.0 * 0.0019) * chopEnv;

  slope = clamp(slope, vec2(-2.4), vec2(2.4));

  vec3 N = normalize(vec3(-slope.x, 1.0, -slope.y)); // up-facing normal
  vec3 Nu = normalize(vec3(slope.x, -1.0, slope.y)); // normal seen from below

  // --------------------------------------------------------------- patterns
  float pat = fbm3(q * 1.35 + vec2(t * 0.032, -t * 0.026) + 3.7);
  float pat2 = fbm3(q * 2.8 + vec2(-t * 0.050, t * 0.045) + 8.1);
  float swell = 0.5 + 0.5 * sin(dot(q, vec2(2.4, 1.5)) + t * 0.9 + pat * 3.4);

  float cw = causticWeb(q, t);
  float caFade = 1.0 / (1.0 + dist * dist * 0.42);

  float front1 = 0.028 + 3.4 * uSplashAge;
  float w1 = 0.075 + 0.55 * uSplashAge;
  float ringEnv = exp(-pow((r - front1) / w1, 2.0));

  // --------------------------------------------------------------- air side
  float ndv = clamp(dot(N, V), 0.0, 1.0);
  // Artist-tuned Fresnel: grazing views reflect plenty of sky, but the body keeps
  // enough weight to read as deep ocean blue instead of a white sheet.
  float fres = clamp(0.028 + 0.26 * pow(1.0 - ndv, 3.8), 0.0, 0.38);

  vec3 R = reflect(-V, N);
  float cloud = fbm3(q * 0.82 + vec2(t * 0.022, -t * 0.018) + 21.0);
  vec3 skyHorizon = mix(uSky, uTeal * 1.35, 0.42) * 0.78;
  vec3 skyHigh = mix(uTeal * 1.25, uSky, 0.34) * 0.82;
  vec3 skyCol = mix(skyHorizon, skyHigh, smoothstep(0.06, 0.8, R.y));
  skyCol *= 0.82 + 0.40 * cloud;

  // ocean body: layered deep → mid → teal with crest lift and facet shading
  float band = clamp(pat * 0.60 + pat2 * 0.24 + swell * 0.24, 0.0, 1.0);
  vec3 body = mix(uDeep, uMid, smoothstep(0.26, 0.70, band)) * 1.28;
  body = mix(body, uTeal * 1.12, smoothstep(0.55, 0.94, band) * 0.72);
  float ls = clamp(dot(N, normalize(vec3(-0.35, 0.82, 0.45))) * 0.5 + 0.5, 0.0, 1.0);
  body *= 0.72 + 0.52 * ls;
  // crest translucency (teal glow on light-facing rises)
  body += uTeal * (0.28 * smoothstep(0.48, 0.86, band) * ls);

  vec3 colTop = mix(body, skyCol, fres);

  // caustic threads: thin pale web, strongest when looking down into the water
  // Caustics soften right next to the lens (so they never become huge foreground
  // rivers) and break up while the impact churns the surface.
  float caF = (0.42 + 0.58 * ndv) * caFade * (0.35 + 0.65 * smoothstep(0.25, 0.8, dist));
  caF *= 1.0 - 0.5 * clamp(uImpact, 0.0, 1.0);
  vec3 caCol = mix(uTeal * 1.55 + vec3(0.0, 0.02, 0.04), uSky * 0.82 + vec3(0.04, 0.06, 0.08), 0.52);
  colTop += caCol * cw * caF * 1.18;

  // ripple crest glow + trough deepening under the splash
  colTop += uSky * (0.20 * uImpact * ringEnv * (0.35 + 0.65 * ndv));
  colTop *= 1.0 - 0.14 * uImpact * ringEnv * (0.5 - 0.5 * cos(44.0 * (r - front1)));

  // sharp glints: a low back-light aligned to the grazing view gives flat-facet
  // sparkle in calm water and strong highlight pops on tilted impact rings.
  // A sparse high-frequency mask keeps them as pin-point sparkles, never patches.
  vec3 L = normalize(vec3(-0.14, 0.44, -0.89));
  vec3 H = normalize(L + V);
  float ndh = clamp(dot(N, H), 0.0, 1.0);
  float sparkN = vnoise(q * 96.0 + vec2(t * 0.85, -t * 0.62)) * vnoise(q * 197.0 - vec2(t * 0.62, t * 0.78) + 3.7);
  float sparkMask = smoothstep(0.42, 0.58, sparkN);
  float sBroad = pow(ndh, 220.0);
  float sSharp = pow(ndh, 460.0);
  colTop += vec3(1.0, 0.985, 0.95) * (sBroad * sparkMask * 2.4 + sSharp * (0.8 + 6.5 * sparkMask));

  // ---------------------------------------------------------- sea side (below)
  float ndvU = clamp(dot(Nu, V), 0.0, 1.0);
  float fb = clamp(0.025 + 0.975 * pow(1.0 - ndvU, 3.4), 0.0, 1.0);
  float fU = fbm3(q * 3.0 + vec2(t * 0.17, -t * 0.13) + 9.0);
  float swellU = clamp(0.34 + 0.62 * fU + 0.5 * (slope.x * 0.6 - slope.y * 0.8), 0.0, 1.0);

  // Snell window: cyan-teal light through the surface (kept blue, never white),
  // total-internal-reflection mirror beyond the critical angle.
  vec3 trans = mix(uTeal * 2.3, uSky * 1.05, swellU * 0.86);
  trans = mix(trans, uFoam * 0.98, 0.05 + 0.15 * smoothstep(0.35, 0.85, fU));

  vec3 reflU = mix(uNavy * 1.7, uDeep * 1.2, 0.32 + 0.5 * fU);
  reflU += uTeal * 0.42 * smoothstep(0.3, 0.9, fU);

  vec3 colU = mix(trans, reflU, fb);
  colU += mix(uTeal * 1.9, uSky * 1.15, 0.55) * cw * caFade * (0.55 + 0.55 * (1.0 - fb));
  colU += uFoam * (0.16 * uImpact * ringEnv) + uSky * (0.34 * fb * (1.0 - fb));

  // -------------------------------------------------------------------- foam
  float frothA = fbm3(q * 30.0 + vec2(t * 0.24, -t * 0.16) + 4.0);
  float frothB = vnoise(q * 74.0 + vec2(-t * 0.36, t * 0.28) + 2.0);
  float froth = smoothstep(0.45, 0.63, frothA * 0.66 + frothB * 0.34);
  float foamFront = 0.028 + 3.2 * uSplashAge;
  float foamWidth = 0.02 + 0.6 * uSplashAge;
  float foamBand = exp(-pow((r - foamFront) / foamWidth, 2.0));
  float foamCore = exp(-r * r / (0.0014 + 0.022 * uSplashAge));
  float foamAmt = clamp(uImpact * (0.10 + 0.72 * froth) * (foamCore * 0.9 + foamBand * 0.46), 0.0, 0.82);
  vec3 foamCol = mix(uFoam, vec3(1.0), 0.25 + 0.45 * frothB) * (0.92 + 0.22 * frothB);

  vec3 col = mix(colTop, colU, below);
  col = mix(col, foamCol, foamAmt * mix(1.0, 0.72, below));

  // ------------------------------------------------------------ haze & alpha
  float topA = 0.92 + 0.055 * foamAmt;
  float underA = 0.88 + 0.06 * foamAmt;
  float alpha = mix(topA, underA, below) * uSurfaceOpacity;
  alpha *= smoothstep(0.70, 0.735, uProgress);

  vec3 farCol = mix(mix(uMid * 0.9, uTeal * 1.18, 0.34), mix(uNavy * 1.05, uDeep * 0.9, 0.5), below);
  float farMix = smoothstep(1.7, 3.35, dist);
  col = mix(col, farCol, farMix * 0.94);

  alpha *= 1.0 - smoothstep(2.9, 4.2, dist);
  float edge = 2.5 - max(abs(vWorld.x), abs(vWorld.z));
  alpha *= smoothstep(0.0, 0.32, edge);

  if (alpha < 0.002) discard;

  gl_FragColor = vec4(max(col, vec3(0.0)), clamp(alpha, 0.0, 1.0));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/* ------------------------------------------------------------------------- */
/* 2. Shared glassy / foam instanced shaders                                  */
/* ------------------------------------------------------------------------- */

const INSTANCED_WORLD_VERTEX = /* glsl */ `
attribute float aAlpha;

varying vec3 vWorld;
varying vec3 vNormalW;
varying float vAlpha;
varying float vHeight;

void main() {
  vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  vNormalW = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
  vAlpha = aAlpha;
  vHeight = clamp(position.y * 0.5 + 0.5, 0.0, 1.0);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const DROPLET_FRAGMENT = /* glsl */ `
uniform vec3 uFoam;
uniform vec3 uTeal;
uniform vec3 uSky;

varying vec3 vWorld;
varying vec3 vNormalW;
varying float vAlpha;
varying float vHeight;

void main() {
  vec3 V = normalize(cameraPosition - vWorld);
  vec3 N = normalize(vNormalW);
  float ndv = clamp(dot(N, V), 0.0, 1.0);
  float fres = pow(1.0 - ndv, 2.4);
  vec3 L = normalize(vec3(-0.35, 0.85, 0.40));
  vec3 H = normalize(L + V);
  float spec = pow(max(dot(N, H), 0.0), 42.0);
  float diff = clamp(dot(N, L) * 0.5 + 0.5, 0.0, 1.0);

  // glassy water bead: deep cyan core, white foam rim, hot specular pin
  vec3 body = mix(uTeal * 1.5, uFoam * 0.95, 0.22 + 0.52 * diff);
  vec3 col = mix(body, uFoam * 1.2, fres * 0.85);
  col += vec3(1.0, 0.99, 0.96) * spec * 2.2;
  col += uSky * 0.22;

  float alpha = vAlpha * clamp(0.46 + 0.54 * fres + 0.5 * spec, 0.0, 1.0);
  gl_FragColor = vec4(col, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const CROWN_VERTEX = /* glsl */ `
uniform float uBend;
attribute float aAlpha;

varying vec3 vWorld;
varying vec3 vNormalW;
varying float vAlpha;
varying float vHeight;

void main() {
  vec3 p = position;
  float h = clamp(p.y, 0.0, 1.0);
  // local bend: water fingers curve as they launch (clumps use uBend = 0)
  p.x += uBend * h * h;
  p.z += uBend * 0.35 * h * h * h;
  vec4 wp = modelMatrix * instanceMatrix * vec4(p, 1.0);
  vWorld = wp.xyz;
  vNormalW = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
  vAlpha = aAlpha;
  vHeight = h;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const CROWN_FRAGMENT = /* glsl */ `
uniform vec3 uFoam;
uniform vec3 uTeal;
uniform vec3 uSky;

varying vec3 vWorld;
varying vec3 vNormalW;
varying float vAlpha;
varying float vHeight;

void main() {
  vec3 V = normalize(cameraPosition - vWorld);
  vec3 N = normalize(vNormalW);
  if (dot(N, V) < 0.0) N = -N;
  float ndv = clamp(dot(N, V), 0.0, 1.0);
  float rim = pow(1.0 - ndv, 2.0);
  float diff = clamp(dot(N, normalize(vec3(-0.3, 0.85, 0.42))) * 0.5 + 0.5, 0.0, 1.0);

  // aerated foam: pale cyan at the root, near-white at the tip
  vec3 body = mix(uTeal * 1.7, uFoam, 0.52 + 0.30 * vHeight + 0.18 * diff);
  body += uSky * 0.35 * rim;
  body += uFoam * 0.25 * vHeight;

  float alpha = vAlpha * clamp(0.55 + 0.42 * rim + 0.28 * vHeight, 0.0, 1.0);
  gl_FragColor = vec4(body, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/* ------------------------------------------------------------------------- */
/* 3. Foam ring (torus) shader                                                */
/* ------------------------------------------------------------------------- */

const FOAM_RING_VERTEX = /* glsl */ `
varying vec3 vWorld;
varying vec2 vRingUv;

void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  vRingUv = uv;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const FOAM_RING_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uRingAlpha;
uniform vec3 uFoam;
uniform vec3 uTeal;
uniform vec3 uSky;

varying vec3 vWorld;
varying vec2 vRingUv;

${NOISE_GLSL}

void main() {
  float ang = vRingUv.x * 6.2831853;
  float n1 = vnoise(vec2(cos(ang) * 2.7, sin(ang) * 2.7) + vec2(13.1, 4.7));
  float n2 = vnoise(vec2(cos(ang) * 6.4, sin(ang) * 6.4) + vec2(uTime * 0.15, -uTime * 0.11));
  float chunks = smoothstep(0.34, 0.62, n1 * 0.68 + n2 * 0.32);

  // vRingUv.y wraps around the tube: bright crown, soft underside
  float tube = smoothstep(0.0, 0.28, vRingUv.y) * (1.0 - smoothstep(0.62, 1.0, vRingUv.y));

  vec3 col = mix(uTeal * 1.35, uFoam, 0.36 + 0.5 * chunks);
  col += uSky * 0.35 * tube * chunks;
  float alpha = uRingAlpha * (0.28 + 0.72 * chunks) * (0.25 + 0.75 * tube);
  if (alpha < 0.004) discard;
  gl_FragColor = vec4(col, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/* ------------------------------------------------------------------------- */
/* 3b. Crown water sheet (torn, translucent curtain hugging the splash)       */
/* ------------------------------------------------------------------------- */

const CROWN_SHEET_VERTEX = /* glsl */ `
uniform float uTime;
uniform float uAge;

varying vec2 vSheetUv;
varying vec3 vWorld;
varying vec3 vNormalW;

void main() {
  vec3 p = position;
  float ang = uv.x * 6.2831853;
  // tongues of spray licking upward; the rim is displaced in the vertex stage
  p.y += uv.y * uv.y * (0.10 * sin(ang * 9.0 + uTime * 2.2 + uAge * 5.0) + 0.07 * sin(ang * 14.0 - uTime * 1.7));
  p.xz *= 1.0 + 0.05 * uv.y * sin(ang * 6.0 + uTime * 1.3);

  vec4 wp = modelMatrix * vec4(p, 1.0);
  vSheetUv = uv;
  vWorld = wp.xyz;
  vNormalW = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const CROWN_SHEET_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uAlpha;
uniform vec3 uFoam;
uniform vec3 uTeal;
uniform vec3 uSky;

varying vec2 vSheetUv;
varying vec3 vWorld;
varying vec3 vNormalW;

${NOISE_GLSL}

void main() {
  float ang = vSheetUv.x * 6.2831853;
  float v = vSheetUv.y;

  // vertical lace: frothy streaks running up the curtain, with torn gaps
  float n1 = vnoise(vec2(cos(ang) * 2.6, sin(ang) * 2.6) + vec2(v * 1.7, 7.0 + uTime * 0.06));
  float n2 = vnoise(vec2(ang * 6.5 + 13.0, v * 3.4 - uTime * 0.28));
  float streak = smoothstep(0.36, 0.62, n1 * 0.62 + n2 * 0.38);

  float body = smoothstep(0.0, 0.16, v);
  float rim = exp(-pow((v - 0.84) / 0.13, 2.0));

  vec3 V = normalize(cameraPosition - vWorld);
  vec3 N = normalize(vNormalW);
  if (dot(N, V) < 0.0) N = -N;
  float rimLight = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 1.8);

  vec3 col = mix(uTeal * 1.8, uFoam, clamp(0.34 + 0.42 * v + 0.3 * streak + 0.2 * rim, 0.0, 1.0));
  col += uSky * 0.3 * rimLight;

  float alpha = uAlpha * body * (0.22 + 0.78 * streak) * (0.55 + 0.45 * (1.0 - v));
  alpha += uAlpha * rim * streak * 0.45;
  alpha *= 1.0 - smoothstep(0.84, 1.0, v) * (1.0 - streak) * 0.7;
  // Thinner in the camera-facing arc so the dial reads through the curtain.
  alpha *= 1.0 - 0.42 * smoothstep(0.4, 1.0, sin(ang));
  if (alpha < 0.004) discard;

  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.95));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/* ------------------------------------------------------------------------- */
/* 4. Ripple ring (additive instanced rings) shader                           */
/* ------------------------------------------------------------------------- */

const RIPPLE_VERTEX = /* glsl */ `
attribute float aAlpha;
attribute float aPhase;

varying float vBand;
varying vec3 vWorld;
varying float vAlpha;
varying float vPhase;

void main() {
  vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  vBand = (length(position.xz) - 0.9) / 0.1;
  vAlpha = aAlpha;
  vPhase = aPhase;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const RIPPLE_FRAGMENT = /* glsl */ `
uniform float uTime;

varying float vBand;
varying vec3 vWorld;
varying float vAlpha;
varying float vPhase;

${NOISE_GLSL}

void main() {
  float ang = atan(vWorld.z, vWorld.x);
  float n1 = vnoise(vec2(cos(ang) * 2.3 + vPhase * 7.0, sin(ang) * 2.3 + vPhase * 3.0));
  float n2 = vnoise(vec2(ang * 7.0 + vPhase * 11.0, uTime * 0.25 + vPhase));
  float arcs = 0.32 + 0.68 * smoothstep(0.22, 0.74, n1 * 0.72 + n2 * 0.28);

  float band = smoothstep(0.0, 0.30, vBand) * (1.0 - smoothstep(0.45, 1.0, vBand));
  float ridge = exp(-pow((vBand - 0.30) / 0.10, 2.0));
  float a = vAlpha * arcs * (band * 0.28 + ridge * 0.72);

  vec3 col = mix(vec3(0.48, 0.80, 1.0), vec3(0.90, 0.96, 1.0), ridge);
  gl_FragColor = vec4(col * 1.35, a * 0.82);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/* ------------------------------------------------------------------------- */
/* 5. Bubble shader                                                           */
/* ------------------------------------------------------------------------- */

const BUBBLE_FRAGMENT = /* glsl */ `
uniform vec3 uFoam;
uniform vec3 uTeal;
uniform vec3 uDeep;
uniform vec3 uSky;

varying vec3 vWorld;
varying vec3 vNormalW;
varying float vAlpha;
varying float vHeight;

void main() {
  vec3 V = normalize(cameraPosition - vWorld);
  vec3 N = normalize(vNormalW);
  if (dot(N, V) < 0.0) N = -N;
  float ndv = clamp(dot(N, V), 0.0, 1.0);
  float rim = pow(1.0 - ndv, 2.2);

  vec3 L = normalize(vec3(-0.42, 0.86, 0.36));
  vec3 H = normalize(L + V);
  float spec = pow(max(dot(N, H), 0.0), 56.0);
  float bounce = pow(max(dot(-N, L) * 0.5 + 0.5, 0.0), 3.0);

  // air bubble: transparent centre, glowing fresnel rim, pin-point specular
  vec3 body = mix(uDeep * 1.5, uTeal * 2.3, 0.32 + 0.45 * ndv);
  vec3 col = body + uFoam * rim * 0.95 + uSky * 0.28 * smoothstep(0.3, 0.9, ndv);
  col += vec3(1.0, 0.99, 0.96) * spec * 2.6;

  float alpha = vAlpha * clamp(0.10 + 0.84 * rim + 0.92 * spec + 0.18 * bounce, 0.0, 1.0);
  gl_FragColor = vec4(col, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/* ------------------------------------------------------------------------- */
/* 6. Plankton / particulate Points shader                                    */
/* ------------------------------------------------------------------------- */

const PARTICULATE_VERTEX = /* glsl */ `
uniform float uTime;
uniform float uPxScale;
uniform float uDpr;
uniform float uParticulates;

attribute vec4 aSeed;

varying float vAlpha;
varying vec3 vTint;

void main() {
  vec3 p = position;
  float sx = aSeed.x;
  float sy = aSeed.y;
  float sz = aSeed.z;
  float sw = aSeed.w;

  // bounded, slow drift — pure function of time (no accumulation)
  p.x += 0.028 * sin(uTime * 0.13 + sx * 6.2831);
  p.y += 0.020 * sin(uTime * 0.10 + sy * 6.2831 + 1.3) + 0.008 * sin(uTime * 0.37 + sx * 14.0);
  p.z += 0.028 * cos(uTime * 0.12 + sz * 6.2831);

  vec4 wp = modelMatrix * vec4(p, 1.0);
  vec4 mv = viewMatrix * wp;

  float size = mix(0.65, 2.6, sw * sw);
  gl_PointSize = clamp(size * uPxScale * uDpr / max(0.16, -mv.z), 1.0, 11.0 * uDpr);

  float twinkle = 0.55 + 0.45 * sin(uTime * (0.45 + 0.55 * sy) + sx * 23.0);
  vAlpha = uParticulates * (0.17 + 0.34 * sw) * (0.55 + 0.45 * twinkle);
  vTint = mix(vec3(0.10, 0.52, 1.0), vec3(0.62, 0.84, 1.0), sw * sw);

  gl_Position = projectionMatrix * mv;
}
`;

const PARTICULATE_FRAGMENT = /* glsl */ `
varying float vAlpha;
varying vec3 vTint;

void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c);
  float disc = smoothstep(0.5, 0.10, d);
  float core = smoothstep(0.22, 0.0, d);
  if (disc * vAlpha < 0.002) discard;
  vec3 col = vTint + vec3(0.34, 0.56, 0.86) * core * 0.6;
  gl_FragColor = vec4(col, vAlpha * disc);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/* ------------------------------------------------------------------------- */
/* Factory                                                                    */
/* ------------------------------------------------------------------------- */

export function createWaterFx(options: WaterFxOptions = {}): WaterFx {
  const reduced = options.reduced === true;

  // Palette — THREE.Color converts sRGB hex to the linear working space.
  const colDeep = new THREE.Color('#0B4770');
  const colMid = new THREE.Color('#07518A');
  const colTeal = new THREE.Color('#0E6EA6');
  const colFoam = new THREE.Color('#E8F6FF');
  const colFoam2 = new THREE.Color('#9CD7F5');
  const colSky = new THREE.Color('#DAE8F2');
  const colNavy = new THREE.Color('#031B2C');

  const group = new THREE.Group();
  group.name = 'water-fx';

  const disposables: Array<{ dispose(): void }> = [];
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    disposables.push(m);
    return m;
  };

  /* ------------------------------------------------------------- surface -- */
  const surfaceGeo = trackGeo(new THREE.PlaneGeometry(SURFACE_SIZE, SURFACE_SIZE, SURFACE_SEG, SURFACE_SEG));
  surfaceGeo.rotateX(-Math.PI / 2); // +Y normal, lies on XZ at y = 0
  surfaceGeo.deleteAttribute('normal'); // normals are derived analytically in the shader
  surfaceGeo.computeBoundingBox();
  surfaceGeo.computeBoundingSphere();

  const surfaceUniforms = {
    uTime: { value: 0 },
    uProgress: { value: 0 },
    uUnderwater: { value: 0 },
    uSurfaceOpacity: { value: 0 },
    uImpact: { value: 0 },
    uSplashAge: { value: 0 },
    uSplashBoost: { value: 0 },
    uEye: { value: new THREE.Vector3(0, 0.06, 0.55) },
    uDeep: { value: colDeep },
    uMid: { value: colMid },
    uTeal: { value: colTeal },
    uFoam: { value: colFoam },
    uSky: { value: colSky },
    uNavy: { value: colNavy },
  };

  const surfaceMat = trackMat(
    new THREE.ShaderMaterial({
      name: 'WaterSurfaceShader',
      uniforms: surfaceUniforms,
      vertexShader: SURFACE_VERTEX,
      fragmentShader: SURFACE_FRAGMENT,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      side: THREE.DoubleSide,
      blending: THREE.NormalBlending,
      toneMapped: true,
      fog: false,
    }),
  );

  const surface = new THREE.Mesh(surfaceGeo, surfaceMat);
  surface.name = 'water-surface';
  surface.renderOrder = 5;
  surface.frustumCulled = false;
  surface.matrixAutoUpdate = false;
  surface.visible = false;
  group.add(surface);

  /* ------------------------------------------------------------ droplets -- */
  const dropRng = mulberry32(0x0cea0d);
  const drops: DropParam[] = [];
  for (let i = 0; i < DROP_COUNT; i++) {
    const theta = i * GOLDEN_ANGLE + (dropRng() - 0.5) * 0.55;
    const kind = dropRng();
    let vr = 0.16 + 0.62 * Math.pow(dropRng(), 1.25);
    let vy = 0.38 + 0.62 * dropRng();
    let size = 0.0014 + 0.0028 * Math.pow(dropRng(), 1.6);
    let birth = 0.004 + 0.086 * Math.pow(dropRng(), 1.35);
    if (kind < 0.16) {
      // tall fliers — born early, climb highest
      vy += 0.2 + 0.12 * dropRng();
      birth *= 0.45;
      vr *= 0.82;
    } else if (kind < 0.36) {
      // low skirt spray skimming the surface
      vy = 0.2 + 0.24 * dropRng();
      vr = 0.34 + 0.58 * dropRng();
      size *= 0.82;
    } else if (kind > 0.93) {
      // occasional fat blob
      size *= 1.3;
    }
    let r0 = 0.017 + 0.032 * dropRng();
    // Keep the camera-facing sector (+Z) lighter and airier so the dial stays readable.
    const frontK = clamp01((Math.sin(theta) - 0.45) / 0.55);
    if (frontK > 0) {
      birth += 0.016 * frontK;
      size *= 1 - 0.24 * frontK;
      vy *= 1 - 0.2 * frontK;
      r0 += 0.01 * frontK;
    }
    drops.push({
      cosT: Math.cos(theta),
      sinT: Math.sin(theta),
      r0,
      vr,
      vy,
      birth,
      size,
      stretch: 1.05 + 1.15 * dropRng(),
      phase: dropRng() * TAU,
    });
  }

  const dropGeo = trackGeo(new THREE.SphereGeometry(1, 8, 6));
  const dropAlphaAttr = new THREE.InstancedBufferAttribute(new Float32Array(DROP_COUNT), 1);
  dropAlphaAttr.setUsage(THREE.DynamicDrawUsage);
  dropGeo.setAttribute('aAlpha', dropAlphaAttr);

  const dropletMat = trackMat(
    new THREE.ShaderMaterial({
      name: 'WaterDropletShader',
      uniforms: {
        uFoam: { value: colFoam },
        uTeal: { value: colTeal },
        uSky: { value: colSky },
      },
      vertexShader: INSTANCED_WORLD_VERTEX,
      fragmentShader: DROPLET_FRAGMENT,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      side: THREE.FrontSide,
      blending: THREE.NormalBlending,
      toneMapped: true,
      fog: false,
    }),
  );

  const droplets = new THREE.InstancedMesh(dropGeo, dropletMat, DROP_COUNT);
  droplets.name = 'water-droplets';
  droplets.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  droplets.count = 0;
  droplets.visible = false;
  droplets.frustumCulled = false;
  droplets.renderOrder = 8;
  group.add(droplets);

  /* ------------------------------------------- crown spikes + foam clumps -- */
  const crownRng = mulberry32(0x0c20a7);
  const crowns: CrownParam[] = [];
  for (let i = 0; i < CROWN_COUNT; i++) {
    const theta = i * GOLDEN_ANGLE + (crownRng() - 0.5) * 0.42;
    // Thin out the camera-facing (+Z) sector so the crown frames the dial instead of hiding it.
    const frontK = Math.pow(clamp01((Math.sin(theta) - 0.3) / 0.7), 2);
    const vr = (0.1 + 0.42 * crownRng()) * (1 - 0.25 * frontK);
    const vy = (0.3 + 0.42 * crownRng()) * (1 - 0.32 * frontK);
    const y0 = 0.003;
    const life = (vy + Math.sqrt(vy * vy + 2 * GRAVITY_CROWN * y0)) / GRAVITY_CROWN;
    crowns.push({
      cosT: Math.cos(theta),
      sinT: Math.sin(theta),
      r0: 0.013 + 0.026 * crownRng(),
      vr,
      vy,
      birth: 0.004 + 0.052 * crownRng() + 0.012 * frontK,
      radius: (0.0045 + 0.0065 * crownRng()) * (1 - 0.22 * frontK),
      height: (0.018 + 0.042 * crownRng()) * (1 - 0.6 * frontK),
      life,
    });
  }

  const clumpRng = mulberry32(0x0f0a33);
  const clumps: ClumpParam[] = [];
  for (let i = 0; i < CLUMP_COUNT; i++) {
    const theta = i * GOLDEN_ANGLE + (clumpRng() - 0.5) * 0.7;
    const vy = 0.07 + 0.22 * clumpRng();
    const y0 = 0.004 + 0.009 * clumpRng();
    const life = (vy + Math.sqrt(vy * vy + 2 * GRAVITY_CLUMP * y0)) / GRAVITY_CLUMP;
    clumps.push({
      cosT: Math.cos(theta),
      sinT: Math.sin(theta),
      r0: 0.024 + 0.028 * clumpRng(),
      vr: 0.08 + 0.23 * clumpRng(),
      vy,
      birth: 0.006 + 0.05 * clumpRng(),
      size: 0.0038 + 0.0075 * clumpRng(),
      life,
      axisX: clumpRng() - 0.5,
      axisY: clumpRng() - 0.5,
      axisZ: clumpRng() - 0.5,
      spin: 2.0 + 4.0 * clumpRng(),
      phase: clumpRng() * TAU,
    });
  }

  const crownMat = trackMat(
    new THREE.ShaderMaterial({
      name: 'WaterCrownShader',
      uniforms: {
        uFoam: { value: colFoam },
        uTeal: { value: colTeal },
        uSky: { value: colSky },
        uBend: { value: 0.26 },
      },
      vertexShader: CROWN_VERTEX,
      fragmentShader: CROWN_FRAGMENT,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      side: THREE.FrontSide,
      blending: THREE.NormalBlending,
      toneMapped: true,
      fog: false,
    }),
  );
  const clumpMat = trackMat(
    new THREE.ShaderMaterial({
      name: 'WaterFoamClumpShader',
      uniforms: {
        uFoam: { value: colFoam },
        uTeal: { value: colTeal },
        uSky: { value: colSky },
        uBend: { value: 0.0 },
      },
      vertexShader: CROWN_VERTEX,
      fragmentShader: CROWN_FRAGMENT,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      side: THREE.FrontSide,
      blending: THREE.NormalBlending,
      toneMapped: true,
      fog: false,
    }),
  );

  // Bulbous teardrop water finger: root at y = 0, tip at y = 1, pivot at the root.
  const spikeGeo = trackGeo(makeCrownFingerGeometry());
  const crownAlphaAttr = new THREE.InstancedBufferAttribute(new Float32Array(CROWN_COUNT), 1);
  crownAlphaAttr.setUsage(THREE.DynamicDrawUsage);
  spikeGeo.setAttribute('aAlpha', crownAlphaAttr);

  const crownSpikes = new THREE.InstancedMesh(spikeGeo, crownMat, CROWN_COUNT);
  crownSpikes.name = 'water-crown-spikes';
  crownSpikes.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  crownSpikes.count = 0;
  crownSpikes.visible = false;
  crownSpikes.frustumCulled = false;
  crownSpikes.renderOrder = 7;
  group.add(crownSpikes);

  const clumpGeo = trackGeo(new THREE.IcosahedronGeometry(1, 0));
  const clumpAlphaAttr = new THREE.InstancedBufferAttribute(new Float32Array(CLUMP_COUNT), 1);
  clumpAlphaAttr.setUsage(THREE.DynamicDrawUsage);
  clumpGeo.setAttribute('aAlpha', clumpAlphaAttr);

  const foamClumps = new THREE.InstancedMesh(clumpGeo, clumpMat, CLUMP_COUNT);
  foamClumps.name = 'water-foam-clumps';
  foamClumps.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  foamClumps.count = 0;
  foamClumps.visible = false;
  foamClumps.frustumCulled = false;
  foamClumps.renderOrder = 7;
  group.add(foamClumps);

  /* ------------------------------------------------------------ foam ring -- */
  const foamRingGeo = trackGeo(new THREE.TorusGeometry(1, 0.16, 8, 64));
  foamRingGeo.rotateX(Math.PI / 2); // lie flat on XZ; local Y is now the tube height
  foamRingGeo.computeBoundingBox();
  foamRingGeo.computeBoundingSphere();
  const foamRingUniforms = {
    uTime: { value: 0 },
    uRingAlpha: { value: 0 },
    uFoam: { value: colFoam },
    uTeal: { value: colTeal },
    uSky: { value: colSky },
  };
  const foamRingMat = trackMat(
    new THREE.ShaderMaterial({
      name: 'WaterFoamRingShader',
      uniforms: foamRingUniforms,
      vertexShader: FOAM_RING_VERTEX,
      fragmentShader: FOAM_RING_FRAGMENT,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      side: THREE.DoubleSide,
      blending: THREE.NormalBlending,
      toneMapped: true,
      fog: false,
    }),
  );
  const foamRing = new THREE.Mesh(foamRingGeo, foamRingMat);
  foamRing.name = 'water-foam-ring';
  foamRing.renderOrder = 7;
  foamRing.frustumCulled = false;
  foamRing.matrixAutoUpdate = false;
  foamRing.visible = false;
  group.add(foamRing);

  /* ---------------------------------------------------------- crown sheet -- */
  const sheetGeo = trackGeo(makeCrownSheetGeometry());
  const sheetUniforms = {
    uTime: { value: 0 },
    uAge: { value: 0 },
    uAlpha: { value: 0 },
    uFoam: { value: colFoam },
    uTeal: { value: colTeal },
    uSky: { value: colSky },
  };
  const sheetMat = trackMat(
    new THREE.ShaderMaterial({
      name: 'WaterCrownSheetShader',
      uniforms: sheetUniforms,
      vertexShader: CROWN_SHEET_VERTEX,
      fragmentShader: CROWN_SHEET_FRAGMENT,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      side: THREE.DoubleSide,
      blending: THREE.NormalBlending,
      toneMapped: true,
      fog: false,
    }),
  );
  const crownSheet = new THREE.Mesh(sheetGeo, sheetMat);
  crownSheet.name = 'water-crown-sheet';
  crownSheet.renderOrder = 7;
  crownSheet.frustumCulled = false;
  crownSheet.matrixAutoUpdate = false;
  crownSheet.visible = false;
  group.add(crownSheet);

  /* ---------------------------------------------------------- ripple rings -- */
  const rippleGeo = trackGeo(new THREE.RingGeometry(0.9, 1.0, 72, 1));
  rippleGeo.rotateX(-Math.PI / 2);
  rippleGeo.computeBoundingBox();
  rippleGeo.computeBoundingSphere();
  const rippleAlphaAttr = new THREE.InstancedBufferAttribute(new Float32Array(RIPPLE_COUNT), 1);
  rippleAlphaAttr.setUsage(THREE.DynamicDrawUsage);
  const ripplePhaseAttr = new THREE.InstancedBufferAttribute(new Float32Array(RIPPLE_COUNT), 1);
  ripplePhaseAttr.setUsage(THREE.DynamicDrawUsage);
  rippleGeo.setAttribute('aAlpha', rippleAlphaAttr);
  rippleGeo.setAttribute('aPhase', ripplePhaseAttr);

  const rippleUniforms = { uTime: { value: 0 } };
  const rippleMat = trackMat(
    new THREE.ShaderMaterial({
      name: 'WaterRippleRingShader',
      uniforms: rippleUniforms,
      vertexShader: RIPPLE_VERTEX,
      fragmentShader: RIPPLE_FRAGMENT,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      toneMapped: true,
      fog: false,
    }),
  );

  const rippleRings = new THREE.InstancedMesh(rippleGeo, rippleMat, RIPPLE_COUNT);
  rippleRings.name = 'water-ripple-rings';
  rippleRings.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  rippleRings.count = 0;
  rippleRings.visible = false;
  rippleRings.frustumCulled = false;
  rippleRings.renderOrder = 6;
  group.add(rippleRings);

  /* --------------------------------------------------------------- bubbles -- */
  const trailRng = mulberry32(0x0b0bb1e5);
  const bubbleTrail: TrailBubbleParam[] = [];
  for (let i = 0; i < BUBBLE_TRAIL_COUNT; i++) {
    const theta = trailRng() * TAU;
    const rad = 0.016 + 0.048 * Math.pow(trailRng(), 0.85);
    bubbleTrail.push({
      cosT: Math.cos(theta),
      sinT: Math.sin(theta),
      x: Math.cos(theta) * rad,
      z: Math.sin(theta) * rad * 0.9,
      birth: 0.834 + 0.094 * Math.pow(trailRng(), 1.25),
      depth: 0.004 + 0.135 * Math.pow(trailRng(), 1.25),
      rise: 0.018 + 0.085 * trailRng(),
      out: 0.004 + 0.024 * trailRng(),
      wobAmp: 0.0022 + 0.0045 * trailRng(),
      wobFreq: 4.5 + 7.5 * trailRng(),
      phase: trailRng() * TAU,
      size: 0.0011 + 0.003 * Math.pow(trailRng(), 1.5),
      life: 0.042 + 0.038 * trailRng(),
    });
  }

  const cloudRng = mulberry32(0x0c10d5);
  const bubbleCloud: CloudBubbleParam[] = [];
  for (let i = 0; i < BUBBLE_CLOUD_COUNT; i++) {
    const theta = cloudRng() * TAU;
    const rad = 0.02 + 0.062 * Math.pow(cloudRng(), 0.9);
    bubbleCloud.push({
      cosT: Math.cos(theta),
      sinT: Math.sin(theta),
      x: Math.cos(theta) * rad,
      yOff: (cloudRng() * 2 - 1) * 0.085,
      z: Math.sin(theta) * rad * 0.9,
      birth: 0.838 + 0.052 * Math.pow(cloudRng(), 1.15),
      out: 0.05 + 0.22 * cloudRng(),
      rise: 0.02 + 0.08 * cloudRng(),
      wobAmp: 0.0025 + 0.005 * cloudRng(),
      wobFreq: 5.0 + 8.0 * cloudRng(),
      phase: cloudRng() * TAU,
      size: 0.0012 + 0.0028 * Math.pow(cloudRng(), 1.5),
      life: 0.024 + 0.034 * cloudRng(),
    });
  }

  const bubbleGeo = trackGeo(new THREE.SphereGeometry(1, 8, 6));
  const bubbleAlphaAttr = new THREE.InstancedBufferAttribute(new Float32Array(BUBBLE_COUNT), 1);
  bubbleAlphaAttr.setUsage(THREE.DynamicDrawUsage);
  bubbleGeo.setAttribute('aAlpha', bubbleAlphaAttr);

  const bubbleMat = trackMat(
    new THREE.ShaderMaterial({
      name: 'WaterBubbleShader',
      uniforms: {
        uFoam: { value: colFoam },
        uFoam2: { value: colFoam2 },
        uTeal: { value: colTeal },
        uDeep: { value: colDeep },
        uSky: { value: colSky },
      },
      vertexShader: INSTANCED_WORLD_VERTEX,
      fragmentShader: BUBBLE_FRAGMENT,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      side: THREE.FrontSide,
      blending: THREE.NormalBlending,
      toneMapped: true,
      fog: false,
    }),
  );

  const bubbles = new THREE.InstancedMesh(bubbleGeo, bubbleMat, BUBBLE_COUNT);
  bubbles.name = 'water-bubbles';
  bubbles.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  bubbles.count = 0;
  bubbles.visible = false;
  bubbles.frustumCulled = false;
  bubbles.renderOrder = 9;
  group.add(bubbles);

  /* ----------------------------------------------------------- particulates -- */
  const partRng = mulberry32(0x0b1a0c7a);
  const partPos = new Float32Array(PARTICULATE_COUNT * 3);
  const partSeed = new Float32Array(PARTICULATE_COUNT * 4);
  for (let i = 0; i < PARTICULATE_COUNT; i++) {
    // Two concentric populations: a dense near-watch cloud and a wider drifting field.
    const near = partRng() < 0.62;
    const theta = partRng() * TAU;
    const rad = near ? 0.08 + 0.28 * Math.pow(partRng(), 0.8) : 0.3 + 0.52 * Math.pow(partRng(), 0.75);
    const y = near ? -0.02 - 0.32 * Math.pow(partRng(), 0.85) : -0.04 - 0.58 * Math.pow(partRng(), 0.9);
    partPos[i * 3] = Math.cos(theta) * rad;
    partPos[i * 3 + 1] = y;
    partPos[i * 3 + 2] = Math.sin(theta) * rad * 0.85;
    partSeed[i * 4] = partRng();
    partSeed[i * 4 + 1] = partRng();
    partSeed[i * 4 + 2] = partRng();
    partSeed[i * 4 + 3] = partRng();
  }
  const partGeo = trackGeo(new THREE.BufferGeometry());
  partGeo.setAttribute('position', new THREE.BufferAttribute(partPos, 3));
  partGeo.setAttribute('aSeed', new THREE.BufferAttribute(partSeed, 4));
  partGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, -0.34, 0), 1.4);

  const partUniforms = {
    uTime: { value: 0 },
    uPxScale: { value: 900 },
    uDpr: { value: 1 },
    uParticulates: { value: 0 },
  };
  const partMat = trackMat(
    new THREE.ShaderMaterial({
      name: 'WaterParticulateShader',
      uniforms: partUniforms,
      vertexShader: PARTICULATE_VERTEX,
      fragmentShader: PARTICULATE_FRAGMENT,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      toneMapped: true,
      fog: false,
    }),
  );

  const particulates = new THREE.Points(partGeo, partMat);
  particulates.name = 'water-particulates';
  particulates.frustumCulled = false;
  particulates.renderOrder = 9;
  particulates.visible = false;
  group.add(particulates);

  // Pixel-density for the point sprites; window may be undefined in a worker/SSR.
  const readDpr = (): number => {
    if (typeof window !== 'undefined' && typeof window.devicePixelRatio === 'number' && window.devicePixelRatio > 0) {
      return Math.min(window.devicePixelRatio, 2);
    }
    return 1;
  };
  partUniforms.uDpr.value = readDpr();

  /* -------------------------------------------------------------- scratch -- */
  const _pos = new THREE.Vector3();
  const _scale = new THREE.Vector3();
  const _vel = new THREE.Vector3();
  const _axis = new THREE.Vector3();
  const _up = new THREE.Vector3(0, 1, 0);
  const _quat = new THREE.Quaternion();
  const _quatId = new THREE.Quaternion();
  const _mat = new THREE.Matrix4();

  const dropAlphaArr = dropAlphaAttr.array as Float32Array;
  const crownAlphaArr = crownAlphaAttr.array as Float32Array;
  const clumpAlphaArr = clumpAlphaAttr.array as Float32Array;
  const rippleAlphaArr = rippleAlphaAttr.array as Float32Array;
  const ripplePhaseArr = ripplePhaseAttr.array as Float32Array;
  const bubbleAlphaArr = bubbleAlphaAttr.array as Float32Array;

  /* ------------------------------------------------- triangle estimate ---- */
  const triOf = (g: THREE.BufferGeometry): number =>
    (g.index ? g.index.count : g.attributes.position.count) / 3;
  const triangleEstimate = Math.round(
    triOf(surfaceGeo) +
      triOf(dropGeo) * DROP_COUNT +
      triOf(spikeGeo) * CROWN_COUNT +
      triOf(clumpGeo) * CLUMP_COUNT +
      triOf(sheetGeo) +
      triOf(foamRingGeo) +
      triOf(rippleGeo) * RIPPLE_COUNT +
      triOf(bubbleGeo) * BUBBLE_COUNT,
  );

  let disposed = false;

  /* --------------------------------------------------------------- update -- */
  function update(p: number, time: number, opts: WaterFxUpdate): void {
    if (disposed) return;

    const pp = clamp01(finite(p, 0));
    const rawTime = finite(time, 0);
    // Reduced motion: hold ambient waves / plankton / wobble at a composed phase.
    // Progress-driven splash, rings and ripple propagation still follow p.
    const tw = reduced ? 13.7 : rawTime % 7200;

    if (pp < FX_START) {
      group.visible = false;
      surface.visible = false;
      droplets.visible = false;
      crownSpikes.visible = false;
      foamClumps.visible = false;
      crownSheet.visible = false;
      foamRing.visible = false;
      rippleRings.visible = false;
      bubbles.visible = false;
      particulates.visible = false;
      return;
    }
    group.visible = true;

    const cameraY = finite(opts.cameraY, 0.05);
    const watchY = finite(opts.watchCenterY, 0);
    const surfaceVisible = opts.surfaceVisible === true;
    const underwater = opts.underwater === true;
    const eyeUnder = underwater || cameraY < 0.002;
    const boost = clamp(finite(opts.splashBoost ?? 0, 0), 0, 2);

    // ---- shared progress envelopes (all pure functions of p) ----
    const splashAge = clamp(pp - IMPACT_T0, 0, 0.3); // p-based age of the impact
    const impactRise = smoothstep(0.8145, 0.829, pp);
    const impactDecay = 1 - 0.87 * smoothstep(0.858, 0.955, pp);
    const impact = Math.min(1.8, impactRise * impactDecay * (1 + 0.35 * boost));

    // ---- surface uniforms ----
    const su = surfaceUniforms;
    su.uTime.value = tw;
    su.uProgress.value = pp;
    su.uUnderwater.value = underwater ? 1 : 0;
    su.uSurfaceOpacity.value = surfaceVisible ? 1 : 0;
    su.uImpact.value = impact;
    su.uSplashAge.value = splashAge;
    su.uSplashBoost.value = boost;
    su.uEye.value.set(0, cameraY, 0.55);
    surface.visible = surfaceVisible;

    // ---- splash clock ----
    const sT = pp > IMPACT_T0 ? (pp - IMPACT_T0) * SPLASH_TIME_SCALE : 0;
    const splashGate = smoothstep(0.813, 0.817, pp) * (1 - smoothstep(0.895, SPLASH_END, pp));
    const splashActive = splashGate > 0.001 && sT > 0 && pp < SPLASH_END;
    const speedK = 1 + 0.28 * boost;
    const sizeK = 1 + 0.14 * boost;

    // ---- droplets ----
    let dCount = 0;
    if (splashActive) {
      for (let i = 0; i < drops.length; i++) {
        const d = drops[i];
        const age = sT - d.birth;
        if (age <= 0) continue;
        const y = 0.004 + d.vy * speedK * age - 0.5 * GRAVITY_DROP * age * age;
        if (y <= 0.0006) continue;
        const grow = smoothstep(0, 0.022, age);
        const ground = smoothstep(0, 0.026, y);
        const alpha = splashGate * grow * ground * 0.84;
        if (alpha <= 0.004) continue;

        const rad = d.r0 + d.vr * speedK * age + 0.01 * Math.sin(age * 7 + d.phase) * age;
        const size = d.size * sizeK * (0.55 + 0.45 * grow) * (0.7 + 0.3 * ground);
        const vyNow = d.vy * speedK - GRAVITY_DROP * age;

        _vel.set(d.cosT * d.vr * speedK, vyNow, d.sinT * d.vr * speedK);
        if (_vel.lengthSq() < 1e-8) _vel.copy(_up);
        _vel.normalize();
        _quat.setFromUnitVectors(_up, _vel);
        _pos.set(d.cosT * rad, y, d.sinT * rad);
        _scale.set(size, size * d.stretch, size);
        _mat.compose(_pos, _quat, _scale);
        droplets.setMatrixAt(dCount, _mat);
        dropAlphaArr[dCount] = alpha;
        dCount++;
      }
    }
    droplets.count = dCount;
    droplets.visible = dCount > 0;
    if (dCount > 0) {
      droplets.instanceMatrix.needsUpdate = true;
      dropAlphaAttr.needsUpdate = true;
    }

    // ---- crown spikes + foam clumps ----
    let cCount = 0;
    let kCount = 0;
    if (splashActive) {
      for (let i = 0; i < crowns.length; i++) {
        const c = crowns[i];
        const age = sT - c.birth;
        if (age <= 0 || age >= c.life) continue;
        const y = 0.003 + c.vy * speedK * age - 0.5 * GRAVITY_CROWN * age * age;
        if (y <= 0.001) continue;
        const n = age / c.life;
        const grow = 0.55 + 0.45 * Math.sin(Math.min(age / 0.055, 1) * Math.PI * 0.5);
        const alpha = splashGate * smoothstep(0, 0.026, age) * (1 - smoothstep(0.38, 1.0, n)) * 0.46;
        if (alpha <= 0.004) continue;

        const rad = c.r0 + c.vr * speedK * age;
        const vyNow = c.vy * speedK - GRAVITY_CROWN * age;
        _vel.set(c.cosT * (0.16 + c.vr * speedK * 0.6), vyNow + 0.28, c.sinT * (0.16 + c.vr * speedK * 0.6)).normalize();
        _quat.setFromUnitVectors(_up, _vel);
        _pos.set(c.cosT * rad, y, c.sinT * rad);
        const h = c.height * (1 + 0.3 * boost) * grow * (1 - 0.72 * n) * 0.56;
        const rr = c.radius * (1 + 0.12 * boost) * (0.65 + 0.35 * grow) * (1 - 0.42 * n) * 0.72;
        _scale.set(rr, h, rr);
        _mat.compose(_pos, _quat, _scale);
        crownSpikes.setMatrixAt(cCount, _mat);
        crownAlphaArr[cCount] = alpha;
        cCount++;
      }

      for (let i = 0; i < clumps.length; i++) {
        const c = clumps[i];
        const age = sT - c.birth;
        if (age <= 0 || age >= c.life) continue;
        const y = 0.004 + c.vy * age - 0.5 * GRAVITY_CLUMP * age * age;
        if (y <= 0.001) continue;
        const n = age / c.life;
        const alpha = splashGate * smoothstep(0, 0.02, age) * (1 - smoothstep(0.45, 1.0, n)) * 0.54;
        if (alpha <= 0.004) continue;
        const rad = c.r0 + c.vr * speedK * age;
        _axis.set(c.axisX, c.axisY, c.axisZ);
        if (_axis.lengthSq() < 1e-6) _axis.set(0, 1, 0);
        _axis.normalize();
        _quat.setFromAxisAngle(_axis, c.phase + age * c.spin);
        _pos.set(c.cosT * rad, y, c.sinT * rad);
        const s = c.size * (1 + 0.15 * boost) * (0.55 + 0.55 * Math.sin(Math.min(age / 0.05, 1) * Math.PI * 0.5)) * (1 - 0.65 * n) * 0.84;
        _scale.set(s, s * 0.9, s);
        _mat.compose(_pos, _quat, _scale);
        foamClumps.setMatrixAt(kCount, _mat);
        clumpAlphaArr[kCount] = alpha;
        kCount++;
      }
    }
    crownSpikes.count = cCount;
    crownSpikes.visible = cCount > 0;
    if (cCount > 0) {
      crownSpikes.instanceMatrix.needsUpdate = true;
      crownAlphaAttr.needsUpdate = true;
    }
    foamClumps.count = kCount;
    foamClumps.visible = kCount > 0;
    if (kCount > 0) {
      foamClumps.instanceMatrix.needsUpdate = true;
      clumpAlphaAttr.needsUpdate = true;
    }

    // ---- torn crown water sheet (rises fast, collapses, alpha-fades) ----
    const sa = clamp((pp - 0.8215) / 0.064, 0, 1);
    const saProfile = Math.sin(Math.pow(clamp(sa, 0, 1), 0.72) * Math.PI);
    const saAlpha = smoothstep(0, 0.14, sa) * (1 - smoothstep(0.5, 1.0, sa)) * 0.5 * (1 + 0.2 * Math.min(boost, 1.5));
    if (sa > 0 && sa < 1 && saAlpha > 0.004) {
      const R = (0.032 + 0.082 * Math.pow(sa, 0.6)) * (1 + 0.1 * boost);
      const H = (0.018 + 0.056 * Math.max(0, saProfile)) * (1 + 0.22 * boost);
      _pos.set(0, 0.002, 0);
      _scale.set(R, H, R);
      _mat.compose(_pos, _quatId, _scale);
      crownSheet.matrix.copy(_mat);
      crownSheet.matrixWorldNeedsUpdate = true;
      sheetUniforms.uTime.value = tw;
      sheetUniforms.uAge.value = sa;
      sheetUniforms.uAlpha.value = saAlpha;
      crownSheet.visible = true;
    } else {
      crownSheet.visible = false;
      sheetUniforms.uAlpha.value = 0;
    }
    crownSheet.renderOrder = eyeUnder ? 4 : 7;

    // ---- expanding foam ring on the surface ----
    const fa = clamp((pp - 0.818) / 0.078, 0, 1);
    const faAlpha = smoothstep(0, 0.14, fa) * (1 - smoothstep(0.46, 1.0, fa));
    if (pp > 0.818 && pp < 0.896 && faAlpha > 0.004) {
      const R = (0.034 + 0.13 * (1 - Math.pow(1 - fa, 2.2))) * (1 + 0.12 * boost);
      _pos.set(0, 0.003 + 0.012 * Math.sin(fa * Math.PI), 0);
      // Torus radius is 1 and tube radius 0.16 in local units, so Y must also be
      // scaled by R (otherwise the tube stretches into a barrel).
      _scale.set(R, R * (0.58 + 0.26 * (1 - fa)), R);
      _mat.compose(_pos, _quatId, _scale);
      foamRing.matrix.copy(_mat);
      foamRing.matrixWorldNeedsUpdate = true;
      foamRingUniforms.uRingAlpha.value = faAlpha * 0.62;
      foamRingUniforms.uTime.value = tw;
      foamRing.visible = true;
    } else {
      foamRing.visible = false;
      foamRingUniforms.uRingAlpha.value = 0;
    }

    // ---- additive ripple crest rings ----
    let rCount = 0;
    if (pp > 0.8135 && pp < 0.96 && surfaceVisible) {
      const ringMax = (0.68 + 0.16 * Math.min(boost, 2)) * (eyeUnder ? 0.42 : 1.0);
      for (let j = 0; j < RIPPLES.length; j++) {
        const rp = RIPPLES[j];
        const age = splashAge - rp.delay;
        if (age <= 0) continue;
        const fadeIn = smoothstep(0, 0.007, age);
        const fadeOut = 1 - smoothstep(0.06, 0.115 + 0.004 * j, age);
        const a = fadeIn * fadeOut * rp.strength * ringMax;
        const radius = rp.base + rp.speed * age * (1 + 0.1 * boost);
        if (a <= 0.003 || radius > 2.2) continue;
        _pos.set(0, 0.0015 + j * 0.00025, 0);
        _scale.set(radius, 1, radius);
        _mat.compose(_pos, _quatId, _scale);
        rippleRings.setMatrixAt(rCount, _mat);
        rippleAlphaArr[rCount] = a;
        ripplePhaseArr[rCount] = rp.phase;
        rCount++;
      }
    }
    rippleRings.count = rCount;
    rippleRings.visible = rCount > 0;
    if (rCount > 0) {
      rippleRings.instanceMatrix.needsUpdate = true;
      rippleAlphaAttr.needsUpdate = true;
      ripplePhaseAttr.needsUpdate = true;
      rippleUniforms.uTime.value = tw;
    }

    // ---- bubbles: trail below the watch + transient cloud around it ----
    let bCount = 0;
    if (pp > 0.832 && pp < 0.98) {
      const trailGate = 1 - smoothstep(0.922, 0.978, pp);
      const cloudGate = smoothstep(0.838, 0.846, pp) * (1 - smoothstep(0.892, 0.926, pp));
      const s2m = SPLASH_TIME_SCALE;

      if (trailGate > 0.002) {
        for (let i = 0; i < bubbleTrail.length; i++) {
          const b = bubbleTrail[i];
          const ageP = pp - b.birth;
          if (ageP <= 0 || ageP >= b.life) continue;
          const n = ageP / b.life;
          const alpha = trailGate * smoothstep(0, 0.011, ageP) * (1 - smoothstep(0.55, 1.0, n)) * 0.95;
          if (alpha <= 0.004) continue;
          const ageSec = ageP * s2m;
          const wob = Math.sin(tw * b.wobFreq + b.phase);
          const wob2 = Math.cos(tw * b.wobFreq * 0.83 + b.phase * 1.3);
          const wx = b.x + b.cosT * b.out * ageSec + b.wobAmp * wob;
          const wz = b.z + b.sinT * b.out * ageSec + b.wobAmp * wob2;
          let wy = watchY - b.depth + b.rise * ageSec + b.wobAmp * 0.5 * wob2;
          if (wy > -0.007) wy = -0.007;
          const s = b.size * (0.72 + 0.28 * Math.sin(Math.min(1, n * 3.0) * Math.PI * 0.5));
          _pos.set(wx, wy, wz);
          _scale.set(s, s * (1.06 - 0.18 * wob), s);
          _mat.compose(_pos, _quatId, _scale);
          bubbles.setMatrixAt(bCount, _mat);
          bubbleAlphaArr[bCount] = alpha;
          bCount++;
        }
      }

      if (cloudGate > 0.002) {
        for (let i = 0; i < bubbleCloud.length; i++) {
          const b = bubbleCloud[i];
          const ageP = pp - b.birth;
          if (ageP <= 0 || ageP >= b.life) continue;
          const n = ageP / b.life;
          const alpha = cloudGate * smoothstep(0, 0.006, ageP) * (1 - smoothstep(0.5, 1.0, n)) * 0.92;
          if (alpha <= 0.004) continue;
          const ageSec = ageP * s2m;
          const wob = Math.sin(tw * b.wobFreq + b.phase);
          const wob2 = Math.cos(tw * b.wobFreq * 0.77 + b.phase * 1.4);
          const wx = b.x + b.cosT * b.out * ageSec + b.wobAmp * wob;
          const wz = b.z + b.sinT * b.out * ageSec + b.wobAmp * wob2;
          let wy = watchY + b.yOff + b.rise * ageSec + b.wobAmp * wob;
          if (wy > -0.007) wy = -0.007;
          const s = b.size * (0.7 + 0.3 * Math.sin(Math.min(1, n * 3.0) * Math.PI * 0.5));
          _pos.set(wx, wy, wz);
          _scale.set(s, s * (1.05 + 0.1 * wob2), s);
          _mat.compose(_pos, _quatId, _scale);
          bubbles.setMatrixAt(bCount, _mat);
          bubbleAlphaArr[bCount] = alpha;
          bCount++;
        }
      }
    }
    bubbles.count = bCount;
    bubbles.visible = bCount > 0;
    if (bCount > 0) {
      bubbles.instanceMatrix.needsUpdate = true;
      bubbleAlphaAttr.needsUpdate = true;
    }
    // Above water, bubbles sit behind the surface sheet (drawn before it so the
    // 0.92 surface alpha tints them); once the eye is under water they float in
    // front of the ceiling and must draw after it.
    bubbles.renderOrder = eyeUnder ? 9 : 4;

    // ---- plankton / particulates (underwater only, gentle finale fade) ----
    const pGate = smoothstep(0.86, 0.885, pp);
    const pFinale = 1 - 0.94 * smoothstep(0.915, 0.978, pp);
    const partAlpha = pGate * pFinale * (underwater || eyeUnder ? 1 : 0.35) * 0.82;
    partUniforms.uTime.value = tw;
    partUniforms.uParticulates.value = partAlpha;
    partUniforms.uPxScale.value = 900;
    particulates.visible = pp >= 0.86 && partAlpha > 0.003;
    particulates.renderOrder = 9;
  }

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    for (const d of disposables) {
      try {
        d.dispose();
      } catch {
        /* ignore double-dispose */
      }
    }
    disposedGeoSet.clear();
    geometries.length = 0;
    materials.length = 0;
    disposables.length = 0;
    if (group.parent) group.parent.remove(group);
    group.clear();
  }

  // (helper set kept tiny; avoids re-disposing shared materials via double tracking)
  const disposedGeoSet = new Set<unknown>();

  return {
    group,
    surface,
    update,
    dispose,
    triangleEstimate,
  };
}
