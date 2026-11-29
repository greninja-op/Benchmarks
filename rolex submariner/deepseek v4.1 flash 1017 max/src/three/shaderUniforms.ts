import { Uniform } from "three";

/**
 * Shared shader uniforms. Water-related values are injected into every opaque
 * watch material so that a single persistent 3D watch can be partially below the
 * surface (impact) and fully submerged (depth / finale) without material swaps.
 */
export const watchUniforms = {
  uTime: new Uniform(0),
  uWaterActive: new Uniform(0),
  uWaterLevel: new Uniform(0),
  uCaustic: new Uniform(0),
  uUnderwater: new Uniform(0),
  uLumeAmbient: new Uniform(0),
};

export const CAUSTIC_GLSL = /* glsl */ `
float submarinerCaustic(vec2 uv, float time) {
  vec2 p = uv * 1.35;
  float acc = 0.0;
  float amp = 0.55;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    p = mat2(0.82, -0.57, 0.57, 0.82) * p * 1.63
      + vec2(sin(time * 0.11 + fi * 1.7), cos(time * 0.083 + fi * 2.3)) * 0.55;
    float band = sin(p.x * 3.4 + sin(p.y * 2.1 + time * 0.17) * 1.6);
    float band2 = sin(p.y * 2.9 + sin(p.x * 2.6 - time * 0.13) * 1.4);
    acc += pow(0.5 + 0.5 * band * band2, 2.6) * amp;
    amp *= 0.62;
  }
  return acc;
}
`;

/**
 * The GLSL patch applied to all watch materials:
 *  - per-fragment waterline split (world-space Y)
 *  - depth absorption / scattering tint
 *  - moving projected caustics for the submerged portion
 *  - subtle lume ambient response for the surrounding metal in the dark
 */
export const underwaterPatch = (shader: import("three").WebGLProgramParametersWithUniforms): void => {
  shader.uniforms.uTime = watchUniforms.uTime;
  shader.uniforms.uWaterActive = watchUniforms.uWaterActive;
  shader.uniforms.uWaterLevel = watchUniforms.uWaterLevel;
  shader.uniforms.uCaustic = watchUniforms.uCaustic;
  shader.uniforms.uUnderwater = watchUniforms.uUnderwater;

  shader.vertexShader = /* glsl */ `varying vec3 vWPos;
${shader.vertexShader}`.replace(
    "#include <begin_vertex>",
    /* glsl */ `#include <begin_vertex>
      vec4 smWPos = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        smWPos = instanceMatrix * smWPos;
      #endif
      #ifdef USE_BATCHING
        smWPos = batchingMatrix * smWPos;
      #endif
      vWPos = (modelMatrix * smWPos).xyz;`,
  );

  shader.fragmentShader = /* glsl */ `varying vec3 vWPos;
uniform float uTime;
uniform float uWaterActive;
uniform float uWaterLevel;
uniform float uCaustic;
uniform float uUnderwater;
${CAUSTIC_GLSL}
${shader.fragmentShader}`.replace(
    "#include <tonemapping_fragment>",
    /* glsl */ `
      if (uWaterActive > 0.001) {
        float submerged = smoothstep(0.0006, -0.0006, vWPos.y - uWaterLevel) * uWaterActive;
        if (submerged > 0.001) {
          // gentle depth-dependent absorption; keep the product legible underwater
          float depth = clamp((uWaterLevel - vWPos.y) / 0.34, 0.0, 1.0);
          vec3 absorb = mix(vec3(0.74, 0.92, 1.0), vec3(0.36, 0.64, 0.78), depth);
          gl_FragColor.rgb *= mix(vec3(1.0), absorb, submerged * 0.62);
          float caus = submarinerCaustic(vWPos.xz * 11.0 + vec2(uTime * 0.02, uTime * 0.014), uTime);
          gl_FragColor.rgb += caus * uCaustic * submerged * vec3(0.18, 0.34, 0.4);
          float fog = 1.0 - exp(-depth * 1.7);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.04, 0.17, 0.25), fog * submerged * 0.4);
        }
      }
      #include <tonemapping_fragment>`,
  );
};
