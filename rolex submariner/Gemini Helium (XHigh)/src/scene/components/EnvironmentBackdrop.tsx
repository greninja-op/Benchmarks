import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { TimelineState } from '../../timeline/types';

interface EnvironmentBackdropProps {
  timelineRef: React.MutableRefObject<TimelineState>;
  clockRef: React.MutableRefObject<number>;
}

/**
 * Procedural full-bleed background environment dome + dry studio caustic floor (Phase 01 only)
 * + underwater volumetric god-ray shafts (Phases 10-11 only).
 * v002 fix: Writes directly to `shaderMatRef.current.uniforms` inside `useFrame` so ZERO
 * stale uniforms ever leak across phases!
 */
export function EnvironmentBackdrop({ timelineRef, clockRef }: EnvironmentBackdropProps) {
  const skyMatRef = useRef<THREE.ShaderMaterial>(null);
  const floorRef = useRef<THREE.Mesh>(null);
  const floorMatRef = useRef<THREE.ShaderMaterial>(null);
  const godRayRef = useRef<THREE.Mesh>(null);
  const godRayMatRef = useRef<THREE.ShaderMaterial>(null);

  const skyUniforms = useMemo(
    () => ({
      uTop: { value: new THREE.Color('#FAFCFE') },
      uMid: { value: new THREE.Color('#EDF4F9') },
      uBottom: { value: new THREE.Color('#C4DCEB') },
      uCaustics: { value: 0.0 },
      uTime: { value: 0.0 },
    }),
    []
  );

  const floorUniforms = useMemo(
    () => ({
      uStrength: { value: 0.0 },
      uTime: { value: 0.0 },
    }),
    []
  );

  const godRayUniforms = useMemo(
    () => ({
      uStrength: { value: 0.0 },
      uTime: { value: 0.0 },
    }),
    []
  );

  useFrame(() => {
    const s = timelineRef.current;
    const t = clockRef.current;

    if (skyMatRef.current) {
      const u = skyMatRef.current.uniforms;
      u.uTop.value.set(s.environment.bgTop);
      u.uMid.value.set(s.environment.bgMid);
      u.uBottom.value.set(s.environment.bgBottom);
      u.uCaustics.value = s.water.causticsStrength;
      u.uTime.value = t;
    }

    if (floorRef.current && floorMatRef.current) {
      const show = s.environment.studioCausticStrength > 0.01;
      floorRef.current.visible = show;
      floorMatRef.current.uniforms.uStrength.value = show ? s.environment.studioCausticStrength : 0.0;
      floorMatRef.current.uniforms.uTime.value = t;
    }

    if (godRayRef.current && godRayMatRef.current) {
      const show = s.water.godRaysStrength > 0.01;
      godRayRef.current.visible = show;
      godRayMatRef.current.uniforms.uStrength.value = show ? s.water.godRaysStrength : 0.0;
      godRayMatRef.current.uniforms.uTime.value = t;
      godRayRef.current.position.y = s.watchPosition[1] + 0.032;
    }
  });

  return (
    <group name="environmentBackdrop">
      {/* Clean continuous full-sphere procedural gradient skybox */}
      <mesh renderOrder={-20} frustumCulled={false}>
        <sphereGeometry args={[1.2, 32, 24]} />
        <shaderMaterial
          ref={skyMatRef}
          side={THREE.BackSide}
          depthWrite={false}
          uniforms={skyUniforms}
          vertexShader={`
            varying vec2 vScreenUv;
            void main() {
              vec4 clip = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
              vScreenUv = clip.xy / max(0.0001, clip.w) * 0.5 + 0.5;
              gl_Position = clip;
            }
          `}
          fragmentShader={`
            uniform vec3 uTop;
            uniform vec3 uMid;
            uniform vec3 uBottom;
            uniform float uCaustics;
            uniform float uTime;
            varying vec2 vScreenUv;

            // Fine multi-layer cellular ocean caustic lattice (strictly underwater!)
            float oceanCaustic(vec2 uv, float t) {
              vec2 p = uv * vec2(11.0, 7.0);
              float d = 1.0;
              for (int i = 0; i < 3; i++) {
                float fi = float(i + 1);
                vec2 q = p * fi * 0.72 + vec2(sin(p.y * 1.4 + t * 0.45 + fi), cos(p.x * 1.3 - t * 0.35)) * 0.65;
                float cell = abs(sin(q.x) + sin(q.y));
                d = min(d, cell * 0.5 + 0.14 * (fi - 1.0));
              }
              return pow(1.0 - clamp(d, 0.0, 1.0), 4.0);
            }

            void main() {
              float h = clamp(vScreenUv.y, 0.0, 1.0);
              vec3 grad = h > 0.46
                ? mix(uMid, uTop, smoothstep(0.46, 1.0, h))
                : mix(uBottom, uMid, smoothstep(0.0, 0.46, h));

              // Subtle underwater surface shimmer & deep radial glow ONLY when uCaustics > 0
              if (uCaustics > 0.01) {
                float cTop = oceanCaustic(vScreenUv + vec2(0.0, 0.12), uTime * 0.55);
                float cBot = oceanCaustic(vScreenUv * 1.3 - vec2(0.3, 0.0), -uTime * 0.45);
                float topMask = smoothstep(0.58, 1.0, h) * 0.55;
                float botMask = (1.0 - smoothstep(0.0, 0.30, h)) * 0.35;
                grad += vec3(0.24, 0.66, 0.90) * (cTop * topMask + cBot * botMask) * uCaustics;

                float radial = 1.0 - smoothstep(0.0, 0.58, length((vScreenUv - vec2(0.5, 0.54)) * vec2(1.15, 1.0)));
                grad += vec3(0.04, 0.16, 0.28) * radial * uCaustics;
              }

              gl_FragColor = vec4(grad, 1.0);
            }
          `}
        />
      </mesh>

      {/* Dry studio soft shadow & delicate caustic light floor (Phase 01 ONLY, NO liquid!) */}
      <mesh
        ref={floorRef}
        position={[0, -0.025, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        renderOrder={-5}
        visible={false}
      >
        <planeGeometry args={[0.32, 0.22]} />
        <shaderMaterial
          ref={floorMatRef}
          transparent
          depthWrite={false}
          uniforms={floorUniforms}
          vertexShader={`
            varying vec2 vUv;
            void main() {
              vUv = uv;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `}
          fragmentShader={`
            uniform float uStrength;
            uniform float uTime;
            varying vec2 vUv;
            void main() {
              vec2 d = (vUv - 0.5) * 2.0;
              float radial = 1.0 - smoothstep(0.22, 0.95, length(d));
              // Delicate soft contact shadow directly under watch case
              float ao = exp(-dot(d * vec2(2.8, 5.5), d * vec2(2.8, 5.5)));
              // Subtle fine studio caustic light texture (ice blue on white — dry!)
              vec2 p = vUv * vec2(14.0, 10.0);
              float ridge = pow(1.0 - clamp(abs(sin(p.x + sin(p.y * 1.2 + uTime * 0.25)) + sin(p.y - cos(p.x * 1.1))) * 0.5, 0.0, 1.0), 3.0);
              vec3 col = mix(vec3(0.68, 0.80, 0.90), vec3(1.0, 1.0, 1.0), ridge * 0.8);
              col = mix(col, vec3(0.45, 0.56, 0.68), ao * 0.55);
              float alpha = (ao * 0.34 + ridge * radial * 0.16) * uStrength;
              gl_FragColor = vec4(col, alpha);
            }
          `}
        />
      </mesh>

      {/* Soft volumetric underwater god-ray cones */}
      <mesh
        ref={godRayRef}
        position={[0.02, -0.04, -0.06]}
        renderOrder={-4}
        visible={false}
      >
        <planeGeometry args={[0.38, 0.26]} />
        <shaderMaterial
          ref={godRayMatRef}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          uniforms={godRayUniforms}
          vertexShader={`
            varying vec2 vUv;
            void main() {
              vUv = uv;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `}
          fragmentShader={`
            uniform float uStrength;
            uniform float uTime;
            varying vec2 vUv;
            void main() {
              vec2 p = vUv - vec2(0.32, 1.12);
              float ang = atan(p.x, -p.y);
              float dist = length(p);
              float r1 = 0.5 + 0.5 * sin(ang * 20.0 + uTime * 0.22);
              float r2 = 0.5 + 0.5 * sin(ang * 34.0 - uTime * 0.16 + 1.2);
              float beam = pow(r1 * 0.62 + r2 * 0.38, 3.2);
              float fadeDist = (1.0 - smoothstep(0.05, 1.15, dist)) * smoothstep(0.0, 0.32, vUv.y);
              float sideFade = smoothstep(0.0, 0.22, vUv.x) * (1.0 - smoothstep(0.78, 1.0, vUv.x));
              vec3 col = vec3(0.28, 0.72, 0.98) * beam * fadeDist * sideFade * 0.28 * uStrength;
              gl_FragColor = vec4(col, length(col));
            }
          `}
        />
      </mesh>
    </group>
  );
}
