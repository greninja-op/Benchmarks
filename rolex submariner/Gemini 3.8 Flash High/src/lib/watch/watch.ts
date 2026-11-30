import * as THREE from 'three'
import { createWatchMaterials, type WatchMaterials } from './materials'
import {
  createSunrayTexture,
  createDialPrintTexture,
  createDateWheelTexture,
  createBezelInsertTexture,
  createMovementPlateTexture,
} from './textures'
import { buildCase, type CaseNodes } from './caseGeometry'
import { buildBezel, type BezelNodes } from './bezel'
import { buildCrystal, createLensBackdrop, type CrystalNodes } from './crystal'
import { buildDial, type DialNodes } from './dial'
import { buildHands, type HandNodes } from './hands'
import { buildCrown, type CrownNodes, CROWN_FACE_SEALED_X } from './crown'
import { buildMovement, type MovementNodes } from './movement'
import { buildBracelet, type BraceletNodes } from './bracelet'
import {
  CROWN_SEALED_X,
  R_CASE_SIDE,
  DIAL_Z,
} from './dimensions'

/**
 * Exploded offsets (watch-local, meters). Front stack separates toward +Z,
 * rear toward -Z, crown pulls along +X. Applied as offset * envelope.
 */
export interface ExplodeEnvelopes {
  crystal: number
  bezel: number
  hands: number
  dial: number
  date: number
  calendar: number
  rotor: number
  caseback: number
  crown: number
}

export const ZERO_EXPLODE: ExplodeEnvelopes = {
  crystal: 0,
  bezel: 0,
  hands: 0,
  dial: 0,
  date: 0,
  calendar: 0,
  rotor: 0,
  caseback: 0,
  crown: 0,
}

const EXPLODE_Z = {
  crystal: 0.042,
  bezel: 0.032,
  carrier: 0.026,
  hands: 0.021,
  dial: 0.014,
  date: 0.0085,
  calendar: 0.0045,
  rotor: -0.008,
  caseback: -0.015,
  gasket: -0.012,
  crown: 0.019,
} as const

export interface WatchRefs {
  materials: WatchMaterials
  root: THREE.Group
  caseNodes: CaseNodes
  bezelNodes: BezelNodes
  crystalNodes: CrystalNodes
  dialNodes: DialNodes
  handNodes: HandNodes
  crownNodes: CrownNodes
  movementNodes: MovementNodes
  braceletNodes: BraceletNodes
  lensBackdrop: THREE.Mesh
  /** base transforms cached for explode math */
  base: Map<string, THREE.Vector3>
}

export function buildWatch(): WatchRefs {
  const materials = createWatchMaterials(createSunrayTexture())
  const sunrayTex = createSunrayTexture()
  const printTex = createDialPrintTexture()
  const dateTex = createDateWheelTexture()
  const bezelTex = createBezelInsertTexture()
  const plateTex = createMovementPlateTexture()
  materials.dialSunray.map = sunrayTex

  const root = new THREE.Group()
  root.name = 'watchRoot'

  const caseNodes = buildCase(materials)
  const bezelNodes = buildBezel(materials, bezelTex)
  const crystalNodes = buildCrystal(materials)
  const dialNodes = buildDial(materials, printTex)
  const handNodes = buildHands(materials)
  const crownNodes = buildCrown(materials)
  const movementNodes = buildMovement(materials, dateTex, plateTex)
  const lensBackdrop = createLensBackdrop(dateTex)
  lensBackdrop.visible = true
  crystalNodes.group.add(lensBackdrop)
  const braceletNodes = buildBracelet(materials)

  root.add(
    caseNodes.group,
    bezelNodes.group,
    crystalNodes.group,
    dialNodes.group,
    handNodes.group,
    crownNodes.group,
    movementNodes.group,
    braceletNodes.group,
  )

  const base = new Map<string, THREE.Vector3>()
  base.set('crystalGroup', crystalNodes.group.position.clone())
  base.set('bezelInsert', bezelNodes.insert.position.clone())
  base.set('bezelGroup', bezelNodes.group.position.clone())
  base.set('dialGroup', dialNodes.group.position.clone())
  base.set('hourHand', handNodes.hourHand.position.clone())
  base.set('minuteHand', handNodes.minuteHand.position.clone())
  base.set('secondsHand', handNodes.secondsHand.position.clone())
  base.set('dateDisc', movementNodes.dateDisc.position.clone())
  base.set('calendar', movementNodes.calendar.position.clone())
  base.set('rotor', movementNodes.rotor.position.clone())
  base.set('caseback', caseNodes.caseback.position.clone())
  base.set('caseGasket', caseNodes.caseGasket.position.clone())
  base.set('crown', crownNodes.crown.position.clone())

  return {
    materials,
    root,
    caseNodes,
    bezelNodes,
    crystalNodes,
    dialNodes,
    handNodes,
    crownNodes,
    movementNodes,
    braceletNodes,
    lensBackdrop,
    base,
  }
}

