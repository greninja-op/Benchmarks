import { ContactShadows } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, type MutableRefObject } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { clamp01, environmentColor, range, smooth, underwaterAmount, waterAmount } from './timeline';

const waterVertex = /* glsl */ `
  uniform float uTime;
  varying vec3 vWorld;
  varying vec3 vNormalW;
  void main() {
    vec3 p = position;
    float wave = sin(p.x * 42.0 + uTime * 0.8) * 0.0012;
    wave += sin(p.y * 31.0 - uTime * 0.63) * 0.0009;
    wave += sin((p.x + p.y) * 73.0 + uTime * 1.2) * 0.00035;
    p.z += wave;
    vec4 world = modelMatrix * vec4(p, 1.0);
    vWorld = world.xyz;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const waterFragment = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  varying vec3 vWorld;
  varying vec3 vNormalW;
  void main() {
    vec3 dx = dFdx(vWorld);
    vec3 dy = dFdy(vWorld);
    vec3 normal = normalize(cross(dx, dy));
    if (normal.y < 0.0) normal = -normal;
    vec3 viewDir = normalize(cameraPosition - vWorld);
    float fresnel = pow(1.0 - max(dot(viewDir, normal), 0.0), 3.0);
    vec3 reflected = reflect(-viewDir, normal);
    vec3 sky = mix(vec3(0.68, 0.85, 0.93), vec3(0.015, 0.19, 0.32), smoothstep(-0.2, 0.65, reflected.y));
    float ripple = sin(vWorld.x * 95.0 + uTime * 0.8 + sin(vWorld.z * 53.0)) * 0.018;
    vec3 water = mix(vec3(0.015, 0.25, 0.43), vec3(0.02, 0.43, 0.64), ripple + 0.5);
    vec3 color = mix(water, sky, 0.24 + fresnel * 0.68);
    gl_FragColor = vec4(color, uOpacity * (0.77 + fresnel * 0.2));
  }
`;

const causticVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const causticFragment = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  varying vec2 vUv;
  float pattern(vec2 p) {
    float a = sin(p.x * 7.0 + sin(p.y * 5.0 + uTime * 0.35));
    float b = sin(p.y * 9.0 + sin(p.x * 6.0 - uTime * 0.28));
    float c = sin((p.x + p.y) * 8.0 + uTime * 0.22);
    return pow(max(0.0, 1.0 - abs(a + b + c) * 0.42), 5.0);
  }
  void main() {
    float c = pattern(vUv * 5.0);
    float fade = smoothstep(0.0, 0.22, vUv.x) * smoothstep(0.0, 0.22, 1.0 - vUv.x);
    fade *= smoothstep(0.0, 0.18, vUv.y) * smoothstep(0.0, 0.18, 1.0 - vUv.y);
    gl_FragColor = vec4(vec3(0.43, 0.82, 1.0) * c * fade, c * fade * uOpacity);
  }
