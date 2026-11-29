import * as THREE from 'three';
import { WATCH_SPECS } from './watchManifest';

/**
 * Generates planar UVs mapping [-R, +R] in XY to [0, 1] in UV.
 */
function applyPlanarXYUVs(geo: THREE.BufferGeometry, radius: number): void {
  const pos = geo.attributes.position;
  const uvs = new Float32Array(pos.count * 2);
  const inv = 1 / (2 * radius);
  for (let i = 0; i < pos.count; i++) {
    uvs[i * 2] = 0.5 + pos.getX(i) * inv;
    uvs[i * 2 + 1] = 0.5 + pos.getY(i) * inv;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
}

/**
 * Generates clean triplanar-style brushed-metal UVs scaled for meter-unit watch parts
 * (fixes ExtrudeGeometry tiny ~0.01m UVs so fine 0.05mm satin steel grain renders crisply!).
 * Brushed streaks run along `grainAxis` ('y' = along lugs/bracelet length, 'x' = radial/horizontal).
 */
function applyBrushedSteelUVs(
  geo: THREE.BufferGeometry,
  scaleU: number = 140,
  scaleV: number = 140,
  grainAlongY: boolean = true
): void {
  geo.computeVertexNormals();
  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    const nz = Math.abs(norm.getZ(i));
    let u = 0;
    let v = 0;
    if (nz >= nx && nz >= ny) {
      // Top/bottom face: brushed lines in brushedTex run horizontally along U!
      u = grainAlongY ? y * scaleU : x * scaleU;
      v = grainAlongY ? x * scaleV : y * scaleV;
    } else if (nx >= ny) {
      // Side flank
      u = grainAlongY ? y * scaleU : z * scaleU;
      v = grainAlongY ? z * scaleV : y * scaleV;
    } else {
      u = x * scaleU;
      v = z * scaleV;
    }
    uvs[i * 2] = u;
    uvs[i * 2 + 1] = v;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
}

/**
 * Rounded rectangle THREE.Shape or THREE.Path centered at (cx, cy).
 */
function createRoundedRectPath(
  cx: number,
  cy: number,
  w: number,
  h: number,
  r: number
): THREE.Path {
  const path = new THREE.Path();
  const hw = w / 2;
  const hh = h / 2;
  const cr = Math.min(r, hw, hh);
  path.moveTo(cx - hw + cr, cy - hh);
  path.lineTo(cx + hw - cr, cy - hh);
  path.quadraticCurveTo(cx + hw, cy - hh, cx + hw, cy - hh + cr);
  path.lineTo(cx + hw, cy + hh - cr);
  path.quadraticCurveTo(cx + hw, cy + hh, cx + hw - cr, cy + hh);
  path.lineTo(cx - hw + cr, cy + hh);
  path.quadraticCurveTo(cx - hw, cy + hh, cx - hw, cy + hh - cr);
  path.lineTo(cx - hw, cy - hh + cr);
  path.quadraticCurveTo(cx - hw, cy - hh, cx - hw + cr, cy - hh);
  return path;
}

/**
 * Hollow sculpted Oyster midcase ring (lathed around Z axis) so exploded view
 * exposes the real hollow watch case interior.
 */
export function createMidcaseGeometry(): THREE.BufferGeometry {
  const rIn = 0.0148;
  const rOut = WATCH_SPECS.caseRadius;
  // LatheGeometry revolves around Y; we build profile in (r, y) then rotateX(PI/2) so revolution axis becomes Z.
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(rIn, -0.0046),
    new THREE.Vector2(rOut - 0.0018, -0.0046),
    new THREE.Vector2(rOut - 0.0005, -0.0036),
    new THREE.Vector2(rOut, -0.0018),
    new THREE.Vector2(rOut + 0.00025, 0.0),
    new THREE.Vector2(rOut, 0.0018),
    new THREE.Vector2(rOut - 0.0006, 0.0030),
    new THREE.Vector2(0.0178, 0.0033),
    new THREE.Vector2(0.0156, 0.0033),
    new THREE.Vector2(rIn, 0.0029),
    new THREE.Vector2(rIn, -0.0046),
  ];
  const geo = new THREE.LatheGeometry(pts, 96);
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpted curved tapered Oyster lug (single quadrant; mirrored across X and Y for all 4 lugs).
 * Seamlessly integrates into the 41mm midcase curve with refined bevels and ergonomic wrist taper.
 */
export function createOysterLugGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const innerX = WATCH_SPECS.lugWidth * 0.5 - 0.0003; // Tight flush fit against solid end links
  const outerBaseX = 0.0182;
  const outerTipX = 0.0138;
  const baseY = 0.0112; // Embeds cleanly into midcase curve with zero seam step!
  const tipY = WATCH_SPECS.lugToLug * 0.5;

  shape.moveTo(innerX, baseY);
  shape.lineTo(outerBaseX, baseY);
  shape.quadraticCurveTo(0.0176, 0.0185, outerTipX, tipY);
  shape.lineTo(innerX + 0.0002, tipY);
  shape.lineTo(innerX, baseY);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.0066,
    bevelEnabled: true,
    bevelThickness: 0.00065,
    bevelSize: 0.0005,
    bevelSegments: 5,
    curveSegments: 20,
  });

  geo.translate(0, 0, -0.0040);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = Math.max(0, (y - baseY) / (tipY - baseY));
    const droop = -t * t * 0.0032;
    const taper = 1 - t * 0.22;
    // Subtle organic convex micro-crown across lug width & length so metallic HDRI gradients sweep smoothly!
    const xNorm = THREE.MathUtils.clamp((x - innerX) / (outerBaseX - innerX), 0, 1);
    const crownBump = Math.sin(xNorm * Math.PI) * 0.00038 + Math.sin(t * Math.PI) * 0.00028;
    const zSign = z >= -0.0006 ? 1 : -0.4;
    pos.setZ(i, z * taper + droop + crownBump * zSign);
  }
  applyBrushedSteelUVs(geo, 125, 160, true);
  return geo;
}

