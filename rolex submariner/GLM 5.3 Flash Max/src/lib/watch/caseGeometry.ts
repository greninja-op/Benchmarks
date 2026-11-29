import * as THREE from 'three'
import type { WatchMaterials } from './materials'
import { latheProfile } from './helpers'
import {
  R_CASE,
  LUG_TIP_X,
  LUG_WIDTH,
} from './dimensions'

/**
 * Case assembly: case middle (lathe shell), 4 tapered lugs, crown guards,
 * screw-down caseback, case gasket. Dial faces +Z, crown side +X.
 */
export interface CaseNodes {
  group: THREE.Group
  case: THREE.Group
  caseback: THREE.Group
  caseGasket: THREE.Mesh
}

function lugGeometry(sign: 1 | -1): THREE.ExtrudeGeometry {
  // Tapered rounded lug drawn in XY (x = width, y = length), extruded along Z.
  const s = new THREE.Shape()
  const w0 = LUG_WIDTH * 0.62 // base width at case
  const w1 = LUG_WIDTH * 0.46 // tip width
  const y0 = 0.0148
  const y1 = LUG_TIP_X // reuse: lug tip extent along its axis
  s.moveTo(-w0 / 2, y0)
  s.lineTo(w0 / 2, y0)
  s.lineTo(w1 / 2, y1 - 0.0015)
  s.quadraticCurveTo(w1 / 2, y1, w1 / 2 - 0.0012, y1)
  s.lineTo(-w1 / 2 + 0.0012, y1)
  s.quadraticCurveTo(-w1 / 2, y1, -w1 / 2, y1 - 0.0015)
  s.closePath()
  const g = new THREE.ExtrudeGeometry(s, {
    depth: 0.0042,
    bevelEnabled: true,
    bevelThickness: 0.00045,
    bevelSize: 0.00045,
    bevelSegments: 3,
    curveSegments: 8,
  })
  g.translate(0, 0, -0.0021)
  g.rotateY(sign * 0.0) // keep
  return g
}

export function buildCase(mats: WatchMaterials): CaseNodes {
  const group = new THREE.Group()

  // ---- case middle -------------------------------------------------------
  const caseProfile: Array<[number, number]> = [
    [0.0121, -0.0062],
    [0.0134, -0.0061],
    [0.0152, -0.0057],
    [0.0170, -0.0049],
    [0.0185, -0.0035],
    [0.0196, -0.0017],
    [0.0205, 0.0],
    [0.0205, -0.0002],
    [0.0198, -0.0003],
    [0.0136, -0.0006],
    [0.0134, 0.0010],
    [0.0132, 0.0028],
    [0.0129, 0.0030],
    [0.0129, -0.0051],
    [0.0121, -0.0056],
    [0.0121, -0.0056],
  ]
  const caseGeo = latheProfile(caseProfile, 128)
  caseGeo.rotateX(-Math.PI / 2) // revolve axis Y -> Z
  const caseMesh = new THREE.Mesh(caseGeo, mats.steelBrushed)
  caseMesh.name = 'case'

  // polished chamfer highlight ring on top edge (bezel seat rim)
  const chamferRing = new THREE.Mesh(
    latheProfile(
      [
        [0.0198, -0.0003],
        [0.0205, -0.0001],
      ],
      128,
    ).rotateX(-Math.PI / 2),
    mats.steelPolished,
  )
  chamferRing.name = 'caseChamfer'

  const caseGroup = new THREE.Group()
  caseGroup.name = 'case'
  caseGroup.add(caseMesh, chamferRing)

  // ---- lugs ---------------------------------------------------------------
  for (const sy of [1, -1] as const) {
    for (const sx of [1, -1] as const) {
      const lug = new THREE.Mesh(lugGeometry(1), mats.steelBrushed)
      lug.rotation.x = sy * -0.16 // slope toward wrist
      lug.rotation.z = sy * 0.06 * sx // slight splay
      lug.position.set(sx * 0.0134, sy * 0.0, 0.0002)
      lug.scale.z = 1.15
      lug.name = `lug${sy > 0 ? 'Top' : 'Bottom'}${sx > 0 ? 'R' : 'L'}`
      caseGroup.add(lug)
    }
  }

  // ---- crown guards -------------------------------------------------------
  for (const sy of [1, -1] as const) {
    const guard = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 40), mats.steelBrushed)
    guard.scale.set(0.0026, 0.0024, 0.0024)
    guard.position.set(0.0184, sy * 0.0064, -0.0002)
    guard.rotation.z = sy * 0.25
    guard.rotation.y = 0.25
    guard.name = `crownGuard${sy > 0 ? 'T' : 'B'}`
    caseGroup.add(guard)
  }

  // ---- caseback (separate node) -------------------------------------------
  const casebackGroup = new THREE.Group()
  casebackGroup.name = 'caseback'
  const casebackProfile: Array<[number, number]> = [
    [0.0088, -0.0069],
    [0.0116, -0.0066],
    [0.0132, -0.0061],
    [0.0143, -0.0054],
    [0.0148, -0.0046],
  ]
  const casebackGeo = latheProfile(casebackProfile, 96).rotateX(-Math.PI / 2)
  casebackGeo.scale(-1, 1, 1) // mirror so visible face points -Z
  casebackGeo.computeVertexNormals()
  const casebackMesh = new THREE.Mesh(casebackGeo, mats.brushedCaseback)
  casebackMesh.name = 'casebackPlate'
  casebackGroup.add(casebackMesh)

  // concentric machined grooves on the caseback face
  for (const [r, t] of [[0.0105, 0.00025], [0.0118, 0.0002], [0.0130, 0.00016]] as const) {
    const groove = new THREE.Mesh(
      new THREE.TorusGeometry(r, t, 10, 96).rotateX(Math.PI / 2),
      mats.darkInternal,
    )
    groove.position.z = -0.00665
    casebackGroup.add(groove)
  }

  // ---- case gasket (separate node) -----------------------------------------
  const gasket = new THREE.Mesh(
    new THREE.TorusGeometry(0.0141, 0.00055, 12, 96).rotateX(Math.PI / 2),
    mats.rubberSeal,
  )
  gasket.position.z = -0.0050
  gasket.name = 'caseGasket'

  group.add(caseGroup, casebackGroup, gasket)
  return { group, case: caseGroup, caseback: casebackGroup, caseGasket: gasket }
}

/** Re-export R_CASE for callers that compose bracelets against the case silhouette. */
export { R_CASE }





