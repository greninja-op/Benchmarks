import * as THREE from 'three';
import type { EnvironmentState } from '../timeline/choreography';

/**
 * Procedural full-screen environment plate. Outputs display-space colour so the
 * PDF palette can be matched exactly, independent of the ACES filmic grade used
 * on the 3D watch. All motion (caustic web, light shafts, glow) is GLSL.
 */
export function createBackdrop() {
  const uniforms = {
    uTop: { value: new THREE.Vector3(0.96, 0.97, 0.99) },
    uBottom: { value: new THREE.Vector3(0.83, 0.9, 0.95) },
    uGlow: { value: new THREE.Vector3(1, 1, 1) },
    uGlowAmt: { value: 0.9 },
    uCaustic: { value: 0.35 },
    uRays: { value: 0.0 },
    uFlare: { value: 0.4 },
    uVignette: { value: 0.34 },
    uAspect: { value: 16 / 9 },
    uTime: { value: 0 },
    uHorizon: { value: 0.5 },
    uUnderwater: { value: 0.0 },
  };

  const mat = new THREE.ShaderMaterial({
    name: 'Submariner_Procedural_Backdrop',
    uniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 1.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;
      uniform vec3 uTop;
      uniform vec3 uBottom;
      uniform vec3 uGlow;
      uniform float uGlowAmt;
      uniform float uCaustic;
      uniform float uRays;
      uniform float uFlare;
      uniform float uVignette;
      uniform float uAspect;
      uniform float uTime;
      uniform float uHorizon;
      uniform float uUnderwater;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.52;
        mat2 rot = mat2(0.8, -0.6, 0.6, 0.8);
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p = rot * p * 2.03 + 11.7;
          a *= 0.5;
        }
        return v;
      }

      // Interference web with slow domain warp: reads as caustic filaments.
      float causticWeb(vec2 uv, float t) {
        vec2 p = uv * 3.25;
        float acc = 0.0;
        for (int i = 0; i < 3; i++) {
          p += vec2(sin(p.y * 1.43 + t * 0.24), cos(p.x * 1.27 - t * 0.21)) * 0.22;
          float f = abs(sin(p.x * 2.15 + 0.7 * sin(p.y * 1.81 + t * 0.18)));
          float g = abs(sin(p.y * 2.32 - 0.6 * sin(p.x * 1.55 - t * 0.14)));
          acc += pow(1.0 - min(f + g * 0.62, 1.0), 5.5);
          p = mat2(0.8, -0.6, 0.6, 0.8) * p * 1.47 + vec2(2.1, 0.8);
        }
        return acc * 0.33;
      }

      void main() {
        vec2 uv = vUv;
        float asp = uAspect;
        vec2 p = (uv - 0.5) * vec2(asp, 1.0);

        // Deep vertical gradient with a soft screen-space bend near the horizon.
        float g = smoothstep(0.0, 1.0, uv.y);
        float curve = pow(g, mix(1.55, 1.05, uUnderwater));
        vec3 col = mix(uBottom, uTop, curve);

        // Off-centre ambient glow — the suggestion of a large overhead softbox.
        vec2 gp = (uv - vec2(0.5 + 0.05 * sin(uTime * 0.07), 0.36)) * vec2(asp, 1.0);
        float gd = dot(gp, gp);
        float glowField = exp(-gd * 2.8) * 0.65 + exp(-gd * 8.5) * 0.35;
        col = mix(col, uGlow, clamp(glowField * uGlowAmt * 0.58, 0.0, 0.88));

        // Shallow, soft ice-blue light fans in the studio phases.
        if (uCaustic > 0.001) {
          vec2 cuv = vec2(uv.x * asp, uv.y);
          float web = causticWeb(cuv * vec2(0.9, 1.2) + vec2(0.0, 0.12), uTime * 0.62);
          float web2 = causticWeb(cuv * vec2(1.9, 2.3) + vec2(4.0, 1.2), uTime * 0.45 + 1.3);
          float field = mix(web, web2, 0.35);
          // Caustic-like projected light is strongest low and in the corners, never over the hero's face.
          float envelope = smoothstep(0.16, 0.9, uv.y) * (0.55 + 0.45 * (1.0 - gd * 0.84));
          float midBand = exp(-pow((uv.x - 0.5) * 1.3, 2.0) * (1.0 - uUnderwater * 0.7));
          float cau = field * envelope;
          vec3 cCol = mix(uTop, uGlow, 0.72) * mix(1.0, 0.95, uUnderwater);
          col += cCol * cau * uCaustic * (0.42 + 0.32 * midBand);
          // Thin secondary caustic striations for the near-black and underwater phases.
          float lines = pow(0.5 + 0.5 * sin((cuv.x * 8.5 + sin(cuv.y * 9.0 + uTime * 0.25) * 1.3) + uTime * 0.12), 9.0);
          col += uGlow * lines * uCaustic * 0.09 * smoothstep(0.0, 0.5, uv.y);
        }

        // Underwater light shafts descending from the surface.
        if (uRays > 0.001) {
          float y = uv.y;
          float sx = (uv.x - 0.5) * asp + (y - 0.34) * 0.42;
          float n = fbm(vec2(uv.x * 3.7 + uTime * 0.035, y * 1.25 - uTime * 0.02));
          float beams = 0.0;
          beams += pow(max(0.0, 1.0 - abs(sx + 0.26 + 0.08 * n) * 2.6), 5.0) * 0.9;
          beams += pow(max(0.0, 1.0 - abs(sx - 0.09 + 0.06 * n) * 3.6), 6.0) * 0.78;
          beams += pow(max(0.0, 1.0 - abs(sx - 0.42 + 0.1 * n) * 4.4), 5.0) * 0.58;
          beams += pow(max(0.0, 1.0 - abs(sx + 0.58) * 5.0), 5.0) * 0.42;
          float fall = pow(clamp(1.0 - y, 0.0, 1.0), 1.55) * smoothstep(0.0, 0.09, y);
          col += uGlow * beams * fall * uRays * 0.42;
          // Surface shimmer band near the top.
          float topBand = exp(-pow((1.0 - y) * 13.0, 1.6));
          col += uGlow * topBand * uRays * 0.26 * (0.55 + 0.45 * noise(vec2(uv.x * 22.0, uTime * 0.6)));
        }

        // Warm/cool anamorphic-ish flare behind the hero, very restrained.
        vec2 fp = uv - vec2(0.72, 0.78);
        float flare = exp(-dot(fp * vec2(1.8, 6.5), fp * vec2(1.8, 6.5)) * 12.0);
        col += mix(uGlow, vec3(1.0, 0.93, 0.82), 0.35) * flare * uFlare * 0.22;

        // Gentle cinematic falloff; the light scenes fall off toward cool slate.
        vec2 vp = (uv - 0.5) * vec2(asp * 0.66, 1.0);
        float vig = smoothstep(1.08, 0.34, length(vp));
        float darkEdge = mix(0.72, 1.0, vig);
        col *= mix(1.0, darkEdge, uVignette);
        if (uUnderwater > 0.01) {
          col = mix(col, col * vec3(0.82, 0.93, 1.04), uUnderwater * 0.5 * (1.0 - vig));
        }

        // Fine ordered dither to prevent banding in broad dark gradients.
        float dither = (hash(gl_FragCoord.xy * 0.73 + fract(uTime) * 17.0) - 0.5) / 255.0;
        col += dither * 1.6;
        gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
      }
    `,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    transparent: false,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  mesh.name = 'ProceduralBackdrop';
  mesh.frustumCulled = false;
  mesh.renderOrder = -10000;
  mesh.matrixAutoUpdate = false;

  const tmp = new THREE.Color();
  const raw = (c: THREE.Color) => {
    tmp.copy(c);
    // Colours in EnvironmentState are linear working-space; convert to display sRGB.
    const srgb = tmp.clone().convertLinearToSRGB();
    return new THREE.Vector3(srgb.r, srgb.g, srgb.b);
  };

  const update = (env: EnvironmentState, aspect: number, time: number) => {
    uniforms.uTop.value.copy(raw(env.top));
    uniforms.uBottom.value.copy(raw(env.bottom));
    uniforms.uGlow.value.copy(raw(env.glow));
    uniforms.uGlowAmt.value = env.glowAmount;
    uniforms.uCaustic.value = env.caustic;
    uniforms.uRays.value = env.rays;
    uniforms.uFlare.value = env.flare;
    uniforms.uVignette.value = env.vignette;
    uniforms.uAspect.value = aspect;
    uniforms.uTime.value = time;
    uniforms.uUnderwater.value = env.underwater ? 1 : 0;
  };

  return { mesh, material: mat, uniforms, update, dispose: () => { mat.dispose(); mesh.geometry.dispose(); } };
}
