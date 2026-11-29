import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Group,
  Points,
  PointsMaterial,
  ShaderMaterial,
} from "three";
import { mulberry32 } from "../../core/math";
import { frame } from "../frameState";

/**
 * Marine snow / dust motes. Seeded and deterministic: the particle field is a
 * pure function of the elapsed clock and timeline progress, so reversing the
 * scroll never leaves inconsistent particles behind.
 */
export function Motes(): JSX.Element {
  const group = useRef<Group>(null);
  const count = 420;
  const geometry = useMemo(() => {
    const rng = mulberry32(1337);
    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (rng() - 0.5) * 0.5;
      positions[i * 3 + 1] = (rng() - 0.5) * 0.4;
      positions[i * 3 + 2] = (rng() - 0.5) * 0.5;
      sizes[i] = 0.4 + rng() * 1.4;
    }
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(positions, 3));
    g.setAttribute("aSize", new BufferAttribute(sizes, 1));
    return g;
  }, []);

  const material = useMemo(
    () =>
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        side: DoubleSide,
        uniforms: {
          uTime: { value: 0 },
          uOpacity: { value: 0 },
          uColor: { value: new Color("#bfe4ff") },
          uPixelRatio: { value: 1 },
        },
        vertexShader: /* glsl */ `
          attribute float aSize;
          varying float vAlpha;
          uniform float uTime;
          uniform float uPixelRatio;
          void main() {
            vec3 p = position;
            p.y += sin(uTime * 0.11 + position.x * 8.0) * 0.006;
            p.x += cos(uTime * 0.07 + position.z * 6.0) * 0.004;
            vec4 mv = modelViewMatrix * vec4(p, 1.0);
            gl_Position = projectionMatrix * mv;
            gl_PointSize = aSize * uPixelRatio * (0.8 / max(0.05, -mv.z));
            vAlpha = smoothstep(0.5, 0.0, abs(p.y) * 2.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uOpacity;
          uniform vec3 uColor;
          varying float vAlpha;
          void main() {
            vec2 d = gl_PointCoord - 0.5;
            float r = length(d);
            float alpha = smoothstep(0.5, 0.05, r) * uOpacity * vAlpha;
            if (alpha < 0.003) discard;
            gl_FragColor = vec4(uColor, alpha);
          }
        `,
      }),
    [],
  );

  useFrame(({ gl }) => {
    const g = group.current;
    if (!g) return;
    const amount = frame.env.motes;
    g.visible = amount > 0.01;
    material.uniforms.uOpacity!.value = amount * 0.55;
    material.uniforms.uTime!.value = frame.ambient;
    material.uniforms.uPixelRatio!.value = gl.getPixelRatio();
    g.position.z = -0.03;
  }, -40);

  return (
    <group ref={group} name="motes">
      <points geometry={geometry} material={material} frustumCulled={false} />
    </group>
  );
}

void Points;
void PointsMaterial;
void useRef;

