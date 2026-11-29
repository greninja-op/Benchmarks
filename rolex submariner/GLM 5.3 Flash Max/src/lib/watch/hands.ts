import * as THREE from 'three'
import type { WatchMaterials } from './materials'
import { extrudeBeveled } from './helpers'
import {
  HAND_HOUR_LEN,
  HAND_MINUTE_LEN,
  HAND_SECONDS_LEN,
  HAND_SECONDS_TAIL,
  DIAL_Z,
} from './dimensions'

export interface HandNodes {
  group: THREE.Group
  hourHand: THREE.Group
  minuteHand: THREE.Group
  secondsHand: THREE.Group
}

const HOUR_Z = DIAL_Z + 0.0016
const MINUTE_Z = DIAL_Z + 0.0022
const SECONDS_Z = DIAL_Z + 0.0028

function taperHandShape(
  len: number,
  wBase: number,
  wMid: number,
  tipW: number,
  circleR: number,
  circleAt: number,
  tail: number,
): { shape: THREE.Shape; holeCenter: THREE.Vector2; holeR: number } {
  const s = new THREE.Shape()
  s.moveTo(-wBase / 2, -tail)
  s.lineTo(wBase / 2, -tail)
  s.quadraticCurveTo(wBase / 2 + 0.0002, len * 0.35, wMid / 2, len * 0.55)
  s.lineTo(tipW / 2, len - 0.0011)
  s.quadraticCurveTo(tipW / 2 + 0.0003, len, 0, len + 0.0002)
  s.quadraticCurveTo(-tipW / 2 - 0.0003, len, -tipW / 2, len - 0.0011)
  s.lineTo(-wMid / 2, len * 0.55)
  s.quadraticCurveTo(-wBase / 2 - 0.0002, len * 0.35, -wBase / 2, -tail)
  s.closePath()
  return { shape: s, holeCenter: new THREE.Vector2(0, circleAt), holeR: circleR }
}

/** Gold Mercedes-style hour hand: tapered body, circular lume window, 3 spokes. */
export function buildHands(mats: WatchMaterials): HandNodes {
  const group = new THREE.Group()
  group.name = 'handsAssembly'

  // ---- hour hand -------------------------------------------------------------
  const hourHand = new THREE.Group()
  hourHand.name = 'hourHand'
  {
    const { shape, holeCenter, holeR } = taperHandShape(HAND_HOUR_LEN, 0.0026, 0.0023, 0.0012, 0.00155, HAND_HOUR_LEN * 0.62, 0.0011)
    const circle = new THREE.Path()
    circle.absarc(holeCenter.x, holeCenter.y, holeR, 0, Math.PI * 2, true)
    shape.holes.push(circle)
    const gold = new THREE.Mesh(extrudeBeveled(shape, 0.0005, 0.00008, 2, 6), mats.goldHands)
    gold.name = 'hourHandGold'
    hourHand.add(gold)

    // lume disc inside the circular window
    const lume = new THREE.Mesh(
      new THREE.CylinderGeometry(holeR * 0.92, holeR * 0.92, 0.00034, 24),
      mats.lume,
    )
    lume.rotation.x = Math.PI / 2
    lume.position.set(0, holeCenter.y, 0)
    lume.name = 'hourHandLume'
    hourHand.add(lume)

    // three Mercedes spokes across the window
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + Math.PI / 2
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(holeR * 2.0, 0.00028, 0.00042), mats.goldHands)
      spoke.position.set(0, holeCenter.y, 0.00004)
      spoke.rotation.z = a
      hourHand.add(spoke)
    }
    hourHand.position.z = HOUR_Z
  }

  // ---- minute hand -------------------------------------------------------------
  const minuteHand = new THREE.Group()
  minuteHand.name = 'minuteHand'
  {
    const { shape } = taperHandShape(HAND_MINUTE_LEN, 0.0022, 0.0020, 0.0011, 0, 0, 0.0012)
    // rectangular lume strip cutout
    const strip = new THREE.Path()
    const sw = 0.0010
    strip.moveTo(-sw / 2, HAND_MINUTE_LEN * 0.30)
    strip.lineTo(sw / 2, HAND_MINUTE_LEN * 0.30)
    strip.lineTo(sw / 2, HAND_MINUTE_LEN * 0.80)
    strip.lineTo(-sw / 2, HAND_MINUTE_LEN * 0.80)
    strip.closePath()
    shape.holes.push(strip)
    const gold = new THREE.Mesh(extrudeBeveled(shape, 0.00045, 0.00007, 2, 6), mats.goldHands)
    gold.name = 'minuteHandGold'
    minuteHand.add(gold)
    const lume = new THREE.Mesh(new THREE.BoxGeometry(sw * 0.9, HAND_MINUTE_LEN * 0.48, 0.00030), mats.lume)
    lume.position.set(0, HAND_MINUTE_LEN * 0.55, 0)
    lume.name = 'minuteHandLume'
    minuteHand.add(lume)
    minuteHand.position.z = MINUTE_Z
  }

  // ---- seconds hand --------------------------------------------------------------
  const secondsHand = new THREE.Group()
  secondsHand.name = 'secondsHand'
  {
    const rod = new THREE.Mesh(
      new THREE.BoxGeometry(0.00040, HAND_SECONDS_LEN + HAND_SECONDS_TAIL, 0.00030),
      mats.goldHands,
    )
    rod.position.y = (HAND_SECONDS_LEN - HAND_SECONDS_TAIL) / 2
    rod.name = 'secondsHandRod'
    secondsHand.add(rod)
    const lumeTip = new THREE.Mesh(new THREE.CylinderGeometry(0.00042, 0.00042, 0.0017, 16), mats.lumeSeconds)
    lumeTip.rotation.x = Math.PI / 2
    lumeTip.position.y = HAND_SECONDS_LEN - 0.0013
    lumeTip.name = 'secondsHandLume'
    secondsHand.add(lumeTip)
    const counter = new THREE.Shape()
    counter.absarc(0, -HAND_SECONDS_TAIL, 0.00105, 0, Math.PI * 2, false)
    const hole = new THREE.Path()
    hole.absarc(0, -HAND_SECONDS_TAIL, 0.00055, 0, Math.PI * 2, true)
    counter.holes.push(hole)
    const counterMesh = new THREE.Mesh(extrudeBeveled(counter, 0.0004, 0.00006, 1, 24), mats.goldHands)
    counterMesh.name = 'secondsHandCounterweight'
    secondsHand.add(counterMesh)
    secondsHand.position.z = SECONDS_Z
  }

  group.add(hourHand, minuteHand, secondsHand)
  return { group, hourHand, minuteHand, secondsHand }
}

