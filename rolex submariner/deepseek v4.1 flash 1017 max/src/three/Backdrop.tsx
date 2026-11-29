import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { BackSide, Color, ShaderMaterial } from "three";
import { frame } from "./frameState";

/**
 * The complete environment backdrop for all five environment states. Rendered as
 * a huge inverted sphere that follows the camera, shaded procedurally with
 * gradients, soft studio glow, projected caustic light and underwater shafts.
 * There is no static background photograph anywhere in the experience.
 */
const vertexShader = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const fragmentShader = /* glsl */ `
  varying vec3 vDir;
  uniform vec3 uTop;
  uniform vec3 uBottom;
  uniform vec3 uGlow;
  uniform float uCaustic;
  uniform float uShafts;
  uniform float uUnderwater;
  uniform float uTime;
  uniform float uVignette;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.55;
    for (int i = 0; i < 4; i++) {
      v += noise(p) * a;
      p *= 2.03;
      a *= 0.52;
    }
    return v;
  }

  float caustic(vec2 uv, float t) {
    vec2 p = uv * 1.4;
    float acc = 0.0;
    float amp = 0.6;
    for (int i = 0; i < 3; i++) {
      float fi = float(i);
      p = mat2(0.82, -0.57, 0.57, 0.82) * p * 1.7
        + vec2(sin(t * 0.06 + fi * 1.7), cos(t * 0.05 + fi * 2.3)) * 0.6;
      float band = sin(p.x * 3.1 + sin(p.y * 2.0 + t * 0.13));
      float band2 = sin(p.y * 2.6 + sin(p.x * 2.4 - t * 0.1));
      acc += pow(0.5 + 0.5 * band * band2, 2.4) * amp;
      amp *= 0.6;
    }
    return acc;
  }

  void main() {
    vec3 dir = normalize(vDir);
    float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);

    // vertical gradient with a soft horizon
    vec3 col = mix(uBottom, uTop, smoothstep(0.06, 0.86, h));

    // large soft illumination behind the product
    float glow = pow(clamp(1.0 - abs(dir.y - 0.06) * 1.9, 0.0, 1.0), 2.4);
    float side = pow(clamp(1.0 - abs(dir.x) * 2.4, 0.0, 1.0), 3.2);
    col += uGlow * (glow * 0.22 + side * 0.05);

    // project a faint caustic-like pattern in the studio environment
    vec2 p = dir.xz / max(0.12, abs(dir.y) + 0.32);
    float c = caustic(p * 2.2, uTime * 0.75);
    col += vec3(0.72, 0.86, 0.96) * c * uCaustic * (0.16 + 0.4 * uUnderwater);

    // underwater: volumetric light shafts falling from the surface
    if (uShafts > 0.001) {
      float angle = atan(dir.z, dir.x);
      float shaft = pow(0.5 + 0.5 * sin(angle * 9.0 + fbm(vec2(angle * 2.2, dir.y * 3.0 + uTime * 0.05)) * 2.4), 5.0);
      float fall = smoothstep(-0.5, 0.85, dir.y) * (1.0 - smoothstep(0.55, 1.0, dir.y));
      col += vec3(0.42, 0.76, 0.92) * shaft * fall * uShafts * 0.32;
      // crumbling surface glow near the top
      col += vec3(0.2, 0.5, 0.66) * smoothstep(0.6, 1.0, h) * uUnderwater * 0.35;
    }

    // dither to kill gradient banding
    col += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
    gl_FragColor = vec4(col, 1.0);
  }
`;

export function Backdrop(): JSX.Element {
  const mesh = useRef<import("three").Mesh>(null);
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader,
        fragmentShader,
        side: BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          uTop: { value: new Color("#F7F8FA") },
          uBottom: { value: new Color("#DCE8F2") },
          uGlow: { value: new Color("#FFFFFF") },
          uCaustic: { value: 0.15 },
          uShafts: { value: 0 },
          uUnderwater: { value: 0 },
          uTime: { value: 0 },
          uVignette: { value: 0.2 },
        },
      }),
    [],
  );

  useFrame(({ camera }) => {
    const m = mesh.current;
    if (!m) return;
    m.position.copy(camera.position);
    m.rotation.set(0, 0, 0);
    const u = material.uniforms;
    u.uTop!.value.copy(frame.env.bgTop);
    u.uBottom!.value.copy(frame.env.bgBottom);
    u.uGlow!.value.copy(frame.env.bgGlow);
    u.uCaustic!.value = frame.env.wallCaustic;
    u.uShafts!.value = frame.env.wallShafts;
    u.uUnderwater!.value = frame.env.underwater;
    u.uTime!.value = frame.ambient;
    u.uVignette!.value = frame.env.vignette;
  }, -80);

  return (
    <mesh ref={mesh} renderOrder={-1000} frustumCulled={false} name="backdrop">
      <sphereGeometry args={[4, 48, 32]} />
      <primitive object={material} attach="material" />
    </mesh>
  );
}
