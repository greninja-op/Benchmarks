import * as THREE from 'three'

/** Rounded-rectangle Shape helper. */
export function roundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape()
  const hw = w / 2
  const hh = h / 2
  r = Math.min(r, hw, hh)
  s.moveTo(-hw + r, -hh)
  s.lineTo(hw - r, -hh)
  s.absarc(hw - r, -hh + r, r, -Math.PI / 2, 0)
  s.lineTo(hw, hh - r)
  s.absarc(hw - r, hh - r, r, 0, Math.PI / 2)
  s.lineTo(-hw + r, hh)
  s.absarc(-hw + r, hh - r, r, Math.PI / 2, Math.PI)
  s.lineTo(-hw, -hh + r)
  s.absarc(-hw + r, -hh + r, r, Math.PI, Math.PI * 1.5)
  return s
}

/** Extrude a shape with gentle bevels; returns geometry in XY plane extruded along +Z. */
export function extrudeBeveled(
  shape: THREE.Shape,
  depth: number,
  bevel = 0.0002,
  bevelSegments = 2,
  curveSegments = 12,
): THREE.ExtrudeGeometry {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.0001, depth - bevel * 2),
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments,
    curveSegments,
  })
  g.translate(0, 0, -depth / 2)
  return g
}

/** Normalize planar UVs of geometry built from XY coords within [-size/2, size/2]. */
export function mapPlanarUV(geom: THREE.BufferGeometry, size: number): THREE.BufferGeometry {
  const uv = geom.attributes.uv as THREE.BufferAttribute
  const pos = geom.attributes.position
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, pos.getX(i) / size + 0.5, pos.getY(i) / size + 0.5)
  }
  uv.needsUpdate = true
  return geom
}

/**
 * Cylinder with knurled (fluted) side: radial sine displacement around the barrel.
 * Used for the Triplock crown flank and bezel knurling.
 */
export function knurlCylinder(
  radius: number,
  height: number,
  teeth: number,
  amp: number,
  radialSegs = 160,
  heightSegs = 6,
): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(radius, radius, height, radialSegs, heightSegs, false)
  const pos = g.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const z = pos.getZ(i)
    const r = Math.hypot(x, z)
    const theta = Math.atan2(z, x)
    if (r > radius * 0.5) {
      const k = 1 + amp * Math.abs(Math.sin(theta * teeth))
      pos.setX(i, x * k)
      pos.setZ(i, z * k)
    }
  }
  g.computeVertexNormals()
  return g
}

/** Gear Shape with trapezoidal teeth; optional centre hole and spoke cutouts. */
export function gearShape(
  rOuter: number,
  teeth: number,
  toothDepth: number,
  holeR: number,
  spokeCutouts = 0,
  cutoutInner = 0,
  cutoutOuter = 0,
): THREE.Shape {
  const s = new THREE.Shape()
  const rBase = rOuter - toothDepth
  const N = teeth
  for (let i = 0; i < N; i++) {
    const a0 = (i / N) * Math.PI * 2
    const a1 = ((i + 0.5) / N) * Math.PI * 2
    const halfTooth = (Math.PI * 2 / N) * 0.16
    const aTipA = a0 - halfTooth * 0.35
    const aTipB = a0 + halfTooth * 0.35
    if (i === 0) s.moveTo(Math.cos(a0 - halfTooth * 0.9) * rBase, Math.sin(a0 - halfTooth * 0.9) * rBase)
    else s.lineTo(Math.cos(a0 - halfTooth * 0.9) * rBase, Math.sin(a0 - halfTooth * 0.9) * rBase)
    s.lineTo(Math.cos(aTipA) * rOuter, Math.sin(aTipA) * rOuter)
    s.lineTo(Math.cos(aTipB) * rOuter, Math.sin(aTipB) * rOuter)
    s.lineTo(Math.cos(a1 + halfTooth * 0.9) * rBase, Math.sin(a1 + halfTooth * 0.9) * rBase)
  }
  s.closePath()
  const hole = new THREE.Path()
  hole.absarc(0, 0, holeR, 0, Math.PI * 2, true)
  s.holes.push(hole)
  for (let i = 0; i < spokeCutouts; i++) {
    const a = (i / spokeCutouts) * Math.PI * 2
    const p = new THREE.Path()
    p.absarc(Math.cos(a) * ((cutoutInner + cutoutOuter) / 2), Math.sin(a) * ((cutoutInner + cutoutOuter) / 2), (cutoutOuter - cutoutInner) / 2, 0, Math.PI * 2, true)
    s.holes.push(p)
  }
  return s
}

/** Flat ring Shape (outer circle minus inner circle) for extruded rings. */
export function ringShape(rIn: number, rOut: number, seg = 96): THREE.Shape {
  const s = new THREE.Shape()
  s.absarc(0, 0, rOut, 0, Math.PI * 2, false)
  const hole = new THREE.Path()
  hole.absarc(0, 0, rIn, 0, Math.PI * 2, true)
  s.holes.push(hole)
  void seg
  return s
}

/** Lathe from profile points [radius, z] (revolved around Y; re-oriented by caller). */
export function latheProfile(points: Array<[number, number]>, seg = 96): THREE.LatheGeometry {
  const v = points.map(([r, z]) => new THREE.Vector2(Math.max(r, 0.00001), z))
  return new THREE.LatheGeometry(v, seg)
}

/** Small torus ring. */
export function torus(R: number, r: number, seg = 64, tubular = 24, arc = Math.PI * 2): THREE.TorusGeometry {
  return new THREE.TorusGeometry(R, r, tubular, seg, arc)
}

export function disposeGeoms(...gs: THREE.BufferGeometry[]): void {
  for (const g of gs) g.dispose()
}

