import * as THREE from 'three'
import type { WatchMaterials } from './materials'
import { roundedRectShape, extrudeBeveled } from './helpers'
import { LINK_PITCH } from './dimensions'

export interface BraceletNodes {
  group: THREE.Group
  clasp: THREE.Group
  updatePose: (drapeMix: number, hangMix: number) => void
}

/**
 * Control points of the bracelet curve in watch-local space (dial +Z, 12 +Y).
 * Three canonical drapes; every phase pose is a blend, so the bracelet deforms
 * continuously and reversibly with scroll (no physics, deterministic).
 */
/** Resample a control polygon to a fixed point count so all poses blend 1:1. */
function resamplePose(pts: THREE.Vector3[], n: number): THREE.Vector3[] {
  const c = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.5)
  return Array.from({ length: n }, (_, i) => c.getPoint(i / (n - 1)))
}

const POSE_POINTS = 21
const DRAPE_R = resamplePose(
  [
    new THREE.Vector3(0, 0.0205, 0.0005),
    new THREE.Vector3(0, 0.0262, -0.0026),
    new THREE.Vector3(0, 0.0302, -0.0105),
    new THREE.Vector3(0, 0.0300, -0.0200),
    new THREE.Vector3(0, 0.0252, -0.0280),
    new THREE.Vector3(0, 0.0140, -0.0332),
    new THREE.Vector3(0, 0.0000, -0.0348),
    new THREE.Vector3(0, -0.0140, -0.0332),
    new THREE.Vector3(0, -0.0252, -0.0280),
    new THREE.Vector3(0, -0.0300, -0.0200),
    new THREE.Vector3(0, -0.0302, -0.0105),
    new THREE.Vector3(0, -0.0262, -0.0026),
    new THREE.Vector3(0, -0.0205, 0.0005),
  ],
  POSE_POINTS,
)

const HANG_R = resamplePose(
  [
    new THREE.Vector3(0, 0.0205, 0.0005),
    new THREE.Vector3(0, 0.0258, -0.0042),
    new THREE.Vector3(0, 0.0272, -0.0145),
    new THREE.Vector3(0, 0.0205, -0.0265),
    new THREE.Vector3(0, 0.0065, -0.0365),
    new THREE.Vector3(0, -0.0100, -0.0405),
    new THREE.Vector3(0, -0.0245, -0.0365),
    new THREE.Vector3(0, -0.0338, -0.0240),
    new THREE.Vector3(0, -0.0370, -0.0075),
    new THREE.Vector3(0, -0.0350, 0.0090),
    new THREE.Vector3(0, -0.0288, 0.0200),
    new THREE.Vector3(0, -0.0248, 0.0285),
    new THREE.Vector3(0, -0.0225, 0.0350),
  ],
  POSE_POINTS,
)

/** Long, flat spread for the hero arrival (bracelet exits the frame both sides). */
const SPREAD: THREE.Vector3[] = resamplePose(
  [
    new THREE.Vector3(0, 0.0205, 0.0005),
    new THREE.Vector3(0, 0.052, -0.002),
    new THREE.Vector3(0, 0.082, -0.009),
    new THREE.Vector3(0, 0.108, -0.020),
    new THREE.Vector3(0, 0.126, -0.036),
    new THREE.Vector3(0, 0.130, -0.055),
    new THREE.Vector3(0, 0.118, -0.072),
    new THREE.Vector3(0, 0.092, -0.082),
    new THREE.Vector3(0, 0.060, -0.084),
    new THREE.Vector3(0, 0.028, -0.078),
    new THREE.Vector3(0, 0.000, -0.070),
    new THREE.Vector3(0, -0.028, -0.078),
    new THREE.Vector3(0, -0.060, -0.084),
    new THREE.Vector3(0, -0.092, -0.082),
    new THREE.Vector3(0, -0.118, -0.072),
    new THREE.Vector3(0, -0.130, -0.055),
    new THREE.Vector3(0, -0.126, -0.036),
    new THREE.Vector3(0, -0.108, -0.020),
    new THREE.Vector3(0, -0.082, -0.009),
    new THREE.Vector3(0, -0.052, -0.002),
    new THREE.Vector3(0, -0.0205, 0.0005),
  ],
  POSE_POINTS,
)

const MAX_ROWS = 64
const scratchB = new THREE.Vector3()
const scratchBase = new THREE.Vector3()
const blended: THREE.Vector3[] = SPREAD.map(() => new THREE.Vector3())
const xAxis = new THREE.Vector3(1, 0, 0)
const basis = new THREE.Matrix4()
const quat = new THREE.Quaternion()
const one = new THREE.Vector3(1, 1, 1)
const zAxisScratch = new THREE.Vector3()

