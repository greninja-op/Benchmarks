import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { BufferAttribute, BufferGeometry, Group, Shape } from "three";
import type { WatchMaterials } from "../materials";
import { SPEC } from "../spec";
import { frame } from "../frameState";
import { extrudeCentered } from "./geometry";
import { Coronet } from "./Coronet";

/**
 * Triplock screw-down crown: fluted 18 ct yellow-gold head, domed coronet face,
 * polished neck, threaded steel tube and sealing gaskets. The head translates
 * along the crown axis and rotates around it, exactly as the mechanism requires.
 */

/** Fluted crown head generated as a radial grid along the X axis. */
const flutedCrownHead = (radius: number, length: number, flutes: number, depth: number): BufferGeometry => {
  const segments = 480;
  const rows = 18;
  const vertices: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    const flute = Math.pow(Math.abs(Math.sin((a * flutes) / 2)), 0.62);
    for (let r = 0; r <= rows; r++) {
      const t = r / rows;
      // profile along X: rounded rear shoulder, straight barrel, domed front
      let rr = radius - depth * flute;
      let x = -length / 2 + t * length;
      if (t < 0.08) {
        const k = t / 0.08;
        rr *= 0.82 + 0.18 * Math.sin((k * Math.PI) / 2);
      } else if (t > 0.9) {
        const k = (t - 0.9) / 0.1;
        rr *= Math.cos((k * Math.PI) / 2) * 0.55 + 0.45;
        x -= k * 0.00022;
      }
      vertices.push(x, Math.cos(a) * rr, Math.sin(a) * rr);
      uvs.push(i / segments, t);
      normals.push(0, Math.cos(a), Math.sin(a));
    }
  }
  for (let i = 0; i < segments; i++) {
    for (let r = 0; r < rows; r++) {
      const a = i * (rows + 1) + r;
      const b = (i + 1) * (rows + 1) + r;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(new Float32Array(vertices), 3));
  geo.setAttribute("normal", new BufferAttribute(new Float32Array(normals), 3));
  geo.setAttribute("uv", new BufferAttribute(new Float32Array(uvs), 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
};

export function Crown({ materials }: { materials: WatchMaterials }): JSX.Element {
  const moving = useRef<Group>(null);

  const headGeometry = useMemo(() => flutedCrownHead(SPEC.crown.radius, SPEC.crown.height, 20, 0.0002), []);
  const faceGeometry = useMemo(() => {
    const shape = new Shape();
    shape.absarc(0, 0, SPEC.crown.radius * 0.94, 0, Math.PI * 2, false);
    return extrudeCentered(shape, 0.00018, { bevel: 0.00006, curveSegments: 48 });
  }, []);

  useEffect(() => () => {
    headGeometry.dispose();
    faceGeometry.dispose();
  }, [headGeometry, faceGeometry]);

  useFrame(() => {
    const g = moving.current;
    if (!g) return;
    const mech = frame.mech;
    g.position.x = SPEC.crown.x + mech.crownPull * SPEC.crown.travelMax;
    g.rotation.x = mech.crownSpin;
  });

  const x = SPEC.crown.x;

  return (
    <group name="crownAssembly" userData={{ componentId: "crown" }}>
      {/* fixed tube and thread, attached to the case */}
      <mesh material={materials.steelPolished} rotation={[0, 0, Math.PI / 2]} position={[SPEC.crown.tubeStartX + 0.00145, 0, 0]}>
        <cylinderGeometry args={[SPEC.crown.tubeRadius, SPEC.crown.tubeRadius * 1.04, 0.0029, 32]} />
      </mesh>
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} material={materials.steelDark} rotation={[0, Math.PI / 2, 0]} position={[0.0209 + i * 0.00052, 0, 0]}>
          <torusGeometry args={[SPEC.crown.tubeRadius + 0.00008, 0.000075, 8, 40]} />
        </mesh>
      ))}
      {/* gaskets inside the crown seat */}
      <mesh material={materials.rubber} rotation={[0, Math.PI / 2, 0]} position={[0.0239, 0, 0]}>
        <torusGeometry args={[0.00135, 0.00018, 10, 48]} />
      </mesh>

      {/* stem runs through the tube into the case */}
      <mesh material={materials.steelDark} rotation={[0, 0, Math.PI / 2]} position={[0.0192, 0, 0]}>
        <cylinderGeometry args={[0.00055, 0.00055, 0.0085, 16]} />
      </mesh>

      {/* gold crown head â€” translates and rotates */}
      <group ref={moving} name="crownHead" position={[x, 0, 0]}>
        <mesh geometry={headGeometry} material={materials.goldBezel} />
        <mesh geometry={faceGeometry} material={materials.goldPolished} position={[SPEC.crown.height / 2 + 0.00005, 0, 0]} rotation={[0, Math.PI / 2, 0]} />
        <mesh material={materials.goldPolished} rotation={[0, Math.PI / 2, 0]} position={[SPEC.crown.height * 0.42, 0, 0]}>
          <torusGeometry args={[SPEC.crown.radius - 0.00023, 0.00016, 10, 48]} />
        </mesh>
        <group position={[SPEC.crown.height / 2 + 0.0002, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
          <Coronet materials={materials} scale={0.62} depth={0.00018} />
        </group>
      </group>
    </group>
  );
}

