import { Environment, Lightformer } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useMemo } from "react";
import { Color, DirectionalLight, FogExp2 } from "three";
import { frame } from "./frameState";

/**
 * Studio light rig + procedural HDR-style environment.
 *
 * The environment is built from lightformers rather than a downloaded HDRI, so
 * the site is fully self-contained and deterministic. Colours and intensities
 * are driven by the master timeline; `scene.environmentIntensity` fades the
 * reflections through the navy and black environments without ever swapping the
 * watch or its materials.
 */
export function StudioLighting(): JSX.Element {
  const scene = useThree((s) => s.scene);
  const key = useMemo(() => new DirectionalLight(new Color("#FFF6EC"), 2), []);
  const fill = useMemo(() => new DirectionalLight(new Color("#CFE3F4"), 1), []);
  const rim = useMemo(() => new DirectionalLight(new Color("#FFC978"), 1), []);
  const fog = useMemo(() => new FogExp2(new Color("#031B2C"), 0), []);

  useFrame(() => {
    const env = frame.env;
    key.color.copy(env.keyColor);
    key.intensity = env.keyIntensity * 0.6;
    fill.color.copy(env.fillColor);
    fill.intensity = env.fillIntensity * 0.55;
    rim.color.copy(env.rimColor);
    rim.intensity = env.rimIntensity * 0.55;
    key.position.set(0.09, 0.14, 0.1);
    fill.position.set(-0.14, 0.03, 0.09);
    rim.position.set(0.04, -0.07, -0.15);
    scene.environmentIntensity = env.envIntensity;
    scene.backgroundIntensity = 1;
    fog.color.copy(env.fogColor);
    fog.density = env.fogDensity;
    scene.fog = env.fogDensity > 0.001 ? fog : null;
  }, -70);

  return (
    <>
      <ambientLight intensity={0.08} color="#dfeaf3" />
      <primitive object={key} />
      <primitive object={fill} />
      <primitive object={rim} />
      <Environment resolution={256} frames={1} background={false}>
        {/* large overhead softbox */}
        <Lightformer form="rect" intensity={2.2} color="#ffffff" position={[0, 2.4, 0.4]} scale={[3.4, 1.7, 1]} rotation={[Math.PI / 2, 0, 0]} />
        {/* left cool strip */}
        <Lightformer form="rect" intensity={1.4} color="#dcecff" position={[-2.2, 0.4, 0.9]} scale={[0.55, 1.8, 1]} rotation={[0, Math.PI / 2, 0]} />
        {/* right warm strip â€” reads as gold light on the case flank */}
        <Lightformer form="rect" intensity={1.7} color="#ffdda6" position={[2.2, 0.7, 0.4]} scale={[0.5, 1.6, 1]} rotation={[0, -Math.PI / 2, 0]} />
        {/* rear softbox — must face the origin so the caseback-side metals read */}
        <Lightformer form="rect" intensity={1.8} color="#ffffff" position={[0.6, 0.5, -2.6]} scale={[4.0, 2.4, 1]} rotation={[0, 0, 0]} />
        <Lightformer form="rect" intensity={1.1} color="#eef6ff" position={[-1.9, 0.3, -1.4]} scale={[1.6, 2.2, 1]} rotation={[0, 0.7, 0]} />
        <Lightformer form="rect" intensity={0.9} color="#ffffff" position={[1.9, -0.4, -1.0]} scale={[1.4, 2.0, 1]} rotation={[0, -0.7, 0]} />
        {/* front fill card */}
        <Lightformer form="rect" intensity={0.75} color="#e9f3fa" position={[0, -0.2, 2.4]} scale={[3.2, 1.8, 1]} rotation={[0, 0, 0]} />
        {/* soft gradient dome */}
        <Lightformer form="circle" intensity={0.9} color="#a8c8e2" position={[0, 1.4, 1.6]} scale={[3, 3, 1]} rotation={[0, 0, 0]} />
      </Environment>
    </>
  );
}


