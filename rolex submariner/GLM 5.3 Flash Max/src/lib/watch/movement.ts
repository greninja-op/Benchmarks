import * as THREE from 'three'
import type { WatchMaterials } from './materials'
import { gearShape, extrudeBeveled, ringShape, latheProfile } from './helpers'
import {
  R_MOVEMENT,
  R_ROTOR,
  R_DATE_DISC,
  DATE_DISC_Z,
  DATE_DISC_CENTER,
} from './dimensions'


export interface MovementNodes {
  group: THREE.Group
  mainplate: THREE.Mesh
  bridges: THREE.Group
  barrel: THREE.Group
  gearTrain: THREE.Group
  balance: THREE.Group
  hairspring: THREE.Mesh
  escapement: THREE.Group
  rotor: THREE.Group
  calendar: THREE.Group
  dateDisc: THREE.Mesh
}

const PLATE_Z = -0.0010
const BRIDGE_Z = -0.0021
const ROTOR_Z = -0.0036
const CAL_Z = -0.0008

/** Spiral curve for the hairspring. */
function spiralCurve(turns: number, r0: number, r1: number): THREE.CurvePath<THREE.Vector3> {
  const path = new THREE.CurvePath<THREE.Vector3>()
  const N = 140
  const pts: THREE.Vector3[] = []
  for (let i = 0; i <= N; i++) {
    const t = i / N
    const a = t * turns * Math.PI * 2
    const r = r0 + (r1 - r0) * t
    pts.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0))
  }
  const curve = new THREE.CatmullRomCurve3(pts)
  path.add(curve)
  return path
}