/**
 * Contoured Oyster crown guard (upper or lower flank of 3 o'clock crown) with subtle organic crowning.
 */
export function createCrownGuardGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0.0175, 0.0096);
  shape.quadraticCurveTo(0.0218, 0.0074, 0.0234, 0.0052);
  shape.quadraticCurveTo(0.0238, 0.0040, 0.0226, 0.0036);
  shape.lineTo(0.0185, 0.0038);
  shape.lineTo(0.0175, 0.0096);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.0056,
    bevelEnabled: true,
    bevelThickness: 0.00095,
    bevelSize: 0.00072,
    bevelSegments: 5,
    curveSegments: 16,
  });
  geo.translate(0, 0, -0.0030);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = THREE.MathUtils.clamp((x - 0.0175) / 0.0063, 0, 1);
    const yNorm = THREE.MathUtils.clamp((y - 0.0036) / 0.006, 0, 1);
    // Smooth organic shoulder crown for authentic liquid-chrome reflection band!
    const bulge = Math.sin(t * Math.PI) * Math.sin(yNorm * Math.PI) * 0.00045;
    pos.setZ(i, z + (z >= 0 ? bulge : -bulge * 0.5));
  }
  applyBrushedSteelUVs(geo, 120, 120, false);
  return geo;
}

/**
 * Hermetic fluted screw-down Oystersteel caseback (fluted outer edge + satin dome).
 */
export function createCasebackGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const flutes = 120;
  const rOuter = 0.0186;
  const rInner = 0.01805;
  for (let i = 0; i <= flutes * 2; i++) {
    const a = (i / (flutes * 2)) * Math.PI * 2;
    const r = i % 2 === 0 ? rOuter : rInner;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.0014,
    bevelEnabled: true,
    bevelThickness: 0.00035,
    bevelSize: 0.0003,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.0007);
  geo.computeVertexNormals();
  return geo;
}

/**
 * 120-tooth scalloped 18ct yellow gold fluted bezel carrier ring (EXPLICIT 128-pt hollow hole!).
 */
export function createFlutedBezelCarrierGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const teeth = 120;
  const rPeak = WATCH_SPECS.bezelOuterRadius + 0.0003;
  const rValley = WATCH_SPECS.bezelOuterRadius - 0.00045;
  const steps = teeth * 4;

  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const wave = 0.5 + 0.5 * Math.cos(a * teeth);
    const r = rValley + (rPeak - rValley) * Math.pow(wave, 0.7);
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }

  // Explicitly plot clockwise inner circular hole with 128 vertices so it NEVER collapses!
  const hole = new THREE.Path();
  const rHole = WATCH_SPECS.bezelInsertInnerRadius + 0.00025;
  const holeSegs = 128;
  for (let i = 0; i <= holeSegs; i++) {
    const a = -(i / holeSegs) * Math.PI * 2;
    const x = Math.cos(a) * rHole;
    const y = Math.sin(a) * rHole;
    if (i === 0) hole.moveTo(x, y);
    else hole.lineTo(x, y);
  }
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.0015,
    bevelEnabled: true,
    bevelThickness: 0.0003,
    bevelSize: 0.00022,
    bevelSegments: 3,
    curveSegments: 16,
  });
  geo.translate(0, 0, -0.00055);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sloped Blue Cerachrom ceramic bezel insert ring with crisp planar top UVs.
 */
export function createBezelInsertGeometry(): THREE.BufferGeometry {
  const rIn = WATCH_SPECS.bezelInsertInnerRadius;
  const rOut = WATCH_SPECS.bezelInsertOuterRadius;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(rIn, 0.0),
    new THREE.Vector2(rOut, 0.0),
    new THREE.Vector2(rOut, 0.00038),
    new THREE.Vector2(rOut - 0.00035, 0.00056),
    new THREE.Vector2(rIn + 0.00035, 0.00092),
    new THREE.Vector2(rIn, 0.00072),
    new THREE.Vector2(rIn, 0.0),
  ];
  const geo = new THREE.LatheGeometry(pts, 128);
  geo.rotateX(Math.PI / 2);
  applyPlanarXYUVs(geo, rOut);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Flat beveled Sapphire crystal disc.
 */
export function createSapphireCrystalGeometry(): THREE.BufferGeometry {
  const r = WATCH_SPECS.crystalRadius;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.00001, 0.0),
    new THREE.Vector2(r, 0.0),
    new THREE.Vector2(r, 0.00075),
    new THREE.Vector2(r - 0.00045, 0.00112),
    new THREE.Vector2(0.00001, 0.00114),
  ];
  const geo = new THREE.LatheGeometry(pts, 96);
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Curved plano-convex Cyclops magnifying lens over 3 o'clock date window.
 * True curved spherical-dome upper surface for genuine IOR 1.76 optical magnification!
 */
export function createCyclopsLensGeometry(): THREE.BufferGeometry {
  const w = 0.0054;
  const h = 0.0044;
  const segX = 28;
  const segY = 24;
  const geo = new THREE.BoxGeometry(w, h, 0.0012, segX, segY, 2);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    // Superellipse rounding for authentic Rolex rectangular-pillow Cyclops silhouette
    const nx = x / (w * 0.5);
    const ny = y / (h * 0.5);
    const r4 = Math.pow(Math.abs(nx), 4) + Math.pow(Math.abs(ny), 4);
    if (r4 > 1.0) {
      const scale = Math.pow(r4, -0.25);
      x *= scale;
      y *= scale;
    }

    const rNormSq = Math.min(1.0, (x / (w * 0.5)) ** 2 + (y / (h * 0.5)) ** 2);
    if (z > 0) {
      // Smooth convex optical magnifying dome (plano-convex lens profile)
      const dome = Math.sqrt(Math.max(0.001, 1.0 - rNormSq * 0.88)) * 0.00105;
      z = dome;
    } else {
      z = 0.0;
    }

    pos.setXYZ(i, x, y, z);
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Royal Blue Sunray Dial disc WITH physical rectangular 3 o'clock date aperture hole.
 */
export function createDialGeometry(): THREE.BufferGeometry {
  const r = WATCH_SPECS.dialRadius;
  const shape = new THREE.Shape();
  shape.absarc(0, 0, r, 0, Math.PI * 2, false);

  // Physical date window cutout at 3 o'clock!
  const hole = createRoundedRectPath(
    WATCH_SPECS.dateWindowX,
    WATCH_SPECS.dateWindowY,
    WATCH_SPECS.dateWindowWidth,
    WATCH_SPECS.dateWindowHeight,
    0.00028
  );
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.00042,
    bevelEnabled: false,
    curveSegments: 96,
  });
  geo.translate(0, 0, -0.00021);
  applyPlanarXYUVs(geo, r);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Physical 31-day Date Disc annular ring sitting directly behind the dial aperture.
 */
