import {
  AdditiveBlending,
  BackSide,
  Color,
  DoubleSide,
  NormalBlending,
  ShaderMaterial,
  Texture,
  Vector2,
  Vector3,
} from "three";
import type { IUniform } from "three";
import { CAUSTIC_GLSL } from "../../shaderUniforms";

/**
 * All GLSL and materials for the water system.
 *
 * Design notes
 * ------------
 *  - The surface is a custom two-sided shader rather than MeshPhysicalMaterial
 *    with `transmission`: real transmission costs an extra full-scene render
 *    pass every frame and cannot shade the underside (seen from the underwater
 *    phases) completely differently. The custom shader gives Fresnel reflection,
 *    a sky reflection built from the same environment colours as the Backdrop,
 *    a bright broken Snell-window underside with caustic shimmer, and the
 *    expanding ripple rings in a single draw call with no offscreen passes.
 *  - Colours are authored in linear space (three ColorManagement converts the
 *    hex values). Because the app renders directly to the canvas in the `safe`
 *    preset but through an EffectComposer in the other presets, the fragment
 *    shaders optionally include three's tone-mapping + output-colour-space
 *    chunks so the water is graded identically to the watch in every pipeline.
 *  - Every animated value is a uniform pushed from JS per frame. Nothing is
 *    integrated over time, so reverse scrolling and random seeking are exact.
 */

export interface WaterMaterial<T> {
  material: ShaderMaterial;
  uniforms: T;
}

const asUniforms = (uniforms: object): Record<string, IUniform> => uniforms as unknown as Record<string, IUniform>;

/**
 * `graded` must be true when the renderer draws this material straight to the
 * canvas (the `safe` preset, no EffectComposer): then the shader itself has to
 * tone-map and encode to the output colour space, exactly like three's built-in
 * materials. With the composer the render target is linear and OutputPass does
 * the grading.
 *
 * The two chunks are statements, so they are injected at the end of `main()`
 * (just before the final closing brace) — appending them after the shader
 * source would not compile.
 */
const gradedSource = (source: string, graded: boolean): string => {
  if (!graded) return source;
  const insertion = /* glsl */ `
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  `;
  const closing = source.lastIndexOf("}");
  if (closing < 0) return source;
  return `${source.slice(0, closing)}${insertion}${source.slice(closing)}`;
};

/* ------------------------------------------------------------------------- */
/* Shared surface textures                                                    */
/* ------------------------------------------------------------------------- */

export interface WaterSurfaceTextures {
  normalA: Texture;
  normalB: Texture;
  foam: Texture;
}

/* ------------------------------------------------------------------------- */
/* Main water surface                                                         */
/* ------------------------------------------------------------------------- */

export interface SurfaceUniforms {
  uTime: { value: number };
  uEntry: { value: Vector2 };
  uOpacity: { value: number };
  uSwell: { value: number };
  uImpact: { value: number };
  uContact: { value: number };
  uFoamAmt: { value: number };
  uRingR: { value: Vector3 };
  uRingH: { value: Vector3 };
  uRingA: { value: Vector3 };
  uNormalA: { value: Texture };
  uNormalB: { value: Texture };
  uFoam: { value: Texture };
  uDeepColor: { value: Color };
  uShallowColor: { value: Color };
  uSkyTop: { value: Color };
  uSkyBottom: { value: Color };
  uSkyGlow: { value: Color };
  uHorizonColor: { value: Color };
  uUnderLight: { value: Color };
  uFogColor: { value: Color };
  uSunDir: { value: Vector3 };
  uFogDensity: { value: number };
  uCaustic: { value: number };
  uUnderwater: { value: number };
  uRimStart: { value: number };
  uRimEnd: { value: number };
  uWatchAbove: { value: number };
  uImmerse: { value: number };
}

