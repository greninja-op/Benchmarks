import * as THREE from 'three'

/**
 * Parametric geometry generators. Everything on the watch is procedural —
 * no imported CAD, all dimensions in meters, case diameter 0.041.
 * The dial axis is +Z (12 o'clock is +Y, crown side is +X).
 */

export function latheProfile(points: [number, number][], segments = 96): THREE.LatheGeometry {
  const pts = points.map(([r, z]) => new THREE.Vector2(Math.max(r, 0.00002), z))
  const geo = new THREE.LatheGeometry(pts, segments)
  // lathe revolves around Y; rotate so the profile axis becomes +Z
  geo.rotateX(Math.PI / 2)
  return geo
}

function roundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape()
  const x = -w / 2
  const y = -h / 2
  s.moveTo(x + r, y)
  s.lineTo(x + w - r, y)
  s.quadraticCurveTo(x + w, y, x + w, y + r)
  s.lineTo(x + w, y + h - r)
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  s.lineTo(x + r, y + h)
  s.quadraticCurveTo(x, y + h, x, y + h - r)
  s.lineTo(x, y + r)
  s.quadraticCurveTo(x, y, x + r, y)
  return s
}

/** Rounded box via extrusion with bevel — used for lugs, links, bridges. */
export function roundedBox(w: number, h: number, d: number, r = 0.0008): THREE.BufferGeometry {
  const rr = Math.max(0, Math.min(r, w / 2 - 0.00001, h / 2 - 0.00001, d / 2 - 0.00001))
  const shape = roundedRectShape(Math.max(w - 2 * rr, 0.00001), Math.max(h - 2 * rr, 0.00001), rr)
  const inner = Math.max(d - 2 * rr, 0.00001)
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: inner,
    bevelEnabled: rr > 0,
    bevelThickness: rr,
    bevelSize: rr,
    bevelSegments: 2,
    curveSegments: 4,
  })
  geo.translate(0, 0, -inner / 2)
  geo.computeVertexNormals()
  return geo
}

/**
 * Cylinder with radial ridge displacement — crown knurling and gear teeth.
 * `teeth` ridges around the circumference, radial `depth` fraction.
 */
export function knurledCylinder(
  radiusTop: number,
  radiusBottom: number,
  height: number,
  teeth: number,
  depth: number,
  radialSegments?: number,
): THREE.BufferGeometry {
  const seg = radialSegments ?? Math.max(teeth * 2, 12)
  const geo = new THREE.CylinderGeometry(radiusTop, radiusBottom, height, seg, 1, false)
  const pos = geo.attributes.position as THREE.BufferAttribute
  const v = new THREE.Vector3()
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i)
    const r = Math.hypot(v.x, v.z)
    if (r < 1e-7) continue
    const theta = Math.atan2(v.z, v.x)
    const t = (theta / (2 * Math.PI)) * teeth
    const tri = 1 - 2 * Math.abs(t - Math.floor(t) - 0.5)
    const scale = 1 + depth * tri
    pos.setXYZ(i, v.x * scale, v.y, v.z * scale)
  }
  pos.needsUpdate = true
  geo.computeVertexNormals()
  return geo
}

/** Dial disc with a rectangular date-window cut-out at 3 o'clock. */
export function circleWithHoleGeometry(
  outerR: number,
  hole: { cx: number; cy: number; w: number; h: number },
): THREE.BufferGeometry {
  const shape = new THREE.Shape()
  shape.absarc(0, 0, outerR, 0, Math.PI * 2, false)
  const hp = new THREE.Path()
  hp.moveTo(hole.cx - hole.w / 2, hole.cy - hole.h / 2)
  hp.lineTo(hole.cx + hole.w / 2, hole.cy - hole.h / 2)
  hp.lineTo(hole.cx + hole.w / 2, hole.cy + hole.h / 2)
  hp.lineTo(hole.cx - hole.w / 2, hole.cy + hole.h / 2)
  hp.closePath()
  shape.holes.push(hp)
  return new THREE.ShapeGeometry(shape, 64)
}

/** Half-annulus shape (rotor body). */
export function halfAnnulusGeometry(outerR: number, innerR: number, depth: number): THREE.BufferGeometry {
  const shape = new THREE.Shape()
  shape.absarc(0, 0, outerR, 0, Math.PI, false)
  shape.lineTo(-innerR, 0)
  shape.absarc(0, 0, innerR, Math.PI, 0, true)
  shape.closePath()
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 40 })
  geo.translate(0, 0, -depth / 2)
  return geo
}

/** Thin annulus (washer / gasket / ripple rings). */
export function annulusGeometry(innerR: number, outerR: number): THREE.BufferGeometry {
  const geo = new THREE.RingGeometry(innerR, outerR, 64)
  return geo
}

export { roundedRectShape }
