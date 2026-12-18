import * as THREE from 'three';

/**
 * Shared world-space underwater optics uniform set updated once per frame.
 * Every watch material attaches `applyUnderwaterShaderHook` so fragments below
 * `uWaterLevel` receive crisp Beer-Lambert ocean absorption and animated
 * caustic highlights, while fragments above `uWaterLevel` remain completely dry.
 */
export interface SharedWaterUniforms {
  uTime: { value: number };
  uWaterLevel: { value: number };
  uWaterActive: { value: number }; // 0 before p=0.80, 1 during entry & dive
  uCausticsStrength: { value: number }; // 0..1
  uRippleStrength: { value: number }; // 0..1
  uImpactAge: { value: number }; // 0..1
  uDeepColor: { value: THREE.Color };
  uShallowColor: { value: THREE.Color };
}

export function createSharedWaterUniforms(): SharedWaterUniforms {
  return {
    uTime: { value: 0 },
    uWaterLevel: { value: -0.022 },
    uWaterActive: { value: 0 },
    uCausticsStrength: { value: 0 },
    uRippleStrength: { value: 0 },
    uImpactAge: { value: 0 },
    uDeepColor: { value: new THREE.Color('#032642') },
    uShallowColor: { value: new THREE.Color('#1380C0') },
  };
}

/**
 * Inject world-space underwater optical attenuation & projected moving caustics
 * directly into any Three.js MeshStandardMaterial / MeshPhysicalMaterial.
 */
export function applyUnderwaterShaderHook(
  material: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial,
  uniforms: SharedWaterUniforms,
  cacheKey: string
): void {
  material.customProgramCacheKey = () => `submariner-uw-${cacheKey}`;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uWaterLevel = uniforms.uWaterLevel;
    shader.uniforms.uWaterActive = uniforms.uWaterActive;
    shader.uniforms.uCausticsStrength = uniforms.uCausticsStrength;
    shader.uniforms.uRippleStrength = uniforms.uRippleStrength;
    shader.uniforms.uImpactAge = uniforms.uImpactAge;
    shader.uniforms.uDeepColor = uniforms.uDeepColor;
    shader.uniforms.uShallowColor = uniforms.uShallowColor;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vSubWorldPos;
        varying vec3 vSubWorldNormal;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vec4 subWp = vec4( transformed, 1.0 );
        #ifdef USE_INSTANCING
          subWp = instanceMatrix * subWp;
        #endif
        subWp = modelMatrix * subWp;
        vSubWorldPos = subWp.xyz;
        vSubWorldNormal = normalize( mat3( modelMatrix ) * objectNormal );`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform float uWaterLevel;
        uniform float uWaterActive;
        uniform float uCausticsStrength;
        uniform float uRippleStrength;
        uniform float uImpactAge;
        uniform vec3 uDeepColor;
        uniform vec3 uShallowColor;
        varying vec3 vSubWorldPos;
        varying vec3 vSubWorldNormal;

        float subCausticPattern(vec2 p, float t) {
          float v = 0.0;
          vec2 q = p * 42.0;
          v += sin(q.x * 1.1 + t * 1.1 + sin(q.y * 1.3 - t * 0.8));
          v += sin(q.y * 1.4 - t * 0.9 + sin(q.x * 1.0 + t * 1.3));
          v += sin((q.x + q.y) * 0.85 + t * 0.7);
          float c = 1.0 - smoothstep(0.0, 0.95, abs(v) * 0.42);
          return pow(clamp(c, 0.0, 1.0), 3.0);
        }`
      )
      .replace(
        '#include <dithering_fragment>',
        `#include <dithering_fragment>
        if (uWaterActive > 0.001) {
          float distXZ = length(vSubWorldPos.xz);
          float waveH = 0.0;
          waveH += sin(vSubWorldPos.x * 55.0 + uTime * 1.8) * 0.00055 * (0.4 + uRippleStrength);
          waveH += sin(distXZ * 145.0 - uImpactAge * 16.0) * 0.0022 * uRippleStrength * exp(-distXZ * 18.0);
          float depth = (uWaterLevel + waveH) - vSubWorldPos.y;
          float submerged = smoothstep(-0.0012, 0.0024, depth) * uWaterActive;
          if (submerged > 0.001) {
            float att = clamp(depth * 5.2, 0.0, 0.42);
            gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * vec3(0.76, 0.96, 1.18) + uDeepColor * 0.14, submerged * (0.35 + att));
            float topMask = smoothstep(-0.15, 0.85, vSubWorldNormal.y * 0.6 + vSubWorldNormal.z * 0.65);
            float c1 = subCausticPattern(vSubWorldPos.xz + vSubWorldPos.y * 0.35, uTime);
            float c2 = subCausticPattern(vSubWorldPos.xz * 1.45 - vec2(uTime * 0.01, -vSubWorldPos.y * 0.2), -uTime * 0.8);
            float caust = (c1 * 0.65 + c2 * 0.35) * topMask * uCausticsStrength * submerged;
            gl_FragColor.rgb += mix(uShallowColor, vec3(0.72, 0.93, 1.0), 0.55) * caust * 0.68;
            // Thin meniscus bright cyan rim right at the crossing line
            float meniscus = (1.0 - smoothstep(0.0, 0.0028, abs(depth))) * uRippleStrength * uWaterActive;
            gl_FragColor.rgb += vec3(0.55, 0.88, 1.0) * meniscus * 0.45;
          }
        }`
      );
  };
}
