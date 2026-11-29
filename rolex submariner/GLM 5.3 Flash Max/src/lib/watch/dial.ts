import * as THREE from 'three'
import type { WatchMaterials } from './materials'
import { extrudeBeveled, mapPlanarUV } from './helpers'
import {
  R_DIAL,
  DIAL_Z,
  DIAL_THICKNESS,
  DATE_APERTURE_W,
  DATE_APERTURE_H,
  DATE_APERTURE_X,
} from './dimensions'

export interface DialNodes {
  group: THREE.Group
  dialBase: THREE.Mesh
  dialPrint: THREE.Mesh
  markers: THREE.Group
  /** world anchor for HTML labels */
  markerAnchors: THREE.Vector3[]
}

const MARKER_R = 0.00125
const MARKER_LUME_R = 0.00082
const MARKER_POS_R = 0.01105

/**
 * Dial assembly: sunray dial disc with date aperture cut, printed typography
 * overlay, applied gold markers with Chromalight inserts (lume confined to
 * inserts â€” brief page 16). Dial stays fixed in all mechanical states.
 */
export function buildDial(mats: WatchMaterials, printTex: THREE.Texture): DialNodes {
  const group = new THREE.Group()
  group.name = 'dialAssembly'

  // ---- dial base with aperture hole ----------------------------------------
  const dialShape = new THREE.Shape()
  dialShape.absarc(0, 0, R_DIAL, 0, Math.PI * 2, false)
  const hole = new THREE.Path()
  const hw = (DATE_APERTURE_W + 0.0007) / 2
  const hh = (DATE_APERTURE_H + 0.0007) / 2
  hole.moveTo(DATE_APERTURE_X - hw, -hh)
  hole.lineTo(DATE_APERTURE_X + hw, -hh)
  hole.lineTo(DATE_APERTURE_X + hw, hh)
  hole.lineTo(DATE_APERTURE_X - hw, hh)
  hole.closePath()
  dialShape.holes.push(hole)
  const dialGeo = mapPlanarUV(extrudeBeveled(dialShape, DIAL_THICKNESS, 0.00008, 1, 48), R_DIAL * 2)
  dialGeo.computeVertexNormals()
  const dialBase = new THREE.Mesh(dialGeo, mats.dialSunray)
  dialBase.name = 'dial'
  group.add(dialBase)

  // ---- printed typography overlay ------------------------------------------
  const printGeo = new THREE.CircleGeometry(R_DIAL, 96)
  const printMat = mats.dialSunray.clone()
  printMat.map = printTex
  printMat.transparent = true
  printMat.roughness = 0.6
  printMat.clearcoat = 0.25
  const dialPrint = new THREE.Mesh(printGeo, printMat)
  dialPrint.position.z = DIAL_THICKNESS / 2 + 0.00006
  dialPrint.name = 'dialPrint'
  group.add(dialPrint)

  // ---- applied markers -------------------------------------------------------
  const markers = new THREE.Group()
  markers.name = 'hourMarkers'
  const markerAnchors: THREE.Vector3[] = []
  const MARKER_REL_Z = DIAL_THICKNESS / 2 + 0.00022
  const markerTopZ = DIAL_Z + MARKER_REL_Z

  // round markers at 1,2,4,5,6,7,8,9,10,11
  for (let h = 1; h <= 12; h++) {
    if (h === 3) continue // date aperture
    const a = -Math.PI / 2 + (h / 12) * Math.PI * 2
    const x = Math.cos(a) * MARKER_POS_R
    const y = Math.sin(a) * MARKER_POS_R
    if (h === 12) {
      // triangle marker with lume core
      const tri = new THREE.Shape()
      const tw = 0.0028
      const tl = 0.0034
      const ty = R_DIAL - tl * 0.62
      tri.moveTo(-tw / 2, ty - tl / 2)
      tri.lineTo(tw / 2, ty - tl / 2)
      tri.lineTo(0, ty + tl / 2)
      tri.closePath()
      const triHole = new THREE.Path()
      const k = 0.58
      triHole.moveTo(-tw * k / 2, ty - tl * k / 2 + 0.00012)
      triHole.lineTo(tw * k / 2, ty - tl * k / 2 + 0.00012)
      triHole.lineTo(0, ty + tl * k / 2 - 0.0002)
      triHole.closePath()
      tri.holes.push(triHole)
      const triGeo = extrudeBeveled(tri, 0.0004, 0.00006, 1, 4)
      const triMesh = new THREE.Mesh(triGeo, mats.goldPolished)
      triMesh.position.z = MARKER_REL_Z
      triMesh.name = 'marker12Gold'
      markers.add(triMesh)
      const lumeTri = new THREE.Shape()
      lumeTri.moveTo(-tw * k / 2, ty - tl * k / 2 + 0.00012)
      lumeTri.lineTo(tw * k / 2, ty - tl * k / 2 + 0.00012)
      lumeTri.lineTo(0, ty + tl * k / 2 - 0.0002)
      lumeTri.closePath()
      const lumeTriMesh = new THREE.Mesh(
        extrudeBeveled(lumeTri, 0.0003, 0.00004, 1, 4),
        mats.lume,
      )
      lumeTriMesh.position.z = MARKER_REL_Z - 0.00006
      lumeTriMesh.name = 'marker12Lume'
      markers.add(lumeTriMesh)
      markerAnchors.push(new THREE.Vector3(0, ty, markerTopZ + 0.0015))
      continue
    }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(MARKER_R, 0.00035, 12, 32), mats.goldPolished)
    ring.position.set(x, y, MARKER_REL_Z)
    ring.name = `marker${h}Gold`
    markers.add(ring)
    const lumeDisc = new THREE.Mesh(new THREE.CylinderGeometry(MARKER_LUME_R, MARKER_LUME_R, 0.00028, 24), mats.lume)
    lumeDisc.rotation.x = Math.PI / 2
    lumeDisc.position.set(x, y, MARKER_REL_Z - 0.00004)
    lumeDisc.name = `marker${h}Lume`
    markers.add(lumeDisc)
    markerAnchors.push(new THREE.Vector3(x, y, markerTopZ + 0.0015))
  }

  group.position.z = DIAL_Z
  group.add(markers)
  return { group, dialBase, dialPrint, markers, markerAnchors }
}



