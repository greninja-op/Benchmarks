import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import { BoxGeometry, BufferGeometry, ExtrudeGeometry, Group, Mesh, Path, Shape } from "three";
import type { WatchMaterials } from "../materials";
import { DEG, SPEC } from "../spec";
import { frame } from "../frameState";
import { flatRing, gearGeometry, hairspringGeometry, revolve, roundedRectShape } from "./geometry";

/**
 * CALIBRE 3235 — REPRESENTATIVE MOVEMENT
 * --------------------------------------
 * This is an illustrative mechanical assembly, not a manufacturer CAD model. It
 * is built to read correctly under macro inspection from the caseback side:
 * main plate, barrel and mainspring, going train, lever escapement, free-sprung
 * balance with overcoil-style hairspring, Geneva-striped bridges, automatic
 * winding with a skeletonised 18 ct gold rotor, calendar work behind the dial,
 * blued/steel screws, ruby jewels, movement spacer and caseback gaskets.
 *
 * Everything is procedural geometry generated in one memoised build; no
 * per-frame allocations, no shadows. The following are deliberate
 * approximations, chosen for visual credibility at the rear-explosion camera
 * distance (movement ≈ 250 px tall):
 *  - Geometry is representative: tooth counts, wheel sizes and bridge shapes are
 *    plausible rather than measured. Wheel pitches are matched so adjacent
 *    wheels visually mesh; arbors are staggered in Z the way real going trains
 *    are stacked.
 *  - `SPEC.movement.mainplateZ` (-0.0074) is honoured as the plane of the large
 *    rear plate of the movement (the automatic-module/winding plate) because the
 *    dial-side main plate proper must sit at the front of the train stack
 *    (z ≈ −0.0025…−0.0033) to be revealed by the front explosion. Both plates
 *    are descibed in comments below.
 *  - The autowinding module is a skeleton frame rather than the closed 3235
 *    module so the train remains readable in the exploded view.
 *  - The rotor is skeletonised (weight arc + two arms + inner sector) instead of
 *    a solid half-disc so it does not hide the layers behind it when it lifts
 *    toward the camera during the rear explosion.
 *  - Calendar work carries no printed numerals: the visible date disc is owned
 *    by Dial.tsx, this file only provides the driving wheel/plate/jumper behind
 *    the dial.
 *  - Screw slots are shallow raised dark inserts (no CSG available); at render
 *    scale they read as slotted heads.
 */

const TAU = Math.PI * 2;

/* ------------------------------------------------------------------------- */
/* Sampling + small geometry helpers                                          */
/* ------------------------------------------------------------------------- */

const smooth = (t: number): number => {
  const x = t < 0 ? 0 : t > 1 ? 1 : t;
  return x * x * (3 - 2 * x);
};

/** Eased 0→1 separation fraction for an explosion window, exactly 0 at open=0. */
const stagger = (open: number, start: number, end: number): number => smooth((open - start) / (end - start));

/**
 * Low-poly bevel extrusion. The shared `extrudeCentered` helper (contract file,
 * not editable here) hard-codes three bevel segments, which is far too heavy for
 * ~60 tiny movement parts (a screw slot costs ~3 k triangles with it). This
 * variant uses a single bevel segment and coarser curve tessellation; at the
 * movement's on-screen scale (≈250 px) the machined edge reads identically.
 */
const extrudeLow = (
  shape: Shape,
  depth: number,
  bevel = 0.00004,
  curveSegments = 8,
): BufferGeometry => {
  const geometry = new ExtrudeGeometry(shape, {
    depth: Math.max(1e-6, depth - bevel * 2),
    curveSegments,
    bevelEnabled: bevel > 1e-6,
    bevelSegments: 1,
    bevelSize: bevel,
    bevelThickness: bevel,
  });
  geometry.translate(0, 0, -depth / 2);
  geometry.computeVertexNormals();
  return geometry;
};

/** Low-poly solid arc plate (jumper springs, winding bridge arcs, rotor arcs). */
const arcSolid = (
  inner: number,
  outer: number,
  depth: number,
  startAngle: number,
  endAngle: number,
  segments = 24,
): BufferGeometry => {
  const shape = new Shape();
  shape.absarc(0, 0, outer, startAngle, endAngle, false);
  shape.absarc(0, 0, inner, endAngle, startAngle, true);
  shape.closePath();
  return extrudeLow(shape, depth, Math.min(0.00004, depth * 0.3), Math.max(4, Math.round(segments * (endAngle - startAngle) / TAU)));
};

/** Low-poly rounded bar used for bridge arms, balance spokes and levers. */
const barSolid = (length: number, width: number, depth: number, radius = 0.00012): BufferGeometry =>
  extrudeLow(roundedRectShape(length, width, Math.min(radius, width * 0.45, length * 0.45)), depth, Math.min(0.00004, depth * 0.3), 5);

/**
 * Give a flat plate a very shallow dish. A perfectly flat, polished plane facing
 * the caseback mirrors a narrow dark band of the studio environment and reads
 * dead; a sub-0.1 mm dish tilts the normals by ~10–18° across the part so it
 * catches the softboxes the way real movement plates do.
 */
const dish = (geo: BufferGeometry, amount: number, radius: number): BufferGeometry => {
  const pos = geo.getAttribute("position");
  for (let i = 0; i < pos.count; i++) {
    const r = Math.hypot(pos.getX(i), pos.getY(i)) / radius;
    if (r >= 1) continue;
    pos.setZ(i, pos.getZ(i) - amount * (1 - r * r));
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
};

type Range = readonly [from: number, to: number];

/** Scale metre-based extrude UVs into the tiled range of a material's maps. */
const uvScale = (geo: BufferGeometry, scale: number, rotate = 0): BufferGeometry => {
  const uv = geo.getAttribute("uv");
  if (!uv) return geo;
  const c = Math.cos(rotate);
  const s = Math.sin(rotate);
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i);
    const v = uv.getY(i);
    uv.setXY(i, (u * c - v * s) * scale, (u * s + v * c) * scale);
  }
  uv.needsUpdate = true;
  return geo;
};

/** Closed solid disc lathed about Z; `zNear` is the caseback-facing face. */
const disc = (radius: number, zNear: number, zFar: number, segments = 36): BufferGeometry => {
  const z0 = Math.min(zNear, zFar);
  const z1 = Math.max(zNear, zFar);
  const ch = Math.min(0.00016, (z1 - z0) * 0.35, radius * 0.4);
  return revolve(
    [
      [0.00002, z0],
      [radius - ch, z0],
      [radius, z0 + ch],
      [radius, z1 - ch],
      [radius - ch, z1],
      [0.00002, z1],
    ],
    segments,
  );
};

/** Closed solid annulus lathed about Z; `zNear` is the caseback-facing face. */
const ring = (rIn: number, rOut: number, zNear: number, zFar: number, segments = 72): BufferGeometry => {
  const z0 = Math.min(zNear, zFar);
  const z1 = Math.max(zNear, zFar);
  const ch = Math.min(0.0001, (z1 - z0) * 0.3, (rOut - rIn) * 0.28);
  return revolve(
    [
      [rIn, z0],
      [rOut - ch, z0],
      [rOut, z0 + ch],
      [rOut, z1 - ch],
      [rOut - ch, z1],
      [rIn, z1],
      [rIn, z0],
    ],
    segments,
  );
};

/** Open cylindrical band (no caps), normals radial. */
const band = (radius: number, zNear: number, zFar: number, segments = 64): BufferGeometry =>
  revolve(
    [
      [radius, Math.min(zNear, zFar)],
      [radius, Math.max(zNear, zFar)],
    ],
    segments,
  );

