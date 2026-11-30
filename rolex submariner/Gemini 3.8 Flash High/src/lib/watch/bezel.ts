import * as THREE from 'three'
import type { WatchMaterials } from './materials'
import { ringShape, extrudeBeveled, mapPlanarUV, latheProfile } from './helpers'
import {
  R_BEZEL_OUTER,
  R_BEZEL_INSERT_OUTER,
  R_BEZEL_INSERT_INNER,
  R_CRYSTAL_OPENING,
  BEZEL_HEIGHT,
} from './dimensions'

export interface BezelNodes {
  group: THREE.Group // rotates as a unit (bezel adjustment)
  carrier: THREE.Group
  insert: THREE.Group
  pip: THREE.Group
}

/**
 * Bezel assembly: gold knurled carrier ring + blue Cerachrom insert with engraved
 * graduations + luminous pip at 12. Both carrier and insert rotate together
 * unidirectionally (bezelAdjustment state); they separate axially when exploded.
 */
export function buildBezel(mats: WatchMaterials, insertTexture: THREE.Texture): BezelNodes {
  const group = new THREE.Group()
  group.name = 'bezelAssembly'

  // ---- carrier: gold knurled ring -----------------------------------------
  const carrier = new THREE.Group()
  carrier.name = 'bezelCarrier'
  const carrierProfile: Array<[number, number]> = [
    [R_CRYSTAL_OPENING + 0.0002, -0.0002],
    [R_BEZEL_INSERT_INNER, -0.0009],
    [R_BEZEL_INSERT_OUTER, -0.0009],
    [R_BEZEL_INSERT_OUTER, 0.0],
    [R_BEZEL_OUTER - 0.0002, 0.0],
    [R_BEZEL_OUTER, -0.0004],
    [R_BEZEL_OUTER, -0.0018],
    [R_BEZEL_OUTER - 0.0006, -0.0021],
    [R_CRYSTAL_OPENING + 0.0002, -0.0021],
  ]
  const carrierGeo = latheProfile(carrierProfile, 144).rotateX(Math.PI / 2)
  // knurl the outer flank: displace outer-band vertices in the XY radial plane
  const pos = carrierGeo.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const r = Math.hypot(x, y)
    if (r > R_BEZEL_OUTER - 0.0008) {
      const theta = Math.atan2(y, x)
      const k = 1 + 0.00065 * Math.abs(Math.sin(theta * 60))
      pos.setX(i, x * k)
      pos.setY(i, y * k)
    }
  }
  carrierGeo.computeVertexNormals()
    const carrierMat = mats.goldPolished.clone()
  carrierMat.envMapIntensity = 0.75
  carrierMat.roughness = 0.24
  carrierMat.side = THREE.DoubleSide
  const carrierMesh = new THREE.Mesh(carrierGeo, carrierMat)
  carrierMesh.name = 'bezelCarrierRing'
  carrier.add(carrierMesh)
  // polished chamfer on carrier top edge
  const carrierChamfer = new THREE.Mesh(
    latheProfile(
      [
        [R_BEZEL_OUTER - 0.0004, -0.0002],
        [R_BEZEL_OUTER - 0.0002, 0.0],
      ],
      144,
    ).rotateX(Math.PI / 2),
    mats.goldPolished,
  )
  carrier.add(carrierChamfer)

  // ---- insert: ceramic ring with graduations -------------------------------
  const insert = new THREE.Group()
  insert.name = 'bezelInsert'
  const ring = ringShape(R_BEZEL_INSERT_INNER, R_BEZEL_INSERT_OUTER, 128)
  const insertGeo = extrudeBeveled(ring, 0.00075, 0.00018, 2, 96)
  mapPlanarUV(insertGeo, R_BEZEL_INSERT_OUTER * 2)
  insertGeo.computeVertexNormals()
  const insertMat = mats.ceramicBlueBright.clone()
  insertMat.map = insertTexture
  insertMat.color = new THREE.Color('#ffffff')
  insertMat.roughness = 0.08
  insertMat.clearcoat = 0.85
  insertMat.clearcoatRoughness = 0.05
  insertMat.envMapIntensity = 0.85
  insertMat.emissive = new THREE.Color('#0a2470')
  insertMat.emissiveIntensity = 0.08
  insertMat.side = THREE.DoubleSide
  const insertMesh = new THREE.Mesh(insertGeo, insertMat)
  insertMesh.name = 'bezelInsertDisc'
  insert.add(insertMesh)

  // insert sits slightly above the carrier
  insert.position.z = 0.00055

  // ---- pip: gold triangle base + luminous dome -----------------------------
  const pip = new THREE.Group()
  pip.name = 'pip'
  const pipShape = new THREE.Shape()
  const pw = 0.0021
  const pl = 0.0031
  const py = R_BEZEL_INSERT_OUTER - pl * 0.72
  pipShape.moveTo(-pw / 2, py - pl / 2)
  pipShape.lineTo(pw / 2, py - pl / 2)
  pipShape.lineTo(0, py + pl / 2)
  pipShape.closePath()
  const pipGeo = extrudeBeveled(pipShape, 0.00045, 0.00008, 1, 4)
  const pipMesh = new THREE.Mesh(pipGeo, mats.goldPolished)
  pipMesh.name = 'pipBase'
  pip.add(pipMesh)
  const pipLume = new THREE.Mesh(new THREE.SphereGeometry(0.00085, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2), mats.lume)
  pipLume.scale.z = 0.75
  pipLume.rotation.x = -Math.PI / 2
  pipLume.position.set(0, py - pl * 0.12, 0.00042)
  pipLume.name = 'pipLume'
  pip.add(pipLume)
  insert.add(pip)

  group.add(carrier, insert)
  return { group, carrier, insert, pip }
}

export { BEZEL_HEIGHT }






