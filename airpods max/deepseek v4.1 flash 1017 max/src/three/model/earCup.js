/* ============================================================
   Ear cup assembly — anodized aluminum shell, knit cushion,
   Digital Crown, Noise Control button, acoustic internals.
   Cup-local frame: origin at the cushion mounting plane center,
   +Z = outward (aluminum face), -Z = toward the ear.
   ============================================================ */

import * as THREE from 'three';
import {
  buildCupDome,
  buildCupRim,
  buildCupInnerBowl,
  buildCushionRing,
  buildAcousticPanel,
  buildCrownDrum,
  buildPillPlate,
  mesh,
  lathe,
} from '../geometry.js';
import { createCupInternals } from './internals.js';

export const CUP = {
  a: 3.55,
  b: 4.78,
  n: 2.85,
  domeHeight: 1.62,
  rimDepth: 0.2,
  rimInset: 0.12,
  ceilZ: 1.22,
};

function cupSurface(x, y) {
  const { a, b, n, domeHeight } = CUP;
  const s = Math.pow(Math.pow(Math.abs(x) / a, n) + Math.pow(Math.abs(y) / b, n), 1 / n);
  const sc = Math.min(1, s);
  const z = domeHeight * Math.pow(Math.cos((sc * Math.PI) / 2), 0.58);
  const e = 0.06;
  const sx = Math.pow(Math.pow(Math.abs(x + e) / a, n) + Math.pow(Math.abs(y) / b, n), 1 / n);
  const sy = Math.pow(Math.pow(Math.abs(x) / a, n) + Math.pow(Math.abs(y + e) / b, n), 1 / n);
  const zx = domeHeight * Math.pow(Math.cos((Math.min(1, sx) * Math.PI) / 2), 0.58);
  const zy = domeHeight * Math.pow(Math.cos((Math.min(1, sy) * Math.PI) / 2), 0.58);
  const normal = new THREE.Vector3(-(zx - z) / e, -(zy - z) / e, 1).normalize();
  return { point: new THREE.Vector3(x, y, z), normal };
}

/** Bend a flat extruded plate so it hugs the domed cup surface. */
function bendToSurface(geometry, k = 0.11) {
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    pos.setZ(i, pos.getZ(i) - k * (x * x + y * y));
  }
  pos.needsUpdate = true;
  geometry.computeVertexNormals();
  return geometry;
}

function crownGeometry(materials) {
  const group = new THREE.Group();
  const { side } = buildCrownDrum({ radius: 0.78, height: 0.44, ridges: 72, segments: 300, rows: 9 });
  const drum = mesh(side, materials.crownKnurl);

  // flat machined rim around a domed control face
  const rimGeo = new THREE.RingGeometry(0.585, 0.777, 128, 1);
  rimGeo.rotateX(-Math.PI / 2);
  const rim = mesh(rimGeo, materials.crownCap, { cast: false });
  rim.position.y = 0.44;

  const capGeo = lathe(
    [
      [0.001, 0.082],
      [0.18, 0.079],
      [0.34, 0.064],
      [0.47, 0.04],
      [0.55, 0.018],
      [0.585, 0.0],
    ],
    96
  );
  const face = mesh(capGeo, materials.crownCap, { cast: false });
  face.position.y = 0.44;

  // machined concentric grooves + centre dimple read as a precision dial
  const groove1 = mesh(new THREE.TorusGeometry(0.3, 0.006, 6, 96), materials.seamDark, { cast: false });
  groove1.rotation.x = Math.PI / 2;
  groove1.position.y = 0.5;
  const groove2 = mesh(new THREE.TorusGeometry(0.46, 0.0055, 6, 112), materials.seamDark, { cast: false });
  groove2.rotation.x = Math.PI / 2;
  groove2.position.y = 0.487;
  const dimple = mesh(new THREE.SphereGeometry(0.055, 24, 16), materials.seamDark, { cast: false });
  dimple.position.y = 0.515;
  dimple.scale.y = 0.5;

  // dark seating seam between knurled drum and machined face
  const seam = mesh(new THREE.TorusGeometry(0.59, 0.008, 6, 128), materials.seamDark, { cast: false });
  seam.rotation.x = Math.PI / 2;
  seam.position.y = 0.442;

  const collar = mesh(
    lathe(
      [
        [0.8, -0.05],
        [0.825, 0.0],
        [0.81, 0.06],
        [0.76, 0.072],
        [0.74, 0.0],
        [0.8, -0.05],
      ],
      80
    ),
    materials.pivotSteel
  );

  group.add(drum, rim, face, groove1, groove2, dimple, seam, collar);
  return group;
}

function buttonGeometry(materials, width = 1.4, height = 0.46) {
  const group = new THREE.Group();
  const grooveGeo = buildPillPlate(width + 0.1, height + 0.1, (height + 0.1) / 2, 0.014, 0.005, 20);
  bendToSurface(grooveGeo, 0.11);
  const groove = mesh(grooveGeo, materials.seamDark, { cast: false });
  groove.position.z = -0.012;
  const plateGeo = buildPillPlate(width, height, height / 2, 0.038, 0.022, 24);
  bendToSurface(plateGeo, 0.11);
  const plate = mesh(plateGeo, materials.controlButton);
  plate.position.z = 0.008;
  group.add(groove, plate);
  return group;
}

