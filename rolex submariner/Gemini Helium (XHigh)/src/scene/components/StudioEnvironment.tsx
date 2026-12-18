import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import type { TimelineState } from '../../timeline/types';

interface StudioEnvironmentProps {
  timelineRef: React.MutableRefObject<TimelineState>;
}

/**
 * Calibrated high-contrast luxury photography softbox dome (v003):
 * Deep slate cyclorama (#2A3542) eliminates washed-out pale steel/gold while preventing
 * pitch-black voids — producing liquid brushed silver 904L Oystersteel, rich warm
 * 18 ct honey-yellow gold, and deep cobalt sapphire blue across all lighting moods.
 */
export function StudioEnvironment({ timelineRef }: StudioEnvironmentProps) {
  const keyRef = useRef<THREE.DirectionalLight>(null);
  const fillRef = useRef<THREE.DirectionalLight>(null);
  const rimRef = useRef<THREE.DirectionalLight>(null);
  const hemiRef = useRef<THREE.HemisphereLight>(null);
  const underRef = useRef<THREE.DirectionalLight>(null);

  useFrame(({ scene, gl }) => {
    const s = timelineRef.current;
    gl.toneMappingExposure = s.environment.exposure;
    scene.environmentIntensity = s.environment.envIntensity;

    if (keyRef.current) keyRef.current.intensity = s.environment.keyIntensity;
    if (fillRef.current) fillRef.current.intensity = s.environment.fillIntensity;
    if (rimRef.current) rimRef.current.intensity = s.environment.rimIntensity;
    if (hemiRef.current) {
      hemiRef.current.intensity =
        s.environment.envIntensity * (s.mechanical.lumeIntensity > 0.3 ? 0.14 : 0.48);
    }
    if (underRef.current) {
      underRef.current.intensity = s.water.causticsStrength * 0.9;
    }
  });

  return (
    <>
      <hemisphereLight ref={hemiRef} args={['#EDF4FA', '#425264', 0.48]} />

      {/* Main studio key light with tight metric shadow frustum */}
      <directionalLight
        ref={keyRef}
        position={[0.085, 0.13, 0.12]}
        intensity={1.55}
        color="#FFFBF2"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-near={0.02}
        shadow-camera-far={0.45}
        shadow-camera-left={-0.11}
        shadow-camera-right={0.11}
        shadow-camera-top={0.11}
        shadow-camera-bottom={-0.11}
        shadow-bias={-0.00025}
        shadow-normalBias={0.0006}
      />

      {/* Restrained cool fill keeping brushed metal shadows sculpted */}
      <directionalLight
        ref={fillRef}
        position={[-0.12, 0.04, 0.09]}
        intensity={0.58}
        color="#C9E2FA"
      />

      {/* Crisp hard rim light defining crown flutes & scalloped gold bezel edge */}
      <directionalLight
        ref={rimRef}
        position={[0.09, 0.06, -0.14]}
        intensity={1.25}
        color="#FFFFFF"
      />

      {/* Ocean caustic top-bounce light underwater */}
      <directionalLight
        ref={underRef}
        position={[-0.04, 0.18, 0.05]}
        intensity={0}
        color="#4AC5FF"
      />

      {/* High-contrast luxury watch-photography softbox tent (v003 calibrated) */}
      <Environment resolution={256} frames={1}>
        {/* Deep slate-blue ambient cyclorama (rich metallic darks without dead black!) */}
        <mesh scale={36}>
          <sphereGeometry args={[1, 24, 16]} />
          <meshBasicMaterial color="#344252" side={THREE.BackSide} />
        </mesh>

        {/* Overhead silk softbox key */}
        <Lightformer
          form="rect"
          intensity={1.85}
          color="#FFFFFF"
          position={[0, 10, 2]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[22, 12, 1]}
        />
        {/* Crisp front studio bounce card (gives gold crown face a warm satin gradient!) */}
        <Lightformer
          form="rect"
          intensity={0.95}
          color="#EBF2F8"
          position={[0, 2, 12]}
          rotation={[0, Math.PI, 0]}
          scale={[16, 10, 1]}
        />
        {/* Side right warm gold kicker strip */}
        <Lightformer
          form="rect"
          intensity={1.65}
          color="#FFEAC0"
          position={[12, 2.5, 4]}
          rotation={[0, -Math.PI / 2, 0]}
          scale={[10, 14, 1]}
        />
        {/* Side left cool silver specular strip */}
        <Lightformer
          form="rect"
          intensity={1.5}
          color="#DCECFB"
          position={[-12, 2.5, 4]}
          rotation={[0, Math.PI / 2, 0]}
          scale={[10, 14, 1]}
        />
        {/* Rear reflection card separating bracelet & rear movement bridges */}
        <Lightformer
          form="rect"
          intensity={1.2}
          color="#D6E5F4"
          position={[0, 3, -12]}
          rotation={[0, 0, 0]}
          scale={[18, 12, 1]}
        />
        {/* Ground studio dark bounce */}
        <Lightformer
          form="rect"
          intensity={0.32}
          color="#283644"
          position={[0, -10, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[26, 26, 1]}
        />
        {/* Crisp negative-fill flags carving true Rolex metallic luxury ribbons */}
        <Lightformer
          form="rect"
          intensity={0.08}
          color="#0F1822"
          position={[-5.2, 0, 10.5]}
          rotation={[0, 0.42, 0]}
          scale={[2.6, 20, 1]}
        />
        <Lightformer
          form="rect"
          intensity={0.08}
          color="#0F1822"
          position={[5.2, 0, 10.5]}
          rotation={[0, -0.42, 0]}
          scale={[2.6, 20, 1]}
        />
      </Environment>
    </>
  );
}