/** A ring of rectangular teeth, as used by the date wheel. */
const toothedRing = (rIn: number, root: number, tip: number, teeth: number, thickness: number): BufferGeometry => {
  const shape = new Shape();
  const step = TAU / teeth;
  for (let i = 0; i < teeth; i++) {
    const a = i * step;
    const pts: [number, number][] = [
      [root, a + step * 0.02],
      [tip, a + step * 0.2],
      [tip, a + step * 0.42],
      [root, a + step * 0.6],
      [root, a + step * 0.96],
    ];
    for (const [r, ang] of pts) {
      const x = Math.cos(ang) * r;
      const y = Math.sin(ang) * r;
      if (i === 0 && r === pts[0]![0]) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
  }
  shape.closePath();
  const hub = new Path();
  hub.absarc(0, 0, rIn, 0, TAU, true);
  shape.holes.push(hub);
  return extrudeLow(shape, thickness, Math.min(0.00003, thickness * 0.3), 6);
};

/**
 * A spoked wheel with castellated teeth: outer contour plus five round windows,
 * so bridges and lower layers remain visible through the wheel.
 */
const spokedWheel = (
  root: number,
  tip: number,
  thickness: number,
  teeth: number,
  hole: number,
  webCount = 5,
): BufferGeometry => {
  const shape = new Shape();
  const step = TAU / teeth;
  const webRadius = root * 0.27;
  const webCentre = root * 0.56;
  for (let i = 0; i < teeth; i++) {
    const a = i * step;
    const pts: [number, number, boolean][] = [
      [root, a + step * 0.03, false],
      [tip, a + step * 0.2, false],
      [tip, a + step * 0.42, false],
      [root, a + step * 0.59, false],
      [root, a + step * 0.97, false],
    ];
    for (const [r, ang] of pts) {
      const x = Math.cos(ang) * r;
      const y = Math.sin(ang) * r;
      if (i === 0 && r === pts[0]![0]) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
  }
  shape.closePath();
  const arbor = new Path();
  arbor.absarc(0, 0, hole, 0, TAU, true);
  shape.holes.push(arbor);
  for (let i = 0; i < webCount; i++) {
    const a = (i / webCount) * TAU + step * 0.5;
    const window = new Path();
    window.absarc(Math.cos(a) * webCentre, Math.sin(a) * webCentre, webRadius, 0, TAU, true);
    shape.holes.push(window);
  }
  return extrudeLow(shape, thickness, Math.min(0.00003, thickness * 0.25), 6);
};

interface Lever {
  geometry: BufferGeometry;
  position: [number, number, number];
  rotationZ: number;
}

/** Rounded bar between two points in the XY plane — bridge arms and levers. */
const lever = (
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  width: number,
  thickness: number,
  z: number,
  uv = 90,
): Lever => {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const length = Math.hypot(dx, dy);
  const geometry = uvScale(barSolid(length, width, thickness, Math.min(width, thickness) * 0.42), uv);
  dish(geometry, length * 0.012, length * 0.6);
  return { geometry, position: [(x0 + x1) / 2, (y0 + y1) / 2, z], rotationZ: Math.atan2(dy, dx) };
};

/* ------------------------------------------------------------------------- */
/* Assembly constants (metres, watch-local coords; +Z = dial side)            */
/* ------------------------------------------------------------------------- */

/** Key pivots, taken from the authoritative spec where available. */
const BARREL = SPEC.movement.barrelCenter; // (-0.0049, +0.0044)
const BALANCE = SPEC.movement.balanceCenter; // (+0.0071, +0.0061)

// Going-train arbors: centre wheel is coaxial with the hands (movement centre).
const CENTRE: readonly [number, number] = [0, 0];
const THIRD: readonly [number, number] = [0.00241, -0.00275];
const FOURTH: readonly [number, number] = [0.00393, -0.0004];
const ESCAPE: readonly [number, number] = [0.005, 0.0018];
const PALLET: readonly [number, number] = [0.0043, 0.004];

// Arbor angles used to orient levers and the pallet fork.
const palletAngle = Math.atan2(BALANCE[1] - PALLET[1], BALANCE[0] - PALLET[0]);

/** Z planes from dial side (least negative) to caseback side (most negative). */
const Z = {
  retainerFar: -0.00144,
  retainerNear: -0.00164,
  dateFar: -0.00179,
  dateNear: -0.00209,
  calendarPlateFar: -0.00208,
  calendarPlateNear: -0.00242,
  plateFar: -0.00246,
  plateNear: -0.00334,
  rimFar: -0.0023,
  rimNear: -0.00336,
  wheelCentre: -0.00376,
  wheelThird: -0.0042,
  wheelFourth: -0.00464,
  wheelEscape: -0.00508,
  pinionDrop: -0.00028,
  barrelFar: -0.00292,
  barrelNear: -0.00472,
  palletFar: -0.00531,
  palletNear: -0.00553,
  barrelBridgeFar: -0.005,
  barrelBridgeNear: -0.00546,
  trainBridgeFar: -0.00562,
  trainBridgeNear: -0.0061,
  balance: -0.00636,
  hairspring: -0.00674,
  cockFar: -0.0069,
  cockNear: -0.00738,
  autoPlateFar: -0.00752,
  autoPlateNear: -0.00792,
  reverser: -0.00806,
  bearingFar: -0.00822,
  bearingNear: -0.0089,
  rotorNear: -0.00913,
  rotorFar: -0.00889,
  rotorDetail: -0.00917,
} as const;

/* ------------------------------------------------------------------------- */
/* Geometry build                                                             */
/* ------------------------------------------------------------------------- */

interface Barrels {
  /** Barrel drum with teeth. */
  drum: BufferGeometry;
  /** Drum body with recessed mainspring well. */
  body: BufferGeometry;
  /** Mainspring coil hint. */
  spring: BufferGeometry;
  /** Barrel arbor. */
  arbor: BufferGeometry;
  /** Arbor cap. */
  cap: BufferGeometry;
}

const buildGeometry = () => {
  // ----- main plate (dial-side, perlage face; contains the train) ----------
  const plateFace = uvScale(flatRing(0.0011, 0.01434, 128), 0.85);
  const plateBackFace = uvScale(flatRing(0.0011, 0.01434, 128), 0.85);
  const plateEdge = band(0.01435, Z.plateNear, Z.plateFar, 128);
  const plateRim = ring(0.0139, 0.01452, Z.rimNear, Z.rimFar, 128);
  const holeRing = flatRing(0.0005, 0.0008, 24);

  // ----- calendar work -----------------------------------------------------
  const retainerRing = ring(0.0129, 0.01446, Z.retainerNear, Z.retainerFar, 96);
  const dateRing = toothedRing(0.0112, 0.01232, 0.01286, 31, 0.0003);
  const dateInnerBand = band(0.0112, Z.dateNear, Z.dateFar, 64);
  const calendarPlate = arcSolid(0.0062, 0.01225, 0.00034, 34 * DEG, 214 * DEG, 36);
  uvScale(calendarPlate, 70, 0.6);
  const calendarScrewBoss = ring(0.0013, 0.0022, Z.calendarPlateNear - 0.00004, Z.calendarPlateNear + 0.0001, 24);
  const jumperArc = arcSolid(0.0110, 0.01255, 0.00026, 196 * DEG, 232 * DEG, 12);
  const jumperTooth = uvScale(
    extrudeLow(
      (() => {
        const s = new Shape();
        s.moveTo(-0.0005, -0.0002);
        s.lineTo(0.0005, -0.0002);
        s.lineTo(0.00015, 0.0005);
        s.closePath();
        return s;
      })(),
      0.00026,
      0.00004,
      4,
    ),
    80,
  );

  // ----- barrel ------------------------------------------------------------
  const barrels: Barrels = {
    drum: uvScale(gearGeometry(0.00382, 0.00428, 0.00172, 84, 0.0035), 240),
    body: revolve(
      [
        [0.00002, -0.00457],
        [0.00284, -0.00457],
        [0.00301, Z.barrelNear],
        [0.00345, Z.barrelNear],
        [0.0035, Z.barrelNear + 0.0001],
        [0.0035, Z.barrelFar - 0.0001],
        [0.00341, Z.barrelFar],
        [0.00002, Z.barrelFar],
      ],
      96,
    ),
    spring: hairspringGeometry(0.00272, 7),
    arbor: disc(0.0008, Z.barrelNear - 0.00006, Z.barrelFar, 16),
    cap: disc(0.00102, Z.barrelNear - 0.00002, Z.barrelNear + 0.00016, 16),
  };

  // ----- going train -------------------------------------------------------
  const centreWheel = uvScale(spokedWheel(0.00255, 0.0029, 0.00034, 44, 0.00038, 5), 260);
  const thirdWheel = uvScale(spokedWheel(0.00178, 0.00208, 0.00032, 36, 0.0003, 5), 260);
  const fourthWheel = uvScale(spokedWheel(0.00142, 0.0017, 0.0003, 32, 0.00028, 5), 260);
  const escapeWheel = uvScale(spokedWheel(0.0011, 0.00145, 0.00026, 15, 0.00024, 5), 300);
  const pinion = gearGeometry(0.00042, 0.00062, 0.00026, 10, 0.00015);
  const pivotUnit = disc(1, -0.5, 0.5, 10); // scaled per arbor through mesh scale

  // ----- escapement --------------------------------------------------------
  const palletLever = uvScale(barSolid(0.0034, 0.00034, 0.0002, 0.00012), 120);
  const palletArm = uvScale(barSolid(0.00115, 0.00024, 0.00016, 0.00008), 120);
  const palletStone = barSolid(0.00042, 0.0002, 0.00018, 0.00008);
  const palletForkArm = uvScale(barSolid(0.00105, 0.00018, 0.00016, 0.00007), 120);

  // ----- balance -----------------------------------------------------------
  const balanceRim = arcSolid(0.00322, 0.0038, 0.00032, 0, TAU, 40);
  const balanceSpoke = uvScale(barSolid(0.0031, 0.00052, 0.00024, 0.00016), 200);
  const balanceHub = ring(0.00042, 0.00105, -0.00015, 0.00015, 24);
  const hairspring = hairspringGeometry(0.00308, 9);
  const timingScrewBody = disc(0.00024, -0.00014, 0.00014, 8);
  const timingScrewSlot = new BoxGeometry(0.0004, 0.0001, 0.00005);
  const regulatorArc = arcSolid(0.00245, 0.00315, 0.00014, 150 * DEG, 260 * DEG, 12);
  const cockBoss = dish(disc(0.00225, Z.cockNear, Z.cockFar, 32), 0.00012, 0.00225);
  const cockArm = uvScale(barSolid(0.0052, 0.0021, 0.00046, 0.0005), 95, 0.4);
  const cockFoot = disc(0.00195, Z.cockNear, Z.cockFar, 24);

  // ----- bridges -----------------------------------------------------------
  const barrelBridge = (() => {
    const s = new Shape();
    s.absarc(0, 0, 0.00455, 14 * DEG, 118 * DEG, false);
    s.lineTo(Math.cos(126 * DEG) * 0.0044, Math.sin(126 * DEG) * 0.0044);
    s.lineTo(Math.cos(131 * DEG) * 0.0076, Math.sin(131 * DEG) * 0.0076);
    s.absarc(0, 0, 0.00775, 131 * DEG, 149 * DEG, false);
    s.lineTo(Math.cos(154 * DEG) * 0.0044, Math.sin(154 * DEG) * 0.0044);
    s.absarc(0, 0, 0.00455, 157 * DEG, 212 * DEG, false);
    s.absarc(0, 0, 0.00165, 212 * DEG, 14 * DEG, true);
    s.closePath();
    return dish(extrudeLow(s, 0.00046, 0.00007, 20), 0.00026, 0.0082);
  })();
  uvScale(barrelBridge, 95, 0.3);
  const barrelBridgeBoss = dish(disc(0.0027, Z.barrelBridgeNear, Z.barrelBridgeFar, 28), 0.00012, 0.0027);

  const trainBridgeBosses: { geometry: BufferGeometry; position: [number, number, number] }[] = [
    { geometry: dish(disc(0.0021, Z.trainBridgeNear, Z.trainBridgeFar, 24), 0.00011, 0.0021), position: [CENTRE[0], CENTRE[1], 0] },
    { geometry: dish(disc(0.00182, Z.trainBridgeNear, Z.trainBridgeFar, 24), 0.0001, 0.00182), position: [THIRD[0], THIRD[1], 0] },
    { geometry: dish(disc(0.00166, Z.trainBridgeNear, Z.trainBridgeFar, 24), 0.00009, 0.00166), position: [FOURTH[0], FOURTH[1], 0] },
    { geometry: dish(disc(0.00162, Z.trainBridgeNear, Z.trainBridgeFar, 24), 0.00009, 0.00162), position: [ESCAPE[0], ESCAPE[1], 0] },
  ];
  const trainBridgeBars: Lever[] = [
    lever(CENTRE[0], CENTRE[1], THIRD[0], THIRD[1], 0.00185, 0.00044, (Z.trainBridgeNear + Z.trainBridgeFar) / 2, 95),
    lever(THIRD[0], THIRD[1], FOURTH[0], FOURTH[1], 0.0017, 0.00044, (Z.trainBridgeNear + Z.trainBridgeFar) / 2, 95),
    lever(FOURTH[0], FOURTH[1], ESCAPE[0], ESCAPE[1], 0.0016, 0.00044, (Z.trainBridgeNear + Z.trainBridgeFar) / 2, 95),
    lever(ESCAPE[0], ESCAPE[1], 0.01285, 0.0012, 0.00175, 0.00044, (Z.trainBridgeNear + Z.trainBridgeFar) / 2, 95),
    lever(CENTRE[0], CENTRE[1], 0.0016, 0.0116, 0.0019, 0.00044, (Z.trainBridgeNear + Z.trainBridgeFar) / 2, 95),
  ];
  const trainBridgeTab = disc(0.0014, Z.trainBridgeNear, Z.trainBridgeFar, 16);

  // Automatic module: central collar + three arms + an outer arc. Skeletonised
  // so the train/balance underneath stay readable once it lifts away.
  const autoCollar = dish(ring(0.0031, 0.0047, Z.autoPlateNear, Z.autoPlateFar, 48), 0.0001, 0.0047);
  const autoArc = uvScale(dish(arcSolid(0.0104, 0.01315, 0.0004, 148 * DEG, 246 * DEG, 24), 0.00022, 0.0131), 80);
  const autoArms: Lever[] = [
    lever(0.0034 * Math.cos(105 * DEG), 0.0034 * Math.sin(105 * DEG), 0.0112 * Math.cos(105 * DEG), 0.0112 * Math.sin(105 * DEG), 0.00175, 0.0004, (Z.autoPlateNear + Z.autoPlateFar) / 2, 80),
    lever(0.0034 * Math.cos(195 * DEG), 0.0034 * Math.sin(195 * DEG), 0.0114 * Math.cos(195 * DEG), 0.0114 * Math.sin(195 * DEG), 0.00175, 0.0004, (Z.autoPlateNear + Z.autoPlateFar) / 2, 80),
    lever(0.0034 * Math.cos(288 * DEG), 0.0034 * Math.sin(288 * DEG), 0.0108 * Math.cos(288 * DEG), 0.0108 * Math.sin(288 * DEG), 0.00175, 0.0004, (Z.autoPlateNear + Z.autoPlateFar) / 2, 80),
  ];
  const reverserWheel = uvScale(gearGeometry(0.00102, 0.0013, 0.00026, 16, 0.00022), 240);
  const reverserPinion = gearGeometry(0.0003, 0.00042, 0.0002, 8, 0.00012);
  const reverserBridge = uvScale(arcSolid(0.0022, 0.0054, 0.0003, 42 * DEG, 126 * DEG, 14), 90);

  // ----- rotor -------------------------------------------------------------
  // Large rotor faces use the brushed gold material, not the mirror-polished
  // one: a mirror-smooth plane facing the caseback samples the dark horizon of
  // the studio environment and reads black, while the brushed variant scatters
  // the overhead softbox into the face. The thin rim stays polished steel.
  const rotorWeight = dish(arcSolid(0.01035, 0.01332, 0.00028, 186 * DEG, 342 * DEG, 48), 0.0002, 0.0134);
  const rotorRim = arcSolid(0.0134, 0.01378, 0.00032, 184 * DEG, 344 * DEG, 48);
  uvScale(rotorRim, 300, Math.PI / 2);
  // solid inner sector with two lightening apertures — gives the rotor the
  // massed half-disc silhouette of a real perpetual rotor rather than a frame.
  const rotorInner = (() => {
    const s = new Shape();
    s.absarc(0, 0, 0.0104, 205 * DEG, 325 * DEG, false);
    s.absarc(0, 0, 0.00255, 325 * DEG, 205 * DEG, true);
    s.closePath();
    for (const angle of [238, 292]) {
      const hole = new Path();
      hole.absarc(Math.cos(angle * DEG) * 0.0067, Math.sin(angle * DEG) * 0.0067, 0.00115, 0, TAU, true);
      s.holes.push(hole);
    }
    return uvScale(dish(extrudeLow(s, 0.00022, 0.00005, 18), 0.00018, 0.0105), 180, 0.4);
  })();
  const rotorGroove = new BoxGeometry(0.0009, 0.00016, 0.00006);
  const rotorHub = dish(disc(0.0042, Z.rotorNear - 0.00003, Z.rotorFar + 0.00004, 32), 0.00008, 0.0042);
  const rotorHubInset = ring(0.0016, 0.0024, Z.rotorNear - 0.00005, Z.rotorNear + 0.00001, 24);
  const rotorHubCap = disc(0.0018, Z.rotorNear - 0.000045, Z.rotorNear + 0.00003, 24);
  const rotorBearing = ring(0.00235, 0.00375, Z.bearingNear, Z.bearingFar, 32);
  // open bearing race (a solid disc here reads as a plain silver plate in the
  // exploded view; a ring plus the rotor hub cap reads as a wound bearing)
  const rotorBearingFlange = ring(0.00378, 0.00406, Z.bearingNear - 0.00002, Z.bearingNear + 0.0001, 32);
  // Winding train: reduction/ratchet wheel under the rotor plus its click spring.
  const ratchetWheel = uvScale(spokedWheel(0.0034, 0.00386, 0.00036, 42, 0.0007, 5), 220);
  const ratchetArbor = ring(0.00045, 0.00115, Z.autoPlateNear - 0.00022, Z.autoPlateNear + 0.0001, 16);
  const clickSpring = uvScale(arcSolid(0.0036, 0.0058, 0.00026, 16 * DEG, 70 * DEG, 12), 120);

  // Embossed coronet: five points over a base, extruded in the rotor plane.
  const coronet = (() => {
    const s = new Shape();
    s.moveTo(-0.00155, -0.0007);
    s.lineTo(0.00155, -0.0007);
    s.lineTo(0.00155, -0.00042);
    s.lineTo(0.0009, -0.00042);
    s.lineTo(0.00118, 0.00036);
    s.lineTo(0.00072, 0.0002);
    s.lineTo(0.0006, 0.00078);
    s.lineTo(0.00026, 0.00036);
    s.lineTo(0.0, 0.00095);
    s.lineTo(-0.00026, 0.00036);
    s.lineTo(-0.0006, 0.00078);
    s.lineTo(-0.00072, 0.0002);
    s.lineTo(-0.00118, 0.00036);
    s.lineTo(-0.0009, -0.00042);
    s.lineTo(-0.00155, -0.00042);
    s.closePath();
    const base = new Path();
    base.absellipse(0, -0.00086, 0.00162, 0.00028, 0, TAU, true);
    s.holes.push(base);
    return extrudeLow(s, 0.000055, 0.000012, 8);
  })();

  // ----- movement spacer + caseback gaskets --------------------------------
  const spacerRing = ring(0.01438, 0.01542, -0.00758, -0.0071, 96);
  const spacerLip = ring(0.01426, 0.01448, -0.00778, -0.00742, 64);

  // ----- fasteners ---------------------------------------------------------
  const screwBody = (() => {
    const headR = 0.00068;
    const headH = 0.00028;
    const shaftR = 0.00037;
    const shaftH = 0.00095;
    return revolve(
      [
        [0.00002, 0],
        [headR * 0.7, 0],
        [headR, 0.00005],
        [headR, headH * 0.68],
        [headR * 0.82, headH],
        [shaftR, headH + 0.00002],
        [shaftR, headH + shaftH],
        [0.00002, headH + shaftH],
      ],
      10,
    );
  })();
  const screwSlot = new BoxGeometry(0.00068 * 1.75, 0.00013, 0.00006);

  const jewelFace = flatRing(0.00002, 0.00068, 14);
  // flatRing faces +Z; jewels face the caseback (-Z) in this assembly.
  const jewel = jewelFace;
  const chaton = revolve(
    [
      [0.0007, -0.000045],
      [0.0010, -0.000045],
      [0.00108, 0.00002],
      [0.00098, 0.00008],
      [0.0007, 0.00008],
      [0.0007, -0.000045],
    ],
    14,
  );

  return {
    plateFace,
    plateBackFace,
    plateEdge,
    plateRim,
    holeRing,
    retainerRing,
    dateRing,
    dateInnerBand,
    calendarPlate,
    calendarScrewBoss,
    jumperArc,
    jumperTooth,
    barrels,
    centreWheel,
    thirdWheel,
    fourthWheel,
    escapeWheel,
    pinion,
    pivotUnit,
    palletLever,
    palletArm,
    palletStone,
    palletForkArm,
    balanceRim,
    balanceSpoke,
    balanceHub,
    hairspring,
    timingScrewBody,
    timingScrewSlot,
    regulatorArc,
    cockBoss,
    cockArm,
    cockFoot,
    barrelBridge,
    barrelBridgeBoss,
    trainBridgeBosses,
    trainBridgeBars,
    trainBridgeTab,
    autoCollar,
    autoArc,
    autoArms,
    reverserWheel,
    reverserPinion,
    reverserBridge,
    rotorWeight,
    rotorRim,
    rotorInner,
    rotorGroove,
    rotorHub,
    rotorHubInset,
    rotorHubCap,
    rotorBearing,
    rotorBearingFlange,
    ratchetWheel,
    ratchetArbor,
    clickSpring,
    coronet,
    spacerRing,
    spacerLip,
    screwBody,
    screwSlot,
    jewel,
    chaton,
  };
};

type Geo = ReturnType<typeof buildGeometry>;

/* ------------------------------------------------------------------------- */
/* Reusable part components                                                   */
/* ------------------------------------------------------------------------- */

interface ScrewProps {
  materials: WatchMaterials;
  geometry: Geo;
  position: [number, number, number];
  /** Rotation of the slot in the head plane. */
  slot?: number;
  scale?: number;
  blued?: boolean;
  /** True when the screw head faces +Z (dial side) instead of the caseback. */
  facingDial?: boolean;
}

function Screw({ materials, geometry, position, slot = 0, scale = 1, blued = false, facingDial = false }: ScrewProps): JSX.Element {
  return (
    <group position={position} scale={scale} rotation={facingDial ? [Math.PI, 0, 0] : [0, 0, 0]}>
      <mesh geometry={geometry.screwBody} material={blued ? materials.bluedSteel : materials.screwSteel} />
      <mesh
        geometry={geometry.screwSlot}
        material={materials.blackPolished}
        position={[0, 0, -0.000028]}
        rotation={[0, 0, slot]}
      />
    </group>
  );
}

interface JewelProps {
  materials: WatchMaterials;
  geometry: Geo;
  position: [number, number, number];
  scale?: number;
  chaton?: boolean;
}

function Jewel({ materials, geometry, position, scale = 1, chaton = true }: JewelProps): JSX.Element {
  return (
    <group position={position} scale={scale} rotation={[0, Math.PI, 0]}>
      <mesh geometry={geometry.jewel} material={materials.ruby} />
      {chaton ? <mesh geometry={geometry.chaton} material={materials.goldPolished} position={[0, 0, 0.00002]} /> : null}
    </group>
  );
}

interface PivotProps {
  materials: WatchMaterials;
  geometry: Geo;
  position: [number, number, number];
  length: number;
  radius?: number;
}

/** Polished steel arbor: a unit-thickness disc is scaled into a pin along Z. */
function Pivot({ materials, geometry, position, length, radius = 0.00019 }: PivotProps): JSX.Element {
  return (
    <mesh
      geometry={geometry.pivotUnit}
      material={materials.steelPolished}
      position={position}
      scale={[radius, radius, length]}
    />
  );
}

/* ------------------------------------------------------------------------- */
/* Main plate (dial side of the movement; perlage faces)                      */
/* ------------------------------------------------------------------------- */

function Mainplate({ materials, geometry }: { materials: WatchMaterials; geometry: Geo }): JSX.Element {
  const lift = useRef<Group>(null);

  useFrame(() => {
    if (lift.current) lift.current.position.z = -0.006 * stagger(frame.assembly.rearOpen, 0.32, 1);
  });

  const jewels: [number, number][] = [
    [CENTRE[0], CENTRE[1]],
    [THIRD[0], THIRD[1]],
    [FOURTH[0], FOURTH[1]],
    [ESCAPE[0], ESCAPE[1]],
    [BARREL[0], BARREL[1]],
    [-0.0106, -0.0042],
    [0.0078, -0.0086],
  ];

  return (
    <group userData={{ componentId: "mainplate" }}>
      <group ref={lift}>
        {/* perlage face, raised rim, machined edge */}
        <mesh geometry={geometry.plateFace} material={materials.movementPlate} position={[0, 0, Z.plateFar]} />
        <mesh geometry={geometry.plateFace} material={materials.movementPlate} position={[0, 0, Z.plateNear]} rotation={[0, Math.PI, 0]} />
        <mesh geometry={geometry.plateEdge} material={materials.rhodium} />
        <mesh geometry={geometry.plateRim} material={materials.rhodium} />
        {/* clearance holes around the perimeter */}
        {[18, 78, 138, 198, 258, 318].map((angle) => (
          <mesh
            key={angle}
            geometry={geometry.holeRing}
            material={materials.blackPolished}
            position={[Math.cos(angle * DEG) * 0.0117, Math.sin(angle * DEG) * 0.0117, Z.plateNear - 0.00004]}
            rotation={[0, Math.PI, 0]}
          />
        ))}
        <mesh
          geometry={geometry.holeRing}
          material={materials.blackPolished}
          position={[0.0026, 0.0124, Z.plateFar + 0.00004]}
          rotation={[0, 0, 0]}
          scale={0.8}
        />
        {/* pivot jewels set into the plate (visible through the wheel spokes) */}
        {jewels.map(([x, y], i) => (
          <Jewel
            key={i}
            materials={materials}
            geometry={geometry}
            position={[x, y, Z.plateNear - 0.00002]}
            scale={i > 4 ? 0.8 : 1}
            chaton={i < 5}
          />
        ))}
        {/* threaded screws retaining the plate / bridges */}
        {[62, 172, 292].map((angle, i) => (
          <Screw
            key={angle}
            materials={materials}
            geometry={geometry}
            position={[Math.cos(angle * DEG) * 0.0125, Math.sin(angle * DEG) * 0.0125, Z.plateNear - 0.00002]}
            slot={i * 0.7}
          />
        ))}
        {/* pivots stand up through the plate */}
        <Pivot materials={materials} geometry={geometry} position={[CENTRE[0], CENTRE[1], Z.plateNear - 0.00032]} length={0.00062} />
        <Pivot materials={materials} geometry={geometry} position={[THIRD[0], THIRD[1], Z.plateNear - 0.00032]} length={0.00062} />
        <Pivot materials={materials} geometry={geometry} position={[FOURTH[0], FOURTH[1], Z.plateNear - 0.00032]} length={0.00062} />
        <Pivot materials={materials} geometry={geometry} position={[ESCAPE[0], ESCAPE[1], Z.plateNear - 0.00032]} length={0.00062} />
        <Pivot materials={materials} geometry={geometry} position={[BARREL[0], BARREL[1], Z.plateNear - 0.00021]} length={0.00042} radius={0.0003} />
      </group>
    </group>
  );
}

/* ------------------------------------------------------------------------- */
/* Calendar work (behind the dial; date disc itself belongs to Dial.tsx)      */
/* ------------------------------------------------------------------------- */

function CalendarWork({ materials, geometry }: { materials: WatchMaterials; geometry: Geo }): JSX.Element {
  const lift = useRef<Group>(null);

  useFrame(() => {
    if (lift.current) lift.current.position.z = -0.004 * stagger(frame.assembly.rearOpen, 0.38, 1);
  });

  const correctors: [number, number][] = [
    [0.0105 * Math.cos(-17 * DEG), 0.0105 * Math.sin(-17 * DEG)],
    [0.0099 * Math.cos(-44 * DEG), 0.0099 * Math.sin(-44 * DEG)],
  ];

  return (
    <group userData={{ componentId: "calendar" }}>
      <group ref={lift}>
        {/* dial retaining ring + screws (seen first in the front explosion) */}
        <mesh geometry={geometry.retainerRing} material={materials.steelBrushed} />
        {[45, 135, 225, 315].map((angle, i) => (
          <Screw
            key={angle}
            materials={materials}
            geometry={geometry}
            position={[Math.cos(angle * DEG) * 0.0137, Math.sin(angle * DEG) * 0.0137, Z.retainerFar]}
            slot={i * 0.55}
            scale={0.82}
            facingDial
          />
        ))}
        {/* date driving wheel: 31 teeth, no printing (Dial.tsx owns the visible disc) */}
        <mesh geometry={geometry.dateRing} material={materials.brass} position={[0, 0, Z.dateNear - 0.00002]} />
        <mesh geometry={geometry.dateInnerBand} material={materials.steelDark} rotation={[0, Math.PI, 0]} />
        {/* calendar plate, jumper and quick-set corrector wheels */}
        <mesh geometry={geometry.calendarPlate} material={materials.rhodiumBrushed} position={[0, 0, Z.calendarPlateFar]} />
        <mesh geometry={geometry.calendarScrewBoss} material={materials.rhodium} />
        <Screw
          materials={materials}
          geometry={geometry}
          position={[0.0094 * Math.cos(74 * DEG), 0.0094 * Math.sin(74 * DEG), Z.calendarPlateNear - 0.00002]}
          slot={0.9}
          blued
          scale={0.85}
        />
        <mesh geometry={geometry.jumperArc} material={materials.bluedSteel} position={[0, 0, Z.calendarPlateNear - 0.00001]} />
        <mesh
          geometry={geometry.jumperTooth}
          material={materials.bluedSteel}
          position={[0.0117 * Math.cos(214 * DEG), 0.0117 * Math.sin(214 * DEG), Z.calendarPlateNear - 0.00002]}
          rotation={[0, 0, 214 * DEG]}
        />
        {correctors.map(([x, y], i) => (
          <group key={i} position={[x, y, 0]} rotation={[0, 0, i * 0.8 - 0.3]}>
            <mesh geometry={geometry.reverserWheel} material={materials.steelDark} scale={0.85} position={[0, 0, Z.calendarPlateNear - 0.00004]} />
            <Pivot materials={materials} geometry={geometry} position={[0, 0, Z.calendarPlateNear + 0.00002]} length={0.00034} radius={0.00014} />
          </group>
        ))}
        <Jewel materials={materials} geometry={geometry} position={[-0.0078, 0.0062, Z.calendarPlateNear - 0.00002]} scale={0.75} chaton={false} />
        <Jewel materials={materials} geometry={geometry} position={[0.0028, -0.0085, Z.calendarPlateNear - 0.00002]} scale={0.75} chaton={false} />
      </group>
    </group>
  );
}

/* ------------------------------------------------------------------------- */
/* Barrel                                                                     */
/* ------------------------------------------------------------------------- */

function BarrelAssembly({ materials, geometry }: { materials: WatchMaterials; geometry: Geo }): JSX.Element {
  const lift = useRef<Group>(null);
  const drum = useRef<Group>(null);

  useFrame(() => {
    if (lift.current) lift.current.position.z = -0.015 * stagger(frame.assembly.rearOpen, 0.18, 0.9);
    if (drum.current && frame.mech.run > 0.01) drum.current.rotation.z = frame.mech.gearAngle * 0.2;
  });

  return (
    <group userData={{ componentId: "barrel" }}>
      <group ref={lift} position={[BARREL[0], BARREL[1], 0]}>
        <group ref={drum}>
          <mesh geometry={geometry.barrels.body} material={materials.brass} />
          <mesh geometry={geometry.barrels.drum} material={materials.brass} position={[0, 0, (Z.barrelNear + Z.barrelFar) / 2]} />
          <mesh geometry={geometry.barrels.spring} material={materials.steelDark} position={[0, 0, Z.barrelNear + 0.00006]} />
          <mesh geometry={geometry.barrels.arbor} material={materials.steelPolished} />
          <mesh geometry={geometry.barrels.cap} material={materials.screwSteel} position={[0, 0, Z.barrelNear - 0.00004]} />
          <mesh
            geometry={geometry.timingScrewSlot}
            material={materials.blackPolished}
            position={[0, 0, Z.barrelNear - 0.00013]}
            scale={[1.6, 1.1, 1]}
          />
        </group>
      </group>
    </group>
  );
}

/* ------------------------------------------------------------------------- */
/* Going train                                                                */
/* ------------------------------------------------------------------------- */

function GearTrain({ materials, geometry }: { materials: WatchMaterials; geometry: Geo }): JSX.Element {
  const lift = useRef<Group>(null);
  const centre = useRef<Group>(null);
  const third = useRef<Group>(null);
  const fourth = useRef<Group>(null);
  const escape = useRef<Group>(null);

  useFrame(() => {
    if (lift.current) lift.current.position.z = -0.012 * stagger(frame.assembly.rearOpen, 0.26, 0.96);
    if (frame.mech.run <= 0.01) return;
    const a = frame.mech.gearAngle;
    if (centre.current) centre.current.rotation.z = a * 0.62;
    if (third.current) third.current.rotation.z = -a * 1.12;
    if (fourth.current) fourth.current.rotation.z = a * 2.35;
    if (escape.current) escape.current.rotation.z = -a * 4.7;
  });

  const wheelAt = (
    ref: RefObject<Group | null>,
    x: number,
    y: number,
    z: number,
    wheel: BufferGeometry,
  ): JSX.Element => (
    <group position={[x, y, z]}>
      <group ref={ref}>
        <mesh geometry={wheel} material={materials.brass} />
        <mesh geometry={geometry.pinion} material={materials.steelPolished} position={[0, 0, Z.pinionDrop]} />
      </group>
      <Pivot materials={materials} geometry={geometry} position={[0, 0, 0.0002]} length={0.00082} />
    </group>
  );

  return (
    <group userData={{ componentId: "gear-train" }}>
      <group ref={lift}>
        {wheelAt(centre, CENTRE[0], CENTRE[1], Z.wheelCentre, geometry.centreWheel)}
        {wheelAt(third, THIRD[0], THIRD[1], Z.wheelThird, geometry.thirdWheel)}
        {wheelAt(fourth, FOURTH[0], FOURTH[1], Z.wheelFourth, geometry.fourthWheel)}
        {wheelAt(escape, ESCAPE[0], ESCAPE[1], Z.wheelEscape, geometry.escapeWheel)}
      </group>
    </group>
  );
}

/* ------------------------------------------------------------------------- */
/* Lever escapement (pallet fork + escape wheel cluster)                      */
/* ------------------------------------------------------------------------- */

function Escapement({ materials, geometry }: { materials: WatchMaterials; geometry: Geo }): JSX.Element {
  const lift = useRef<Group>(null);
  const pallet = useRef<Group>(null);

  useFrame(() => {
    if (lift.current) lift.current.position.z = -0.013 * stagger(frame.assembly.rearOpen, 0.22, 0.94);
    if (pallet.current && frame.mech.run > 0.01) {
      const swing = Math.sin((frame.mech.balanceAngle / 2.9) * (Math.PI / 2));
      pallet.current.rotation.z = palletAngle + swing * 0.11;
    }
  });

  return (
    <group userData={{ componentId: "escapement" }}>
      <group ref={lift}>
        {/* escape wheel pivots on its own arbor next to the balance */}
        <group position={[ESCAPE[0], ESCAPE[1], 0]}>
          <mesh geometry={geometry.escapeWheel} material={materials.steelPolished} position={[0, 0, Z.wheelEscape]} />
          <mesh geometry={geometry.pinion} material={materials.steelPolished} position={[0, 0, Z.wheelEscape + Z.pinionDrop]} />
          <Pivot materials={materials} geometry={geometry} position={[0, 0, Z.wheelEscape + 0.0005]} length={0.0012} />
        </group>
        {/* blued-steel pallet fork: fork toward the balance roller, two pallet
            stones reaching the escape wheel. Base angle aims the fork at the
            balance staff. */}
        <group ref={pallet} position={[PALLET[0], PALLET[1], Z.palletNear]}>
          <mesh geometry={geometry.palletLever} material={materials.bluedSteel} position={[0.0009, 0, 0]} />
          <mesh geometry={geometry.palletArm} material={materials.bluedSteel} position={[0.00232, 0.0002, 0]} rotation={[0, 0, 0.16]} />
          <mesh geometry={geometry.palletArm} material={materials.bluedSteel} position={[0.00232, -0.0002, 0]} rotation={[0, 0, -0.16]} />
          <mesh geometry={geometry.palletForkArm} material={materials.bluedSteel} position={[-0.00202, 0.00032, 0]} rotation={[0, 0, 0.5]} />
          <mesh geometry={geometry.palletForkArm} material={materials.bluedSteel} position={[-0.00202, -0.00032, 0]} rotation={[0, 0, -0.5]} />
          <mesh geometry={geometry.palletStone} material={materials.ruby} position={[-0.0022, 0, 0.00004]} rotation={[0, 0, 0.4]} />
          <Pivot materials={materials} geometry={geometry} position={[0, 0, 0.0006]} length={0.0012} radius={0.00016} />
        </group>
      </group>
    </group>
  );
}

/* ------------------------------------------------------------------------- */
/* Balance wheel + hairspring + balance cock                                  */
/* ------------------------------------------------------------------------- */

function BalanceAssembly({ materials, geometry }: { materials: WatchMaterials; geometry: Geo }): JSX.Element {
  const lift = useRef<Group>(null);
  const wheel = useRef<Group>(null);
  const spring = useRef<Mesh>(null);

  useFrame(() => {
    if (lift.current) lift.current.position.z = -0.019 * stagger(frame.assembly.rearOpen, 0.12, 0.86);
    if (frame.mech.run <= 0.01) return;
    const angle = frame.mech.balanceAngle;
    if (wheel.current) wheel.current.rotation.z = angle;
    if (spring.current) spring.current.rotation.z = angle * 0.45;
  });

  return (
    <group userData={{ componentId: "balance" }}>
      <group ref={lift}>
        {/* balance: gold rim, three spokes, timing screws */}
        <group position={[BALANCE[0], BALANCE[1], Z.balance]}>
          <group ref={wheel}>
            <mesh geometry={geometry.balanceRim} material={materials.goldBrushed} />
            {[0, 120, 240].map((angle) => (
              <mesh
                key={angle}
                geometry={geometry.balanceSpoke}
                material={materials.goldBrushed}
                position={[Math.cos(angle * DEG) * 0.0019, Math.sin(angle * DEG) * 0.0019, -0.00003]}
                rotation={[0, 0, angle * DEG]}
              />
            ))}
            <mesh geometry={geometry.balanceHub} material={materials.goldBrushed} />
            <mesh geometry={geometry.balanceHub} material={materials.steelPolished} scale={0.72} />
            {[0, 51, 103, 154, 206, 257, 309].map((angle, i) => (
              <group
                key={angle}
                position={[Math.cos(angle * DEG) * 0.00352, Math.sin(angle * DEG) * 0.00352, -0.00016]}
                rotation={[0, 0, angle * DEG]}
                scale={0.72}
              >
                <mesh geometry={geometry.timingScrewBody} material={materials.goldDeep} />
                <mesh geometry={geometry.timingScrewSlot} material={materials.blackPolished} position={[0, 0, -0.00009]} scale={[0.9, 0.9, 1]} />
                {i === 0 ? null : null}
              </group>
            ))}
          </group>
          {/* hairspring: inner end rides the balance staff, outer end held by the cock */}
          <mesh ref={spring} geometry={geometry.hairspring} material={materials.steelDark} position={[0, 0, Z.hairspring - Z.balance]} />
          <Pivot materials={materials} geometry={geometry} position={[0, 0, 0.0006]} length={0.0019} radius={0.00016} />
        </group>
        {/* balance cock: boss over the staff, arm to the case wall, regulator */}
        <group position={[0, 0, 0]}>
          <mesh geometry={geometry.cockBoss} material={materials.rhodiumBrushed} position={[BALANCE[0], BALANCE[1], 0]} />
          <mesh
            geometry={geometry.cockArm}
            material={materials.rhodiumBrushed}
            position={[
              BALANCE[0] + Math.cos(41 * DEG) * 0.0026,
              BALANCE[1] + Math.sin(41 * DEG) * 0.0026,
              (Z.cockNear + Z.cockFar) / 2,
            ]}
            rotation={[0, 0, 41 * DEG]}
          />
          <mesh
            geometry={geometry.cockFoot}
            material={materials.rhodiumBrushed}
            position={[BALANCE[0] + Math.cos(41 * DEG) * 0.0054, BALANCE[1] + Math.sin(41 * DEG) * 0.0054, 0]}
          />
          <mesh
            geometry={geometry.regulatorArc}
            material={materials.steelDark}
            position={[BALANCE[0], BALANCE[1], Z.cockNear - 0.00008]}
            rotation={[0, 0, 0.28]}
          />
          <Screw
            materials={materials}
            geometry={geometry}
            position={[
              BALANCE[0] + Math.cos(41 * DEG) * 0.00535,
              BALANCE[1] + Math.sin(41 * DEG) * 0.00535,
              Z.cockNear - 0.00002,
            ]}
            slot={0.6}
            blued
          />
          <Jewel materials={materials} geometry={geometry} position={[BALANCE[0], BALANCE[1], Z.cockNear - 0.00002]} scale={1.1} />
          <Screw
            materials={materials}
            geometry={geometry}
            position={[BALANCE[0] + 0.0022, BALANCE[1] - 0.0001, Z.cockNear - 0.00001]}
            slot={1.4}
            scale={0.66}
          />
        </group>
      </group>
    </group>
  );
}

/* ------------------------------------------------------------------------- */
/* Bridges                                                                    */
/* ------------------------------------------------------------------------- */

function Bridges({ materials, geometry }: { materials: WatchMaterials; geometry: Geo }): JSX.Element {
  const lift = useRef<Group>(null);

  useFrame(() => {
    if (lift.current) lift.current.position.z = -0.024 * stagger(frame.assembly.rearOpen, 0.06, 0.8);
  });

  return (
    <group userData={{ componentId: "bridges" }}>
      <group ref={lift}>
        {/* barrel bridge over the barrel, with arbor jewel and screw */}
        <group position={[BARREL[0], BARREL[1], 0]}>
          <mesh
            geometry={geometry.barrelBridge}
            material={materials.rhodiumBrushed}
            position={[0, 0, (Z.barrelBridgeNear + Z.barrelBridgeFar) / 2]}
          />
          <mesh geometry={geometry.barrelBridgeBoss} material={materials.rhodiumBrushed} />
          <Jewel materials={materials} geometry={geometry} position={[0, 0, Z.barrelBridgeNear - 0.00002]} scale={1.05} />
          <Screw
            materials={materials}
            geometry={geometry}
            position={[Math.cos(140 * DEG) * 0.0071, Math.sin(140 * DEG) * 0.0071, Z.barrelBridgeNear - 0.00002]}
            slot={0.4}
            blued
          />
          <Screw materials={materials} geometry={geometry} position={[0.0041, 0.0006, Z.barrelBridgeNear - 0.00002]} slot={1.2} scale={0.8} />
        </group>
        {/* train bridge: boss at every train arbor, arms to the case wall */}
        <group>
          {geometry.trainBridgeBosses.map((boss, i) => (
            <mesh key={i} geometry={boss.geometry} material={materials.rhodiumBrushed} position={boss.position} />
          ))}
          {geometry.trainBridgeBars.map((bar, i) => (
            <mesh
              key={i}
              geometry={bar.geometry}
              material={materials.rhodiumBrushed}
              position={bar.position}
              rotation={[0, 0, bar.rotationZ]}
            />
          ))}
          <mesh
            geometry={geometry.trainBridgeTab}
            material={materials.rhodiumBrushed}
            position={[0.01285, 0.0012, (Z.trainBridgeNear + Z.trainBridgeFar) / 2]}
          />
          <Jewel materials={materials} geometry={geometry} position={[CENTRE[0], CENTRE[1], Z.trainBridgeNear - 0.00002]} />
          <Jewel materials={materials} geometry={geometry} position={[THIRD[0], THIRD[1], Z.trainBridgeNear - 0.00002]} scale={0.92} />
          <Jewel materials={materials} geometry={geometry} position={[FOURTH[0], FOURTH[1], Z.trainBridgeNear - 0.00002]} scale={0.86} />
          <Jewel materials={materials} geometry={geometry} position={[ESCAPE[0], ESCAPE[1], Z.trainBridgeNear - 0.00002]} scale={0.82} />
          <Screw materials={materials} geometry={geometry} position={[0.0016, 0.0116, Z.trainBridgeNear - 0.00002]} slot={0.2} scale={0.9} />
          <Screw materials={materials} geometry={geometry} position={[0.01285, 0.0012, Z.trainBridgeNear - 0.00002]} slot={1.1} />
          <Screw materials={materials} geometry={geometry} position={[0.0038, -0.0051, Z.trainBridgeNear - 0.00002]} slot={0.8} scale={0.7} />
        </group>
      </group>
    </group>
  );
}

/* ------------------------------------------------------------------------- */
/* Automatic winding module + rotor                                           */
/* ------------------------------------------------------------------------- */

function AutomaticWinding({ materials, geometry }: { materials: WatchMaterials; geometry: Geo }): JSX.Element {
  const lift = useRef<Group>(null);
  const discLift = useRef<Group>(null);
  const bearingLift = useRef<Group>(null);
  const spin = useRef<Group>(null);

  useFrame(() => {
    const open = frame.assembly.rearOpen;
    if (lift.current) lift.current.position.z = -0.024 * stagger(open, 0.06, 0.8);
    if (bearingLift.current) bearingLift.current.position.z = -0.029 * stagger(open, 0.03, 0.74);
    if (discLift.current) discLift.current.position.z = -0.033 * stagger(open, 0, 0.7);
    if (spin.current && frame.mech.run > 0.01) spin.current.rotation.z = frame.mech.rotorAngle;
  });

  return (
    <group userData={{ componentId: "rotor" }}>
      {/* Automatic module plate (the large rear plate at SPEC.movement.mainplateZ):
          skeleton frame with reverser wheels, part of the winding assembly. */}
      <group ref={lift}>
        <group position={[0, 0, 0]}>
          <mesh geometry={geometry.autoCollar} material={materials.rhodiumBrushed} />
          <mesh
            geometry={geometry.autoArc}
            material={materials.rhodiumBrushed}
            position={[0, 0, (Z.autoPlateNear + Z.autoPlateFar) / 2]}
          />
          {geometry.autoArms.map((arm, i) => (
            <mesh
              key={i}
              geometry={arm.geometry}
              material={materials.rhodiumBrushed}
              position={arm.position}
              rotation={[0, 0, arm.rotationZ]}
            />
          ))}
          {/* winding train: ratchet wheel + click spring under the rotor */}
          <mesh geometry={geometry.ratchetWheel} material={materials.brass} position={[0, 0, Z.autoPlateNear - 0.00016]} rotation={[0, 0, 0.35]} />
          <mesh geometry={geometry.ratchetArbor} material={materials.screwSteel} />
          <mesh geometry={geometry.clickSpring} material={materials.bluedSteel} position={[0, 0, Z.autoPlateNear - 0.00028]} rotation={[0, 0, 0.2]} />
          <Screw materials={materials} geometry={geometry} position={[0.0059 * Math.cos(42 * DEG), 0.0059 * Math.sin(42 * DEG), Z.autoPlateNear - 0.0002]} slot={0.3} scale={0.7} />
          <Screw materials={materials} geometry={geometry} position={[0.0102 * Math.cos(196 * DEG), 0.0102 * Math.sin(196 * DEG), Z.autoPlateNear - 0.00002]} slot={0.5} scale={0.85} />
          <Screw materials={materials} geometry={geometry} position={[0.0102 * Math.cos(146 * DEG), 0.0102 * Math.sin(146 * DEG), Z.autoPlateNear - 0.00002]} slot={1.3} scale={0.85} />
          <Jewel materials={materials} geometry={geometry} position={[0.0068 * Math.cos(238 * DEG), 0.0068 * Math.sin(238 * DEG), Z.autoPlateNear - 0.00002]} scale={0.8} chaton={false} />
        </group>
      </group>
      {/* reverser wheel cluster — part of the winding module */}
      <group ref={bearingLift}>
        <group position={[0.0068 * Math.cos(238 * DEG), 0.0068 * Math.sin(238 * DEG), 0]}>
          <mesh geometry={geometry.reverserWheel} material={materials.steelDark} position={[0, 0, Z.reverser]} rotation={[0, 0, 0.4]} />
          <mesh geometry={geometry.reverserPinion} material={materials.screwSteel} position={[0, 0, Z.reverser - 0.00018]} />
          <Pivot materials={materials} geometry={geometry} position={[0, 0, Z.reverser + 0.0004]} length={0.0011} radius={0.00014} />
        </group>
        <group position={[0.0072 * Math.cos(196 * DEG), 0.0072 * Math.sin(196 * DEG), 0]}>
          <mesh geometry={geometry.reverserWheel} material={materials.screwSteel} position={[0, 0, Z.reverser - 0.00002]} rotation={[0, 0, 1.1]} />
          <Pivot materials={materials} geometry={geometry} position={[0, 0, Z.reverser + 0.0004]} length={0.0011} radius={0.00014} />
        </group>
        <mesh geometry={geometry.reverserBridge} material={materials.rhodiumBrushed} position={[0, 0, Z.reverser - 0.00024]} rotation={[0, 0, 1.0]} />
        <Screw materials={materials} geometry={geometry} position={[0.0052 * Math.cos(205 * DEG), 0.0052 * Math.sin(205 * DEG), Z.reverser - 0.00028]} slot={0.7} scale={0.72} />
        {/* rotor bearing collar / ball race */}
        <mesh geometry={geometry.rotorBearing} material={materials.steelDark} />
      </group>
      {/* rotor disc: skeletonised 18 ct gold half-disc with brushed steel rim */}
      <group ref={discLift}>
        <group ref={spin}>
          <mesh geometry={geometry.rotorWeight} material={materials.goldBrushed} position={[0, 0, (Z.rotorNear + Z.rotorFar) / 2]} />
          <mesh geometry={geometry.rotorRim} material={materials.steelBrushed} position={[0, 0, (Z.rotorNear + Z.rotorFar) / 2]} />
          <mesh geometry={geometry.rotorInner} material={materials.goldBrushed} position={[0, 0, (Z.rotorNear + Z.rotorFar) / 2 + 0.00002]} />
          {/* machined dashes across the weight arc catch the studio highlight */}
          {[196, 222, 248, 274, 300, 326].map((angle) => (
            <mesh
              key={angle}
              geometry={geometry.rotorGroove}
              material={materials.goldDeep}
              position={[
                Math.cos(angle * DEG) * 0.0118,
                Math.sin(angle * DEG) * 0.0118,
                (Z.rotorNear + Z.rotorFar) / 2 - 0.00016,
              ]}
              rotation={[0, 0, angle * DEG]}
            />
          ))}
          <mesh geometry={geometry.rotorHub} material={materials.goldBrushed} />
          <mesh geometry={geometry.rotorHubInset} material={materials.steelDark} />
          <mesh geometry={geometry.rotorHubCap} material={materials.steelBrushed} />
          {/* embossed coronet on the inner gold sector */}
          <group position={[0.0078 * Math.cos(266 * DEG), 0.0078 * Math.sin(266 * DEG), Z.rotorDetail + 0.000043]} rotation={[0, 0, 266 * DEG - 90 * DEG]} scale={1.15}>
            <mesh geometry={geometry.coronet} material={materials.goldDeep} />
          </group>
          {[0, 120, 240].map((angle) => (
            <Screw
              key={angle}
              materials={materials}
              geometry={geometry}
              position={[
                Math.cos(angle * DEG) * 0.00175,
                Math.sin(angle * DEG) * 0.00175,
                Z.rotorNear - 0.000062,
              ]}
              slot={angle * DEG}
              scale={0.42}
            />
          ))}
        </group>
      </group>
    </group>
  );
}

/* ------------------------------------------------------------------------- */
/* Movement spacer ring + caseback gaskets                                    */
/* ------------------------------------------------------------------------- */

function SpacerRing({ materials, geometry }: { materials: WatchMaterials; geometry: Geo }): JSX.Element {
  const lift = useRef<Group>(null);

  useFrame(() => {
    if (lift.current) lift.current.position.z = -0.002 * stagger(frame.assembly.rearOpen, 0.44, 1);
  });

  return (
    <group userData={{ componentId: "spacer" }}>
      <group ref={lift}>
        {/* movement spacer / movement ring at the case boundary */}
        <mesh geometry={geometry.spacerRing} material={materials.steelDark} />
        <mesh geometry={geometry.spacerLip} material={materials.steelDark} />
        {/* caseback thread gasket and caseback seal (perimeter only) */}
        <mesh material={materials.gasket} position={[0, 0, -0.00736]}>
          <torusGeometry args={[0.0152, 0.00014, 8, 96]} />
        </mesh>
        <mesh material={materials.gasket} position={[0, 0, -0.00892]}>
          <torusGeometry args={[0.01538, 0.0002, 10, 112]} />
        </mesh>
      </group>
    </group>
  );
}

/* ------------------------------------------------------------------------- */
/* The movement                                                               */
/* ------------------------------------------------------------------------- */

export interface MovementProps {
  materials: WatchMaterials;
}

export function Movement({ materials }: MovementProps): JSX.Element {
  const geometry = useMemo(() => buildGeometry(), []);
  useEffect(
    () => () => {
      for (const value of Object.values(geometry)) {
        if (value instanceof BufferGeometry) value.dispose();
      }
      for (const value of Object.values(geometry.barrels)) value.dispose();
      for (const boss of geometry.trainBridgeBosses) boss.geometry.dispose();
      for (const bar of geometry.trainBridgeBars) bar.geometry.dispose();
      for (const arm of geometry.autoArms) arm.geometry.dispose();
    },
    [geometry],
  );

  return (
    <group name="movementAssembly" userData={{ componentId: "movement" }}>
      <Mainplate materials={materials} geometry={geometry} />
      <CalendarWork materials={materials} geometry={geometry} />
      <BarrelAssembly materials={materials} geometry={geometry} />
      <GearTrain materials={materials} geometry={geometry} />
      <Escapement materials={materials} geometry={geometry} />
      <BalanceAssembly materials={materials} geometry={geometry} />
      <Bridges materials={materials} geometry={geometry} />
      <AutomaticWinding materials={materials} geometry={geometry} />
      <SpacerRing materials={materials} geometry={geometry} />
    </group>
  );
}
