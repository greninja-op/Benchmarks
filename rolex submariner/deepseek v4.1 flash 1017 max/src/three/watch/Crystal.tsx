import { useFrame } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import { Group } from "three";
import type { WatchMaterials } from "../materials";
import { SPEC } from "../spec";
import { frame } from "../frameState";
import { revolve } from "./geometry";

/**
 * Sapphire crystal with a separate plano-convex Cyclops lens. The lens uses real
 * transmissive geometry (IOR 1.76) so it produces its own highlights, edge
 * distortion and Fresnel response; the date magnification itself is produced by
 * a magnified virtual-image shader in the dial assembly, documented as a
 * rasterisation approximation (see docs/MECHANICAL_ASSUMPTIONS.md).
 */
export function Crystal({ materials }: { materials: WatchMaterials }): JSX.Element {
  const group = useRef<Group>(null);

  useFrame(() => {
    if (group.current) group.current.position.z = frame.assembly.frontOpen * 0.058;
  });

  // Sapphire is almost flat on a Submariner — keep the dome very shallow so the
  // dial stays crisp while the edge still catches a real highlight.
  const crystalProfile: readonly (readonly [number, number])[] = [
    [0.01588, 0.00022],
    [0.01584, 0.00052],
    [0.01576, 0.00086],
    [0.01558, 0.00112],
    [0.0152, 0.00126],
    [0.012, 0.00131],
    [0, 0.001325],
  ];

  const crystalGeometry = (() => {
    const geo = revolve(crystalProfile, 256);
    return geo;
  })();

  const cyclopsProfile: readonly (readonly [number, number])[] = [
    [0.00425, -0.00005],
    [0.00425, 0.00018],
    [0.0041, 0.00038],
    [0.0037, 0.00062],
    [0.0031, 0.00084],
    [0.0023, 0.00102],
    [0.0013, 0.00114],
    [0, 0.00119],
    [0, 0.00002],
  ];
  const cyclopsGeometry = revolve(cyclopsProfile, 128);
  cyclopsGeometry.translate(SPEC.cyclops.x, SPEC.cyclops.y, 0.00186);

  useEffect(
    () => () => {
      crystalGeometry.dispose();
      cyclopsGeometry.dispose();
    },
    [crystalGeometry, cyclopsGeometry],
  );

  return (
    <group ref={group} name="crystalAssembly" userData={{ componentId: "crystal" }}>
      <mesh geometry={crystalGeometry} material={materials.sapphire} renderOrder={6} />
      <mesh
        geometry={cyclopsGeometry}
        material={materials.sapphireLens}
        renderOrder={7}
        userData={{ componentId: "cyclops" }}
      />
    </group>
  );
}

