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
    const { shape, holeCenter, holeR } = taperHandShape(HAND_HOUR_LEN, 0.0013, 0.0011, 0.0006, 0.00115, HAND_HOUR_LEN * 0.62, 0.0009)
    const circle = new THREE.Path()
    circle.absarc(holeCenter.x, holeCenter.y, holeR, 0, Math.PI * 2, true)
    shape.holes.push(circle)
    const gold = new THREE.Mesh(extrudeBeveled(shape, 0.00035, 0.00005, 2, 6), mats.goldHands)
    gold.name = 'hourHandGold'
    hourHand.add(gold)

    // lume disc inside the circular window
    const lume = new THREE.Mesh(
      new THREE.CylinderGeometry(holeR * 0.90, holeR * 0.90, 0.00028, 24),
      mats.lume,
    )
    lume.rotation.x = Math.PI / 2
    lume.position.set(0, holeCenter.y, 0)
    lume.name = 'hourHandLume'
    hourHand.add(lume)

    // three Mercedes spokes across the window
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + Math.PI / 2
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(holeR * 2.0, 0.00018, 0.00032), mats.goldHands)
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
    const { shape } = taperHandShape(HAND_MINUTE_LEN, 0.0012, 0.0010, 0.00055, 0, 0, 0.0009)
    // rectangular lume strip cutout
    const strip = new THREE.Path()
    const sw = 0.0006
    strip.moveTo(-sw / 2, HAND_MINUTE_LEN * 0.28)
    strip.lineTo(sw / 2, HAND_MINUTE_LEN * 0.28)
    strip.lineTo(sw / 2, HAND_MINUTE_LEN * 0.85)
    strip.lineTo(-sw / 2, HAND_MINUTE_LEN * 0.85)
    strip.closePath()
    shape.holes.push(strip)
    const gold = new THREE.Mesh(extrudeBeveled(shape, 0.00035, 0.00005, 2, 6), mats.goldHands)
    gold.name = 'minuteHandGold'
    minuteHand.add(gold)
    const lume = new THREE.Mesh(new THREE.BoxGeometry(sw * 0.92, HAND_MINUTE_LEN * 0.55, 0.00028), mats.lume)
    lume.position.set(0, HAND_MINUTE_LEN * 0.565, 0)
    lume.name = 'minuteHandLume'
    minuteHand.add(lume)
    minuteHand.position.z = MINUTE_Z
  }

  // ---- seconds hand --------------------------------------------------------------
  const secondsHand = new THREE.Group()
  secondsHand.name = 'secondsHand'
  {
    const rod = new THREE.Mesh(
      new THREE.BoxGeometry(0.00024, HAND_SECONDS_LEN + HAND_SECONDS_TAIL, 0.00022),
      mats.goldHands,
    )
    rod.position.y = (HAND_SECONDS_LEN - HAND_SECONDS_TAIL) / 2
    rod.name = 'secondsHandRod'
    secondsHand.add(rod)

    // Lollipop luminous circle at ~68% length
    const lolliY = HAND_SECONDS_LEN * 0.68
    const lolliR = 0.00075
    const lolliRing = new THREE.Mesh(new THREE.TorusGeometry(lolliR, 0.00014, 12, 24), mats.goldHands)
    lolliRing.position.set(0, lolliY, 0)
    secondsHand.add(lolliRing)

    const lolliLume = new THREE.Mesh(new THREE.CylinderGeometry(lolliR * 0.82, lolliR * 0.82, 0.00022, 20), mats.lumeSeconds)
    lolliLume.rotation.x = Math.PI / 2
    lolliLume.position.set(0, lolliY, 0)
    lolliLume.name = 'secondsHandLume'
    secondsHand.add(lolliLume)

    const counter = new THREE.Shape()
    counter.absarc(0, -HAND_SECONDS_TAIL, 0.00085, 0, Math.PI * 2, false)
    const hole = new THREE.Path()
    hole.absarc(0, -HAND_SECONDS_TAIL, 0.00045, 0, Math.PI * 2, true)
    counter.holes.push(hole)
    const counterMesh = new THREE.Mesh(extrudeBeveled(counter, 0.0003, 0.00004, 1, 24), mats.goldHands)
    counterMesh.name = 'secondsHandCounterweight'
    secondsHand.add(counterMesh)
    secondsHand.position.z = SECONDS_Z
  }

  group.add(hourHand, minuteHand, secondsHand)
  return { group, hourHand, minuteHand, secondsHand }
}

