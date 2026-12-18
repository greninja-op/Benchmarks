import * as THREE from 'three';

export const CUP_RY = 0.49;
export const CUP_RZ = 0.405;
export const CUP_POWER = 2.85;
export const CUP_DEPTH = 0.275; // aluminum shell outer dome apex (x = 0 .. +0.275)

/**
 * Superellipse coordinate in the YZ plane.
 * Angle 0 = +Z (back), PI/2 = +Y (top), PI = -Z (front), 3PI/2 = -Y (bottom).
 */
export function superellipseYZ(
  angle: number,
  ry = CUP_RY,
  rz = CUP_RZ,
  power = CUP_POWER
): [number, number] {
  const s = Math.sin(angle);
  const c = Math.cos(angle);
  const exp = 2 / power;
  const y = Math.sign(s) * Math.pow(Math.abs(s), exp) * ry;
  const z = Math.sign(c) * Math.pow(Math.abs(c), exp) * rz;
  return [y, z];
}

export interface LoftRing {
  x: number;
  scaleY: number;
  scaleZ: number;
  v: number;
}

/**
 * Builds a high-segment outward-facing lofted superellipse mesh along local X.
 * `rings` must be ordered monotonically along the surface path so `dPath x dTheta` points outward.
 */
export function createLoftedSuperellipse(
  rings: LoftRing[],
  radialSegs = 96,
  ry = CUP_RY,
  rz = CUP_RZ,
  power = CUP_POWER,
  flipWinding = false
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < rings.length; i++) {
    const ring = rings[i];
    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const angle = u * Math.PI * 2;
      const [py, pz] = superellipseYZ(angle, ry * ring.scaleY, rz * ring.scaleZ, power);
      positions.push(ring.x, py, pz);
      uvs.push(u, ring.v);
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      if (flipWinding) {
        indices.push(a, c, b, a, d, c);
      } else {
        indices.push(a, b, c, a, c, d);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates exact planar superellipse cap face at `x` with clean planar UVs [0..1].
 */
export function createSuperellipseCap(
  x: number,
  ry: number,
  rz: number,
  power = CUP_POWER,
  radialSegs = 80,
  facePositiveX = true,
  dishDepth = 0
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const innerRings = 8;
  for (let r = 0; r <= innerRings; r++) {
    const t = r / innerRings;
    const xOffset = facePositiveX
      ? -dishDepth * (1 - t * t)
      : dishDepth * (1 - t * t);
    for (let j = 0; j <= radialSegs; j++) {
      const angle = (j / radialSegs) * Math.PI * 2;
      const [py, pz] = superellipseYZ(angle, ry * t, rz * t, power);
      positions.push(x + xOffset, py, pz);
      uvs.push(0.5 + (pz / (rz * 2)), 0.5 + (py / (ry * 2)));
    }
  }

  const stride = radialSegs + 1;
  for (let r = 0; r < innerRings; r++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = r * stride + j;
      const b = (r + 1) * stride + j;
      const c = (r + 1) * stride + (j + 1);
      const d = r * stride + (j + 1);
      if (facePositiveX) {
        indices.push(a, c, b, a, d, c);
      } else {
        indices.push(a, b, c, a, c, d);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Exact anodized aluminum ear cup outer shell (hollow CNC billet feel).
 * Mating lip at x = 0; smooth continuous pillowed dome out to x = CUP_DEPTH.
 */
export function createEarCupShellGeometry(): THREE.BufferGeometry {
  const rings: LoftRing[] = [];
  // Inner lip wall returning slightly inward so cutaway/exploded shell reads machined thick
  rings.push({ x: 0.035, scaleY: 0.90, scaleZ: 0.90, v: 0.0 });
  rings.push({ x: 0.008, scaleY: 0.915, scaleZ: 0.915, v: 0.05 });
  rings.push({ x: 0.0, scaleY: 0.955, scaleZ: 0.955, v: 0.09 });
  rings.push({ x: 0.006, scaleY: 0.985, scaleZ: 0.985, v: 0.13 });
  rings.push({ x: 0.025, scaleY: 1.0, scaleZ: 1.0, v: 0.18 });

  // Slightly tapered vertical anodized skirt
  rings.push({ x: 0.075, scaleY: 1.005, scaleZ: 1.005, v: 0.28 });
  rings.push({ x: 0.125, scaleY: 0.995, scaleZ: 0.995, v: 0.39 });

  // Silky pillowed curvature sweeping smoothly to outer aluminum dome plateau
  const domeSteps = 18;
  for (let i = 1; i <= domeSteps; i++) {
    const t = i / domeSteps; // 0..1
    const phi = t * Math.PI * 0.5;
    // Slightly fuller superellipse rounding than a pure sphere (classic Apple CNC profile)
    const rScale = Math.pow(Math.cos(phi), 0.72) * 0.995;
    const xPos = 0.125 + Math.pow(Math.sin(phi), 0.92) * (CUP_DEPTH - 0.125);
    rings.push({
      x: xPos,
      scaleY: Math.max(0.002, rScale),
      scaleZ: Math.max(0.002, rScale),
      v: 0.39 + t * 0.61,
    });
  }

  return createLoftedSuperellipse(rings, 108, CUP_RY, CUP_RZ, CUP_POWER, false);
}

/**
 * Computes an accurate surface anchor & outward normal along the anodized shell shoulder
 * so Digital Crown, Noise Control button, and microphone slits seat flush with zero gaps.
 */
export function earCupShoulderFrame(angleRad: number, xPos = 0.118): {
  position: THREE.Vector3;
  normal: THREE.Vector3;
  tangent: THREE.Vector3;
} {
  // Match approximate radius factor around xPos along the skirt/shoulder curve
  const scaleAtX = (x: number): number => {
    if (x <= 0.075) return 1.0 + ((x - 0.025) / 0.05) * 0.005;
    if (x <= 0.125) return 1.005 - ((x - 0.075) / 0.05) * 0.01;
    const u = Math.min(1, Math.max(0, (x - 0.125) / (CUP_DEPTH - 0.125)));
    const phi = Math.asin(Math.pow(u, 1 / 0.92));
    return Math.pow(Math.cos(phi), 0.72) * 0.995;
  };

  const s = scaleAtX(xPos);
  const [y, z] = superellipseYZ(angleRad, CUP_RY * s, CUP_RZ * s, CUP_POWER);

  const eps = 0.004;
  const [y2, z2] = superellipseYZ(angleRad + eps, CUP_RY * s, CUP_RZ * s, CUP_POWER);
  const tangentAngle = new THREE.Vector3(0, y2 - y, z2 - z).normalize();

  const sx = scaleAtX(xPos + eps);
  const [y3, z3] = superellipseYZ(angleRad, CUP_RY * sx, CUP_RZ * sx, CUP_POWER);
  const tangentX = new THREE.Vector3(eps, y3 - y, z3 - z).normalize();

  const normal = new THREE.Vector3().crossVectors(tangentAngle, tangentX).normalize();
  if (normal.y * y + normal.z * z < 0) normal.negate();

  return {
    position: new THREE.Vector3(xPos, y, z),
    normal,
    tangent: tangentAngle,
  };
}

/**
 * Plush toroidal memory-foam ear cushion wrapped in seamless diamond-knit textile.
 * Mates cleanly against cup lip at x = 0 and extends inward to x = -0.228.
 */
export function createEarCushionGeometry(): THREE.BufferGeometry {
  const rings: LoftRing[] = [];
  const profileSteps = 32;

  // Parametric closed cushion cross-section around the squircle loop
  const pts: Array<[number, number]> = [
    [0.002, 0.94],
    [-0.008, 0.985],
    [-0.035, 1.028],
    [-0.082, 1.046],
    [-0.138, 1.038],
    [-0.188, 1.005],
    [-0.218, 0.942],
    [-0.228, 0.855], // ear contact crest
    [-0.220, 0.760],
    [-0.194, 0.668],
    [-0.150, 0.595],
    [-0.095, 0.556],
    [-0.042, 0.545],
    [0.008, 0.562], // meets rear acoustic basket
  ];

  const curve = new THREE.SplineCurve(pts.map(([x, s]) => new THREE.Vector2(x, s)));
  for (let i = 0; i <= profileSteps; i++) {
    const t = i / profileSteps;
    const p = curve.getPoint(t);
    rings.push({
      x: p.x,
      scaleY: p.y,
      scaleZ: p.y * 0.985,
      v: t,
    });
  }

  // Winding true points outward along the cushion exterior and plush inner ear cavity!
  return createLoftedSuperellipse(rings, 108, CUP_RY, CUP_RZ, CUP_POWER, true);
}

/**
 * Molded raised rear acoustic basket attached to the back of the ear cushion
 * (clearly visible in detached view and Exploded View layer 5).
 */
export function createCushionBasketRimGeometry(): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { x: -0.02, scaleY: 0.585, scaleZ: 0.57, v: 0.0 },
    { x: 0.035, scaleY: 0.575, scaleZ: 0.56, v: 0.28 },
    { x: 0.092, scaleY: 0.545, scaleZ: 0.53, v: 0.65 },
    { x: 0.118, scaleY: 0.495, scaleZ: 0.48, v: 1.0 },
  ];
  return createLoftedSuperellipse(rings, 72, CUP_RY, CUP_RZ, 3.1, false);
}

/**
 * Machined perimeter magnetic mating ring frame (sits flush on cushion back & baffle face).
 */
export function createMagneticRingGeometry(
  x = 0.0,
  innerScale = 0.805,
  outerScale = 0.935,
  thickness = 0.018
): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { x: x - thickness * 0.5, scaleY: innerScale, scaleZ: innerScale, v: 0 },
    { x: x - thickness * 0.5, scaleY: outerScale, scaleZ: outerScale, v: 0.3 },
    { x: x + thickness * 0.5, scaleY: outerScale, scaleZ: outerScale, v: 0.6 },
    { x: x + thickness * 0.5, scaleY: innerScale, scaleZ: innerScale, v: 1.0 },
    { x: x - thickness * 0.5, scaleY: innerScale, scaleZ: innerScale, v: 1.0 },
  ];
  return createLoftedSuperellipse(rings, 84, CUP_RY, CUP_RZ, CUP_POWER, true);
}

/**
 * Molded inner acoustic baffle housing matching detached reference & exploded layer 4.
 */
export function createAcousticBaffleGeometry(): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { x: 0.008, scaleY: 0.918, scaleZ: 0.918, v: 0.0 },
    { x: -0.012, scaleY: 0.905, scaleZ: 0.905, v: 0.12 },
    { x: -0.016, scaleY: 0.815, scaleZ: 0.815, v: 0.25 },
    { x: 0.028, scaleY: 0.72, scaleZ: 0.71, v: 0.52 },
    { x: 0.095, scaleY: 0.65, scaleZ: 0.635, v: 0.80 },
    { x: 0.125, scaleY: 0.57, scaleZ: 0.555, v: 1.0 },
  ];
  return createLoftedSuperellipse(rings, 92, CUP_RY, CUP_RZ, CUP_POWER, false);
}