export function buildBracelet(mats: WatchMaterials): BraceletNodes {
  const group = new THREE.Group()
  group.name = 'braceletAssembly'

  // ---- link row prototypes (built once, cloned per row) ----------------------
  const centerGeo = extrudeBeveled(roundedRectShape(0.0080, LINK_PITCH * 0.96, 0.0011), 0.0028, 0.0005, 3, 6)
  const sideGeo = extrudeBeveled(roundedRectShape(0.0064, LINK_PITCH * 0.96, 0.0009), 0.0024, 0.0004, 3, 6)
  const pinGeo = new THREE.CylinderGeometry(0.0003, 0.0003, 0.0204, 10)
  pinGeo.rotateZ(Math.PI / 2)

  const rows: THREE.Group[] = []
  for (let i = 0; i < MAX_ROWS; i++) {
    const row = new THREE.Group()
    row.name = `braceletRow${i}`
    const center = new THREE.Mesh(centerGeo, mats.goldPolished)
    center.name = `linkCenter${i}`
    const sideL = new THREE.Mesh(sideGeo, mats.steelBrushed)
    sideL.position.x = -0.0072
    sideL.name = `linkSideL${i}`
    const sideR = new THREE.Mesh(sideGeo, mats.steelBrushed)
    sideR.position.x = 0.0072
    sideR.name = `linkSideR${i}`
    row.add(center, sideL, sideR)
    const pin = new THREE.Mesh(pinGeo, mats.steelPolished)
    pin.position.z = -0.0016
    pin.name = `linkPin${i}`
    row.add(pin)
    group.add(row)
    rows.push(row)
  }

  // ---- clasp (Oysterlock) -----------------------------------------------------
  const clasp = new THREE.Group()
  clasp.name = 'clasp'
  const claspPlate = new THREE.Mesh(
    extrudeBeveled(roundedRectShape(0.0168, 0.0092, 0.0018), 0.0016, 0.0003, 2, 6),
    mats.steelBrushed,
  )
  claspPlate.name = 'claspPlate'
  clasp.add(claspPlate)
  const claspBar = new THREE.Mesh(
    extrudeBeveled(roundedRectShape(0.0082, 0.0072, 0.0012), 0.0022, 0.0004, 2, 6),
    mats.goldPolished,
  )
  claspBar.position.z = 0.0006
  claspBar.name = 'claspCentreBar'
  clasp.add(claspBar)
  const claspLever = new THREE.Mesh(
    extrudeBeveled(roundedRectShape(0.0026, 0.0076, 0.0008), 0.0012, 0.0002, 2, 4),
    mats.steelPolished,
  )
  claspLever.position.set(0.0080, 0, 0.0002)
  claspLever.name = 'claspLever'
  clasp.add(claspLever)

  group.add(clasp)

  const curve = new THREE.CatmullRomCurve3(blended, false, 'catmullrom', 0.5)

  /** drapeMix 0 = spread (hero), 1 = drape (engineering). hangMix 0..1 (water). */
  function updatePose(drapeMix: number, hangMix: number): void {
    const m1 = THREE.MathUtils.clamp(drapeMix, 0, 1)
    const m2 = THREE.MathUtils.clamp(hangMix, 0, 1)
    const n = blended.length
    for (let i = 0; i < n; i++) {
      // spread -> drape
      scratchBase.lerpVectors(SPREAD[i], DRAPE_R[i], m1)
      // base -> hang
      scratchB.copy(HANG_R[i])
      blended[i].lerpVectors(scratchBase, scratchB, m2)
    }
    curve.updateArcLengths()
    // adaptive link spacing: constant pitch along the curve
    const len = curve.getLength()
    const count = Math.max(2, Math.min(MAX_ROWS, Math.floor(len / LINK_PITCH)))
    for (let i = 0; i < MAX_ROWS; i++) {
      const row = rows[i]
      if (i >= count) {
        row.visible = false
        continue
      }
      row.visible = true
      const t = i / (count - 1)
      const p = curve.getPoint(t)
      const tan = curve.getTangent(t).normalize()
      zAxisScratch.crossVectors(xAxis, tan).normalize()
      basis.makeBasis(xAxis, tan, zAxisScratch)
      quat.setFromRotationMatrix(basis)
      row.position.copy(p)
      row.quaternion.copy(quat)
      row.scale.copy(one)
    }
    // clasp at mid-curve, oriented with the strap
    const cp = curve.getPoint(0.5)
    const ctan = curve.getTangent(0.5).normalize()
    zAxisScratch.crossVectors(xAxis, ctan).normalize()
    basis.makeBasis(xAxis, ctan, zAxisScratch)
    quat.setFromRotationMatrix(basis)
    clasp.position.copy(cp)
    clasp.quaternion.copy(quat)
    clasp.scale.copy(one)
  }

  updatePose(0, 0)
  return { group, clasp, updatePose }
}



