import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { CanvasTexture, Group, MeshStandardMaterial, PlaneGeometry } from "three";
import type { WatchMaterials } from "../materials";
import { SPEC } from "../spec";
import { frame } from "../frameState";
import { knurledRing, revolve } from "./geometry";
import { createCanvas } from "../textures";

/**
 * Screw-down Oyster caseback: domed brushed-steel back with a coarser tool-fluted
 * rim, a rubber O-ring gasket and a fine circular engraving. It separates
 * rearward during the rear exploded view and re-seats exactly during reassembly.
 */
const createEngraving = (): CanvasTexture => {
  const size = 1024;
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, size, size);
  const cx = size / 2;
  const cy = size / 2;
  ctx.translate(cx, cy);
  ctx.fillStyle = "rgba(74, 82, 90, 0.85)";
  ctx.strokeStyle = "rgba(74, 82, 90, 0.75)";

  const ringText = (text: string, radius: number, startAngle: number, fontSize: number) => {
    ctx.save();
    ctx.font = `500 ${fontSize}px "Inter", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const chars = [...text];
    const step = (Math.PI * 2) / Math.max(18, chars.length * 1.9);
    chars.forEach((ch, i) => {
      const a = startAngle + i * step;
      ctx.save();
      ctx.rotate(a);
      ctx.translate(0, -radius);
      ctx.fillText(ch, 0, 0);
      ctx.restore();
    });
    ctx.restore();
  };

  ringText("ROLEX · ORIGINAL OYSTER CASE · 126613LB · STAINLESS STEEL", size * 0.335, -Math.PI * 0.82, 27);
  ctx.font = `500 22px "Inter", sans-serif`;
  ctx.textAlign = "center";
  ctx.fillText("OYSTER PERPETUAL DATE", 0, size * 0.13);
  ctx.strokeStyle = "rgba(74, 82, 90, 0.28)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.375, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.17, 0, Math.PI * 2);
  ctx.stroke();

  const texture = new CanvasTexture(canvas);
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
};

export function Caseback({ materials }: { materials: WatchMaterials }): JSX.Element {
  const group = useRef<Group>(null);

  const body = useMemo(() => {
    const profile = [
      [0.0, SPEC.caseback.backZ - 0.00062],
      [0.0055, SPEC.caseback.backZ - 0.0006],
      [0.0105, SPEC.caseback.backZ - 0.00052],
      [0.0148, SPEC.caseback.backZ - 0.00036],
      [0.0178, SPEC.caseback.backZ - 0.00012],
      [0.0189, SPEC.caseback.backZ + 0.00022],
      [0.0192, SPEC.caseback.backZ + 0.00072],
      [0.01918, SPEC.caseback.frontZ - 0.00025],
      [0.01885, SPEC.caseback.frontZ],
      [0.0176, SPEC.caseback.frontZ + 0.00006],
    ] as const;
    return revolve(profile, 192);
  }, []);

  const flutes = useMemo(() => knurledRing(0.01845, 0.01925, 0.00105, 54, 0.00017), []);
  const engraving = useMemo(() => createEngraving(), []);
  const engravingMaterial = useMemo(
    () =>
      new MeshStandardMaterial({
        map: engraving,
        transparent: true,
        depthWrite: false,
        roughness: 0.5,
        metalness: 0.2,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
    [engraving],
  );
  const engravingGeometry = useMemo(() => new PlaneGeometry(0.0305, 0.0305), []);

  useEffect(
    () => () => {
      body.dispose();
      flutes.dispose();
      engraving.dispose();
      engravingMaterial.dispose();
      engravingGeometry.dispose();
    },
    [body, flutes, engraving, engravingMaterial, engravingGeometry],
  );

  useFrame(() => {
    const g = group.current;
    if (!g) return;
    // Rear explosion: the caseback lifts rearward AND swings laterally so the
    // calibre 3235 is not occluded from the rear camera at p≈0.52. The offset is
    // multiplied by rearOpen, so reassembly still lands exactly on zero.
    const open = frame.assembly.rearOpen;
    g.position.set(open * 0.066, open * 0.024, -open * 0.016);
    g.rotation.z = open * 0.16;
  });

  return (
    <group ref={group} name="casebackAssembly" userData={{ componentId: "caseback" }}>
      <mesh geometry={body} material={materials.caseback} />
      <mesh geometry={flutes} material={materials.steelCaseFlank} position={[0, 0, SPEC.caseback.backZ - 0.00068]} />
      <mesh material={materials.gasket} position={[0, 0, SPEC.caseback.frontZ + 0.00006]}>
        <torusGeometry args={[0.01805, 0.00032, 12, 160]} />
      </mesh>
      <mesh
        geometry={engravingGeometry}
        material={engravingMaterial}
        position={[0, 0, SPEC.caseback.backZ - 0.00066]}
        rotation={[0, Math.PI, 0]}
      />
    </group>
  );
}
