import { useLayoutEffect, useMemo, useRef } from 'react'
import type { ReactElement } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import { createMaterials } from './materials'
import { applyCaustics } from './materials'
import * as G from './geometry'
import {
  DIAL_R,
  DATE_STEP,
  makeDialTexture,
  makeBezelTexture,
  makeDateDiscTexture,
  useFontsReady,
  BEZEL_INNER,
  BEZEL_OUTER,
  DATE_DISC_R,
} from './textures'
import { getState, smooth, FRONT_WINDOWS, REAR_WINDOWS } from '../experience/timeline'
import type { TimelineState } from '../experience/timeline'
import { ambient, debugApi } from '../state/progress'
import { CROWN_X, WATCH_MANIFEST } from './manifest'

// expose the part manifest to the capture tooling
debugApi.getManifest = () => WATCH_MANIFEST

/**
 * One persistent procedural watch — every named node the brief requires,
 * all mechanical states derived from scroll progress p.
 * Dial faces +Z, 12 o'clock is +Y, crown side is +X (case Ø 0.041 m).
 */

let frozenSeconds = 0

function handAngles(s: TimelineState): { secA: number; minA: number; hourA: number } {
  if (s.secondsRunning) frozenSeconds = ambient.t
  const secT = s.secondsRunning ? ambient.t : frozenSeconds
  const secA = ((secT % 60) / 60) * Math.PI * 2
  const minutesNow = 9.6 + s.handSettingMinutes + secT / 60
  const minA = ((minutesNow % 60) / 60) * Math.PI * 2
  const hoursNow = 10 + minutesNow / 60
  const hourA = ((hoursNow % 12) / 12) * Math.PI * 2
  return { secA, minA, hourA }
}

function normalizeUV(geo: THREE.BufferGeometry, r: number): void {
  const uv = geo.attributes.uv as THREE.BufferAttribute
  const pos = geo.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, (pos.getX(i) / r + 1) / 2, (pos.getY(i) / r + 1) / 2)
  }
}

interface PartLabelProps {
  text: string
  pos: [number, number, number]
  range: [number, number]
}

function PartLabel({ text, pos, range }: PartLabelProps) {
  const ref = useRef<HTMLDivElement>(null)
  useFrame(() => {
    const el = ref.current
    if (!el) return
    if (debugApi.hidden) {
      el.style.opacity = '0'
      return
    }
    const p = getState().p
    const [a, b] = range
    const o = p <= a || p >= b ? 0 : Math.min(smooth((p - a) / 0.006), 1 - smooth((p - (b - 0.006)) / 0.006))
    el.style.opacity = String(o)
  })
  return (
    <Html position={pos} zIndexRange={[30, 10]} style={{ pointerEvents: 'none' }}>
      <div ref={ref} className="part-label" style={{ opacity: 0 }}>
        <span className="leader" />
        {text}
      </div>
    </Html>
  )
}

