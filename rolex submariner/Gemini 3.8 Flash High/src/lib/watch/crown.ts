import * as THREE from 'three'
import type { WatchMaterials } from './materials'
import { knurlCylinder, torus } from './helpers'
import {
  CROWN_R,
  CROWN_LEN,
  CROWN_TUBE_LEN,
  CROWN_TUBE_R,
  CROWN_SEALED_X,
  R_CASE_SIDE,
} from './dimensions'

export interface CrownNodes {
  group: THREE.Group
  /** rotating/extracting sub-assembly (crown body + stem + seals) */
  crown: THREE.Group
  tube: THREE.Mesh
  crownFace: THREE.Mesh
}

/** Crown emblem face texture (generic 5-point crown, not the trademark logo). */
function crownFaceTexture(): THREE.CanvasTexture {
  const S = 256
  const c = document.createElement('canvas')
  c.width = S
  c.height = S
  const g = c.getContext('2d')!
  const grad = g.createRadialGradient(S / 2, S / 2, S * 0.1, S / 2, S / 2, S / 2)
  grad.addColorStop(0, '#f3d89a')
  grad.addColorStop(0.7, '#d9ae57')
  grad.addColorStop(1, '#b98c3e')
  g.fillStyle = grad
  g.fillRect(0, 0, S, S)
  g.strokeStyle = 'rgba(90,60,10,0.55)'
  g.lineWidth = 3
  g.beginPath()
  g.arc(S / 2, S / 2, S * 0.42, 0, Math.PI * 2)
  g.stroke()
  // crown glyph
  g.fillStyle = '#6d4a12'
  const cx = S / 2
  const cy = S / 2 - S * 0.02
  const r = S * 0.16
  for (let i = -2; i <= 2; i++) {
    const spread = r * 0.8 * Math.abs(i) * 0.95
    const h = r * (i === 0 ? 1.3 : 1.0)
    g.beginPath()
    g.moveTo(cx + i * spread - r * 0.1, cy)
    g.lineTo(cx + i * spread, cy - h)
    g.lineTo(cx + i * spread + r * 0.1, cy)
    g.closePath()
    g.fill()
  }
  g.beginPath()
  g.ellipse(cx, cy + r * 0.24, r * 1.1, r * 0.36, 0, 0, Math.PI * 2)
  g.fill()
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

/**
 * Crown assembly: gold Triplock crown (knurled barrel, emblem face), threaded
 * winding stem, crown tube, sealing gaskets. The crown sub-assembly translates
 * along +X (pull to setting) and rotates about its own axis (unscrew/reseal).
 */
export function buildCrown(mats: WatchMaterials): CrownNodes {
  const group = new THREE.Group()
  group.name = 'crownAssembly'
  const pivotX = R_CASE_SIDE - 0.0016

  // ---- fixed tube (case-mounted) --------------------------------------------
  const tube = new THREE.Mesh(knurlCylinder(CROWN_TUBE_R, CROWN_TUBE_LEN, 30, 0.00006, 48, 2), mats.steelPolished)
  tube.rotation.z = -Math.PI / 2
  tube.position.x = pivotX + CROWN_TUBE_LEN / 2
  tube.name = 'crownTube'
  group.add(tube)

  // ---- crown sub-assembly ------------------------------------------------------
  const crown = new THREE.Group()
  crown.name = 'crown'
  crown.position.x = CROWN_SEALED_X - pivotX // relative to assembly pivot

  // barrel with fluting
  const barrelGeo = knurlCylinder(CROWN_R * 0.92, CROWN_LEN * 0.72, 24, 0.00030, 96, 3)
  barrelGeo.rotateZ(-Math.PI / 2)
  const barrel = new THREE.Mesh(barrelGeo, mats.goldPolished)
  barrel.name = 'crownBarrel'
  crown.add(barrel)

  // face flange + emblem face
  const flangeGeo = knurlCylinder(CROWN_R, CROWN_LEN * 0.42, 24, 0.00030, 96, 2)
  flangeGeo.rotateZ(-Math.PI / 2)
  flangeGeo.translate(CROWN_LEN * 0.58, 0, 0)
  const flange = new THREE.Mesh(flangeGeo, mats.goldPolished)
  flange.name = 'crownFlange'
  crown.add(flange)

  const faceMat = mats.goldPolished.clone()
  faceMat.map = crownFaceTexture()
  faceMat.roughness = 0.3
  const crownFace = new THREE.Mesh(new THREE.CircleGeometry(CROWN_R * 0.99, 48), faceMat)
  crownFace.rotation.y = Math.PI / 2
  crownFace.position.x = CROWN_LEN * 0.58 + CROWN_LEN * 0.21 + 0.00005
  crownFace.name = 'crownFace'
  crown.add(crownFace)

  // rear cone toward the stem
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(CROWN_R * 0.92, CROWN_TUBE_R + 0.0004, 0.0009, 48), mats.goldPolished)
  cone.rotation.z = Math.PI / 2
  cone.position.x = -CROWN_LEN * 0.36 - 0.0002
  crown.add(cone)

  // threaded stem (visible when crown pulled out)
  const stemGeo = knurlCylinder(0.00075, 0.0052, 48, 0.00010, 64, 8)
  stemGeo.rotateZ(-Math.PI / 2)
  const stem = new THREE.Mesh(stemGeo, mats.steelPolished)
  stem.position.x = -CROWN_LEN * 0.7 - 0.0022
  stem.name = 'stem'
  crown.add(stem)

  // sealing gaskets inside the crown bore
  const seal1 = new THREE.Mesh(torus(CROWN_TUBE_R + 0.0001, 0.00022, 32, 12).rotateZ(Math.PI / 2), mats.rubberSeal)
  seal1.position.x = -CROWN_LEN * 0.55
  seal1.name = 'crownSealOuter'
  crown.add(seal1)
  const seal2 = new THREE.Mesh(torus(CROWN_TUBE_R - 0.0002, 0.00016, 24, 10).rotateZ(Math.PI / 2), mats.rubberSeal)
  seal2.position.x = -CROWN_LEN * 0.15
  seal2.name = 'crownSealInner'
  crown.add(seal2)

  group.add(crown)
  return { group, crown, tube, crownFace }
}

/** Absolute sealed X of the crown face in watch space. */
export const CROWN_FACE_SEALED_X = CROWN_SEALED_X + CROWN_LEN * 0.8