export function createDateDiscGeometry(): THREE.BufferGeometry {
  const rOut = 0.0132;
  const rIn = 0.0074;
  const shape = new THREE.Shape();
  shape.absarc(0, 0, rOut, 0, Math.PI * 2, false);
  const hole = new THREE.Path();
  hole.absarc(0, 0, rIn, 0, Math.PI * 2, true);
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.00028,
    bevelEnabled: false,
    curveSegments: 96,
  });
  geo.translate(0, 0, -0.00014);
  applyPlanarXYUVs(geo, rOut);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Mercedes-style 18ct gold Hour Hand (frame + separate luminous insert meshes).
 * Oriented pointing straight UP (+Y, 12 o'clock) with pivot at (0, 0, 0).
 */
export function createMercedesHourHandGeometries(): {
  goldFrame: THREE.BufferGeometry;
  lumeInsert: THREE.BufferGeometry;
} {
  // Gold silhouette: tapered stem + circular Mercedes ring + pointed spear tip
  const frameShape = new THREE.Shape();
  frameShape.moveTo(-0.00075, -0.0022);
  frameShape.lineTo(0.00075, -0.0022);
  frameShape.lineTo(0.00072, 0.0046);
  // Mercedes circular bulge around y = 0.0063, radius = 0.00185
  const cy = 0.0063;
  const R = 0.00185;
  for (let i = 0; i <= 18; i++) {
    const a = -Math.PI * 0.36 + (i / 18) * (Math.PI * 0.72);
    frameShape.lineTo(Math.cos(a) * R, cy + Math.sin(a) * R);
  }
  frameShape.lineTo(0.00058, 0.0080);
  frameShape.lineTo(0.0, 0.0098); // Tip
  frameShape.lineTo(-0.00058, 0.0080);
  for (let i = 0; i <= 18; i++) {
    const a = Math.PI * 0.64 + (i / 18) * (Math.PI * 0.72);
    frameShape.lineTo(Math.cos(a) * R, cy + Math.sin(a) * R);
  }
  frameShape.lineTo(-0.00072, 0.0046);
  frameShape.closePath();

  const goldFrame = new THREE.ExtrudeGeometry(frameShape, {
    depth: 0.00026,
    bevelEnabled: true,
    bevelThickness: 0.00008,
    bevelSize: 0.00006,
    bevelSegments: 2,
  });
  goldFrame.translate(0, 0, -0.00013);
  goldFrame.computeVertexNormals();

  // Luminous inserts: 3-sector Mercedes circle + stem window + tip triangle
  const lumeShapes: THREE.Shape[] = [];
  const rLume = 0.00138;
  const spokeHalfAngle = 0.14;
  for (let s = 0; s < 3; s++) {
    const baseA = Math.PI / 2 + (s * Math.PI * 2) / 3;
    const aStart = baseA + spokeHalfAngle;
    const aEnd = baseA + (Math.PI * 2) / 3 - spokeHalfAngle;
    const sec = new THREE.Shape();
    sec.moveTo(0, cy);
    for (let k = 0; k <= 10; k++) {
      const a = aStart + (k / 10) * (aEnd - aStart);
      sec.lineTo(Math.cos(a) * rLume, cy + Math.sin(a) * rLume);
    }
    sec.closePath();
    lumeShapes.push(sec);
  }

  // Stem lume rectangle
  const stemLume = new THREE.Shape();
  stemLume.moveTo(-0.00042, 0.0014);
  stemLume.lineTo(0.00042, 0.0014);
  stemLume.lineTo(0.00042, 0.0044);
  stemLume.lineTo(-0.00042, 0.0044);
  stemLume.closePath();
  lumeShapes.push(stemLume);

  const lumeInsert = new THREE.ExtrudeGeometry(lumeShapes, {
    depth: 0.00014,
    bevelEnabled: false,
  });
  lumeInsert.translate(0, 0, 0.00011);
  lumeInsert.computeVertexNormals();

  return { goldFrame, lumeInsert };
}

/**
 * Faceted 18ct gold Minute Hand + recessed Chromalight lume strip.
 */
export function createMinuteHandGeometries(): {
  goldFrame: THREE.BufferGeometry;
  lumeInsert: THREE.BufferGeometry;
} {
  const frameShape = new THREE.Shape();
  frameShape.moveTo(-0.00062, -0.0024);
  frameShape.lineTo(0.00062, -0.0024);
  frameShape.lineTo(0.00052, 0.0118);
  frameShape.lineTo(0.0, 0.0136);
  frameShape.lineTo(-0.00052, 0.0118);
  frameShape.closePath();

  const goldFrame = new THREE.ExtrudeGeometry(frameShape, {
    depth: 0.00024,
    bevelEnabled: true,
    bevelThickness: 0.00007,
    bevelSize: 0.00005,
    bevelSegments: 2,
  });
  goldFrame.translate(0, 0, -0.00012);
  goldFrame.computeVertexNormals();

  const lumeShape = new THREE.Shape();
  lumeShape.moveTo(-0.00032, 0.0018);
  lumeShape.lineTo(0.00032, 0.0018);
  lumeShape.lineTo(0.00025, 0.0115);
  lumeShape.lineTo(-0.00025, 0.0115);
  lumeShape.closePath();

  const lumeInsert = new THREE.ExtrudeGeometry(lumeShape, {
    depth: 0.00014,
    bevelEnabled: false,
  });
  lumeInsert.translate(0, 0, 0.00010);
  lumeInsert.computeVertexNormals();

  return { goldFrame, lumeInsert };
}

/**
 * Lollipop 18ct gold Seconds Hand + circular Chromalight lollipop dot.
 */
export function createSecondsHandGeometries(): {
  goldFrame: THREE.BufferGeometry;
  lumeInsert: THREE.BufferGeometry;
} {
  const frameShape = new THREE.Shape();
  frameShape.moveTo(-0.00038, -0.0042);
  frameShape.lineTo(0.00038, -0.0042);
  frameShape.lineTo(0.00024, -0.0012);
  frameShape.lineTo(0.00015, 0.0080);
  // Lollipop circle around y = 0.0092, radius = 0.00095
  const cy = 0.0092;
  const R = 0.00095;
  for (let i = 0; i <= 14; i++) {
    const a = -Math.PI * 0.42 + (i / 14) * (Math.PI * 0.84);
    frameShape.lineTo(Math.cos(a) * R, cy + Math.sin(a) * R);
  }
  frameShape.lineTo(0.00010, 0.0102);
  frameShape.lineTo(0.0, 0.0138);
  frameShape.lineTo(-0.00010, 0.0102);
  for (let i = 0; i <= 14; i++) {
    const a = Math.PI * 0.58 + (i / 14) * (Math.PI * 0.84);
    frameShape.lineTo(Math.cos(a) * R, cy + Math.sin(a) * R);
  }
  frameShape.lineTo(-0.00015, 0.0080);
  frameShape.lineTo(-0.00024, -0.0012);
  frameShape.closePath();

  const goldFrame = new THREE.ExtrudeGeometry(frameShape, {
    depth: 0.00016,
    bevelEnabled: true,
    bevelThickness: 0.00004,
    bevelSize: 0.00003,
    bevelSegments: 2,
  });
  goldFrame.translate(0, 0, -0.00008);
  goldFrame.computeVertexNormals();

  const lumeShape = new THREE.Shape();
  lumeShape.absarc(0, cy, 0.00068, 0, Math.PI * 2, false);
  const lumeInsert = new THREE.ExtrudeGeometry(lumeShape, {
    depth: 0.00012,
    bevelEnabled: false,
    curveSegments: 24,
  });
  lumeInsert.translate(0, 0, 0.00007);
  lumeInsert.computeVertexNormals();

  return { goldFrame, lumeInsert };
}

/**
 * 24-flute Triplock 18ct yellow gold winding crown (oriented along local +X axis).
 */
export function createTriplockCrownGeometry(): THREE.BufferGeometry {
  const flutes = 24;
  const rPeak = WATCH_SPECS.crownRadius;
  const rValley = WATCH_SPECS.crownRadius - 0.00038;
  const steps = flutes * 4;
  const shape = new THREE.Shape();

  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const wave = 0.5 + 0.5 * Math.cos(a * flutes);
    const r = rValley + (rPeak - rValley) * Math.pow(wave, 0.65);
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: WATCH_SPECS.crownLength - 0.0008,
    bevelEnabled: true,
    bevelThickness: 0.00042,
    bevelSize: 0.00032,
    bevelSegments: 4,
    curveSegments: 1,
  });
  // Rotate so extrusion axis (+Z) aligns with crown radial axis (+X)
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Embossed 3D Rolex coronet + 3 Triplock dots for the crown end cap (facing +X).
 */