export function Watch() {
  const mats = useMemo(() => createMaterials(), [])
  const fontsReady = useFontsReady()

  const dial = useMemo(() => makeDialTexture(), [fontsReady])
  const bezelTex = useMemo(() => makeBezelTexture(), [fontsReady])
  const dateTex = useMemo(() => makeDateDiscTexture(), [fontsReady])

  const dialMat = useMemo(() => {
    const m = new THREE.MeshPhysicalMaterial({
      map: dial.texture,
      metalness: 0.35,
      roughness: 0.42,
      clearcoat: 0.35,
      clearcoatRoughness: 0.3,
    })
    applyCaustics(m, 0.6)
    return m
  }, [dial])

  const bezelMat = useMemo(() => {
    const m = new THREE.MeshPhysicalMaterial({
      map: bezelTex,
      metalness: 0.05,
      roughness: 0.25,
      clearcoat: 0.6,
      clearcoatRoughness: 0.25,
    })
    applyCaustics(m, 0.5)
    return m
  }, [bezelTex])

  const dateMat = useMemo(
    () => new THREE.MeshStandardMaterial({ map: dateTex, roughness: 0.5 }),
    [dateTex],
  )
  const jewelMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#a8355a', roughness: 0.2 }),
    [],
  )

  const geo = useMemo(() => {
    const ax = (g: THREE.BufferGeometry) => {
      g.rotateX(Math.PI / 2)
      return g
    }
    const az = (g: THREE.BufferGeometry) => {
      g.rotateZ(Math.PI / 2)
      return g
    }
    const cyl = (rt: number, rb: number, h: number, seg = 24) =>
      ax(new THREE.CylinderGeometry(rt, rb, h, seg))

    const caseBody = G.latheProfile([
      [0.0135, -0.0068],
      [0.0192, -0.0065],
      [0.0208, -0.0044],
      [0.0213, 0.0005],
      [0.0211, 0.0022],
      [0.0202, 0.003],
      [0.0135, 0.003],
      [0.0135, -0.0068],
    ])
    const lug = G.roundedBox(0.0075, 0.011, 0.009, 0.0026)
    const guard = G.roundedBox(0.0038, 0.0042, 0.0072, 0.0012)
    const rehaut = G.latheProfile(
      [
        [0.0155, 0.0057],
        [0.0178, 0.0067],
      ],
      96,
    )
    const carrier = G.latheProfile([
      [0.0188, 0.0028],
      [0.0222, 0.0028],
      [0.0222, 0.006],
      [0.0188, 0.006],
      [0.0188, 0.0028],
    ])
    const insert = new THREE.RingGeometry(BEZEL_INNER, BEZEL_OUTER, 96)
    const tooth = G.roundedBox(0.0016, 0.0013, 0.0026, 0.0004)
    const pipDot = cyl(0.0009, 0.0009, 0.0005, 16)
    const crystal = G.latheProfile([
      [0.0175, 0.0071],
      [0.0175, 0.0088],
      [0.0172, 0.0096],
      [0.0162, 0.0102],
      [0.0138, 0.0106],
      [0.009, 0.0109],
      [0.00002, 0.011],
    ])
    const cyclops = G.latheProfile(
      [
        [0.0001, 0.0106],
        [0.0024, 0.0106],
        [0.0023, 0.0116],
        [0.0013, 0.0122],
        [0.0001, 0.0124],
      ],
      48,
    )
    const dialGeo = G.circleWithHoleGeometry(DIAL_R, { cx: 0.0125, cy: 0, w: 0.0036, h: 0.0026 })
    normalizeUV(dialGeo, DIAL_R)
    const markerRing = cyl(0.0019, 0.0019, 0.00035, 24)
    const markerDot = cyl(0.0013, 0.0013, 0.0004, 24)
    const triShape = new THREE.Shape()
    triShape.moveTo(-0.0028, -0.0014)
    triShape.lineTo(0.0028, -0.0014)
    triShape.lineTo(0, 0.0026)
    triShape.closePath()
    const triGeo = new THREE.ExtrudeGeometry(triShape, { depth: 0.0007, bevelEnabled: false })
    triGeo.translate(0, 0, -0.00035)
    const triLume = triGeo.clone()
    triLume.scale(0.45, 0.45, 1)
    triLume.translate(0, 0, 0.0007)

    const hourStem = G.roundedBox(0.0024, 0.0115, 0.00045, 0.0009)
    const hourDisc = cyl(0.0035, 0.0035, 0.00045, 32)
    const hourLume = cyl(0.0015, 0.0015, 0.0005, 24)
    const hubBig = cyl(0.0016, 0.0016, 0.0005, 24)
    const minStem = G.roundedBox(0.002, 0.0158, 0.00045, 0.0008)
    const minLume = G.roundedBox(0.0011, 0.0052, 0.0004, 0.0003)
    const secStem = G.roundedBox(0.0008, 0.0175, 0.0003, 0.00025)
    const secLume = cyl(0.0011, 0.0011, 0.00035, 24)
    const secTail = cyl(0.0016, 0.0016, 0.00035, 24)
    const secHub = cyl(0.0009, 0.0009, 0.0005, 16)

    const dateDisc = new THREE.CircleGeometry(DATE_DISC_R, 96)

    const mainplate = cyl(0.0168, 0.0168, 0.0016, 64)
    const screw = cyl(0.0006, 0.0006, 0.0003, 12)
    const calPlate = G.roundedBox(0.0065, 0.0052, 0.0008, 0.0004)
    const mkGear = (r: number) => ax(G.knurledCylinder(r, r, 0.0006, 20, 0.3))
    const gearA = mkGear(0.0028)
    const gearB = mkGear(0.002)
    const gearC = mkGear(0.0015)
    const gearD = mkGear(0.0016)
    const barrelG = ax(G.knurledCylinder(0.0052, 0.0052, 0.0012, 36, 0.1))
    const balanceRing = new THREE.TorusGeometry(0.0034, 0.00042, 10, 40)
    const spoke = G.roundedBox(0.0006, 0.0064, 0.0004, 0.0002)
    const pallet = G.roundedBox(0.0026, 0.0012, 0.0005, 0.0002)
    const jewel = cyl(0.0005, 0.0005, 0.0004, 12)
    const bridgeG = G.roundedBox(0.0135, 0.0065, 0.0009, 0.0015)
    const bridge2 = G.roundedBox(0.012, 0.0058, 0.0009, 0.0015)
    const rotorBody = G.halfAnnulusGeometry(0.0155, 0.0048, 0.0009)
    const rotorCap = cyl(0.0048, 0.0048, 0.0012, 32)
    const gasketRing = new THREE.TorusGeometry(0.0168, 0.0007, 10, 64)
    const caseback = cyl(0.0196, 0.019, 0.0016, 64)

    const crownBody = az(G.knurledCylinder(0.0048, 0.0048, 0.0042, 24, 0.16))
    const crownFace = az(new THREE.CylinderGeometry(0.0034, 0.0034, 0.0006, 32))
    const stemG = az(new THREE.CylinderGeometry(0.0009, 0.0009, 0.0072, 12))
    const sealRing = (() => {
      const t = new THREE.TorusGeometry(0.0016, 0.0004, 8, 24)
      t.rotateY(Math.PI / 2)
      return t
    })()
    const tube = az(new THREE.CylinderGeometry(0.0028, 0.0028, 0.003, 24))

    const linkOuter = G.roundedBox(0.0056, 0.0052, 0.0031, 0.0007)
    const linkCenter = G.roundedBox(0.0092, 0.0052, 0.0029, 0.0008)
    const clasp = G.roundedBox(0.021, 0.014, 0.0036, 0.0012)

    return {
      caseBody, lug, guard, rehaut, carrier, insert, tooth, pipDot, crystal, cyclops,
      dialGeo, markerRing, markerDot, triGeo, triLume,
      hourStem, hourDisc, hourLume, hubBig, minStem, minLume, secStem, secLume, secTail, secHub,
      dateDisc, mainplate, screw, calPlate, gearA, gearB, gearC, gearD, barrelG, balanceRing,
      spoke, pallet, jewel, bridgeG, bridge2, rotorBody, rotorCap, gasketRing, caseback,
      crownBody, crownFace, stemG, sealRing, tube,
      linkOuter, linkCenter, clasp,
    }
  }, [])

  /* ---------------------------------------------------------------- refs */
  const root = useRef<THREE.Group>(null!)
  const bezelGroup = useRef<THREE.Group>(null!)
  const bezelCarrier = useRef<THREE.Group>(null!)
  const bezelInsert = useRef<THREE.Group>(null!)
  const pipRef = useRef<THREE.Mesh>(null!)
  const teeth = useRef<THREE.InstancedMesh>(null!)
  const crystalGroup = useRef<THREE.Group>(null!)
  const cyclops = useRef<THREE.Mesh>(null!)
  const handsGroup = useRef<THREE.Group>(null!)
  const hourHand = useRef<THREE.Group>(null!)
  const minuteHand = useRef<THREE.Group>(null!)
  const secondsHand = useRef<THREE.Group>(null!)
  const dialGroup = useRef<THREE.Group>(null!)
  const dateDisc = useRef<THREE.Group>(null!)
  const calendar = useRef<THREE.Group>(null!)
  const movementGroup = useRef<THREE.Group>(null!)
  const barrel = useRef<THREE.Group>(null!)
  const gearTrain = useRef<THREE.Group>(null!)
  const g1 = useRef<THREE.Mesh>(null!)
  const g2 = useRef<THREE.Mesh>(null!)
  const g3 = useRef<THREE.Mesh>(null!)
  const balance = useRef<THREE.Group>(null!)
  const escapement = useRef<THREE.Group>(null!)
  const bridges = useRef<THREE.Group>(null!)
  const rotor = useRef<THREE.Group>(null!)
  const caseback = useRef<THREE.Group>(null!)
  const caseGasket = useRef<THREE.Mesh>(null!)
  const crownGroup = useRef<THREE.Group>(null!)
  const outerLinks = useRef<THREE.InstancedMesh>(null!)
  const centerLinks = useRef<THREE.InstancedMesh>(null!)

  /* --------------------------------------------------- instanced setups */
  useLayoutEffect(() => {
    // bezel teeth
    const m = new THREE.Matrix4()
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2
      m.makeRotationZ(a - Math.PI / 2)
      m.setPosition(Math.cos(a) * 0.0222, Math.sin(a) * 0.0222, 0.0046)
      teeth.current.setMatrixAt(i, m)
    }
    teeth.current.instanceMatrix.needsUpdate = true

    // bracelet rows along the wrist arc (Y-Z plane)
    const R = 0.0335
    const Cz = -0.0265
    const rows: number[] = []
    for (let i = 0; i < 30; i++) {
      if (i === 14 || i === 15 || i === 16) continue
      rows.push(0.855 + i * 0.155)
    }
    let oi = 0
    let ci = 0
    for (const phi of rows) {
      const y = R * Math.sin(phi)
      const z = Cz + R * Math.cos(phi)
      m.makeRotationX(-phi)
      m.setPosition(-0.0074, y, z)
      outerLinks.current.setMatrixAt(oi++, m)
      m.makeRotationX(-phi)
      m.setPosition(0.0074, y, z)
      outerLinks.current.setMatrixAt(oi++, m)
      m.makeRotationX(-phi)
      m.setPosition(0, y, z)
      centerLinks.current.setMatrixAt(ci++, m)
    }
    outerLinks.current.instanceMatrix.needsUpdate = true
    centerLinks.current.instanceMatrix.needsUpdate = true
  }, [])

  /* --------------------------------------------------------- frame loop */
  useFrame(() => {
    debugApi.watchFrames++
    const s = getState()
    const f = s.explodeFront
    const r = s.explodeRear

    root.current.visible = !debugApi.hidden
    root.current.position.copy(s.watchPos)
    root.current.quaternion.copy(s.watchQuat)

    // bezel rotation demo + layered explosion
    bezelGroup.current.rotation.z = s.bezelRot
    bezelCarrier.current.position.z = f.bezelCarrier * 0.023
    bezelInsert.current.position.z = 0.0062 + f.bezelInsert * 0.003
    pipRef.current.position.z = 0.0015 + f.pip * 0.0005

    // crystal assembly
    crystalGroup.current.position.z = f.crystal * 0.03
    cyclops.current.position.z = 0.0106 + f.cyclops * 0.003

    // hands (linked gearing, seconds halts in the setting window)
    handsGroup.current.position.z = f.hands * 0.019
    const { secA, minA, hourA } = handAngles(s)
    hourHand.current.rotation.z = -hourA
    minuteHand.current.rotation.z = -minA
    secondsHand.current.rotation.z = -secA

    // dial + date wheel (discrete quick-set indexing)
    dialGroup.current.position.z = f.dial * 0.0145
    dateDisc.current.position.z = 0.0042 + f.dateDisc * 0.011
    dateDisc.current.rotation.z = -s.dateIndex * DATE_STEP
    calendar.current.position.z = f.calendar * 0.0085

    // movement stack + rear separation (dists from the timeline windows)
    movementGroup.current.position.z = f.movement * FRONT_WINDOWS.movement.dist
    barrel.current.position.z = -0.0016 + r.barrel * REAR_WINDOWS.barrel.dist
    gearTrain.current.position.z = -0.0019 + r.gearTrain * REAR_WINDOWS.gearTrain.dist
    balance.current.position.z = -0.0022 + r.balance * REAR_WINDOWS.balance.dist
    escapement.current.position.z = -0.0022 + r.escapement * REAR_WINDOWS.escapement.dist
    bridges.current.position.z = -0.004 + r.bridges * REAR_WINDOWS.bridges.dist
    rotor.current.position.z = -0.0054 + r.rotor * REAR_WINDOWS.rotor.dist
    caseback.current.position.z = -0.0074 + r.caseback * REAR_WINDOWS.caseback.dist
    caseGasket.current.position.z = -0.0062 + r.caseGasket * REAR_WINDOWS.caseGasket.dist

    // illustrative powered mechanism (visible in the rear chapter)
    const t = ambient.t
    balance.current.rotation.z = 2.3 * Math.sin(t * Math.PI * 2 * 2.5)
    escapement.current.rotation.z = 0.3 * Math.sin(t * Math.PI * 2 * 2.5 + 0.8)
    g1.current.rotation.z = t * 1.4
    g2.current.rotation.z = -t * 2.4
    g3.current.rotation.z = t * 3.1
    barrel.current.rotation.z = t * 0.25
    rotor.current.rotation.z = t * 0.45

    // crown: unscrew, pull, spin, reseal
    crownGroup.current.position.x = CROWN_X + s.crownUnscrew * 0.0013 + s.crownPull * 0.0026
    crownGroup.current.rotation.x = -(s.crownUnscrew * 3.5 * Math.PI + s.crownSpin)

    // Chromalight inserts only
    mats.lume.emissiveIntensity = 0.12 + s.lumeGlow * 3.6

    // render-isolation debug flags
    crystalGroup.current.visible = !debugApi.noCrystal
    dialGroup.current.visible = !debugApi.noDial
    dateDisc.current.visible = !debugApi.noDate
  })

  /* ------------------------------------------------------------- render */
  const markers = useMemo(() => {
    const list: ReactElement[] = []
    for (const i of [1, 2, 4, 5, 6, 7, 8, 9, 10, 11]) {
      const a = Math.PI / 2 - (i * Math.PI) / 6
      const x = Math.cos(a) * 0.0142
      const y = Math.sin(a) * 0.0142
      list.push(
        <group key={i}>
          <mesh geometry={geo.markerRing} material={mats.gold} position={[x, y, 0.00575]} />
          <mesh geometry={geo.markerDot} material={mats.lume} position={[x, y, 0.00598]} />
        </group>,
      )
    }
    return list
  }, [geo, mats])

  return (
    <group ref={root} name="watchRoot">
      {/* ---------------------------------------------------------- case */}
      <group name="case">
        <mesh geometry={geo.caseBody} material={mats.steel} />
        <mesh geometry={geo.rehaut} material={mats.steel} />
        {(
          [
            [0.0115, 0.0185, -0.06, -0.08],
            [-0.0115, 0.0185, 0.06, -0.08],
            [0.0115, -0.0185, -0.06, 0.08],
            [-0.0115, -0.0185, 0.06, 0.08],
          ] as const
        ).map(([x, y, rz, rx], idx) => (
          <mesh key={idx} geometry={geo.lug} material={mats.steel} position={[x, y, -0.0012]} rotation={[rx, 0, rz]} name="lug" />
        ))}
        <mesh geometry={geo.guard} material={mats.steel} position={[0.0198, 0.0058, -0.0016]} />
        <mesh geometry={geo.guard} material={mats.steel} position={[0.0198, -0.0058, -0.0016]} />
        <mesh geometry={geo.tube} material={mats.steel} position={[0.0222, 0, 0]} name="tube" />
      </group>

      {/* -------------------------------------------------------- bezel */}
      <group ref={bezelGroup}>
        <group ref={bezelCarrier} name="bezelCarrier">
          <mesh geometry={geo.carrier} material={mats.steelBright} />
          <instancedMesh ref={teeth} args={[geo.tooth, mats.steelBright, 60]} />
          <group ref={bezelInsert} name="bezelInsert" position={[0, 0, 0.0062]}>
            <mesh geometry={geo.insert} material={bezelMat} />
            <mesh ref={pipRef} geometry={geo.pipDot} material={mats.lume} position={[0, 0.0182, 0.0015]} name="pip" />
            <PartLabel text="Cerachrom insert" pos={[0.026, -0.009, 0]} range={[0.396, 0.487]} />
          </group>
        </group>
      </group>

      {/* ------------------------------------------------------ crystal */}
      <group ref={crystalGroup} name="crystal">
        <mesh geometry={geo.crystal} material={mats.sapphire} />
        <mesh ref={cyclops} geometry={geo.cyclops} material={mats.sapphire} position={[0.0125, 0, 0.0106]} name="cyclops" />
        <PartLabel text="Sapphire crystal" pos={[-0.024, 0.009, 0.004]} range={[0.388, 0.487]} />
      </group>

      {/* -------------------------------------------------------- hands */}
      <group ref={handsGroup} name="hands">
        <group ref={hourHand} name="hourHand" position={[0, 0, 0.006]}>
          <mesh geometry={geo.hourStem} material={mats.gold} position={[0, 0.00575, 0]} />
          <mesh geometry={geo.hourDisc} material={mats.gold} position={[0, 0.0118, 0]} />
          <mesh geometry={geo.hourLume} material={mats.lume} position={[0, 0.0118, 0.0001]} />
          <mesh geometry={geo.hubBig} material={mats.gold} />
        </group>
        <group ref={minuteHand} name="minuteHand" position={[0, 0, 0.00645]}>
          <mesh geometry={geo.minStem} material={mats.gold} position={[0, 0.0079, 0]} />
          <mesh geometry={geo.minLume} material={mats.lume} position={[0, 0.0135, 0.0001]} />
          <mesh geometry={geo.hubBig} material={mats.gold} />
        </group>
        <group ref={secondsHand} name="secondsHand" position={[0, 0, 0.0069]}>
          <mesh geometry={geo.secStem} material={mats.gold} position={[0, 0.00425, 0]} />
          <mesh geometry={geo.secLume} material={mats.lume} position={[0, 0.0122, 0.0001]} />
          <mesh geometry={geo.secTail} material={mats.gold} position={[0, -0.0038, 0]} />
          <mesh geometry={geo.secHub} material={mats.gold} />
        </group>
        <PartLabel text="18 ct gold hands" pos={[-0.02, 0.012, 0]} range={[0.408, 0.487]} />
      </group>

      {/* --------------------------------------------------------- dial */}
      <group ref={dialGroup} name="dial">
        <mesh geometry={geo.dialGeo} material={dialMat} position={[0, 0, 0.0055]} />
        {markers}
        <mesh geometry={geo.triGeo} material={mats.gold} position={[0, 0.0142, 0.00575]} />
        <mesh geometry={geo.triLume} material={mats.lume} position={[0, 0.0142, 0.00575]} />
        <PartLabel text="Sunray dial" pos={[0.022, -0.015, 0]} range={[0.415, 0.487]} />
      </group>

      {/* ---------------------------------------------------- date wheel */}
      <group ref={dateDisc} name="dateDisc" position={[0, 0, 0.0042]}>
        <mesh geometry={geo.dateDisc} material={dateMat} />
        <PartLabel text="Date wheel" pos={[-0.022, -0.008, 0]} range={[0.424, 0.487]} />
      </group>

      {/* ----------------------------------------------------- calendar */}
      <group ref={calendar} name="calendar" position={[0.0095, 0, 0.0008]}>
        <mesh geometry={geo.calPlate} material={mats.brass} />
        <mesh geometry={geo.gearD} material={mats.brass} position={[0.0028, 0.0012, 0.0006]} />
        <mesh geometry={geo.pallet} material={mats.handSteel} position={[-0.0005, 0.0022, 0.0006]} rotation={[0, 0, 0.4]} />
        <PartLabel text="Calendar module" pos={[0.019, 0.01, 0]} range={[0.434, 0.487]} />
      </group>

      {/* ----------------------------------------------------- movement */}
      <group ref={movementGroup} name="movement">
        <mesh geometry={geo.mainplate} material={mats.brass} position={[0, 0, -0.0012]} name="mainplate" />
        <mesh geometry={geo.screw} material={mats.handSteel} position={[0.012, 0.008, -0.0003]} />
        <mesh geometry={geo.screw} material={mats.handSteel} position={[-0.011, -0.007, -0.0003]} />
        <mesh geometry={geo.screw} material={mats.handSteel} position={[0.002, 0.012, -0.0003]} />
        <group ref={barrel} name="barrel" position={[-0.0068, 0.0045, -0.0016]}>
          <mesh geometry={geo.barrelG} material={mats.brass} />
          <PartLabel text="Mainspring barrel" pos={[-0.019, -0.013, 0]} range={[0.52, 0.542]} />
        </group>
        <group ref={gearTrain} name="gearTrain" position={[0, 0, -0.0019]}>
          <mesh ref={g1} geometry={geo.gearA} material={mats.brass} position={[0.0042, 0.0062, 0]} />
          <mesh ref={g2} geometry={geo.gearB} material={mats.brass} position={[0.0085, 0.0028, 0]} />
          <mesh ref={g3} geometry={geo.gearC} material={mats.brass} position={[0.0026, 0.0016, 0]} />
          <PartLabel text="Gear train" pos={[0.02, 0.013, 0]} range={[0.518, 0.54]} />
        </group>
        <group ref={balance} name="balance" position={[0.0035, -0.0075, -0.0022]}>
          <mesh geometry={geo.balanceRing} material={mats.brass} />
          <mesh geometry={geo.spoke} material={mats.brass} rotation={[0, 0, Math.PI / 4]} />
          <mesh geometry={geo.spoke} material={mats.brass} rotation={[0, 0, -Math.PI / 4]} />
          <mesh geometry={geo.secHub} material={mats.handSteel} />
          <PartLabel text="Balance wheel" pos={[0.019, -0.014, 0]} range={[0.522, 0.546]} />
        </group>
        <group ref={escapement} name="escapement" position={[0.0068, -0.0052, -0.0022]}>
          <mesh geometry={geo.pallet} material={mats.handSteel} />
          <mesh geometry={geo.gearD} material={mats.brass} position={[0.0032, 0.0012, 0]} />
          <mesh geometry={geo.jewel} material={jewelMat} position={[0.001, -0.0009, 0.0001]} />
          <mesh geometry={geo.jewel} material={jewelMat} position={[-0.001, 0.0009, 0.0001]} />
          <PartLabel text="Escapement" pos={[-0.018, 0.014, 0]} range={[0.525, 0.546]} />
        </group>
        <group ref={bridges} name="bridges" position={[0, 0, -0.004]}>
          <mesh geometry={geo.bridgeG} material={mats.rhodium} position={[-0.0015, 0.0045, 0]} />
          <mesh geometry={geo.bridge2} material={mats.rhodium} position={[-0.002, -0.0052, 0]} />
          <mesh geometry={geo.screw} material={mats.handSteel} position={[-0.006, 0.0045, 0.0007]} />
          <mesh geometry={geo.screw} material={mats.handSteel} position={[0.005, -0.0052, 0.0007]} />
          <PartLabel text="Bridges" pos={[-0.021, 0.011, 0]} range={[0.514, 0.542]} />
        </group>
        <group ref={rotor} name="rotor" position={[0, 0, -0.0054]}>
          <mesh geometry={geo.rotorBody} material={mats.darkMetal} />
          <mesh geometry={geo.rotorCap} material={mats.gold} position={[0, 0, 0.0005]} />
          <PartLabel text="Perpetual rotor" pos={[0.023, -0.008, 0]} range={[0.51, 0.542]} />
        </group>
        <PartLabel text="Calibre 3235" pos={[-0.024, -0.012, 0]} range={[0.444, 0.489]} />
      </group>

      {/* ---------------------------------------------- caseback / gasket */}
      <group ref={caseback} name="caseback" position={[0, 0, -0.0074]}>
        <mesh geometry={geo.caseback} material={mats.steelBright} />
        <PartLabel text="Oyster caseback" pos={[0.021, 0.011, 0]} range={[0.5, 0.548]} />
      </group>
      <mesh
        ref={caseGasket}
        geometry={geo.gasketRing}
        material={mats.rubber}
        position={[0, 0, -0.0062]}
        name="caseGasket"
      >
        <PartLabel text="Case gasket" pos={[-0.02, 0.007, 0]} range={[0.505, 0.545]} />
      </mesh>

      {/* -------------------------------------------------------- crown */}
      <group ref={crownGroup} name="crown" position={[CROWN_X, 0, 0]}>
        <mesh geometry={geo.crownBody} material={mats.gold} />
        <mesh geometry={geo.crownFace} material={mats.gold} position={[0.0021, 0, 0]} />
        <mesh geometry={geo.stemG} material={mats.handSteel} position={[-0.005, 0, 0]} name="stem" />
        <group name="seals">
          <mesh geometry={geo.sealRing} material={mats.rubber} position={[-0.0032, 0, 0]} />
          <mesh geometry={geo.sealRing} material={mats.rubber} position={[-0.0048, 0, 0]} />
        </group>
      </group>

      {/* ----------------------------------------------------- bracelet */}
      <group name="braceletLinks">
        <instancedMesh ref={outerLinks} args={[geo.linkOuter, mats.steel, 54]} />
        <instancedMesh ref={centerLinks} args={[geo.linkCenter, mats.goldBrushed, 27]} />
        <mesh geometry={geo.clasp} material={mats.steel} position={[0, 0, -0.06]} rotation={[-Math.PI, 0, 0]} name="clasp" />
      </group>
    </group>
  )
}
