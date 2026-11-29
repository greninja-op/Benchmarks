import { useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, ContactShadows } from '@react-three/drei';
import * as THREE from 'three';
import { WatchModel } from './WatchModel';
import { envAt, waterAt, lumeAt } from './timeline';

function Rig({ progressRef, timeRef }: { progressRef: React.MutableRefObject<number>; timeRef: React.MutableRefObject<number> }) {
  const { camera } = useThree();
  const cam = camera as THREE.PerspectiveCamera;
  const waterMat = useRef<THREE.ShaderMaterial>(null!);
  const splash = useRef<THREE.Group>(null!);
  const bg = useMemo(() => new THREE.Color('#F5F7FA'), []);
  const fogC = useMemo(() => new THREE.Color('#F5F7FA'), []);

  const uniforms = useMemo(() => ({
    uTime: { value: 0 }, uTurb: { value: 0 }, uDeep: { value: new THREE.Color('#0B4770') }, uShallow: { value: new THREE.Color('#9fd0ea') },
  }), []);

  useFrame((state, dt) => {
    const p = progressRef.current;
    timeRef.current += Math.min(0.05, dt);
    const t = timeRef.current;
    const env = envAt(p); const w = waterAt(p); const lume = lumeAt(p);

    bg.set(env.top); (state.scene.background as THREE.Color)?.copy?.(bg);
    state.scene.background = bg;
    state.scene.fog = new THREE.Fog(fogC.set(env.bottom).getStyle(), 1.2, 3.2 - env.fog);
    // camera path — one rig, quaternion-friendly slerp via lookAt targets
    const targets: Array<[number, THREE.Vector3, THREE.Vector3]> = [
      [0.0, new THREE.Vector3(0.12, 0.10, 0.16), new THREE.Vector3(0, 0, 0.005)],
      [0.10, new THREE.Vector3(0.02, 0.02, 0.13), new THREE.Vector3(0, 0, 0.004)],
      [0.18, new THREE.Vector3(0.10, 0.03, 0.09), new THREE.Vector3(0, 0, 0.012)],
      [0.30, new THREE.Vector3(0.05, 0.09, 0.07), new THREE.Vector3(0, 0.005, 0)],
      [0.36, new THREE.Vector3(0.16, 0.05, 0.10), new THREE.Vector3(0, 0, 0)],
      [0.49, new THREE.Vector3(-0.16, 0.05, 0.10), new THREE.Vector3(0, 0, 0)],
      [0.59, new THREE.Vector3(0.0, 0.0, 0.13), new THREE.Vector3(0, 0, 0)],
      [0.72, new THREE.Vector3(0.0, 0.0, 0.13), new THREE.Vector3(0, 0, 0)],
      [0.80, new THREE.Vector3(0.20, 0.03, 0.14), new THREE.Vector3(0, 0.05, 0)],
      [0.87, new THREE.Vector3(0.20, 0.0, 0.14), new THREE.Vector3(0, -0.1, 0)],
      [1.0, new THREE.Vector3(0.0, -0.02, 0.16), new THREE.Vector3(0, -0.02, 0)],
    ];
    let a = targets[0], b = targets[targets.length - 1];
    for (let i = 0; i < targets.length - 1; i++) if (p >= targets[i][0] && p <= targets[i + 1][0]) { a = targets[i]; b = targets[i + 1]; break; }
    const k = THREE.MathUtils.smoothstep((p - a[0]) / Math.max(1e-5, (b[0] - a[0])), 0, 1);
    const pos = a[1].clone().lerp(b[1], k); const tgt = a[2].clone().lerp(b[2], k);
    cam.position.lerp(pos, 0.12); cam.lookAt(tgt); cam.fov = 32; cam.updateProjectionMatrix();
    state.scene.traverse((o) => { if (o instanceof THREE.DirectionalLight) o.intensity = env.exposure * 2.2; });

    if (uniforms) { uniforms.uTime.value = t; uniforms.uTurb.value = w.turbulence; }
    if (splash.current) {
      splash.current.visible = w.surfaceVisible;
      splash.current.children.forEach((ring, i) => {
        const age = ((t * 0.4 + i * 0.23) % 1);
        (ring as THREE.Mesh).scale.setScalar(0.03 + age * (0.10 + w.turbulence * 0.08));
        ((ring as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = (1 - age) * 0.5 * (w.surfaceVisible ? 1 : 0);
      });
    }
    void lume;
  });

  return (
    <>
      <ambientLight intensity={0.7} />
      <directionalLight position={[0.3, 0.5, 0.4]} intensity={2.2} />
      <directionalLight position={[-0.4, -0.2, 0.3]} intensity={0.5} color="#9fc4e8" />
      <pointLight position={[0, 0.15, 0.15]} intensity={0.6} color="#fff4e0" />
      <WatchModel progressRef={progressRef} timeRef={timeRef} />
      <ContactShadows position={[0, -0.09, 0]} opacity={0.35} scale={0.4} blur={2.4} far={0.3} />
      {/* water plane */}
      <mesh ref={undefined} position={[0, -0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.4, 1.4, 1, 1]} />
        <shaderMaterial ref={waterMat} transparent args={[{ uniforms }]} vertexShader={`
          varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`}
          fragmentShader={`
          uniform float uTime,uTurb; uniform vec3 uDeep,uShallow; varying vec2 vUv;
          void main(){
            vec2 c=vUv-0.5; float r=length(c)*2.0;
            float w=sin((c.x+c.y)*40.0+uTime*2.0)*0.5+sin(r*30.0-uTime*3.0)*0.5;
            vec3 col=mix(uShallow,uDeep,smoothstep(0.0,1.0,r*0.7+uTurb*0.2));
            col+=vec3(0.25,0.4,0.5)*(w*0.08+uTurb*0.05);
            float alpha=smoothstep(1.0,0.85,r)*0.92;
            gl_FragColor=vec4(col,alpha);
          }`} />
      </mesh>
      <group ref={splash} position={[0, -0.015, 0]}>
        {Array.from({ length: 5 }).map((_, i) => (
          <mesh key={i} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.9, 1.0, 48]} />
            <meshBasicMaterial color="#dff0fa" transparent opacity={0.4} side={THREE.DoubleSide} />
          </mesh>
        ))}
      </group>
      <Environment preset="studio" />
    </>
  );
}

export function SceneCanvas({ progressRef, timeRef }: { progressRef: React.MutableRefObject<number>; timeRef: React.MutableRefObject<number> }) {
  return (
    <Canvas dpr={[1, 2]} gl={{ antialias: true, alpha: false }} camera={{ fov: 32, position: [0.12, 0.1, 0.16] }}>
      <color attach="background" args={['#F5F7FA']} />
      <Rig progressRef={progressRef} timeRef={timeRef} />
    </Canvas>
  );
}