export function createCrownEmblemGeometry(): THREE.BufferGeometry {
  const shapes: THREE.Shape[] = [];
  const scale = 0.0022;

  // Base oval
  const base = new THREE.Shape();
  base.absellipse(0, -0.32 * scale, 0.34 * scale, 0.10 * scale, 0, Math.PI * 2, false, 0);
  shapes.push(base);

  // 5 prongs
  const prongs = [
    { bx: -0.25, tx: -0.45, ty: 0.32 },
    { bx: -0.12, tx: -0.22, ty: 0.48 },
    { bx: 0.0, tx: 0.0, ty: 0.56 },
    { bx: 0.12, tx: 0.22, ty: 0.48 },
    { bx: 0.25, tx: 0.45, ty: 0.32 },
  ];
  for (const pr of prongs) {
    const s = new THREE.Shape();
    s.moveTo((pr.bx - 0.042) * scale, -0.28 * scale);
    s.lineTo(pr.tx * scale, pr.ty * scale);
    s.lineTo((pr.bx + 0.042) * scale, -0.28 * scale);
    s.closePath();
    shapes.push(s);

    const tip = new THREE.Shape();
    tip.absarc(pr.tx * scale, (pr.ty + 0.045) * scale, 0.068 * scale, 0, Math.PI * 2, false);
    shapes.push(tip);
  }

  // 3 Triplock waterproofness dots below coronet
  for (const dx of [-0.24, 0, 0.24]) {
    const dot = new THREE.Shape();
    dot.absarc(dx * scale, -0.60 * scale, 0.072 * scale, 0, Math.PI * 2, false);
    shapes.push(dot);
  }

  const geo = new THREE.ExtrudeGeometry(shapes, {
    depth: 0.00022,
    bevelEnabled: true,
    bevelThickness: 0.00005,
    bevelSize: 0.00004,
    bevelSegments: 2,
    curveSegments: 10,
  });
  // Rotate so 5 crown prongs stand 100% UPRIGHT toward +Z (dial) in horizontal Hero view (PDF Page 1 & 3)!
  geo.rotateZ(Math.PI / 2);
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Threaded machined steel crown tube (exposed during Phase 3 unscrewing!).
 */
export function createThreadedCrownTubeGeometry(): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [];
  const length = 0.0044;
  const rCore = 0.00205;
  const rThread = 0.00232;
  const threads = 9;
  pts.push(new THREE.Vector2(0.0014, 0));
  pts.push(new THREE.Vector2(rCore, 0));
  for (let i = 0; i < threads; i++) {
    const y0 = 0.0006 + (i / threads) * (length - 0.0012);
    const yMid = y0 + (0.5 / threads) * (length - 0.0012);
    const y1 = y0 + (1.0 / threads) * (length - 0.0012);
    pts.push(new THREE.Vector2(rCore, y0));
    pts.push(new THREE.Vector2(rThread, yMid));
    pts.push(new THREE.Vector2(rCore, y1));
  }
  pts.push(new THREE.Vector2(rCore, length));
  pts.push(new THREE.Vector2(0.0014, length));

  const geo = new THREE.LatheGeometry(pts, 48);
  // Lathe axis +Y -> rotateZ(-PI/2) aligns it to +X!
  geo.rotateZ(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Precision toothed horological gear wheel for Calibre 3235 representative movement.
 */
export function createGearWheelGeometry(
  outerRadius: number,
  toothCount: number,
  thickness: number,
  spokes: number = 5
): THREE.BufferGeometry {
  const rRoot = outerRadius * 0.87;
  const shape = new THREE.Shape();
  const steps = toothCount * 4;

  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const mod = i % 4;
    const r = mod === 1 || mod === 2 ? outerRadius : rRoot;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }

  // Cutouts between spokes for authentic skeletonized Swiss gear wheel
  const rRimIn = outerRadius * 0.72;
  const rHub = outerRadius * 0.24;
  if (spokes > 0 && outerRadius > 0.0022) {
    for (let s = 0; s < spokes; s++) {
      const a0 = (s / spokes) * Math.PI * 2 + 0.18;
      const a1 = ((s + 1) / spokes) * Math.PI * 2 - 0.18;
      const hole = new THREE.Path();
      hole.moveTo(Math.cos(a0) * rHub, Math.sin(a0) * rHub);
      hole.lineTo(Math.cos(a0) * rRimIn, Math.sin(a0) * rRimIn);
      for (let k = 1; k <= 6; k++) {
        const ak = a0 + (k / 6) * (a1 - a0);
        hole.lineTo(Math.cos(ak) * rRimIn, Math.sin(ak) * rRimIn);
      }
      hole.lineTo(Math.cos(a1) * rHub, Math.sin(a1) * rHub);
      for (let k = 5; k >= 0; k--) {
        const ak = a0 + (k / 6) * (a1 - a0);
        hole.lineTo(Math.cos(ak) * rHub, Math.sin(ak) * rHub);
      }
      shape.holes.push(hole);
    }
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: thickness * 0.12,
    bevelSize: thickness * 0.08,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -thickness * 0.5);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Bidirectional skeletonized Perpetual automatic winding rotor.
 */
export function createPerpetualRotorGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const rOuter = 0.0138;
  const rHub = 0.0028;

  // Semicircular weighted arc (-170° to -10° — sits cleanly on lower half, spins continuously!)
  const aStart = -Math.PI * 0.94;
  const aEnd = -Math.PI * 0.06;
  shape.moveTo(Math.cos(aStart) * rHub, Math.sin(aStart) * rHub);
  for (let i = 0; i <= 48; i++) {
    const a = aStart + (i / 48) * (aEnd - aStart);
    shape.lineTo(Math.cos(a) * rOuter, Math.sin(a) * rOuter);
  }
  shape.lineTo(Math.cos(aEnd) * rHub, Math.sin(aEnd) * rHub);
  for (let i = 16; i >= 0; i--) {
    const a = aStart + (i / 16) * (aEnd - aStart);
    shape.lineTo(Math.cos(a) * rHub, Math.sin(a) * rHub);
  }
  shape.closePath();

  // Two skeletonized weight-saving cutouts (hallmark of Calibre 3235 Perpetual rotor!)
  const cutAngles: [number, number][] = [
    [-Math.PI * 0.84, -Math.PI * 0.56],
    [-Math.PI * 0.44, -Math.PI * 0.16],
  ];
  for (const [ca0, ca1] of cutAngles) {
    const cut = new THREE.Path();
    const r0 = 0.0046;
    const r1 = 0.0098;
    cut.moveTo(Math.cos(ca0) * r0, Math.sin(ca0) * r0);
    cut.lineTo(Math.cos(ca0) * r1, Math.sin(ca0) * r1);
    for (let k = 1; k <= 12; k++) {
      const a = ca0 + (k / 12) * (ca1 - ca0);
      cut.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
    }
    cut.lineTo(Math.cos(ca1) * r0, Math.sin(ca1) * r0);
    for (let k = 11; k >= 0; k--) {
      const a = ca0 + (k / 12) * (ca1 - ca0);
      cut.lineTo(Math.cos(a) * r0, Math.sin(a) * r0);
    }
    shape.holes.push(cut);
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.00055,
    bevelEnabled: true,
    bevelThickness: 0.00012,
    bevelSize: 0.0001,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.000275);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Blue Parachrom spiral hairspring (Archimedean spiral TubeGeometry).
 */
export function createHairspringGeometry(): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  const turns = 5.5;
  const samples = 140;
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const a = t * turns * Math.PI * 2;
    const r = 0.00045 + t * 0.0021;
    pts.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, 140, 0.000055, 6, false);
}