/**
 * Individually sculpted radial knurled Digital Crown perimeter geometry.
 * Real geometric flutes catch razor-sharp studio specular reflections during macro zoom!
 */
export function createDigitalCrownDialGeometry(
  radius = 0.064,
  height = 0.036,
  teeth = 48
): THREE.BufferGeometry {
  const radialSegs = teeth * 2;
  const shape = new THREE.Shape();
  for (let i = 0; i < radialSegs; i++) {
    const a = (i / radialSegs) * Math.PI * 2;
    const isPeak = i % 2 === 0;
    const r = isPeak ? radius + 0.0038 : radius - 0.0012;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: true,
    bevelThickness: 0.0045,
    bevelSize: 0.0032,
    bevelSegments: 3,
    curveSegments: 1,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, -height * 0.5, 0);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Flush oval pill geometry for the Noise Control button.
 */
export function createPillGeometry(length = 0.112, width = 0.044, thickness = 0.022): THREE.BufferGeometry {
  const r = width * 0.5;
  const halfStraight = Math.max(0.001, (length - width) * 0.5);
  const shape = new THREE.Shape();
  shape.absarc(-halfStraight, 0, r, Math.PI * 0.5, Math.PI * 1.5, false);
  shape.absarc(halfStraight, 0, r, -Math.PI * 0.5, Math.PI * 0.5, false);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.0045,
    bevelSize: 0.003,
    bevelSegments: 3,
    curveSegments: 24,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, -thickness * 0.5, 0);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Headband breathable perforated knit-mesh canopy lofted smoothly between two arch curves.
 * Narrow near the side sleeves, flaring gracefully wide across the top crown!
 */
export function createHeadbandCanopyGeometry(): {
  geometry: THREE.BufferGeometry;
  frontRailPoints: THREE.Vector3[];
  backRailPoints: THREE.Vector3[];
} {
  const uSegs = 64;
  const vSegs = 12;

  const frontRailPoints: THREE.Vector3[] = [];
  const backRailPoints: THREE.Vector3[] = [];

  // Smooth broad Apple AirPods Max arch sweeping from (-0.69, 0.24) up over crown (0, 0.945) to (+0.69, 0.24)
  for (let i = 0; i <= uSegs; i++) {
    const u = i / uSegs; // 0..1
    const theta = Math.PI - u * Math.PI; // PI -> 0
    const archX = Math.cos(theta) * 0.688;
    const archY = 0.245 + Math.pow(Math.max(0, Math.sin(theta)), 0.86) * 0.705;

    // Subtle flare of canopy width: narrow near sleeves, rich wide crown across center!
    const flare = Math.pow(Math.sin(u * Math.PI), 0.58);
    const halfWidthZ = 0.046 + flare * 0.145;

    // Slight gentle vertical crown dip inward on the mesh center (taut hammock tension!)
    frontRailPoints.push(new THREE.Vector3(archX, archY, halfWidthZ));
    backRailPoints.push(new THREE.Vector3(archX, archY, -halfWidthZ));
  }

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= uSegs; i++) {
    const u = i / uSegs;
    const f = frontRailPoints[i];
    const b = backRailPoints[i];
    for (let j = 0; j <= vSegs; j++) {
      const v = j / vSegs;
      const x = THREE.MathUtils.lerp(b.x, f.x, v);
      const z = THREE.MathUtils.lerp(b.z, f.z, v);
      // Very slight taut concave drop along top canopy cross-section
      const bow = Math.sin(v * Math.PI) * 0.012 * Math.sin(u * Math.PI);
      const y = THREE.MathUtils.lerp(b.y, f.y, v) - bow;
      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  const stride = vSegs + 1;
  for (let i = 0; i < uSegs; i++) {
    for (let j = 0; j < vSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, c, b, a, d, c);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  return { geometry, frontRailPoints, backRailPoints };
}

/**
 * Contoured silicone sleeve wrapping the lower curved headband arms down to chrome collars.
 */
export function createHeadbandSleeveGeometry(side: 1 | -1): THREE.BufferGeometry {
  const curvePts: THREE.Vector3[] = [];
  const steps = 20;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps; // 0 = collar bottom, 1 = merges smoothly into canopy rails
    const u = side === -1 ? t * 0.235 : 1 - t * 0.235;
    const theta = Math.PI - u * Math.PI;
    const x = Math.cos(theta) * 0.688;
    const y = 0.215 + Math.pow(Math.max(0, Math.sin(theta)), 0.86) * 0.705;
    curvePts.push(new THREE.Vector3(x, y, 0));
  }
  const curve = new THREE.CatmullRomCurve3(curvePts);
  return new THREE.TubeGeometry(curve, 36, 0.058, 32, false);
}

/**
 * Sculpted dark internal structural chassis visible inside exploded outer shell (layer 1).
 */
export function createInternalChassisGeometry(): THREE.BufferGeometry {
  const outer = new THREE.Shape();
  const segs = 64;
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const [y, z] = superellipseYZ(a, CUP_RY * 0.84, CUP_RZ * 0.84, CUP_POWER);
    if (i === 0) outer.moveTo(z, y);
    else outer.lineTo(z, y);
  }
  const hole = new THREE.Path();
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const [y, z] = superellipseYZ(a, CUP_RY * 0.56, CUP_RZ * 0.54, 3.1);
    if (i === 0) hole.moveTo(z, y);
    else hole.lineTo(z, y);
  }
  outer.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(outer, {
    depth: 0.045,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
    bevelSegments: 2,
  });
  geo.rotateY(Math.PI / 2);
  geo.translate(-0.022, 0, 0);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Curved C-shaped mainboard PCB following lower inner arc of ear cup (exploded layer 2).
 */
export function createCurvedPcbGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const outerR = 0.34;
  const innerR = 0.21;
  const startA = -Math.PI * 0.88;
  const endA = -Math.PI * 0.12;
  const steps = 28;

  for (let i = 0; i <= steps; i++) {
    const a = THREE.MathUtils.lerp(startA, endA, i / steps);
    const x = Math.cos(a) * outerR;
    const y = Math.sin(a) * outerR * 1.18;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  for (let i = steps; i >= 0; i--) {
    const a = THREE.MathUtils.lerp(startA, endA, i / steps);
    const x = Math.cos(a) * innerR;
    const y = Math.sin(a) * innerR * 1.18;
    shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.016,
    bevelEnabled: true,
    bevelThickness: 0.002,
    bevelSize: 0.002,
    bevelSegments: 1,
  });
  geo.rotateY(Math.PI / 2);
  geo.translate(-0.008, -0.02, 0);

  // Remap UVs cleanly into [0..1]
  const pos = geo.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getZ(i);
    const y = pos.getY(i);
    uv[i * 2] = (z + outerR) / (outerR * 2);
    uv[i * 2 + 1] = (y + outerR * 1.2) / (outerR * 0.9);
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Contoured Smart Case outer shell matching the iconic twin-pocket AirPods Max folio
 * with bottom crescent cutouts showing the anodized aluminum cups!
 */
export function createSmartCaseBodyGeometry(): {
  frontWall: THREE.BufferGeometry;
  backWall: THREE.BufferGeometry;
  gusset: THREE.BufferGeometry;
  innerBack: THREE.BufferGeometry;
  flap: THREE.BufferGeometry;
  flapBorder: THREE.BufferGeometry;
} {
  // Smooth parametric lofted twin-lobe cradle matching 71a580d1.jpg with ZERO diagonal creases!
  const halfW = 1.04;
  const cols = 72;
  const rows = 36;

  // Top & bottom silhouette Y curves along x in [-halfW, +halfW]
  const topYAt = (x: number): number => {
    const ax = Math.abs(x) / halfW;
    if (ax < 0.45) return 0.085;
    const u = (ax - 0.45) / 0.55;
    return 0.085 - Math.pow(u, 2.2) * 0.34;
  };

  const botYAt = (x: number): number => {
    const ax = Math.abs(x);
    // Smooth twin rounded lobes dipping to -0.96 under each ear cup (centered ~±0.46)
    // with soft center valley rising to -0.76 at x = 0!
    const lobeCenter = 0.48;
    const d = (ax - lobeCenter) / 0.56;
    const lobe = Math.sqrt(Math.max(0.0, 1.0 - d * d));
    const centerLift = Math.exp(-Math.pow(ax / 0.19, 2)) * 0.19;
    return -0.255 - lobe * 0.715 + centerLift * (1 - lobe * 0.15);
  };

  const makeSmoothWall = (sideSign: 1 | -1, insetZ = 0): THREE.BufferGeometry => {
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    for (let j = 0; j <= rows; j++) {
      const v = j / rows; // 0 = bottom, 1 = top
      for (let i = 0; i <= cols; i++) {
        const u = i / cols;
        const x = THREE.MathUtils.lerp(-halfW, halfW, u);
        const yBot = botYAt(x);
        const yTop = topYAt(x);
        const y = THREE.MathUtils.lerp(yBot, yTop, v);

        // Smooth organic twin pillow contours generously enveloping BOTH ear cups with zero clip-through
        const dL = Math.hypot((x + 0.46) / 0.50, (y + 0.43) / 0.54);
        const dR = Math.hypot((x - 0.46) / 0.50, (y + 0.43) / 0.54);
        const pL = Math.max(0, 1 - dL * dL);
        const pR = Math.max(0, 1 - dR * dR);
        const pillow = Math.max(Math.sqrt(pL), Math.sqrt(pR));

        // Center vertical crease seam between left & right pockets
        const seam = Math.exp(-Math.pow(x / 0.068, 2)) * 0.088;
        // Edge pinch smoothly seals front & back sheets along left, right, and bottom borders
        const sideDist = Math.max(0, 1 - Math.abs(x) / halfW);
        const botPinch = Math.pow(Math.min(1, v / 0.20), 0.45);
        const sidePinch = Math.pow(Math.min(1, sideDist / 0.14), 0.45);
        const envelope = sidePinch * botPinch;

        const zBase = (0.245 + pillow * 0.22 - seam) * envelope;
        const z = sideSign * zBase + insetZ;

        positions.push(x, y, z);
        uvs.push(u, v);
      }
    }

    const stride = cols + 1;
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const a = j * stride + i;
        const b = a + 1;
        const c = (j + 1) * stride + i;
        const d = c + 1;
        if (sideSign > 0) {
          indices.push(a, b, d, a, d, c);
        } else {
          indices.push(a, d, b, a, c, d);
        }
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  };

  const frontWall = makeSmoothWall(1, 0);
  const backWall = makeSmoothWall(-1, 0);
  const innerBack = makeSmoothWall(-1, 0.025);

  // Subtle decorative bottom seam rim bridging lower pockets cleanly without side nubs
  const rimPts: THREE.Vector3[] = [];
  for (let i = 2; i <= 70; i++) {
    const x = THREE.MathUtils.lerp(-halfW, halfW, i / 72);
    rimPts.push(new THREE.Vector3(x, botYAt(x), 0));
  }
  const gusset = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rimPts), 96, 0.016, 12, false);

  // Articulated Magnetic Top Flap (origin at hinge line y = 0, z = 0)
  const fW = 0.445;
  const fH = 0.46;
  const fR = 0.145;
  const flapShape = new THREE.Shape();
  flapShape.moveTo(-fW, 0);
  flapShape.lineTo(fW, 0);
  flapShape.lineTo(fW, -(fH - fR));
  flapShape.absarc(fW - fR, -(fH - fR), fR, 0, -Math.PI * 0.5, true);
  flapShape.lineTo(-(fW - fR), -fH);
  flapShape.absarc(-(fW - fR), -(fH - fR), fR, -Math.PI * 0.5, -Math.PI, true);
  flapShape.closePath();

  const flap = new THREE.ExtrudeGeometry(flapShape, {
    depth: 0.026,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.006,
    bevelSegments: 4,
    curveSegments: 28,
  });
  flap.translate(0, 0, -0.013);
  flap.computeVertexNormals();

  // Tightly seated perimeter stitched border matching rounded flap bottom & sides ONLY (never crossing top hinge!)
  const borderPts: THREE.Vector3[] = [];
  const bw = fW * 0.94;
  const bh = fH * 0.94;
  const br = fR * 0.92;
  borderPts.push(new THREE.Vector3(-bw, -0.02, 0.022));
  borderPts.push(new THREE.Vector3(-bw, -(bh - br), 0.022));
  for (let i = 0; i <= 12; i++) {
    const a = Math.PI + (i / 12) * Math.PI * 0.5;
    borderPts.push(new THREE.Vector3(-(bw - br) + Math.cos(a) * br, -(bh - br) + Math.sin(a) * br, 0.022));
  }
  for (let i = 0; i <= 12; i++) {
    const a = -Math.PI * 0.5 + (i / 12) * Math.PI * 0.5;
    borderPts.push(new THREE.Vector3(bw - br + Math.cos(a) * br, -(bh - br) + Math.sin(a) * br, 0.022));
  }
  borderPts.push(new THREE.Vector3(bw, -0.02, 0.022));
  const flapBorder = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(borderPts), 72, 0.005, 8, false);

  return { frontWall, backWall, gusset, innerBack, flap, flapBorder };
}
