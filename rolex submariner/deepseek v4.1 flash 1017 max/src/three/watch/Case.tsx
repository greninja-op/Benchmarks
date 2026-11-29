import { useMemo } from "react";
import { Path, Shape, type BufferGeometry } from "three";
import type { WatchMaterials } from "../materials";
import { SPEC } from "../spec";
import { extrudeCentered, flatRing, revolve } from "./geometry";

/**
 * Oyster case middle (126613LB).
 *
 * A revolved flank with brushed top ring, four beveled and tapered lugs
 * (polished flanks / brushed tops), polished crown guards and the polished
 * rehaut. Dimensions follow the published 41 mm case / 47.6 mm lug-to-lug
 * architecture. Everything is modelled in metres.
 */

const taperLug = (geometry: BufferGeometry): BufferGeometry => {
  const pos = geometry.getAttribute("position");
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = Math.max(0, Math.min(1, (y - 0.0165) / 0.0073));
    const ease = t * t * (3 - 2 * t);
    pos.setX(i, pos.getX(i) * (1 - 0.24 * ease));
    // gentle downward sweep of the lug tip
    pos.setZ(i, pos.getZ(i) * (1 - 0.1 * ease));
  }
  pos.needsUpdate = true;
  geometry.computeVertexNormals();
  return geometry;
};

const makeLugGeometry = (sign: 1 | -1, thickness: number): BufferGeometry => {
  const s = new Shape();
  const y = (v: number) => v * sign;
  // side profile in (watch Z, watch Y); extrusion later becomes watch X
  s.moveTo(0.00015, y(0.0132));
  s.lineTo(0.0002, y(0.0182));
  s.quadraticCurveTo(0.00005, y(0.0218), -0.0007, y(0.0232));
  s.quadraticCurveTo(-0.0015, y(0.0239), -0.0024, y(0.0235));
  s.quadraticCurveTo(-0.0034, y(0.0228), -0.0038, y(0.0212));
  s.quadraticCurveTo(-0.0046, y(0.0192), -0.0057, y(0.0176));
  s.quadraticCurveTo(-0.0071, y(0.0158), -0.0076, y(0.0134));
  s.quadraticCurveTo(-0.0078, y(0.0126), -0.0074, y(0.0122));
  s.lineTo(0.00015, y(0.0122));
  s.closePath();
  const geometry = extrudeCentered(s, thickness, { bevel: 0.00055, bevelThickness: 0.0005, curveSegments: 24 });
  geometry.rotateY(-Math.PI / 2);
  taperLug(geometry);
  geometry.computeVertexNormals();
  return geometry;
};

const makeGuardGeometry = (sign: 1 | -1): BufferGeometry => {
  const s = new Shape();
  const y = (v: number) => v * sign;
  // clean fin-like crown guard, tapered toward the crown
  s.moveTo(0.0002, y(0.0026));
  s.quadraticCurveTo(0.0001, y(0.0056), -0.0011, y(0.0071));
  s.quadraticCurveTo(-0.0026, y(0.0081), -0.0047, y(0.0077));
  s.quadraticCurveTo(-0.0063, y(0.0071), -0.0070, y(0.0056));
  s.quadraticCurveTo(-0.0076, y(0.0042), -0.0075, y(0.0024));
  s.lineTo(-0.0074, y(0.0018));
  s.lineTo(0.0002, y(0.0018));
  s.closePath();
  const geometry = extrudeCentered(s, 0.0058, { bevel: 0.0006, bevelThickness: 0.0005, curveSegments: 20 });
  geometry.rotateY(-Math.PI / 2);
  geometry.computeVertexNormals();
  return geometry;
};

export function Case({ materials }: { materials: WatchMaterials }): JSX.Element {
  const flank = useMemo(() => {
    const profile = [
      [0.01565, SPEC.case.bandTopZ],
      [0.0199, SPEC.case.bandTopZ],
      [0.02042, SPEC.case.bandTopZ - 0.0007],
      [0.02062, -0.0031],
      [0.02058, -0.0052],
      [0.02036, -0.0071],
      [0.01972, -0.0086],
      [0.01845, SPEC.case.bandBottomZ],
      [0.0179, SPEC.case.bandBottomZ],
      [0.01755, SPEC.case.bandBottomZ + 0.0003],
      [0.0161, -0.0074],
      [0.01575, -0.0022],
      [0.01562, -0.0002],
    ] as const;
    return revolve(profile, 256);
  }, []);

  const innerWall = useMemo(() => {
    const profile = [
      [0.01555, -0.0042],
      [0.0153, -0.0072],
      [0.0166, -0.0088],
      [0.0172, -0.0092],
    ] as const;
    return revolve(profile, 192);
  }, []);

  const topRing = useMemo(() => flatRing(0.0156, 0.0200, 192), []);
  const bottomRing = useMemo(() => flatRing(0.0176, 0.0185, 192), []);

  const lugGeometry = useMemo(() => makeLugGeometry(1, 0.00315), []);
  const lugGeometryMirrored = useMemo(() => makeLugGeometry(-1, 0.00315), []);

  const guardGeometry = useMemo(() => makeGuardGeometry(1), []);
  const guardGeometryMirrored = useMemo(() => makeGuardGeometry(-1), []);

  const rehaut = useMemo(() => {
    const profile = [
      [0.01564, -0.0005],
      [0.0154, 0.00055],
      [0.01522, 0.00095],
    ] as const;
    return revolve(profile, 192);
  }, []);

  const crystalGasket = useMemo(() => {
    const shape = new Shape();
    shape.absarc(0, 0, 0.01582, 0, Math.PI * 2, false);
    const hole = new Path();
    hole.absarc(0, 0, 0.01536, 0, Math.PI * 2, true);
    shape.holes.push(hole);
    return extrudeCentered(shape, 0.0005, { bevel: 0.00008, curveSegments: 64 });
  }, []);

  return (
    <group name="caseAssembly" userData={{ componentId: "case" }}>
      <mesh geometry={flank} material={materials.steelCaseFlank} />
      <mesh geometry={innerWall} material={materials.steelBrushed} />
      <mesh geometry={topRing} material={materials.steelBrushed} position={[0, 0, SPEC.case.bandTopZ + 0.00002]} />
      <mesh geometry={bottomRing} material={materials.steelBrushed} position={[0, 0, SPEC.case.bandBottomZ - 0.00001]} />
      <mesh geometry={rehaut} material={materials.steelPolished} />

      {/* four lugs: polished flanks, brushed tops */}
      {[1, -1].map((sy) =>
        ([1, -1] as const).map((sx) => (
          <mesh
            key={`${sy}-${sx}`}
            geometry={sy > 0 ? lugGeometry : lugGeometryMirrored}
            material={[materials.steelPolished, materials.steelBrushed]}
            position={[sx * 0.0121, 0, 0]}
          />
        )),
      )}

      {/* crown guards */}
      <mesh
        geometry={guardGeometry}
        material={[materials.steelPolished, materials.steelPolished]}
        position={[0.0213, 0, 0]}
      />
      <mesh
        geometry={guardGeometryMirrored}
        material={[materials.steelPolished, materials.steelPolished]}
        position={[0.0213, 0, 0]}
      />

      {/* crystal gasket seat */}
      <mesh geometry={crystalGasket} material={materials.gasket} position={[0, 0, 0.00042]} />
    </group>
  );
}
