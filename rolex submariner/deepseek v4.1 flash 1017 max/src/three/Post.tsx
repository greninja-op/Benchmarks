import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { Vector2 } from "three";
import { runtime, useUiStore } from "../core/runtime";
import { frame } from "./frameState";

/**
 * Final cinematic grade applied in display space: gentle lens vignette, a hint
 * of chromatic aberration at the frame edge, underwater falloff and a stable,
 * quantised film grain so deterministic screenshots do not flicker.
 */
const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uVignette: { value: 0.22 },
    uGrain: { value: 0.018 },
    uTime: { value: 0 },
    uUnderwater: { value: 0 },
    uWarmth: { value: 0 },
    uAberration: { value: 0.0005 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uVignette;
    uniform float uGrain;
    uniform float uTime;
    uniform float uUnderwater;
    uniform float uWarmth;
    uniform float uAberration;
    varying vec2 vUv;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
    }

    void main() {
      vec2 uv = vUv;
      vec2 centered = uv - 0.5;
      float dist = length(centered);
      float aber = uAberration * smoothstep(0.25, 0.85, dist);
      vec3 color;
      color.r = texture2D(tDiffuse, uv + centered * aber).r;
      color.g = texture2D(tDiffuse, uv).g;
      color.b = texture2D(tDiffuse, uv - centered * aber).b;

      float vign = 1.0 - smoothstep(0.32, 0.92, dist) * uVignette;
      color *= vign;

      color = mix(color, color * vec3(0.78, 0.92, 1.05), uUnderwater * smoothstep(0.2, 0.95, dist) * 0.55);
      color = mix(color, color * vec3(1.012, 1.0, 0.988), uWarmth);

      float t = floor(uTime * 12.0);
      float grain = hash(uv * vec2(1920.0, 1080.0) + t) - 0.5;
      color += grain * uGrain;

      gl_FragColor = vec4(max(color, 0.0), 1.0);
    }
  `,
};

/** Render with the HDR post pipeline (cinematic / balanced). */
function ComposerPipeline(): null {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const dpr = useThree((s) => s.viewport.dpr);
  const quality = useUiStore((s) => s.quality);

  const pipeline = useMemo(() => {
    const composer = new EffectComposer(gl);
    composer.setPixelRatio(Math.min(dpr, 1.75));
    composer.setSize(size.width, size.height);
    const samples = quality === "cinematic" ? 4 : 2;
    composer.renderTarget1.samples = samples;
    composer.renderTarget2.samples = samples;
    composer.addPass(new RenderPass(scene, camera));
    const bloom = new UnrealBloomPass(new Vector2(size.width, size.height), 0, 0.9, 0.82);
    bloom.enabled = false;
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
    const grade = new ShaderPass(GradeShader);
    composer.addPass(grade);
    return { composer, bloom, grade };
  }, [gl, scene, camera, quality, size.width, size.height, dpr]);

  useEffect(() => {
    pipeline.composer.setPixelRatio(Math.min(dpr, 1.75));
    pipeline.composer.setSize(size.width, size.height);
    pipeline.bloom.setSize(size.width, size.height);
  }, [pipeline, size, dpr]);

  useEffect(() => () => pipeline.composer.dispose(), [pipeline]);

  useFrame(() => {
    gl.toneMappingExposure = frame.env.exposure;
    const bloom = frame.env.bloom;
    pipeline.bloom.enabled = bloom > 0.004;
    pipeline.bloom.strength = bloom * 0.9;
    pipeline.bloom.threshold = 0.8;
    pipeline.grade.uniforms.uVignette!.value = frame.env.vignette;
    pipeline.grade.uniforms.uTime!.value = runtime.elapsed;
    pipeline.grade.uniforms.uUnderwater!.value = frame.env.underwater;
    pipeline.grade.uniforms.uWarmth!.value = Math.max(0, 1 - frame.env.underwater) * 0.5;
    pipeline.grade.uniforms.uGrain!.value = 0.016;
    pipeline.composer.render();
    syncInfo(gl);
  }, 1);

  return null;
}

/** Direct HDR render for the safe quality preset (no composer cost). */
function DirectRender(): null {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);

  useFrame(() => {
    gl.toneMappingExposure = frame.env.exposure;
    gl.render(scene, camera);
    syncInfo(gl);
  }, 1);

  return null;
}

const syncInfo = (gl: import("three").WebGLRenderer): void => {
  const info = gl.info.render;
  runtime.drawCalls = info.calls;
  runtime.triangles = info.triangles;
  runtime.programs = gl.info.programs?.length ?? 0;
};

export function Post(): JSX.Element {
  const quality = useUiStore((s) => s.quality);
  return quality === "safe" ? <DirectRender /> : <ComposerPipeline />;
}