/**
 * Rounded beveled Oyster bracelet link piece (used for both outer brushed steel links and polished gold center links).
 */
export function createOysterLinkPieceGeometry(
  width: number,
  length: number,
  thickness: number
): THREE.BufferGeometry {
  // Side profile in YZ plane extruded along X so links have classic softly curved pillow tops!
  const shape = new THREE.Shape();
  const hl = length * 0.5;
  const ht = thickness * 0.5;
  const r = Math.min(ht * 0.72, hl * 0.4);

  shape.moveTo(-hl + r, -ht);
  shape.lineTo(hl - r, -ht);
  shape.quadraticCurveTo(hl, -ht, hl, -ht + r);
  shape.lineTo(hl, ht - r);
  shape.quadraticCurveTo(hl, ht, hl - r, ht * 1.08);
  shape.quadraticCurveTo(0, ht * 1.18, -hl + r, ht * 1.08);
  shape.quadraticCurveTo(-hl, ht, -hl, ht - r);
  shape.lineTo(-hl, -ht + r);
  shape.quadraticCurveTo(-hl, -ht, -hl + r, -ht);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: 0.00032,
    bevelSize: 0.00024,
    bevelSegments: 4,
    curveSegments: 12,
  });
  // Extrude depth along +Z; center along X after rotating Y by PI/2
  geo.translate(0, 0, -width * 0.5);
  geo.rotateY(Math.PI / 2);
  // Subtle micro-crowning along link width & crisp longitudinal brushed UVs so links look like real heavy steel!
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const xn = THREE.MathUtils.clamp(x / (width * 0.5), -1, 1);
    const dome = (1 - xn * xn) * 0.00022;
    if (z > 0) pos.setZ(i, z + dome);
  }
  applyBrushedSteelUVs(geo, 130, 175, true);
  return geo;
}

