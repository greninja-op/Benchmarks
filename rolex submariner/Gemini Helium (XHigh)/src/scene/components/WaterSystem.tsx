import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { WATER_LEVEL_Y } from '../constants';
import type { TimelineState } from '../../timeline/types';

interface WaterSystemProps {
  timelineRef: React.MutableRefObject<TimelineState>;
  clockRef: React.MutableRefObject<number>;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface BubbleSeed {
  x: number;
  yOffset: number;
  z: number;
  radius: number;
  wobblePhase: number;
}

/**
 * Shared world-space water plane, translucent sculpted splash crown, expanding ripples,
 * and delicate glassy micro-bubble wake trailing around the watch (v002 fix:
 * direct shaderMaterial refs, NO horizontal bubble ceiling clamp, NO opaque white pearls!).
 */
export function WaterSystem({ timelineRef, clockRef }: WaterSystemProps) {
  const groupRef = useRef<THREE.Group>(null);
  const surfaceRef = useRef<THREE.Mesh>(null);
  const surfaceMatRef = useRef<THREE.ShaderMaterial>(null);
  const splashRef = useRef<THREE.Mesh>(null);
  const splashMatRef = useRef<THREE.ShaderMaterial>(null);
  const bubblesRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const surfaceUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uRippleStrength: { value: 0 },
      uImpactAge: { value: 0 },
      uCameraUnderwater: { value: 0 },
    }),
    []
  );

  const splashUniforms = useMemo(
    () => ({
      uStrength: { value: 0 },
      uImpactAge: { value: 0 },
    }),
    []
  );

  // Micro bubbles distributed naturally in a vertical wake trailing ABOVE and beside the descending watch
  const bubbleSeeds = useMemo<BubbleSeed[]>(() => {
    const rand = mulberry32(3001000);
    const out: BubbleSeed[] = [];
    for (let i = 0; i < 90; i++) {
      const ang = rand() * Math.PI * 2;
      const rad = 0.018 + Math.pow(rand(), 0.72) * 0.036;
      out.push({
        x: Math.cos(ang) * rad,
        yOffset: rand() * 0.068 - 0.018, // Spread across vertical wake height!
        z: Math.sin(ang) * rad * 0.65,
        radius: 0.00035 + Math.pow(rand(), 2.8) * 0.00145,
        wobblePhase: rand() * Math.PI * 2,
      });
    }
    return out;
  }, []);

  const surfaceGeo = useMemo(() => {
    const g = new THREE.PlaneGeometry(0.68, 0.52, 96, 72);
    g.rotateX(-Math.PI / 2);
    return g;
  }, []);

  // Sculpted organic rounded splash crown lobes breaking around watch entry
  const splashGeo = useMemo(() => {
    const g = new THREE.CylinderGeometry(0.032, 0.02, 0.015, 64, 8, true);
    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const a = Math.atan2(z, x);
      const topMask = THREE.MathUtils.clamp((y + 0.0075) / 0.015, 0, 1);
      const wave =
        0.5 +
        0.35 * Math.sin(a * 6 + 0.5) +
        0.22 * Math.sin(a * 11 - 0.8);
      const rScale = 1 + topMask * topMask * 0.28;
      pos.setXYZ(i, x * rScale, y + topMask * 0.0085 * Math.max(0, wave), z * rScale);
    }
    pos.needsUpdate = true;
    g.computeVertexNormals();
    return g;
  }, []);

  useFrame(() => {
    const s = timelineRef.current;
    const t = clockRef.current;

    if (!groupRef.current) return;
    groupRef.current.visible = s.water.visible;
    if (!s.water.visible) return;

    if (surfaceMatRef.current) {
      const u = surfaceMatRef.current.uniforms;
      u.uTime.value = t;
      u.uOpacity.value = s.water.planeOpacity;
      u.uRippleStrength.value = s.water.rippleStrength;
      u.uImpactAge.value = s.water.impactAge;
      u.uCameraUnderwater.value = s.water.cameraUnderwater;
    }

    if (surfaceRef.current) {
      surfaceRef.current.position.y = WATER_LEVEL_Y;
    }

    if (splashRef.current && splashMatRef.current) {
      const showSplash = s.water.splashStrength > 0.01;
      splashRef.current.visible = showSplash;
      if (showSplash) {
        const age = s.water.impactAge;
        const scaleXZ = 0.72 + age * 1.15;
        const scaleY = 0.35 + s.water.splashStrength * 1.25;
        splashRef.current.scale.set(scaleXZ, scaleY, scaleXZ);
        splashRef.current.position.set(0, WATER_LEVEL_Y + 0.008 * scaleY, 0);
        splashMatRef.current.uniforms.uStrength.value = s.water.splashStrength;
        splashMatRef.current.uniforms.uImpactAge.value = age;
      }
    }

    if (bubblesRef.current) {
      const density = s.water.bubbleDensity;
      bubblesRef.current.visible = density > 0.01;
      if (density > 0.01) {
        const age = s.water.impactAge;
        const watchY = s.watchPosition[1];
        for (let i = 0; i < bubbleSeeds.length; i++) {
          const b = bubbleSeeds[i];
          const activeRatio = i / bubbleSeeds.length;
          if (activeRatio > density) {
            dummy.scale.setScalar(0);
            dummy.position.set(0, -1, 0);
          } else {
            // Smooth staggered vertical trail spanning smoothly beneath surface (no ceiling clump!)
            const yCandidate = watchY + b.yOffset + age * 0.014;
            if (yCandidate > WATER_LEVEL_Y - 0.0025) {
              dummy.scale.setScalar(0);
              dummy.position.set(0, -1, 0);
            } else {
              const wobbleX = Math.sin(age * 9.0 + b.wobblePhase + t * 1.2) * 0.0022;
              const spread = 0.72 + age * 0.65;
              dummy.position.set(
                s.watchPosition[0] + b.x * spread + wobbleX,
                yCandidate,
                b.z * spread
              );
              const fade = density * Math.min(1, (1 - activeRatio / Math.max(0.01, density)) * 2.2);
              dummy.scale.setScalar(b.radius * (0.45 + 0.55 * fade));
            }
          }
          dummy.updateMatrix();
          bubblesRef.current.setMatrixAt(i, dummy.matrix);
        }
        bubblesRef.current.instanceMatrix.needsUpdate = true;
      }
    }
  });

  return (
    <group ref={groupRef} name="waterSystem" visible={false}>
      {/* Shared world-space animated water surface with crisp air/water horizon line */}
      <mesh ref={surfaceRef} geometry={surfaceGeo} position={[0, WATER_LEVEL_Y, 0]} renderOrder={8}>
        <shaderMaterial
          ref={surfaceMatRef}
          transparent
          side={THREE.DoubleSide}
          depthWrite={false}
          uniforms={surfaceUniforms}
          vertexShader={`
            uniform float uTime;
            uniform float uRippleStrength;
            uniform float uImpactAge;
            varying vec3 vWorldPos;
            varying float vWaveH;
            varying float vRippleRing;

            void main() {
              vec3 pos = position;
              float dist = length(pos.xz);
              float baseWave =
                sin(pos.x * 48.0 + uTime * 1.65) * 0.0005 +
                sin(pos.z * 56.0 - uTime * 1.3 + pos.x * 18.0) * 0.00038;
              float impactRing =
                sin(dist * 165.0 - uImpactAge * 18.0) *
                0.0044 *
                uRippleStrength *
                exp(-dist * 15.0);
              pos.y += baseWave * (0.65 + uRippleStrength * 1.2) + impactRing;
              vWaveH = pos.y;
              vRippleRing = abs(impactRing) * 260.0;
              vec4 wp = modelMatrix * vec4(pos, 1.0);
              vWorldPos = wp.xyz;
              gl_Position = projectionMatrix * viewMatrix * wp;
            }
          `}
          fragmentShader={`
            uniform float uTime;
            uniform float uOpacity;
            uniform float uRippleStrength;
            uniform float uCameraUnderwater;
            varying vec3 vWorldPos;
            varying float vWaveH;
            varying float vRippleRing;

            void main() {
              float dist = length(vWorldPos.xz);
              float edgeFade = 1.0 - smoothstep(0.20, 0.36, dist);
              vec3 viewDir = normalize(cameraPosition - vWorldPos);
              float fresnel = pow(1.0 - abs(viewDir.y), 2.2);

              float crest = smoothstep(0.00015, 0.0012, vWaveH) + clamp(vRippleRing * 0.52, 0.0, 0.85);
              vec3 deepWater = vec3(0.025, 0.22, 0.40);
              vec3 skyReflect = vec3(0.55, 0.76, 0.90);
              vec3 surfCol = mix(deepWater, skyReflect, fresnel * 0.28 + crest * 0.22);

              if (uCameraUnderwater > 0.05) {
                surfCol = mix(surfCol, vec3(0.06, 0.38, 0.62), uCameraUnderwater * (0.65 + crest * 0.2));
              }

              float rimFoam = smoothstep(0.28, 0.85, vRippleRing) * uRippleStrength;
              surfCol = mix(surfCol, vec3(0.92, 0.97, 1.0), rimFoam * 0.68);

              float underwaterFade = mix(1.0, 0.32, smoothstep(0.55, 1.0, uCameraUnderwater));
              float alpha = (0.72 + fresnel * 0.16 + rimFoam * 0.18) * uOpacity * edgeFade * underwaterFade;
              gl_FragColor = vec4(surfCol, clamp(alpha, 0.0, 0.92));
            }
          `}
        />
      </mesh>

      {/* Translucent sculpted splash crown ring */}
      <mesh ref={splashRef} geometry={splashGeo} visible={false} renderOrder={9}>
        <shaderMaterial
          ref={splashMatRef}
          transparent
          side={THREE.DoubleSide}
          depthWrite={false}
          uniforms={splashUniforms}
          vertexShader={`
            varying vec2 vUv;
            varying vec3 vNormal;
            void main() {
              vUv = uv;
              vNormal = normalize(normalMatrix * normal);
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `}
          fragmentShader={`
            uniform float uStrength;
            uniform float uImpactAge;
            varying vec2 vUv;
            varying vec3 vNormal;
            void main() {
              float top = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.75, 1.0, vUv.y));
              float spec = pow(max(0.0, abs(vNormal.z)), 2.5);
              vec3 col = mix(vec3(0.32, 0.72, 0.94), vec3(0.96, 0.99, 1.0), 0.55 + spec * 0.42);
              float alpha = top * uStrength * (0.52 - uImpactAge * 0.14);
              gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.68));
            }
          `}
        />
      </mesh>

      {/* Delicate glassy translucent micro-bubbles */}
      <instancedMesh ref={bubblesRef} args={[undefined, undefined, bubbleSeeds.length]} visible={false} renderOrder={11}>
        <sphereGeometry args={[1, 12, 8]} />
        <shaderMaterial
          transparent
          depthWrite={false}
          vertexShader={`
            varying vec3 vNormalView;
            varying vec3 vViewPos;
            void main() {
              vec4 mvPos = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
              vViewPos = -mvPos.xyz;
              vNormalView = normalize(normalMatrix * mat3(instanceMatrix) * normal);
              gl_Position = projectionMatrix * mvPos;
            }
          `}
          fragmentShader={`
            varying vec3 vNormalView;
            varying vec3 vViewPos;
            void main() {
              vec3 n = normalize(vNormalView);
              vec3 v = normalize(vViewPos);
              float ndotv = max(0.0, dot(n, v));
              float rim = pow(1.0 - ndotv, 2.2);
              float spec = pow(max(0.0, dot(reflect(-normalize(vec3(-0.4, 0.8, 0.5)), n), v)), 24.0);
              vec3 col = mix(vec3(0.35, 0.74, 0.96), vec3(0.95, 0.99, 1.0), rim * 0.7 + spec);
              float alpha = clamp(rim * 0.58 + spec * 0.85 + 0.06, 0.0, 0.78);
              gl_FragColor = vec4(col, alpha);
            }
          `}
        />
      </instancedMesh>
    </group>
  );
}