`;

function Water({ progress, elapsed }: { progress: MutableRefObject<number>; elapsed: MutableRefObject<number> }) {
  const surface = useRef<THREE.ShaderMaterial>(null);
  const splash = useRef<THREE.Group>(null);
  const rippleRefs = useRef<THREE.Mesh[]>([]);
  const bubbles = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const seeds = useMemo(() => {
    let seed = 126613;
    const random = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    return Array.from({ length: 90 }, () => ({ x: random(), y: random(), z: random(), phase: random() }));
  }, []);
  const waterY = -0.095;

  useFrame(() => {
    const p = progress.current;
    const visibility = waterAmount(p);
    if (surface.current) {
      const surfaceVisibility = visibility * (1 - smooth(range(p, 0.90, 0.94)));
      surface.current.uniforms.uTime.value = elapsed.current;
      surface.current.uniforms.uOpacity.value = surfaceVisibility;
      surface.current.visible = surfaceVisibility > 0.002;
    }
    const impact = range(p, 0.815, 0.87);
    if (splash.current) {
      splash.current.visible = p > 0.815 && p < 0.94 && visibility > 0.1;
      splash.current.children.forEach((child, i) => {
        const seed = seeds[i % 28];
        const angle = (i / 28) * Math.PI * 2;
        const radial = 0.012 + impact * (0.025 + seed.x * 0.065);
        child.position.set(Math.cos(angle) * radial, Math.sin(impact * Math.PI) * (0.012 + seed.y * 0.035) - impact * impact * 0.025, Math.sin(angle) * radial);
        const scale = (1 - impact * 0.72) * (0.45 + seed.z * 0.8);
        child.scale.setScalar(Math.max(0.02, scale));
      });
    }
    rippleRefs.current.forEach((ring, i) => {
      if (!ring) return;
      const local = clamp01(impact * 1.35 - i * 0.14);
      ring.scale.setScalar(0.015 + local * (0.13 + i * 0.025));
      (ring.material as THREE.MeshBasicMaterial).opacity = visibility * (1 - local) * 0.48;
      ring.visible = p > 0.817 && p < 0.96 && local > 0;
    });
    if (bubbles.current) {
      const bubbleVisibility = smooth(range(p, 0.818, 0.835)) * (1 - smooth(range(p, 0.92, 0.965)));
      bubbles.current.visible = bubbleVisibility > 0.01;
      seeds.forEach((seed, i) => {
        const age = (seed.phase + elapsed.current * (0.018 + seed.z * 0.025)) % 1;
        const angle = seed.x * Math.PI * 2;
        const radius = 0.015 + seed.y * 0.07;
        dummy.position.set(
          Math.cos(angle + age) * radius,
          waterY - age * 0.19 - seed.z * 0.025,
          Math.sin(angle + age) * radius,
        );
        const size = (0.00045 + seed.z * 0.0013) * bubbleVisibility;
        dummy.scale.setScalar(size);
        dummy.updateMatrix();
        bubbles.current!.setMatrixAt(i, dummy.matrix);
      });
      bubbles.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group name="WaterSystem" userData={{ ior: 1.333, surface: 'shared world-space plane', simulation: 'deterministic scroll and seeded ambient particles' }}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, waterY, 0]} receiveShadow>
        <planeGeometry args={[2.4, 2.4, 96, 96]} />
        <shaderMaterial
          ref={surface}
          vertexShader={waterVertex}
          fragmentShader={waterFragment}
          uniforms={{ uTime: { value: 0 }, uOpacity: { value: 0 } }}
          transparent
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      <group ref={splash} position={[0, waterY, 0]}>
        {Array.from({ length: 28 }, (_, i) => (
          <mesh key={i}>
            <sphereGeometry args={[0.0045, 10, 8]} />
            <meshPhysicalMaterial color="#b9e6f3" transparent opacity={0.66} roughness={0.12} metalness={0.05} depthWrite={false} />
          </mesh>
        ))}
        <mesh position={[0, 0.008, 0]}>
          <cylinderGeometry args={[0.043, 0.018, 0.026, 40, 1, true]} />
          <meshPhysicalMaterial color="#a8dcea" transparent opacity={0.30} roughness={0.15} metalness={0.05} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
      </group>
      {[0, 1, 2].map((i) => (
        <mesh
          key={i}
          ref={(node) => { if (node) rippleRefs.current[i] = node; }}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, waterY + 0.0015 + i * 0.0003, 0]}
        >
          <torusGeometry args={[1, 0.018, 6, 128]} />
          <meshBasicMaterial color="#b5e5ef" transparent opacity={0} depthWrite={false} />
        </mesh>
      ))}
      <instancedMesh ref={bubbles} args={[undefined, undefined, 90]} frustumCulled={false}>
        <sphereGeometry args={[1, 10, 8]} />
          <meshPhysicalMaterial color="#c8eff7" transparent opacity={0.38} roughness={0.08} metalness={0.05} depthWrite={false} />
      </instancedMesh>
    </group>
  );
}

function CausticLight({ progress, elapsed }: { progress: MutableRefObject<number>; elapsed: MutableRefObject<number> }) {
  const material = useRef<THREE.ShaderMaterial>(null);
  const group = useRef<THREE.Group>(null);
  useFrame(() => {
    const p = progress.current;
    const opacity = p > 0.80
      ? smooth(range(p, 0.82, 0.88)) * 0.42
      : pulseSafe(p, 0.10, 0.30) * 0.055;
    if (material.current) {
      material.current.uniforms.uTime.value = elapsed.current;
      material.current.uniforms.uOpacity.value = opacity;
      material.current.visible = opacity > 0.002;
    }
    if (group.current) group.current.position.y = p > 0.8 ? -0.11 : -0.01;
  });
  return (
    <group ref={group}>
      <mesh position={[0, -0.015, -0.065]}>
        <planeGeometry args={[0.32, 0.24]} />
        <shaderMaterial
          ref={material}
          vertexShader={causticVertex}
          fragmentShader={causticFragment}
          uniforms={{ uTime: { value: 0 }, uOpacity: { value: 0 } }}
          transparent
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

function pulseSafe(p: number, start: number, end: number) {
  return smooth(range(p, start, start + 0.025)) * (1 - smooth(range(p, end - 0.025, end)));
}

function SceneEnvironment({ progress, elapsed }: { progress: MutableRefObject<number>; elapsed: MutableRefObject<number> }) {
  const { scene, gl } = useThree();
  const background = useMemo(() => new THREE.Color(), []);
  const environmentTarget = useMemo(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const target = pmrem.fromScene(room, 0.04);
    room.dispose();
    pmrem.dispose();
    return target;
  }, [gl]);
  useEffect(() => () => environmentTarget.dispose(), [environmentTarget]);
  scene.environment = environmentTarget.texture;
  const key = useRef<THREE.DirectionalLight>(null);
  const rim = useRef<THREE.SpotLight>(null);
  const underwaterLight = useRef<THREE.PointLight>(null);

  useFrame(() => {
    const p = progress.current;
    background.copy(environmentColor(p));
    scene.background = background;
    if (scene.fog) {
      const fog = scene.fog as THREE.FogExp2;
      fog.color.copy(background);
      fog.density = underwaterAmount(p) * 0.72 + (p > 0.36 && p < 0.59 ? 0.02 : 0);
    }
    const dark = smooth(range(p, 0.60, 0.67)) * (1 - smooth(range(p, 0.71, 0.75)));
    const under = underwaterAmount(p);
    if (key.current) key.current.intensity = THREE.MathUtils.lerp(4.2, 0.55, dark) * THREE.MathUtils.lerp(1, 0.62, under);
    if (rim.current) {
      rim.current.intensity = THREE.MathUtils.lerp(75, 28, dark) * THREE.MathUtils.lerp(1, 0.65, under);
      rim.current.color.set(p > 0.80 ? '#8ed8ef' : '#fff1d0');
    }
    if (underwaterLight.current) underwaterLight.current.intensity = under * 6;
    scene.environmentIntensity = THREE.MathUtils.lerp(1.25, 0.28, dark) * THREE.MathUtils.lerp(1, 0.72, under);
    gl.toneMappingExposure = THREE.MathUtils.lerp(1.10, 0.84, dark) * THREE.MathUtils.lerp(1, 0.91, under);
  });

  return (
    <>
      <fogExp2 attach="fog" args={['#f7f8fa', 0]} />
      <hemisphereLight args={['#dff3ff', '#15202b', 1.3]} />
      <directionalLight ref={key} position={[0.07, 0.12, 0.10]} intensity={4.2} castShadow shadow-mapSize={[1024, 1024]} shadow-camera-near={0.01} shadow-camera-far={0.5} shadow-camera-left={-0.15} shadow-camera-right={0.15} shadow-camera-top={0.15} shadow-camera-bottom={-0.15} shadow-bias={-0.0002} />
      <spotLight ref={rim} position={[-0.08, 0.06, -0.07]} angle={0.52} penumbra={0.8} intensity={75} distance={0.8} decay={2} />
      <pointLight ref={underwaterLight} position={[0.04, 0.02, 0.08]} color="#6ac9ec" intensity={0} distance={0.6} decay={2} />
      <ContactShadows position={[0, -0.104, 0]} opacity={0.24} scale={0.35} blur={2.8} far={0.2} resolution={512} color="#10283b" frames={1} />
      <CausticLight progress={progress} elapsed={elapsed} />
      <Water progress={progress} elapsed={elapsed} />
    </>
  );
}

export function Rendering({ progress, elapsed, children }: { progress: MutableRefObject<number>; elapsed: MutableRefObject<number>; children: React.ReactNode }) {
  return (
    <>
      <SceneEnvironment progress={progress} elapsed={elapsed} />
      {children}
    </>
  );
}