export interface BraceletLinkTransform {
  position: [number, number, number];
  rotationX: number;
  widthScale: number;
  length: number;
  isEndLink: boolean;
}

/**
 * Computes exact parametric closed Oyster bracelet loop link transforms
 * connecting 12 o'clock lugs around the rear Oysterlock clasp to 6 o'clock lugs.
 * Guarantees full closed sculptural watch silhouette with zero gaps!
 */
export function computeClosedBraceletLoop(): {
  links: BraceletLinkTransform[];
  claspPosition: [number, number, number];
} {
  const links: BraceletLinkTransform[] = [];

  // Ergonomic tight C-loop spline: solid end links seat flush into lugs, links articulate tightly
  const upperCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.0198, -0.0012), // Solid end link seated deeply & flush between upper lugs
    new THREE.Vector3(0, 0.0276, -0.0045),
    new THREE.Vector3(0, 0.0340, -0.0138),
    new THREE.Vector3(0, 0.0320, -0.0295),
    new THREE.Vector3(0, 0.0195, -0.0415),
    new THREE.Vector3(0, 0.0080, -0.0442),
  ]);

  const lowerCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.0198, -0.0012), // Solid end link seated deeply & flush between lower lugs
    new THREE.Vector3(0, -0.0276, -0.0045),
    new THREE.Vector3(0, -0.0340, -0.0138),
    new THREE.Vector3(0, -0.0320, -0.0295),
    new THREE.Vector3(0, -0.0195, -0.0415),
    new THREE.Vector3(0, -0.0080, -0.0442),
  ]);

  const linksPerSide = 12;

  const sampleSide = (curve: THREE.CatmullRomCurve3, sign: 1 | -1) => {
    for (let i = 0; i < linksPerSide; i++) {
      const u = (i + 0.5) / linksPerSide;
      const u0 = i / linksPerSide;
      const u1 = (i + 1) / linksPerSide;
      const pt = curve.getPointAt(u);
      const p0 = curve.getPointAt(u0);
      const p1 = curve.getPointAt(u1);
      const segLen = p0.distanceTo(p1);
      const tangent = p1.clone().sub(p0).normalize();

      const tDir = sign === 1 ? tangent : tangent.clone().negate();
      const rx = Math.atan2(tDir.z, tDir.y);

      const widthScale = 1.0 - u * 0.18;

      links.push({
        position: [pt.x, pt.y, pt.z],
        rotationX: rx,
        widthScale,
        length: segLen * 1.18, // Tight articulated Oyster link hinges with zero air gaps!
        isEndLink: i === 0,
      });
    }
  };

  sampleSide(upperCurve, 1);
  sampleSide(lowerCurve, -1);

  return {
    links,
    claspPosition: [0, 0, -0.0445],
  };
}
