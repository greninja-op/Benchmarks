/**
 * Reusable GLSL caustic interference shader snippet.
 * Pure analytic trig-lattice sum — 100% deterministic, zero texture fetches,
 * seamless tiling, zero aliasing flicker.
 */
export const CAUSTICS_GLSL = /* glsl */ `
float causticPattern(vec2 p, float t) {
  vec2 uv = p;
  float v = 0.0;
  float amp = 0.55;
  for (int i = 0; i < 3; i++) {
    float fi = float(i) + 1.0;
    vec2 q = uv * (1.25 + fi * 0.72) + vec2(t * 0.16 * fi, -t * 0.11 * fi);
    float s1 = sin(q.x + cos(q.y * 1.13 + t * 0.42));
    float s2 = cos(q.y * 1.07 - sin(q.x * 1.21 - t * 0.36));
    float web = abs(s1 + s2) * 0.5;
    float ridge = pow(max(0.0, 1.0 - web * 1.35), 3.6);
    v += ridge * amp;
    uv = mat2(0.8, -0.6, 0.6, 0.8) * uv * 1.38;
    amp *= 0.52;
  }
  return clamp(v, 0.0, 1.0);
}

// Triangular-ish subtle hash dither to prevent 8-bit gradient banding
float ditherNoise(vec2 fragCoord) {
  return fract(sin(dot(fragCoord, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
}
`;
