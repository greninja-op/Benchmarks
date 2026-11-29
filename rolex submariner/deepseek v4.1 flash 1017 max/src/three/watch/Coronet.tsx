import { useMemo } from "react";
import type { WatchMaterials } from "../materials";
import { extrudeCentered } from "./geometry";
import { Shape } from "three";

/**
 * The five-point Rolex coronet, modelled as a small gold relief from primitives
 * so that it catches real light instead of reading as printed artwork. Used on
 * the dial (12 o'clock) and on the winding crown.
 */
export interface CoronetProps {
  materials: WatchMaterials;
  scale?: number;
  depth?: number;
}

export function Coronet({ materials, scale = 1, depth = 0.00022 }: CoronetProps): JSX.Element {
  const scaleVec: [number, number, number] = [scale, scale, 1];
  const prongs = useMemo(() => {
    // x offset, height, tilt (radians), tip radius
    return [
      [-0.00128, 0.00072, -0.42, 0.000135],
      [-0.00074, 0.00118, -0.22, 0.00015],
      [0.0, 0.00162, 0.0, 0.00017],
      [0.00074, 0.00118, 0.22, 0.00015],
      [0.00128, 0.00072, 0.42, 0.000135],
    ] as const;
  }, []);

  const base = useMemo(() => {
    const shape = new Shape();
    shape.absellipse(0, 0, 0.00152, 0.00046, 0, Math.PI * 2);
    return extrudeCentered(shape, 0.00032 * scale, { bevel: 0.00006 * scale, curveSegments: 24 });
  }, [scale]);

  return (
    <group scale={scaleVec} name="coronet">
      <mesh geometry={base} material={materials.goldPolished} position={[0, -0.00058, depth * 0.5]} />
      {prongs.map(([x, height, tilt, tip], i) => (
        <group key={i} position={[x, -0.0003, depth * 0.5]}>
          <mesh
            position={[0, height / 2, 0]}
            rotation={[0, 0, tilt]}
            material={materials.goldPolished}
          >
            <cylinderGeometry args={[tip * 0.62, 0.00024, height, 10, 1]} />
          </mesh>
          <mesh position={[Math.sin(tilt) * height * -0.3, height + 0.0001, 0]} material={materials.goldPolished}>
            <sphereGeometry args={[tip, 12, 10]} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, -0.0001, depth * 0.35]} material={materials.goldPolished}>
        <boxGeometry args={[0.00224, 0.00028, 0.00016]} />
      </mesh>
    </group>
  );
}