export function buildMovement(mats: WatchMaterials, dateWheelTexture: THREE.Texture, plateTexture: THREE.Texture): MovementNodes {
  const group = new THREE.Group()
  group.name = 'movementAssembly'

  // ---- mainplate -----------------------------------------------------------
  const plateMat = mats.steelMovement.clone()
  plateMat.map = plateTexture
  const mainplate = new THREE.Mesh(new THREE.CylinderGeometry(R_MOVEMENT, R_MOVEMENT, 0.0012, 96), plateMat)
  mainplate.rotation.x = Math.PI / 2
  mainplate.position.z = PLATE_Z
  mainplate.name = 'mainplate'
  group.add(mainplate)

  // ---- barrel ---------------------------------------------------------------
  const barrel = new THREE.Group()
  barrel.name = 'barrel'
  const barrelGear = new THREE.Mesh(
    extrudeBeveled(gearShape(0.0052, 60, 0.0005, 0.0009), 0.0007, 0.00006, 1, 48),
    mats.brassGears,
  )
  barrelGear.rotation.x = Math.PI / 2
  const barrelDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.0015, 64), mats.steelMovement)
  barrelDrum.rotation.x = Math.PI / 2
  barrelDrum.position.z = -0.0011
  barrel.add(barrelGear, barrelDrum)
  barrel.position.set(-0.0052, 0.0044, BRIDGE_Z + 0.0002)
  group.add(barrel)

  // ---- gear train (bridging barrel toward centre) ----------------------------
  const gearTrain = new THREE.Group()
  gearTrain.name = 'gearTrain'
  const gearDefs: Array<[number, number, number, number, number]> = [
    // x, y, z-offset, radius, teeth
    [-0.0016, 0.0050, 0.0, 0.0034, 42],
    [0.0018, 0.0038, 0.0004, 0.0027, 36],
    [0.0036, 0.0006, 0.0, 0.0021, 30],
    [0.0060, -0.0022, 0.0004, 0.0016, 24],
  ]
  const gearGeos = gearDefs.map(([,, , r, t]) => ({
    geo: extrudeBeveled(gearShape(r, t, r * 0.16, r * 0.16, 4, r * 0.28, r * 0.72), 0.0005, 0.00005, 1, 32),
    r,
  }))
  gearDefs.forEach(([x, y, dz, r], i) => {
    const m = new THREE.Mesh(gearGeos[i].geo, i % 2 === 0 ? mats.brassGears : mats.rhodium)
    m.rotation.x = Math.PI / 2
    m.position.set(x, y, BRIDGE_Z + dz)
    m.name = `trainWheel${i}`
    gearTrain.add(m)
    const arbor = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.10, r * 0.10, 0.0016, 12), mats.steelMovement)
    arbor.rotation.x = Math.PI / 2
    arbor.position.set(x, y, BRIDGE_Z + dz - 0.0004)
    gearTrain.add(arbor)
    // jewel at pivot
    const jewel = new THREE.Mesh(new THREE.CylinderGeometry(0.00045, 0.00045, 0.00028, 14), mats.ruby)
    jewel.rotation.x = Math.PI / 2
    jewel.position.set(x, y, BRIDGE_Z + dz - 0.0011)
    gearTrain.add(jewel)
  })
  group.add(gearTrain)

  // ---- balance wheel + hairspring + escapement -------------------------------
  const balance = new THREE.Group()
  balance.name = 'balance'
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.0028, 0.00022, 10, 48), mats.brassGears)
  balance.add(rim)
  for (let i = 0; i < 2; i++) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.0056, 0.00034, 0.00022), mats.brassGears)
    spoke.rotation.z = (i / 2) * Math.PI
    balance.add(spoke)
  }
  const balanceStaff = new THREE.Mesh(new THREE.CylinderGeometry(0.00025, 0.00025, 0.0018, 10), mats.steelPolished)
  balanceStaff.rotation.x = Math.PI / 2
  balance.add(balanceStaff)
  balance.position.set(0.0038, -0.0052, BRIDGE_Z - 0.0005)

  const hairspringCurve = spiralCurve(4.2, 0.0005, 0.0022)
  const hairspring = new THREE.Mesh(
    new THREE.TubeGeometry(hairspringCurve, 160, 0.00004, 6, false),
    mats.rhodium,
  )
  hairspring.position.set(0.0038, -0.0052, BRIDGE_Z - 0.00085)
  hairspring.name = 'hairspring'
  group.add(balance, hairspring)

  const escapement = new THREE.Group()
  escapement.name = 'escapement'
  const escapeWheel = new THREE.Mesh(
    extrudeBeveled(gearShape(0.0013, 20, 0.00045, 0.0002), 0.00035, 0.00004, 1, 20),
    mats.brassGears,
  )
  escapeWheel.rotation.x = Math.PI / 2
  escapement.add(escapeWheel)
  const pallet = new THREE.Mesh(new THREE.BoxGeometry(0.0018, 0.0005, 0.0003), mats.rhodium)
  pallet.position.set(0.0012, 0.0012, 0.0002)
  pallet.rotation.z = 0.5
  escapement.add(pallet)
  escapement.position.set(0.0076, -0.0016, BRIDGE_Z)
  group.add(escapement)

  // balance bridge
  const bridgeShape = new THREE.Shape()
  bridgeShape.absarc(0.0038, -0.0052, 0.0036, 0, Math.PI * 2, false)
  const bridgeHole = new THREE.Path()
  bridgeHole.absarc(0.0038, -0.0052, 0.0030, 0, Math.PI * 2, true)
  bridgeShape.holes.push(bridgeHole)
  const bridge = new THREE.Mesh(extrudeBeveled(bridgeShape, 0.0006, 0.00008, 1, 48), mats.rhodium)
  bridge.rotation.x = Math.PI / 2
  bridge.position.z = BRIDGE_Z + 0.0006
  bridge.name = 'balanceBridge'

  // ---- main bridges (upper plate look) ---------------------------------------
  const bridges = new THREE.Group()
  bridges.name = 'bridges'
  const bridge1Shape = new THREE.Shape()
  bridge1Shape.absarc(0, 0, R_MOVEMENT * 0.86, 0.35, Math.PI - 0.35, false)
  bridge1Shape.absarc(0, 0, R_MOVEMENT * 0.30, Math.PI - 0.35, 0.35, true)
  bridge1Shape.closePath()
  const bridge1 = new THREE.Mesh(extrudeBeveled(bridge1Shape, 0.0010, 0.00012, 2, 48), mats.rhodium)
  bridge1.rotation.x = Math.PI / 2
  bridge1.position.z = BRIDGE_Z
  bridge1.name = 'mainBridge'
  bridges.add(bridge1, bridge)
  // bridge screws
  for (const [sx, sy] of [[-0.0088, 0.0044], [0.0082, 0.0022]] as const) {
    const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.00055, 0.00055, 0.0005, 16), mats.steelPolished)
    screw.rotation.x = Math.PI / 2
    screw.position.set(sx, sy, BRIDGE_Z + 0.0009)
    screw.name = 'bridgeScrew'
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.00085, 0.00016, 0.00012), mats.darkInternal)
    slot.rotation.z = Math.random() * Math.PI
    slot.position.set(sx, sy, BRIDGE_Z + 0.0011)
    bridges.add(screw, slot)
  }
  group.add(bridges)

  // ---- automatic rotor (rear side) -------------------------------------------
  const rotor = new THREE.Group()
  rotor.name = 'rotor'
  const rotorShape = new THREE.Shape()
  rotorShape.absarc(0, 0, R_ROTOR, -0.55, Math.PI + 0.55, false) // opening at the crown side
  const hub = new THREE.Path()
  hub.absarc(0, 0, 0.0030, 0, Math.PI * 2, true)
  rotorShape.holes.push(hub)
  const rotorPlate = new THREE.Mesh(extrudeBeveled(rotorShape, 0.0008, 0.00010, 2, 72), mats.steelMovement)
  rotorPlate.rotation.x = Math.PI / 2
  rotorPlate.name = 'rotorPlate'
  rotor.add(rotorPlate)
  // gold rim segment
  const rimArc = new THREE.Mesh(
    new THREE.TorusGeometry(R_ROTOR - 0.0007, 0.00105, 14, 64, Math.PI * 1.35).rotateX(Math.PI / 2),
    mats.goldBrushed,
  )
  rimArc.rotation.z = -0.55 + Math.PI * 0.32
  rimArc.name = 'rotorRim'
  rotor.add(rimArc)
  // rotor hub with engraved emblem ring
  const rotorHub = new THREE.Mesh(new THREE.CylinderGeometry(0.0031, 0.0031, 0.0012, 48), mats.rhodium)
  rotorHub.rotation.x = Math.PI / 2
  rotor.add(rotorHub)
  const rotorJewel = new THREE.Mesh(new THREE.CylinderGeometry(0.0006, 0.0006, 0.0004, 14), mats.ruby)
  rotorJewel.rotation.x = Math.PI / 2
  rotorJewel.position.z = -0.0007
  rotor.add(rotorJewel)
  rotor.position.z = ROTOR_Z
  rotor.rotation.z = 2.2
  group.add(rotor)

  // ---- calendar system ---------------------------------------------------------
  const calendar = new THREE.Group()
  calendar.name = 'calendar'
  const calRing = new THREE.Mesh(extrudeBeveled(ringShape(0.0060, 0.0068), 0.0005, 0.00006, 1, 64), mats.brassGears)
  calRing.name = 'calendarRing'
  calendar.add(calRing)
  // date corrector rocker
  const rocker = new THREE.Mesh(new THREE.BoxGeometry(0.0036, 0.0007, 0.0004), mats.steelMovement)
  rocker.position.set(-0.0022, 0.0072, 0.0002)
  rocker.rotation.z = 0.3
  rocker.name = 'calendarRocker'
  calendar.add(rocker)
  // indicator guard
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.0009, 0.0042, 0.0004), mats.rhodium)
  guard.position.set(DATE_DISC_CENTER.x + 0.0059 + 0.0018, 0, 0)
  guard.rotation.z = 0.0
  calendar.add(guard)
  calendar.position.set(0, 0, CAL_Z)
  group.add(calendar)

  // ---- date disc ----------------------------------------------------------------
  const dateMat = mats.dateWheel.clone()
  dateMat.map = dateWheelTexture
  const dateDisc = new THREE.Mesh(new THREE.CircleGeometry(R_DATE_DISC, 64), dateMat)
  dateDisc.position.set(DATE_DISC_CENTER.x, DATE_DISC_CENTER.y, DATE_DISC_Z)
  dateDisc.rotation.z = -Math.PI / 2 // day 28 under the 3 o'clock aperture (canvas-top + flipY = disc-local +Y)
  dateDisc.name = 'dateDisc'
  group.add(dateDisc)

  return {
    group,
    mainplate,
    bridges,
    barrel,
    gearTrain,
    balance,
    hairspring,
    escapement,
    rotor,
    calendar,
    dateDisc,
  }
}

export { latheProfile }




