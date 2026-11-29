/* ============================================================
   Headband — knit-mesh canopy + smooth soft-touch arms and
   polished stainless telescoping stems.
   ============================================================ */

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { buildBandSweep, mesh, capsuleBetween } from '../geometry.js';

export const HEADBAND = {
  stemX: 4.85,
  stemTopY: 2.62,
  stemBottomY: 0.92,
  archTopY: 9.2,
};

export function createHeadband(materials) {
  const group = new THREE.Group();

  const points = [
    new THREE.Vector3(4.85, 2.5, 0),
    new THREE.Vector3(5.45, 4.05, 0),
    new THREE.Vector3(5.22, 6.35, 0),
    new THREE.Vector3(4.2, 8.2, 0),
    new THREE.Vector3(2.4, 9.16, 0),
    new THREE.Vector3(0, 9.3, 0),
    new THREE.Vector3(-2.4, 9.16, 0),
    new THREE.Vector3(-4.2, 8.2, 0),
    new THREE.Vector3(-5.22, 6.35, 0),
    new THREE.Vector3(-5.45, 4.05, 0),
    new THREE.Vector3(-4.85, 2.5, 0),
  ];
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal', 0.5);
  curve.arcLengthDivisions = 800;

  // knit canopy (wide, breathable) across the crown of the head
  const canopyGeo = buildBandSweep({
    curve,
    tStart: 0.17,
    tEnd: 0.83,
    width: 5.35,
    thickness: 1.0,
    crossN: 2.7,
    segments: 170,
    profileSegments: 27,
    crown: 0.055,
  });
  const canopy = mesh(canopyGeo, materials.canopyKnit);
  canopy.castShadow = true;

  // smooth soft-touch headband arms on both sides
  const leftArmGeo = buildBandSweep({
    curve,
    tStart: 0.0,
    tEnd: 0.19,
    width: 3.95,
    thickness: 0.9,
    crossN: 2.6,
    segments: 46,
    profileSegments: 24,
    crown: 0.03,
  });
  const rightArmGeo = buildBandSweep({
    curve,
    tStart: 0.81,
    tEnd: 1.0,
    width: 3.95,
    thickness: 0.9,
    crossN: 2.6,
    segments: 46,
    profileSegments: 24,
    crown: 0.03,
  });
  const armL = mesh(leftArmGeo, materials.canopySmooth);
  const armR = mesh(rightArmGeo, materials.canopySmooth);

  // soft end caps (where the arms meet the telescoping stems)
  const capGeo = new THREE.SphereGeometry(1, 48, 32);
  const capL = mesh(capGeo, materials.canopySmooth);
  capL.scale.set(0.56, 0.42, 1.98);
  capL.position.set(-4.85, 2.55, 0);
  const capR = mesh(capGeo.clone(), materials.canopySmooth);
  capR.scale.set(0.56, 0.42, 1.98);
  capR.position.set(4.85, 2.55, 0);

  // telescoping stainless steel stems + collars
  const stems = new THREE.Group();
  const collarGeo = new THREE.TorusGeometry(0.36, 0.055, 12, 64);
  for (const sign of [-1, 1]) {
    const x = sign * HEADBAND.stemX;
    const stem = mesh(
      capsuleBetween(new THREE.Vector3(x, HEADBAND.stemBottomY, 0), new THREE.Vector3(x, HEADBAND.stemTopY, 0), 0.305, 14, 44),
      materials.stemSteel
    );
    stems.add(stem);

    const collarTop = mesh(collarGeo.clone(), materials.pivotSteel);
    collarTop.rotation.x = Math.PI / 2;
    collarTop.position.set(x, 2.53, 0);
    stems.add(collarTop);

    const collarBottom = mesh(collarGeo.clone(), materials.pivotSteel);
    collarBottom.rotation.x = Math.PI / 2;
    collarBottom.position.set(x, 1.04, 0);
    stems.add(collarBottom);

    // tiny slot that suggests the telescoping travel
    const slot = mesh(new RoundedBoxGeometry(0.045, 0.92, 0.035, 2, 0.015), materials.seamDark, { cast: false });
    slot.position.set(x + sign * 0.31, 1.72, 0);
    stems.add(slot);
  }

  group.add(canopy, armL, armR, capL, capR, stems);
  group.position.y = 0;

  const canopyAnchor = new THREE.Object3D();
  canopyAnchor.position.set(0, 9.62, 0.1);
  group.add(canopyAnchor);

  const armAnchor = new THREE.Object3D();
  armAnchor.position.set(5.3, 5.6, 0);
  group.add(armAnchor);

  return { group, canopy, arms: [armL, armR], stems, anchors: { canopy: canopyAnchor, arm: armAnchor }, curve };
}
