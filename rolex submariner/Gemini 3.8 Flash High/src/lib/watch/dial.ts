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
  const MARKER_RAD = 0.0098

  // 12 o'clock: Inverted triangle pointing down towards center
  {
    const tw = 0.0026
    const tl = 0.0028
    const cy = MARKER_RAD + 0.0002
    const tri = new THREE.Shape()
    tri.moveTo(-tw / 2, cy + tl / 2)
    tri.lineTo(tw / 2, cy + tl / 2)
    tri.lineTo(0, cy - tl / 2)
    tri.closePath()

    const triHole = new THREE.Path()
    const k = 0.65
    triHole.moveTo(-tw * k / 2, cy + tl * k / 2 - 0.00015)
    triHole.lineTo(tw * k / 2, cy + tl * k / 2 - 0.00015)
    triHole.lineTo(0, cy - tl * k / 2 + 0.00025)
    triHole.closePath()
    tri.holes.push(triHole)

    const triMesh = new THREE.Mesh(extrudeBeveled(tri, 0.0004, 0.00006, 1, 4), mats.goldPolished)
    triMesh.position.z = MARKER_REL_Z
    triMesh.name = 'marker12Gold'
    markers.add(triMesh)

    const lumeTri = new THREE.Shape()
    lumeTri.moveTo(-tw * k / 2, cy + tl * k / 2 - 0.00015)
    lumeTri.lineTo(tw * k / 2, cy + tl * k / 2 - 0.00015)
    lumeTri.lineTo(0, cy - tl * k / 2 + 0.00025)
    lumeTri.closePath()
    const lumeTriMesh = new THREE.Mesh(extrudeBeveled(lumeTri, 0.00035, 0.00004, 1, 4), mats.lume)
    lumeTriMesh.position.z = MARKER_REL_Z - 0.00004
    lumeTriMesh.name = 'marker12Lume'
    markers.add(lumeTriMesh)
    markerAnchors.push(new THREE.Vector3(0, cy, markerTopZ + 0.0015))
  }

  // 3 o'clock: Date aperture gold frame
  {
    const fw = DATE_APERTURE_W + 0.0006
    const fh = DATE_APERTURE_H + 0.0006
    const frame = new THREE.Shape()
    frame.moveTo(DATE_APERTURE_X - fw / 2, -fh / 2)
    frame.lineTo(DATE_APERTURE_X + fw / 2, -fh / 2)
    frame.lineTo(DATE_APERTURE_X + fw / 2, fh / 2)
    frame.lineTo(DATE_APERTURE_X - fw / 2, fh / 2)
    frame.closePath()

    const frameHole = new THREE.Path()
    const iw = DATE_APERTURE_W
    const ih = DATE_APERTURE_H
    frameHole.moveTo(DATE_APERTURE_X - iw / 2, -ih / 2)
    frameHole.lineTo(DATE_APERTURE_X + iw / 2, -ih / 2)
    frameHole.lineTo(DATE_APERTURE_X + iw / 2, ih / 2)
    frameHole.lineTo(DATE_APERTURE_X - iw / 2, ih / 2)
    frameHole.closePath()
    frame.holes.push(frameHole)

    const frameMesh = new THREE.Mesh(extrudeBeveled(frame, 0.00035, 0.00006, 1, 4), mats.goldPolished)
    frameMesh.position.z = MARKER_REL_Z
    frameMesh.name = 'dateFrameGold'
    markers.add(frameMesh)
  }

  // 6 o'clock: Vertical baton
  {
    const bw = 0.0015
    const bh = 0.0028
    const by = -MARKER_RAD
    const baton = new THREE.Shape()
    baton.moveTo(-bw / 2, by - bh / 2)
    baton.lineTo(bw / 2, by - bh / 2)
    baton.lineTo(bw / 2, by + bh / 2)
    baton.lineTo(-bw / 2, by + bh / 2)
    baton.closePath()

    const bHole = new THREE.Path()
    const kw = 0.62
    const kh = 0.72
    bHole.moveTo(-bw * kw / 2, by - bh * kh / 2)
    bHole.lineTo(bw * kw / 2, by - bh * kh / 2)
    bHole.lineTo(bw * kw / 2, by + bh * kh / 2)
    bHole.lineTo(-bw * kw / 2, by + bh * kh / 2)
    bHole.closePath()
    baton.holes.push(bHole)

    const batonMesh = new THREE.Mesh(extrudeBeveled(baton, 0.0004, 0.00006, 1, 4), mats.goldPolished)
    batonMesh.position.z = MARKER_REL_Z
    batonMesh.name = 'marker6Gold'
    markers.add(batonMesh)

    const lumeBaton = new THREE.Shape()
    lumeBaton.moveTo(-bw * kw / 2, by - bh * kh / 2)
    lumeBaton.lineTo(bw * kw / 2, by - bh * kh / 2)
    lumeBaton.lineTo(bw * kw / 2, by + bh * kh / 2)
    lumeBaton.lineTo(-bw * kw / 2, by + bh * kh / 2)
    lumeBaton.closePath()
    const lumeBatonMesh = new THREE.Mesh(extrudeBeveled(lumeBaton, 0.00035, 0.00004, 1, 4), mats.lume)
    lumeBatonMesh.position.z = MARKER_REL_Z - 0.00004
    lumeBatonMesh.name = 'marker6Lume'
    markers.add(lumeBatonMesh)
    markerAnchors.push(new THREE.Vector3(0, by, markerTopZ + 0.0015))
  }

  // 9 o'clock: Horizontal baton
  {
    const bw = 0.0028
    const bh = 0.0015
    const bx = -MARKER_RAD
    const baton = new THREE.Shape()
    baton.moveTo(bx - bw / 2, -bh / 2)
    baton.lineTo(bx + bw / 2, -bh / 2)
    baton.lineTo(bx + bw / 2, bh / 2)
    baton.lineTo(bx - bw / 2, bh / 2)
    baton.closePath()

    const bHole = new THREE.Path()
    const kw = 0.72
    const kh = 0.62
    bHole.moveTo(bx - bw * kw / 2, -bh * kh / 2)
    bHole.lineTo(bx + bw * kw / 2, -bh * kh / 2)
    bHole.lineTo(bx + bw * kw / 2, bh * kh / 2)
    bHole.lineTo(bx - bw * kw / 2, bh * kh / 2)
    bHole.closePath()
    baton.holes.push(bHole)

    const batonMesh = new THREE.Mesh(extrudeBeveled(baton, 0.0004, 0.00006, 1, 4), mats.goldPolished)
    batonMesh.position.z = MARKER_REL_Z
    batonMesh.name = 'marker9Gold'
    markers.add(batonMesh)

    const lumeBaton = new THREE.Shape()
    lumeBaton.moveTo(bx - bw * kw / 2, -bh * kh / 2)
    lumeBaton.lineTo(bx + bw * kw / 2, -bh * kh / 2)
    lumeBaton.lineTo(bx + bw * kw / 2, bh * kh / 2)
    lumeBaton.lineTo(bx - bw * kw / 2, bh * kh / 2)
    lumeBaton.closePath()
    const lumeBatonMesh = new THREE.Mesh(extrudeBeveled(lumeBaton, 0.00035, 0.00004, 1, 4), mats.lume)
    lumeBatonMesh.position.z = MARKER_REL_Z - 0.00004
    lumeBatonMesh.name = 'marker9Lume'
    markers.add(lumeBatonMesh)
    markerAnchors.push(new THREE.Vector3(bx, 0, markerTopZ + 0.0015))
  }

  // Circular markers at 1, 2, 4, 5, 7, 8, 10, 11
  const roundHours = [1, 2, 4, 5, 7, 8, 10, 11]
  for (const h of roundHours) {
    const theta = (h / 12) * Math.PI * 2
    const x = Math.sin(theta) * MARKER_RAD
    const y = Math.cos(theta) * MARKER_RAD

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.0011, 0.00022, 12, 32), mats.goldPolished)
    ring.position.set(x, y, MARKER_REL_Z + 0.0001)
    ring.name = `marker${h}Gold`
    markers.add(ring)

    const lumeDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.00092, 0.00092, 0.0003, 24), mats.lume)
    lumeDisc.rotation.x = Math.PI / 2
    lumeDisc.position.set(x, y, MARKER_REL_Z + 0.00005)
    lumeDisc.name = `marker${h}Lume`
    markers.add(lumeDisc)

    markerAnchors.push(new THREE.Vector3(x, y, markerTopZ + 0.0015))
  }

  group.position.z = DIAL_Z
  group.add(markers)
  return { group, dialBase, dialPrint, markers, markerAnchors }
}



