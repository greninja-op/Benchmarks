import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { DoubleSide, Mesh, MeshBasicMaterial, PlaneGeometry } from "three";
import { makeRadialAlphaTexture } from "./textures";
import { frame } from "./frameState";

/**
 * A soft contact shadow for the engineering studio. This is not a simulation of
 * global illumination — it is a carefully graded radial falloff that grounds the
 * floating assembly on the white technical floor.
 */
export function GroundShadow(): JSX.Element {
  const mesh = useRef<Mesh>(null);
  const texture = useMemo(() => makeRadialAlphaTexture(512), []);
  const material = useMemo(
    () =>
      new MeshBasicMaterial({
        map: texture,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: DoubleSide,
        color: "#5b6a78",
        toneMapped: false,
      }),
    [texture],
  );
  const geometry = useMemo(() => new PlaneGeometry(0.34, 0.34), []);

  useFrame(() => {
    const m = mesh.current;
    if (!m) return;
    const shadow = frame.env.groundShadow;
    material.opacity = shadow * 0.65;
    m.visible = shadow > 0.005;
    m.position.set(0, -0.086, -0.005);
    m.rotation.set(-Math.PI / 2, 0, 0);
    const s = 0.6 + shadow * 0.4;
    m.scale.set(s, s, s);
  }, -60);

  return <mesh ref={mesh} geometry={geometry} material={material} renderOrder={-10} name="ground-shadow" />;
}