/** Apply exploded separation. Envelopes are 0..1 staged by the timeline. */
export function applyExplode(w: WatchRefs, e: ExplodeEnvelopes): void {
  const set = (key: string, node: THREE.Object3D, off: THREE.Vector3): void => {
    const b = w.base.get(key)!
    node.position.set(b.x + off.x, b.y + off.y, b.z + off.z)
  }
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
  set('crystalGroup', w.crystalNodes.group, v(0, 0, EXPLODE_Z.crystal * e.crystal))
  set('bezelInsert', w.bezelNodes.insert, v(0, 0, (EXPLODE_Z.bezel - EXPLODE_Z.carrier) * e.bezel))
  set('bezelGroup', w.bezelNodes.group, v(0, 0, EXPLODE_Z.carrier * e.bezel))
  set('hourHand', w.handNodes.hourHand, v(0, 0, EXPLODE_Z.hands * e.hands))
  set('minuteHand', w.handNodes.minuteHand, v(0, 0, EXPLODE_Z.hands * e.hands - 0.003 * e.hands))
  set('secondsHand', w.handNodes.secondsHand, v(0, 0, EXPLODE_Z.hands * e.hands - 0.006 * e.hands))
  set('dialGroup', w.dialNodes.group, v(0, 0, EXPLODE_Z.dial * e.dial))
  set('dateDisc', w.movementNodes.dateDisc, v(0, 0, EXPLODE_Z.date * e.date))
  set('calendar', w.movementNodes.calendar, v(0, 0, EXPLODE_Z.calendar * e.calendar))
  set('rotor', w.movementNodes.rotor, v(0, 0, EXPLODE_Z.rotor * e.rotor))
  set('caseback', w.caseNodes.caseback, v(0, 0, EXPLODE_Z.caseback * e.caseback))
  set('caseGasket', w.caseNodes.caseGasket, v(0, 0, EXPLODE_Z.gasket * e.caseback))
  set('crown', w.crownNodes.crown, v(EXPLODE_Z.crown * e.crown, 0, 0))
  // magnified date overlay only meaningful when the stack is assembled
  w.lensBackdrop.visible = e.crystal < 0.02
}

/** Crown state: out 0..1 along +X, angle in radians about the crown axis. */
export function applyCrown(w: WatchRefs, out: number, angle: number): void {
  const b = w.base.get('crown')!
  const maxOut = 0.0030
  w.crownNodes.crown.position.x = b.x + maxOut * out
  w.crownNodes.crown.rotation.x = angle
}

/** Hands from mechanical time (seconds float with 8 sub-steps applied by caller). */
export function applyHands(w: WatchRefs, h: number, m: number, s: number): void {
  w.handNodes.hourHand.rotation.z = -((h % 12) / 12 + (m / 60) / 12) * Math.PI * 2
  w.handNodes.minuteHand.rotation.z = -((m % 60) / 60 + (s / 60) / 60) * Math.PI * 2
  w.handNodes.secondsHand.rotation.z = -((s % 60) / 60) * Math.PI * 2
}

/** Manual hand adjust while crown is in setting position (delta radians on minute/hour). */
export function adjustHandsForSetting(w: WatchRefs, minuteDelta: number): void {
  w.handNodes.minuteHand.rotation.z -= minuteDelta
  w.handNodes.hourHand.rotation.z -= minuteDelta / 12
}

/* Date disc: base + step index (day offset from 28) + quick-set spin fraction. */
export function applyDate(w: WatchRefs, dayOffset: number, spin: number): void {
  const step = (2 * Math.PI) / 31
  w.movementNodes.dateDisc.rotation.z = -Math.PI / 2 - step * dayOffset - step * spin * 0.85
}

/** Bezel rotation about watch Z (CCW positive). */
export function applyBezel(w: WatchRefs, angle: number): void {
  w.bezelNodes.group.rotation.z = angle
}

/** Bracelet pose blend: drapeMix 0 = spread (hero), 1 = drape; hangMix for water phases. */
export function applyBraceletPose(w: WatchRefs, drapeMix: number, hangMix: number): void {
  w.braceletNodes.updatePose(drapeMix, hangMix)
}

/** Lume emissive strength (0..1). */
export function applyLume(w: WatchRefs, intensity: number): void {
  w.materials.lume.emissiveIntensity = 2.6 * intensity
  w.materials.lumeSeconds.emissiveIntensity = 3.2 * intensity
}

export { CROWN_FACE_SEALED_X, CROWN_SEALED_X, R_CASE_SIDE, DIAL_Z }






