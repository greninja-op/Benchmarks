import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { Group, Quaternion, Vector3 } from "three";
import { createMaterials, disposeMaterials } from "./materials";
import { frame } from "./frameState";
import { Case } from "./watch/Case";
import { Bezel } from "./watch/Bezel";
import { Crystal } from "./watch/Crystal";
import { Dial } from "./watch/Dial";
import { Crown } from "./watch/Crown";
import { Caseback } from "./watch/Caseback";
import { Movement } from "./watch/Movement";
import { Bracelet } from "./watch/Bracelet";
import { Annotations } from "./Annotations";

/**
 * The one and only watch. Every phase uses this exact object graph — nothing is
 * duplicated, cross-faded or swapped. Sub-assemblies are individually addressable
 * and carry stable pivots, so exploded views are reversible transforms of the
 * same geometry rather than separate models.
 *
 * Parts read the shared per-frame state themselves and update transforms in
 * `useFrame`; React never re-renders during scroll, which keeps timing exact.
 */
export function Watch(): JSX.Element {
  const materials = useMemo(() => createMaterials(), []);
  const root = useRef<Group>(null);
  const qSpin = useMemo(() => new Quaternion(), []);
  const qTilt = useMemo(() => new Quaternion(), []);
  const qYaw = useMemo(() => new Quaternion(), []);
  const axisZ = useMemo(() => new Vector3(0, 0, 1), []);
  const axisX = useMemo(() => new Vector3(1, 0, 0), []);
  const axisY = useMemo(() => new Vector3(0, 1, 0), []);

  useEffect(() => () => disposeMaterials(materials), [materials]);

  useFrame(() => {
    const g = root.current;
    if (!g) return;
    const pose = frame.watch;
    const entrance = frame.entrance;
    g.position.set(pose.position.x, pose.position.y - (1 - entrance) * 0.16, pose.position.z);
    qSpin.setFromAxisAngle(axisZ, (pose.rz * Math.PI) / 180);
    qTilt.setFromAxisAngle(axisX, (pose.rx * Math.PI) / 180);
    qYaw.setFromAxisAngle(axisY, (pose.ry * Math.PI) / 180);
    g.quaternion.copy(qYaw).multiply(qTilt).multiply(qSpin);

    // Chromalight: only the actual luminous inserts emit; everything else stays dark.
    const lume = frame.env.lume;
    materials.lume.emissiveIntensity = lume * 3.4;
    materials.lumeFaint.emissiveIntensity = lume * 2.6;
    materials.lume.toneMapped = false;
    materials.lumeFaint.toneMapped = false;
  }, -50);

  return (
    <group ref={root} name="watchRoot" userData={{ componentId: "watchRoot" }}>
      <Case materials={materials} />
      <Caseback materials={materials} />
      <Movement materials={materials} />
      <Dial materials={materials} />
      <Bezel materials={materials} />
      <Crystal materials={materials} />
      <Crown materials={materials} />
      <Bracelet materials={materials} />
      <Annotations />
    </group>
  );
}