const SURFACE_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform vec2 uEntry;
  uniform float uSwell;
  uniform float uImpact;
  uniform vec3 uRingR;
  uniform vec3 uRingH;

  varying vec3 vWorld;
  varying vec2 vGrad;
  varying float vEntryDist;

  void addSwell(vec2 q, vec2 dir, float freq, float amp, float speed, inout float h, inout vec2 g) {
    float ph = dot(q, dir) * freq + uTime * speed;
    h += sin(ph) * amp;
    g += cos(ph) * amp * freq * dir;
  }

  void addRing(float r, float radius, float height, float width, vec2 radial, inout float h, inout vec2 g) {
    float d = r - radius;
    float e = exp(-d * d / (width * width));
    h += sin(d * 46.0) * height * e;
    g += radial * (cos(d * 46.0) * 46.0 * height * e);
  }

  void main() {
    vec2 q = position.xz;
    vec2 rel = q - uEntry;
    float r = length(rel);
    vec2 radial = r > 1e-5 ? rel / r : vec2(0.0);

    float h = 0.0;
    vec2 g = vec2(0.0);

    // long, calm swell: the surface is never a dead mirror, but it never chops
    addSwell(q, vec2(0.94, 0.34), 2.1, 0.0022 * uSwell, 0.32, h, g);
    addSwell(q, vec2(-0.38, 0.93), 3.7, 0.0016 * uSwell, 0.51, h, g);
    addSwell(q, vec2(0.62, -0.78), 6.9, 0.0010 * uSwell, 0.78, h, g);
    addSwell(q, vec2(-0.82, -0.57), 11.7, 0.0006 * uSwell, 1.12, h, g);

    // impact cavity with a raised rim (shallow: a dark hole would hurt legibility)
    float crater = exp(-r * r / 0.00055) * uImpact;
    h -= crater * 0.012;
    float rim = exp(-pow((r - 0.040) / 0.020, 2.0)) * uImpact;
    h += rim * 0.005;

    // three deterministic expanding ripple rings
    addRing(r, uRingR.x, uRingH.x, 0.016, radial, h, g);
    addRing(r, uRingR.y, uRingH.y, 0.013, radial, h, g);
    addRing(r, uRingR.z, uRingH.z, 0.011, radial, h, g);

    vec3 p = vec3(q.x, h, q.y);
    vec4 wp = modelMatrix * vec4(p, 1.0);

    vWorld = wp.xyz;
    vGrad = g;
    vEntryDist = r;

    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SURFACE_FRAGMENT = /* glsl */ `
  uniform sampler2D uNormalA;
  uniform sampler2D uNormalB;
  uniform sampler2D uFoam;
  uniform float uTime;
  uniform float uOpacity;
  uniform float uImpact;
  uniform float uContact;
  uniform float uFoamAmt;
  uniform float uCaustic;
  uniform float uUnderwater;
  uniform float uFogDensity;
  uniform float uRimStart;
  uniform float uRimEnd;
  uniform vec2 uEntry;
  uniform vec3 uRingR;
  uniform vec3 uRingH;
  uniform vec3 uRingA;
  uniform vec3 uDeepColor;
  uniform vec3 uShallowColor;
  uniform vec3 uSkyTop;
  uniform vec3 uSkyBottom;
  uniform vec3 uSkyGlow;
  uniform vec3 uHorizonColor;
  uniform vec3 uUnderLight;
  uniform vec3 uFogColor;
  uniform vec3 uSunDir;
  uniform float uWatchAbove;
  uniform float uImmerse;

  varying vec3 vWorld;
  varying vec2 vGrad;
  varying float vEntryDist;

  ${CAUSTIC_GLSL}

  void main() {
    vec3 wp = vWorld;
    vec2 rel = wp.xz - uEntry;
    float r = length(rel);
    float rw = length(wp.xz);
    vec2 radial = r > 1e-5 ? rel / r : vec2(0.0);

    // --- capillary detail: two scrolling copies of the procedural normal map
    // plus a fine third layer close to the camera. Slopes are deliberately
    // gentle (a few degrees) so the surface glitters instead of looking foamy.
    float nearDetail = 1.0 - smoothstep(2.5, 7.5, rw);
    vec2 uvA = wp.xz * 0.65 + vec2(uTime * 0.0075, uTime * 0.0055);
    vec2 uvB = wp.xz * 1.75 - vec2(uTime * 0.0130, -uTime * 0.0095);
    vec2 uvC = wp.xz * 4.20 - vec2(uTime * 0.0240, uTime * 0.0190);
    vec2 nA = texture2D(uNormalA, uvA).rg * 2.0 - 1.0;
    vec2 nB = texture2D(uNormalB, uvB).rg * 2.0 - 1.0;
    vec2 nC = texture2D(uNormalB, uvC).rg * 2.0 - 1.0;

    vec2 grad = vGrad;
    grad += nA * 0.085;
    grad += nB * 0.060 * nearDetail;
    grad += nC * 0.045 * (1.0 - smoothstep(0.6, 2.6, rw));
    // anisotropic wind streaks: stretched along the view (depth) direction, the
    // dominant grazing-angle cue that keeps the surface from reading as a sheet
    vec2 uvD = vec2(wp.x * 2.30 - uTime * 0.010, wp.z * 0.55 + uTime * 0.006);
    vec2 nD = texture2D(uNormalB, uvD).rg * 2.0 - 1.0;
    grad += vec2(nD.x * 0.045, nD.y * 0.150) * (1.0 - smoothstep(5.0, 12.0, rw));

    // --- expanding ripple rings: sharp crest slopes on top of the vertex pass
    float ringFade = 1.0 - smoothstep(0.24, 0.50, r);
    float d0 = r - uRingR.x;
    float d1 = r - uRingR.y;
    float d2 = r - uRingR.z;
    grad += radial * (cos(d0 * 46.0) * 46.0 * uRingH.x * exp(-d0 * d0 / 0.00013) * uRingA.x * ringFade * 0.55);
    grad += radial * (cos(d1 * 46.0) * 46.0 * uRingH.y * exp(-d1 * d1 / 0.00013) * uRingA.y * ringFade * 0.55);
    grad += radial * (cos(d2 * 46.0) * 46.0 * uRingH.z * exp(-d2 * d2 / 0.00013) * uRingA.z * ringFade * 0.55);

    vec3 N = normalize(vec3(-grad.x, 1.0, -grad.y));
    vec3 V = normalize(cameraPosition - wp);
    float cosI = clamp(dot(N, V), 0.001, 1.0);
    float camSide = smoothstep(-0.012, 0.012, cameraPosition.y);

    // ---- seen from the air: deep water body with a bright sky reflection
    vec3 R = reflect(-V, N);
    float ry = clamp(R.y, -1.0, 1.0);
    vec3 sky = mix(uSkyBottom, uSkyTop, smoothstep(-0.06, 0.55, ry));
    // horizon glitter band: the strongest "this is water" cue from a low camera
    sky += uSkyGlow * (0.10 * exp(-abs(ry - 0.005) * 16.0));
    sky = mix(sky, uShallowColor, 0.42) * 0.72;
    float fres = 0.02 + 0.20 * pow(1.0 - cosI, 5.0);
    vec3 body = mix(uDeepColor, uShallowColor, clamp(cosI * 1.30 + 0.10, 0.0, 1.0));
    body *= 1.0 - 0.20 * smoothstep(0.5, 3.5, rw) * smoothstep(0.1, 0.5, 1.0 - cosI);
    float bokeh = submarinerCaustic(wp.xz * 4.0 + vec2(uTime * 0.022, uTime * 0.016), uTime);
    body += vec3(0.10, 0.22, 0.26) * bokeh * uCaustic * 0.55;
    vec3 topCol = mix(body, sky * 0.94, fres);

    // sun glitter: a tight + a broad specular lobe
    vec3 Hv = normalize(V + uSunDir);
    float nh = max(dot(N, Hv), 0.0);
    topCol += uSkyGlow * (pow(nh, 220.0) * 1.35 + pow(nh, 40.0) * 0.05);
    // a second, lower light direction produces the elongated grazing glints
    vec3 Hl = normalize(V + vec3(0.55, 0.22, 0.80));
    float nl = max(dot(N, Hl), 0.0);
    topCol += uSkyGlow * (pow(nl, 90.0) * 0.16 + pow(nl, 26.0) * 0.03);

    // ripple crests catch a little extra light
    float crest =
      exp(-d0 * d0 / 0.00009) * uRingA.x +
      exp(-d1 * d1 / 0.00009) * uRingA.y +
      exp(-d2 * d2 / 0.00009) * uRingA.z;
    topCol += vec3(0.50, 0.72, 0.84) * crest * ringFade * 0.22;

    // soft occlusion under the dry watch: the scene has no shadow map, and this
    // gentle darkening on the water directly beneath the product is what sells
    // the air gap during the pre-dive hold
    float underneath = exp(-r * r / 0.0032) * uWatchAbove;
    topCol *= 1.0 - 0.50 * underneath;

    // bright waterline meniscus where the watch cuts the surface
    float waterline = exp(-pow((r - 0.027) / 0.010, 2.0)) * uContact;
    topCol += vec3(0.52, 0.75, 0.90) * waterline * 0.15;

    // torn, foam-lit crater rim while the body passes through
    float rimGlow = exp(-pow((r - 0.042) / 0.022, 2.0)) * uImpact;
    topCol += vec3(0.44, 0.64, 0.78) * rimGlow * 0.20;

    // foam surge around the entry while the watch crosses
    if (uFoamAmt > 0.002) {
      float lace = texture2D(uFoam, wp.xz * 7.0 + vec2(uTime * 0.030, -uTime * 0.022)).r;
      float band = exp(-pow((r - 0.045) / 0.050, 2.0)) * uFoamAmt;
      topCol += vec3(0.65, 0.82, 0.90) * band * (0.06 + 0.22 * lace);
    }

    float alphaTop = mix(0.40, 0.965, smoothstep(0.012, 0.16, r));
    // while the watch is crossing, the water in front of the submerged body is
    // broken and lets it read through. The window has to grow with immersion:
    // from a camera almost at water level the surface between lens and watch is
    // ~0.25 m from the entry, well outside the initial splash radius.
    float brokenRadius = mix(0.18, 0.36, clamp(uImmerse, 0.0, 1.0));
    float broken = uContact * (1.0 - smoothstep(brokenRadius * 0.55, brokenRadius, r));
    alphaTop *= mix(1.0, 0.10, broken);
    // and the broken water reads darker, so it tints the submerged body instead
    // of veiling it with a milky sheet
    topCol *= 1.0 - 0.60 * broken;

    // ---- seen from below: bright broken Snell window, shaded mirror at grazing
    float cu = clamp(-dot(N, V), 0.001, 1.0);
    float tir = 1.0 - smoothstep(0.34, 0.78, cu);
    float caus = submarinerCaustic(wp.xz * 5.0 + vec2(uTime * 0.018, uTime * 0.012), uTime);
    vec3 windowCol = uUnderLight * (0.78 + 0.55 * cu) * (1.0 + 0.12 * uUnderwater);
    windowCol += uSkyGlow * (0.20 * caus * (0.4 + uCaustic));
    vec3 mirrorCol = uDeepColor * 1.00 + uShallowColor * 0.85 + uUnderLight * (0.30 + 0.12 * caus);
    vec3 underCol = mix(windowCol, mirrorCol, tir * 0.9);
    float laceU = texture2D(uFoam, wp.xz * 2.4 + vec2(uTime * 0.016, -uTime * 0.011)).r;
    underCol += uUnderLight * (0.10 + 0.22 * laceU) * (1.0 - tir * 0.7);
    float alphaUnder = mix(0.98, 0.86, tir);

    vec3 col = mix(underCol, topCol, camSide);
    float alpha = mix(alphaUnder, alphaTop, camSide);

    // far surface dissolves into horizon / fog so the disc rim never shows
    float farFade = smoothstep(7.0, 12.5, rw);
    vec3 horizonCol = mix(uHorizonColor, uFogColor, 1.0 - camSide);
    col = mix(col, horizonCol, farFade * 0.85);
    alpha *= 1.0 - smoothstep(uRimStart, uRimEnd, rw);

    float dist = length(cameraPosition - wp);
    float fog = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
    col = mix(col, uFogColor, fog);

    alpha *= uOpacity;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.995));
  }
`;

export const createWaterSurfaceMaterial = (
  textures: WaterSurfaceTextures,
  graded: boolean,
): WaterMaterial<SurfaceUniforms> => {
  const uniforms: SurfaceUniforms = {
    uTime: { value: 0 },
    uEntry: { value: new Vector2(0, 0) },
    uOpacity: { value: 0 },
    uSwell: { value: 1 },
    uImpact: { value: 0 },
    uContact: { value: 0 },
    uFoamAmt: { value: 0 },
    uRingR: { value: new Vector3(1, 2, 3) },
    uRingH: { value: new Vector3(0, 0, 0) },
    uRingA: { value: new Vector3(0, 0, 0) },
    uNormalA: { value: textures.normalA },
    uNormalB: { value: textures.normalB },
    uFoam: { value: textures.foam },
    uDeepColor: { value: new Color("#0a3a5c") },
    uShallowColor: { value: new Color("#2b7fa0") },
    uSkyTop: { value: new Color("#dae8f2") },
    uSkyBottom: { value: new Color("#a9c8dd") },
    uSkyGlow: { value: new Color("#ffffff") },
    uHorizonColor: { value: new Color("#5f93b5") },
    uUnderLight: { value: new Color("#d9f2ff") },
    uFogColor: { value: new Color("#04304f") },
    uSunDir: { value: new Vector3(0.42, 0.82, 0.38).normalize() },
    uFogDensity: { value: 0 },
    uCaustic: { value: 0 },
    uUnderwater: { value: 0 },
    uRimStart: { value: 10.5 },
    uRimEnd: { value: 14.0 },
    uWatchAbove: { value: 0 },
    uImmerse: { value: 0 },
  };
  const material = new ShaderMaterial({
    name: "water-surface",
    uniforms: asUniforms(uniforms),
    vertexShader: SURFACE_VERTEX,
    fragmentShader: gradedSource(SURFACE_FRAGMENT, graded),
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: DoubleSide,
    blending: NormalBlending,
  });
  return { material, uniforms };
};

/* ------------------------------------------------------------------------- */
/* Bright broken underside enhancement (skipped in the safe preset)           */
/* ------------------------------------------------------------------------- */

export interface UndersideUniforms {
  uTime: { value: number };
  uOpacity: { value: number };
  uCaustic: { value: number };
  uFoam: { value: Texture };
  uLightColor: { value: Color };
}

const UNDERSIDE_VERTEX = /* glsl */ `
  varying vec3 vWorld;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorld = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const UNDERSIDE_FRAGMENT = /* glsl */ `
  uniform sampler2D uFoam;
  uniform float uTime;
  uniform float uOpacity;
  uniform float uCaustic;
  uniform vec3 uLightColor;

  varying vec3 vWorld;

  ${CAUSTIC_GLSL}

  void main() {
    float n1 = texture2D(uFoam, vWorld.xz * 2.2 + vec2(uTime * 0.012, -uTime * 0.009)).r;
    float n2 = texture2D(uFoam, vWorld.xz * 5.5 - vec2(uTime * 0.020, uTime * 0.014)).g;
    float caus = submarinerCaustic(vWorld.xz * 3.0 + vec2(uTime * 0.014, uTime * 0.010), uTime);
    float a = uOpacity * (0.20 + 0.40 * smoothstep(0.25, 0.85, n1) + 0.34 * caus * (0.5 + uCaustic)) * (0.55 + 0.45 * n2);
    if (a < 0.004) discard;
    vec3 col = mix(uLightColor * 0.55, vec3(1.0), 0.30 + 0.55 * n1);
    gl_FragColor = vec4(col, clamp(a, 0.0, 0.62));
  }
`;

export const createUndersideMaterial = (
  textures: WaterSurfaceTextures,
  graded: boolean,
): WaterMaterial<UndersideUniforms> => {
  const uniforms: UndersideUniforms = {
    uTime: { value: 0 },
    uOpacity: { value: 0 },
    uCaustic: { value: 0 },
    uFoam: { value: textures.foam },
    uLightColor: { value: new Color("#bfe4ff") },
  };
  const material = new ShaderMaterial({
    name: "water-underside",
    uniforms: asUniforms(uniforms),
    vertexShader: UNDERSIDE_VERTEX,
    fragmentShader: gradedSource(UNDERSIDE_FRAGMENT, graded),
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: BackSide,
    blending: NormalBlending,
  });
  return { material, uniforms };
};

/* ------------------------------------------------------------------------- */
/* Ripple crest overlay                                                       */
/* ------------------------------------------------------------------------- */

export interface RippleUniforms {
  uTime: { value: number };
  uOpacity: { value: number };
  uEntry: { value: Vector2 };
  uRingR: { value: Vector3 };
  uRingA: { value: Vector3 };
  uFoam: { value: Texture };
}

const RIPPLE_VERTEX = /* glsl */ `
  varying vec2 vXZ;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vXZ = wp.xz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const RIPPLE_FRAGMENT = /* glsl */ `
  uniform sampler2D uFoam;
  uniform float uTime;
  uniform float uOpacity;
  uniform vec2 uEntry;
  uniform vec3 uRingR;
  uniform vec3 uRingA;

  varying vec2 vXZ;

  void main() {
    float r = length(vXZ - uEntry);
    float w = 0.006 + r * 0.045;
    float a = 0.0;
    a += exp(-pow((r - uRingR.x) / w, 2.0)) * uRingA.x;
    a += exp(-pow((r - uRingR.y) / (w * 0.9), 2.0)) * uRingA.y;
    a += exp(-pow((r - uRingR.z) / (w * 0.8), 2.0)) * uRingA.z;
    float lace = texture2D(uFoam, vXZ * 5.0 + vec2(uTime * 0.020, -uTime * 0.015)).r;
    a *= 0.35 + 0.65 * lace;
    a *= uOpacity;
    if (a < 0.004) discard;
    vec3 col = mix(vec3(0.62, 0.84, 0.95), vec3(1.0), lace * 0.7);
    gl_FragColor = vec4(col, clamp(a, 0.0, 0.35));
  }
`;

export const createRippleMaterial = (
  textures: WaterSurfaceTextures,
  graded: boolean,
): WaterMaterial<RippleUniforms> => {
  const uniforms: RippleUniforms = {
    uTime: { value: 0 },
    uOpacity: { value: 0 },
    uEntry: { value: new Vector2() },
    uRingR: { value: new Vector3(1, 2, 3) },
    uRingA: { value: new Vector3(0, 0, 0) },
    uFoam: { value: textures.foam },
  };
  const material = new ShaderMaterial({
    name: "water-ripples",
    uniforms: asUniforms(uniforms),
    vertexShader: RIPPLE_VERTEX,
    fragmentShader: gradedSource(RIPPLE_FRAGMENT, graded),
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: DoubleSide,
    blending: NormalBlending,
  });
  return { material, uniforms };
};

/* ------------------------------------------------------------------------- */
/* Foam ring                                                                  */
/* ------------------------------------------------------------------------- */

export interface FoamUniforms {
  uTime: { value: number };
  uOpacity: { value: number };
  uEntry: { value: Vector2 };
  uFoam: { value: Texture };
}

const FOAM_VERTEX = /* glsl */ `
  varying vec2 vXZ;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vXZ = wp.xz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const FOAM_FRAGMENT = /* glsl */ `
  uniform sampler2D uFoam;
  uniform float uTime;
  uniform float uOpacity;
  uniform vec2 uEntry;

  varying vec2 vXZ;

  void main() {
    vec2 rel = vXZ - uEntry;
    float r = length(rel);
    float n1 = texture2D(uFoam, vXZ * 6.5 + vec2(uTime * 0.032, -uTime * 0.024)).r;
    float n2 = texture2D(uFoam, vXZ * 14.0 - vec2(uTime * 0.045, uTime * 0.030)).g;
    float lace = smoothstep(0.34, 0.72, n1 * 0.62 + n2 * 0.55);
    float collar = exp(-pow((r - 0.038) / 0.022, 2.0));
    float burst = exp(-r * r / 0.0032);
    float a = (collar * 0.85 + burst * 0.55) * lace * uOpacity;
    float meniscus = exp(-pow((r - 0.026) / 0.0055, 2.0)) * uOpacity * 0.22;
    a += meniscus;
    if (a < 0.004) discard;
    vec3 col = mix(vec3(0.62, 0.83, 0.94), vec3(1.0), 0.25 + lace * 0.7);
    gl_FragColor = vec4(col, clamp(a, 0.0, 0.55));
  }
`;

export const createFoamMaterial = (
  textures: WaterSurfaceTextures,
  graded: boolean,
): WaterMaterial<FoamUniforms> => {
  const uniforms: FoamUniforms = {
    uTime: { value: 0 },
    uOpacity: { value: 0 },
    uEntry: { value: new Vector2() },
    uFoam: { value: textures.foam },
  };
  const material = new ShaderMaterial({
    name: "water-foam",
    uniforms: asUniforms(uniforms),
    vertexShader: FOAM_VERTEX,
    fragmentShader: gradedSource(FOAM_FRAGMENT, graded),
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: DoubleSide,
    blending: NormalBlending,
  });
  return { material, uniforms };
};

/* ------------------------------------------------------------------------- */
/* Splash crown                                                               */
/* ------------------------------------------------------------------------- */

export interface CrownUniforms {
  uTime: { value: number };
  uOpacity: { value: number };
  uRise: { value: number };
  uSpread: { value: number };
  uBaseRadius: { value: number };
  uFoam: { value: Texture };
  uEntry: { value: Vector2 };
}

const CROWN_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uRise;
  uniform float uSpread;
  uniform float uBaseRadius;

  varying float vH;
  varying float vRib;
  varying float vAng;
  varying vec3 vWorld;

  void main() {
    float a = atan(position.z, position.x);
    float h = position.y;

    // irregular, high-frequency rim: a ragged wall of water, not clean petals
    float jag = 0.72
      + 0.20 * sin(a * 23.0 + uTime * 1.30)
      + 0.12 * sin(a * 41.0 - uTime * 1.90)
      + 0.08 * sin(a * 67.0 + uTime * 2.70);

    float rad = uBaseRadius + uSpread * h * h * (0.85 + 0.30 * sin(a * 13.0 + uTime * 1.10));
    float y = h * uRise * jag - 0.004;

    vec3 p = vec3(cos(a) * rad, y, sin(a) * rad);
    vec4 wp = modelMatrix * vec4(p, 1.0);

    vH = h;
    vRib = jag;
    vAng = a;
    vWorld = wp.xyz;

    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const CROWN_FRAGMENT = /* glsl */ `
  uniform sampler2D uFoam;
  uniform float uTime;
  uniform float uOpacity;
  uniform vec2 uEntry;

  varying float vH;
  varying float vRib;
  varying float vAng;
  varying vec3 vWorld;

  void main() {
    // fade the far side of the wall so the crown reads as a frothy curtain
    // around the entry instead of a symmetric halo of blades
    vec2 radial = normalize(vWorld.xz - uEntry);
    vec2 camDir = normalize(cameraPosition.xz - uEntry);
    float facing = smoothstep(-0.85, 0.25, dot(radial, camDir));

    // lacy foam with holes rather than long blades
    float laceA = texture2D(uFoam, vec2(vAng * 1.15 + uTime * 0.020, vH * 0.90 - uTime * 0.030)).r;
    float laceB = texture2D(uFoam, vec2(vAng * 2.30 - uTime * 0.030, vH * 1.70 + uTime * 0.020)).g;
    float holes = smoothstep(0.16, 0.60, laceA * 0.60 + laceB * 0.55);

    float bodyA = smoothstep(0.0, 0.12, vH) * (1.0 - smoothstep(0.50 + 0.38 * vRib, 1.0, vH));
    float a = uOpacity * bodyA * (0.45 + 0.55 * holes) * mix(0.35, 1.0, facing);

    if (a < 0.006) discard;
    vec3 col = mix(vec3(0.44, 0.68, 0.82), vec3(0.90, 0.96, 1.0), holes * 0.72 + 0.18);
    gl_FragColor = vec4(col, clamp(a, 0.0, 0.45));
  }
`;

export const createCrownMaterial = (
  textures: WaterSurfaceTextures,
  graded: boolean,
): WaterMaterial<CrownUniforms> => {
  const uniforms: CrownUniforms = {
    uTime: { value: 0 },
    uOpacity: { value: 0 },
    uRise: { value: 0.03 },
    uSpread: { value: 0.02 },
    uBaseRadius: { value: 0.024 },
    uFoam: { value: textures.foam },
    uEntry: { value: new Vector2() },
  };
  const material = new ShaderMaterial({
    name: "water-splash-crown",
    uniforms: asUniforms(uniforms),
    vertexShader: CROWN_VERTEX,
    fragmentShader: gradedSource(CROWN_FRAGMENT, graded),
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: DoubleSide,
    blending: NormalBlending,
  });
  return { material, uniforms };
};

/* ------------------------------------------------------------------------- */
/* Droplets                                                                   */
/* ------------------------------------------------------------------------- */

export interface SprayUniforms {
  uEntry: { value: Vector2 };
  uT: { value: number };
  uAlpha: { value: number };
  uPointScale: { value: number };
  uSurfaceY: { value: number };
  uColor: { value: Color };
}

const SPRAY_VERTEX = /* glsl */ `
  attribute vec4 aSeed;
  attribute float aSize;

  uniform vec2 uEntry;
  uniform float uT;
  uniform float uAlpha;
  uniform float uPointScale;
  uniform float uSurfaceY;

  varying float vAlpha;
  varying float vSeed;

  void main() {
    float delay = aSeed.w * 0.34;
    float t = clamp((uT - delay) / (1.0 - delay), 0.0, 1.0);
    float ang = aSeed.x * 6.2831853 + uT * 0.45;

    // deterministic ballistic arc in splash-timeline space (no integration)
    float radialSpeed = 0.012 + aSeed.y * 0.034;
    float vy = 0.030 + aSeed.z * 0.042;
    float g = 0.070;
    float lift = vy * t - g * t * t;
    float spread = radialSpeed * pow(t, 0.6) * 1.4;

    vec3 p = vec3(
      uEntry.x + cos(ang) * spread,
      uSurfaceY + lift - 0.002,
      uEntry.y + sin(ang) * spread
    );
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = clamp(aSize * uPointScale / max(0.05, -mv.z), 1.0, 9.0);

    vAlpha = uAlpha * smoothstep(0.0, 0.10, t) * (1.0 - smoothstep(0.72, 1.0, t));
    vSeed = aSeed.z;
  }
`;

const SPRAY_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  varying float vAlpha;
  varying float vSeed;

  void main() {
    vec2 p = gl_PointCoord - 0.5;
    float d = length(p) * 2.0;
    float body = smoothstep(1.0, 0.25, d);
    float hi = smoothstep(0.42, 0.0, length(p - vec2(-0.12, -0.16)));
    vec3 col = mix(uColor, vec3(1.0), 0.35 + hi * 0.65);
    gl_FragColor = vec4(col, body * vAlpha * (0.55 + 0.45 * hi) * (0.7 + 0.3 * vSeed));
  }
`;

export const createSprayMaterial = (graded: boolean): WaterMaterial<SprayUniforms> => {
  const uniforms: SprayUniforms = {
    uEntry: { value: new Vector2() },
    uT: { value: 0 },
    uAlpha: { value: 0 },
    uPointScale: { value: 800 },
    uSurfaceY: { value: 0 },
    uColor: { value: new Color("#e2f4ff") },
  };
  const material = new ShaderMaterial({
    name: "water-spray",
    uniforms: asUniforms(uniforms),
    vertexShader: SPRAY_VERTEX,
    fragmentShader: gradedSource(SPRAY_FRAGMENT, graded),
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: AdditiveBlending,
  });
  return { material, uniforms };
};

/* ------------------------------------------------------------------------- */
/* Bubble trail                                                               */
/* ------------------------------------------------------------------------- */

export interface BubbleUniforms {
  uEntry: { value: Vector2 };
  uT: { value: number };
  uAlpha: { value: number };
  uPointScale: { value: number };
  uWatchY: { value: number };
  uSurfaceY: { value: number };
}

const BUBBLE_VERTEX = /* glsl */ `
  attribute vec4 aSeed;
  attribute float aSize;

  uniform vec2 uEntry;
  uniform float uT;
  uniform float uAlpha;
  uniform float uPointScale;
  uniform float uWatchY;
  uniform float uSurfaceY;

  varying float vAlpha;
  varying float vSeed;

  void main() {
    float delay = aSeed.w * 0.55;
    float t = clamp((uT - delay) / (1.0 - delay), 0.0, 1.0);
    float ang = aSeed.x * 6.2831853;

    float startY = uWatchY - 0.008 - aSeed.y * 0.018;
    float y = mix(startY, uSurfaceY - 0.006, pow(t, 0.85));
    y += sin(t * 8.0 + aSeed.z * 6.2831853) * 0.0018;

    float rad = 0.006 + aSeed.y * 0.040 * sqrt(t);
    vec3 p = vec3(
      uEntry.x + cos(ang + t * 0.9) * rad,
      y,
      uEntry.y + sin(ang + t * 0.9) * rad
    );
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = clamp(aSize * uPointScale / max(0.05, -mv.z), 1.0, 8.0);

    vAlpha = uAlpha * smoothstep(0.0, 0.16, t) * (1.0 - smoothstep(0.68, 1.0, t));
    vSeed = aSeed.z;
  }
`;

const BUBBLE_FRAGMENT = /* glsl */ `
  varying float vAlpha;
  varying float vSeed;

  void main() {
    vec2 p = gl_PointCoord - 0.5;
    float d = length(p) * 2.0;
    float rim = smoothstep(0.60, 0.88, d) * (1.0 - smoothstep(0.88, 1.0, d));
    float fill = (1.0 - smoothstep(0.78, 1.0, d)) * 0.14;
    float hi = smoothstep(0.26, 0.0, length(p - vec2(-0.14, -0.15))) * 0.55;
    float a = (rim * 0.80 + fill + hi) * vAlpha * (0.8 + 0.2 * vSeed);
    if (a < 0.004) discard;
    vec3 col = mix(vec3(0.55, 0.88, 1.0), vec3(1.0), hi * 1.4);
    gl_FragColor = vec4(col, clamp(a, 0.0, 1.0));
  }
`;

export const createBubbleMaterial = (graded: boolean): WaterMaterial<BubbleUniforms> => {
  const uniforms: BubbleUniforms = {
    uEntry: { value: new Vector2() },
    uT: { value: 0 },
    uAlpha: { value: 0 },
    uPointScale: { value: 800 },
    uWatchY: { value: -0.06 },
    uSurfaceY: { value: 0 },
  };
  const material = new ShaderMaterial({
    name: "water-bubbles",
    uniforms: asUniforms(uniforms),
    vertexShader: BUBBLE_VERTEX,
    fragmentShader: gradedSource(BUBBLE_FRAGMENT, graded),
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: NormalBlending,
  });
  return { material, uniforms };
};

/* ------------------------------------------------------------------------- */
/* Underwater depth curtain                                                   */
/* ------------------------------------------------------------------------- */

export interface CurtainUniforms {
  uTime: { value: number };
  uOpacity: { value: number };
  uCaustic: { value: number };
  uShafts: { value: number };
  uTopColor: { value: Color };
  uBottomColor: { value: Color };
  uGlowColor: { value: Color };
  uGlowCenter: { value: Vector2 };
}

const CURTAIN_VERTEX = /* glsl */ `
  varying vec3 vWorld;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorld = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const CURTAIN_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform float uCaustic;
  uniform float uShafts;
  uniform vec3 uTopColor;
  uniform vec3 uBottomColor;
  uniform vec3 uGlowColor;
  uniform vec2 uGlowCenter;

  varying vec3 vWorld;
  varying vec2 vUv;

  ${CAUSTIC_GLSL}

  void main() {
    float h = clamp(vUv.y, 0.0, 1.0);
    vec3 col = mix(uBottomColor, uTopColor, smoothstep(0.08, 0.98, h));

    // soft halo that lifts the product off the background
    float dx = (vWorld.x - uGlowCenter.x) / 0.55;
    float dy = (vWorld.y - uGlowCenter.y) / 0.62;
    float halo = exp(-(dx * dx + dy * dy) * 1.6);
    col += uGlowColor * halo * 0.14;

    // slow volumetric light shafts falling from the surface above
    float band = 0.5 + 0.5 * sin(vWorld.x * 5.2 + sin(vWorld.x * 2.1 + uTime * 0.09) * 1.5 + uTime * 0.04);
    band = pow(band, 4.0);
    float fall = smoothstep(0.15, 1.0, h) * (1.0 - 0.35 * smoothstep(0.72, 1.0, h));
    col += uGlowColor * band * fall * uShafts * 0.13;

    // faint caustic shimmer near the surface
    float caus = submarinerCaustic(vWorld.xy * 1.7 + vec2(uTime * 0.008, uTime * 0.006), uTime);
    col += uGlowColor * caus * uCaustic * 0.022 * smoothstep(0.30, 1.0, h);

    // gentle fall-off toward the bottom of the water column
    col = mix(col, uBottomColor * 0.55, smoothstep(0.40, 0.0, h) * 0.50);

    gl_FragColor = vec4(col, uOpacity);
  }
`;

export const createCurtainMaterial = (graded: boolean): WaterMaterial<CurtainUniforms> => {
  const uniforms: CurtainUniforms = {
    uTime: { value: 0 },
    uOpacity: { value: 0 },
    uCaustic: { value: 0 },
    uShafts: { value: 0 },
    uTopColor: { value: new Color("#1d6f9e") },
    uBottomColor: { value: new Color("#02101c") },
    uGlowColor: { value: new Color("#9fdcff") },
    uGlowCenter: { value: new Vector2() },
  };
  const material = new ShaderMaterial({
    name: "water-depth-curtain",
    uniforms: asUniforms(uniforms),
    vertexShader: CURTAIN_VERTEX,
    fragmentShader: gradedSource(CURTAIN_FRAGMENT, graded),
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: DoubleSide,
    blending: NormalBlending,
  });
  return { material, uniforms };
};

/* ------------------------------------------------------------------------- */
/* Near-camera depth haze                                                     */
/* ------------------------------------------------------------------------- */

export interface HazeUniforms {
  uTime: { value: number };
  uOpacity: { value: number };
  uColor: { value: Color };
}

const HAZE_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const HAZE_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uTime;

  varying vec2 vUv;

  void main() {
    vec2 c = (vUv - 0.5) * vec2(1.0, 1.18);
    float r = length(c);
    float drift = sin(vUv.y * 5.0 + uTime * 0.20) * 0.025;
    float a = smoothstep(0.12 + drift, 0.86, r) * uOpacity;
    if (a < 0.003) discard;
    gl_FragColor = vec4(uColor, a);
  }
`;

export const createHazeMaterial = (graded: boolean): WaterMaterial<HazeUniforms> => {
  const uniforms: HazeUniforms = {
    uTime: { value: 0 },
    uOpacity: { value: 0 },
    uColor: { value: new Color("#0d5f8a") },
  };
  const material = new ShaderMaterial({
    name: "water-haze",
    uniforms: asUniforms(uniforms),
    vertexShader: HAZE_VERTEX,
    fragmentShader: gradedSource(HAZE_FRAGMENT, graded),
    transparent: true,
    depthWrite: false,
    depthTest: false,
    side: DoubleSide,
    blending: NormalBlending,
  });
  return { material, uniforms };
};