function micSlit(materials, w = 0.5, h = 0.075) {
  const geo = buildPillPlate(w, h, h / 2, 0.025, 0.01, 14);
  const m = mesh(geo, materials.micSlit, { cast: false });
  return m;
}

export function createEarCup({ materials, side, controls = true, internals = true }) {
  const pivots = new THREE.Group();
  const body = new THREE.Group();
  body.position.y = -4.78;
  pivots.add(body);

  /* ---------------------- shell (explodable) ---------------------- */
  const shellGroup = new THREE.Group();
  body.add(shellGroup);

  const dome = mesh(
    buildCupDome({ a: CUP.a, b: CUP.b, n: CUP.n, height: CUP.domeHeight, segments: 200, rings: 30 }),
    materials.cupAluminum
  );
  const rim = mesh(
    buildCupRim({ a: CUP.a, b: CUP.b, n: CUP.n, depth: CUP.rimDepth, inset: CUP.rimInset, segments: 200 }),
    materials.cupAluminum
  );
  const innerBowl = mesh(
    buildCupInnerBowl({
      a: CUP.a,
      b: CUP.b,
      n: CUP.n,
      rimZ: -CUP.rimDepth,
      rimInset: CUP.rimInset,
      ceilZ: CUP.ceilZ,
      segments: 168,
      rings: 24,
    }),
    materials.cupInteriorDark
  );
  innerBowl.material.side = THREE.DoubleSide;
  shellGroup.add(dome, rim, innerBowl);

  // dark seating ring where the cushion lands
  const seatRing = mesh(
    buildCupRim({ a: CUP.a * 0.985, b: CUP.b * 0.985, n: CUP.n, depth: 0.09, inset: 0.06, segments: 168 }),
    materials.seamDark
  );
  seatRing.position.z = -0.16;
  shellGroup.add(seatRing);

  /* ------------------------- Digital Crown ------------------------ */
  const crownMount = new THREE.Group();
  const crownAnchorPos = new THREE.Vector3(0.62, 4.5, 0.5);
  const crownAxis = new THREE.Vector3(0.08, 0.83, 0.552).normalize();
  crownMount.position.copy(crownAnchorPos);
  crownMount.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), crownAxis);
  const crownSpin = new THREE.Group();
  if (controls) {
    crownSpin.add(crownGeometry(materials));
  }
  crownMount.add(crownSpin);
  shellGroup.add(crownMount);

  const crownAnchor = new THREE.Object3D();
  crownAnchor.position.set(0, 0.34, 0);
  crownMount.add(crownAnchor);

  /* ---------------------- Noise Control button --------------------- */
  const buttonPos = cupSurface(1.05, 3.4);
  const buttonMount = new THREE.Group();
  buttonMount.position.copy(buttonPos.point).addScaledVector(buttonPos.normal, -0.028);
  buttonMount.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), buttonPos.normal);
  if (controls) {
    buttonMount.add(buttonGeometry(materials));
  }
  shellGroup.add(buttonMount);

  const buttonAnchor = new THREE.Object3D();
  buttonAnchor.position.set(0, 0, 0.1);
  buttonMount.add(buttonAnchor);

  // mic slots around the lower rim of the cup (tiny dark inlays)
  const slitSpots = [
    [1.35, -2.55, 0.55, 0.0],
    [-0.55, -3.5, 0.5, 0.12],
    [0.9, -3.35, 0.44, -0.1],
  ];
  for (const [x, y, w, rot] of slitSpots) {
    const sp = cupSurface(x, y);
    const slit = micSlit(materials, Math.min(0.62, w), 0.07);
    slit.position.copy(sp.point).addScaledVector(sp.normal, 0.006);
    slit.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), sp.normal);
    slit.rotateZ(rot);
    shellGroup.add(slit);
  }

  /* ----------------------- stainless top joint -------------------- */
  const joint = new THREE.Group();
  const jointNeck = mesh(
    lathe(
      [
        [0.0, 0.0],
        [0.24, 0.0],
        [0.3, 0.06],
        [0.31, 0.15],
        [0.25, 0.23],
        [0.15, 0.24],
        [0.12, 0.15],
        [0.12, 0.0],
      ],
      56
    ),
    materials.pivotSteel
  );
  jointNeck.rotation.x = Math.PI;
  jointNeck.position.y = 4.9;
  const jointCap = mesh(
    new THREE.SphereGeometry(0.24, 40, 28, 0, Math.PI * 2, 0, Math.PI * 0.55),
    materials.pivotSteel
  );
  jointCap.position.y = 4.84;
  jointCap.rotation.x = Math.PI;
  joint.add(jointNeck, jointCap);
  shellGroup.add(joint);

  /* ------------------------- ear cushion -------------------------- */
  const cushion = new THREE.Group();
  body.add(cushion);

  const cushionRing = mesh(
    buildCushionRing({
      a: 2.98,
      b: 4.02,
      n: 2.95,
      profileHalfR: 0.7,
      profileHalfZ: 1.28,
      profileN: 2.2,
      centerZ: -1.28,
      segments: 184,
      profileSegments: 34,
    }),
    materials.cushionKnit
  );
  cushion.add(cushionRing);

  const panelMaterial = side > 0 ? materials.cushionInnerL : materials.cushionInnerR;
  const acousticPanel = mesh(
    buildAcousticPanel({ a: 2.38, b: 3.4, n: 2.9, z: -1.4, bulge: 0.1, segments: 144, rings: 22 }),
    panelMaterial
  );
  cushion.add(acousticPanel);

  const panelBack = mesh(
    buildAcousticPanel({ a: 2.68, b: 3.72, n: 2.9, z: -1.14, bulge: -0.04, segments: 96, rings: 8 }),
    materials.panelBacking
  );
  panelBack.material.side = THREE.DoubleSide;
  cushion.add(panelBack);

  const cushionInnerAnchor = new THREE.Object3D();
  cushionInnerAnchor.position.set(0, 0.3, -1.45);
  cushion.add(cushionInnerAnchor);

  /* --------------------------- internals -------------------------- */
  let internalAssembly = null;
  let grilleCover = null;
  if (internals) {
    internalAssembly = createCupInternals(materials);
    body.add(internalAssembly.group);

    // large acoustic grille plate revealed when the cushion is detached.
    // Parented to the baffle layer so it explodes with the hardware.
    const baffleLayer = internalAssembly.layers.find((l) => l.name === 'baffle');
    if (baffleLayer) {
      grilleCover = new THREE.Group();
      const grillePlate = mesh(
        buildAcousticPanel({ a: 2.26, b: 3.2, n: 2.55, z: -0.2, bulge: 0.04, segments: 168, rings: 16 }),
        materials.grillePerf
      );
      const grilleBacking = mesh(
        buildAcousticPanel({ a: 2.32, b: 3.26, n: 2.55, z: -0.1, bulge: -0.02, segments: 96, rings: 8 }),
        materials.bafflePlastic
      );
      grilleBacking.material = materials.bafflePlastic;
      grilleCover.add(grillePlate, grilleBacking);
      grilleCover.visible = false;
      baffleLayer.group.add(grilleCover);
    }
  }

  /* --------------------------- animation -------------------------- */
  const layerState = (internalAssembly?.layers || []).map((layer) => ({
    ...layer,
    baseX: layer.group.position.x,
    baseZ: layer.group.position.z,
  }));

  let explodeValue = 0;
  let detachValue = 0;

  function updateInternalsVisibility() {
    if (internalAssembly) {
      internalAssembly.group.visible = explodeValue > 0.001 || detachValue > 0.001;
    }
    if (grilleCover) {
      grilleCover.visible = detachValue > 0.001 || explodeValue > 0.001;
    }
  }

  function applyCushion() {
    const d = detachValue;
    const e = explodeValue;
    cushion.position.x = 19.2 * e - side * 3.35 * d;
    cushion.position.y = -2.1 * e + 0.45 * d;
    cushion.position.z = 0.6 * e - 2.15 * d;
    cushion.rotation.set(0.15 * d, Math.PI * e + side * 0.2 * d, -side * 0.3 * d);
  }

  const api = {
    side,
    pivots,
    body,
    shellGroup,
    cushion,
    internals: internalAssembly,
    anchors: {
      crown: crownAnchor,
      button: buttonAnchor,
      cushionInner: cushionInnerAnchor,
      cupCenter: (() => {
        const o = new THREE.Object3D();
        o.position.set(0, 0, 0);
        body.add(o);
        return o;
      })(),
    },
    setExplode(v) {
      explodeValue = v;
      // Stylised horizontal exploded view: the shell stays as the outer datum,
      // internal layers fan out sideways with a small depth offset and a
      // gentle vertical cascade so every layer reads as a separate plane.
      shellGroup.position.x = -0.7 * v;
      shellGroup.position.z = -0.85 * v;
      const cascade = { electronics: 1.0, driver: 0.3, baffle: -0.45 };
      if (internalAssembly) {
        for (const layer of layerState) {
          layer.group.position.x = layer.baseX + layer.explodeDistance * 2.1 * v;
          layer.group.position.y = (cascade[layer.name] ?? 0) * v;
          layer.group.position.z = layer.baseZ + 0.85 * v;
          layer.group.rotation.y = layer.name === 'baffle' ? Math.PI * v : 0;
        }
      }
      applyCushion();
      updateInternalsVisibility();
    },
    setCushionDetach(v, { lateral = 1.15, lift = 0.35, tilt = 0.2 } = {}) {
      detachValue = v;
      applyCushion();
      updateInternalsVisibility();
    },
    setCrownSpin(v) {
      crownSpin.rotation.y = v;
    },
  };

  applyCushion();

  return api;
}
