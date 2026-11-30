import { useEffect, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { buildWatch, applyExplode, applyCrown, applyDate, applyBezel, applyBraceletPose, applyLume, type WatchRefs } from '../watch/watch'
import { ENVIRONMENTS, blendEnv, generateEnvironmentMaps, createBackdrop, type BlendedEnv } from './environments'
import { createWaterSystem, type WaterSystem } from './water'
import { samplePose } from '../timeline/phases'
import { getScrollP } from '../scroll/scrollStore'
import { createClock, type MechanicalClock } from '../animation/clock'
import { sharedUniforms } from '../watch/materials'
import { registry } from './registry'

interface SceneProps {
  reducedMotion: boolean
}

function SceneContent({ reducedMotion }: SceneProps): React.JSX.Element {
  const { gl, scene, camera } = useThree()
  const watchRef = useRef<WatchRefs | null>(null)
  const clockRef = useRef<MechanicalClock>(createClock())
  const envMapsRef = useRef<Record<string, THREE.Texture> | null>(null)
  const backdropRef = useRef<{ mesh: THREE.Mesh; update: BlendedEnvFn } | null>(null)
  const waterRef = useRef<WaterSystem | null>(null)
  const lightsRef = useRef<{ key: THREE.DirectionalLight; rim: THREE.DirectionalLight; fill: THREE.DirectionalLight; amb: THREE.AmbientLight } | null>(null)
  const introRef = useRef(reducedMotion ? 1 : 0)
  const fpsRef = useRef({ frames: 0, last: performance.now(), value: 60 })
  const oceanTopRef = useRef(new THREE.Color('#0d6cb4'))
  const oceanBottomRef = useRef(new THREE.Color('#031b2c'))

  useEffect(() => {
    // build the persistent watch
    const w = buildWatch()
    watchRef.current = w
    scene.add(w.root)
    registry.watch = w

    // environment maps
    const maps = generateEnvironmentMaps(gl)
    envMapsRef.current = maps
    scene.environment = maps.studio
    scene.environmentIntensity = 1.1

    // backdrop
    const bd = createBackdrop()
    backdropRef.current = bd as unknown as { mesh: THREE.Mesh; update: BlendedEnvFn }
    registry.backdrop = { mesh: bd.mesh, uniforms: (bd.mesh.material as THREE.ShaderMaterial).uniforms as unknown as Record<string, { value: unknown }> }
    scene.add(bd.mesh)

    // water
    const water = createWaterSystem()
    waterRef.current = water
    scene.add(water.group)

    // lights
    const key = new THREE.DirectionalLight('#ffffff', 2.6)
    key.castShadow = true
    key.shadow.mapSize.set(2048, 2048)
    key.shadow.camera.left = -0.09
    key.shadow.camera.right = 0.09
    key.shadow.camera.top = 0.09
    key.shadow.camera.bottom = -0.09
    key.shadow.camera.near = 0.01
    key.shadow.camera.far = 0.4
    key.shadow.bias = -0.0004
    key.shadow.normalBias = 0.0004
    key.position.set(0.03, 0.05, 0.04)
    const rim = new THREE.DirectionalLight('#dceeff', 1.1)
    rim.position.set(0.035, 0.015, -0.025)
    const fill = new THREE.DirectionalLight('#cfe0ef', 1.0)
    fill.position.set(-0.03, 0.0, 0.045)
    const amb = new THREE.AmbientLight('#ffffff', 0.55)
    scene.add(key, rim, fill, amb)
    lightsRef.current = { key, rim, fill, amb }

    // renderer settings
    gl.shadowMap.enabled = true
    gl.shadowMap.type = THREE.PCFSoftShadowMap
    w.root.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = true
        o.receiveShadow = true
      }
    })
    gl.toneMapping = THREE.ACESFilmicToneMapping
    gl.toneMappingExposure = 1.0

    registry.renderer = gl
    registry.scene = scene
    registry.camera = camera as THREE.PerspectiveCamera

    return () => {
      scene.remove(w.root)
      scene.remove(bd.mesh)
      scene.remove(water.group)
      registry.watch = null
    }
  }, [gl, scene, camera])

  useFrame((state, delta) => {
    const w = watchRef.current
    if (!w || !backdropRef.current || !waterRef.current || !lightsRef.current || !envMapsRef.current) return

    const dt = Math.min(0.05, delta)
    // entrance animation (QA freeze completes it instantly for deterministic captures)
    if (registry.introDone) introRef.current = 1
    if (introRef.current < 1) introRef.current = Math.min(1, introRef.current + dt / 1.45)
    const intro = 1 - Math.pow(1 - introRef.current, 3)
    registry.introT = intro

    const p = getScrollP()
    const s = samplePose(p)
    registry.lastSample = s

    // ambient clock
    if (!registry.frozen && s.secondsRunning && !reducedMotion) {
      clockRef.current.advance(dt)
    }
    const hands = clockRef.current.angles()

    // watch root transform
    w.root.position.set(s.watchPos.x, s.watchPos.y + (1 - intro) * -0.055, s.watchPos.z)
    if (registry.overrideWatchRot) {
      w.root.quaternion.setFromEuler(registry.overrideWatchRot)
    } else {
      w.root.quaternion.copy(s.watchQuat)
    }

    // camera
    const cam = state.camera as THREE.PerspectiveCamera
    if (registry.overrideCamPos) {
      cam.position.copy(registry.overrideCamPos)
    } else {
      cam.position.copy(s.camPos)
      cam.position.z += (1 - intro) * 0.006
    }
    cam.lookAt(s.camTarget)
    if (Math.abs(cam.fov - s.fov) > 0.01) {
      cam.fov = s.fov
      cam.updateProjectionMatrix()
    }
    cam.updateMatrixWorld()

    // explode / mechanical applications
    applyExplode(w, s.explode)
    applyCrown(w, s.crownOut, s.crownAngle)
    // hands: clock + setting delta (dial stays fixed; hands move per state)
    w.handNodes.hourHand.rotation.z = -hands.hour - s.handsDelta / 12
    w.handNodes.minuteHand.rotation.z = -hands.minute - s.handsDelta
    w.handNodes.secondsHand.rotation.z = -clockRef.current.secondsAngle()
    const dayOff = Math.floor(s.dateSpin)
    applyDate(w, dayOff, s.dateSpin - dayOff)
    // keep the cyclops magnifier sampling the disc's current rotation
    const lensU = (w.materials ? (w.lensBackdrop.material as THREE.MeshStandardMaterial).userData as unknown as { shaderUniforms?: Record<string, { value: number }> } : null)?.shaderUniforms
    if (lensU && lensU.uDiscRot) lensU.uDiscRot.value = w.movementNodes.dateDisc.rotation.z
    applyBezel(w, s.bezelAngle)
    applyBraceletPose(w, 1 - s.spreadMix, s.hangMix)
    applyLume(w, s.lume)

    // date day for debug/overlay
    registry.dateDay = 28 + Math.min(2, Math.floor(s.dateSpin))

    // environment
    const envA = ENVIRONMENTS[s.envA]
    const envB = ENVIRONMENTS[s.envB]
    const blended = blendEnv(envA, envB, s.envMix)
    const envKey = blended.envKey
    if (scene.environment !== envMapsRef.current[envKey]) {
      scene.environment = envMapsRef.current[envKey]
    }
    scene.environmentIntensity = blended.envIntensity
    const bd = backdropRef.current
    bd.mesh.position.copy(cam.position)
    bd.update(
      blended,
      state.clock.elapsedTime,
      cam.position.y,
      s.water.waterY,
      s.water.hasWater,
      oceanTopRef.current,
      oceanBottomRef.current,
    )

    // lights
    const L = lightsRef.current
    L.key.intensity = blended.keyIntensity
    L.key.color.copy(blended.keyColor)
    L.rim.intensity = blended.rimIntensity
    L.rim.color.copy(blended.rimColor)
    L.fill.intensity = blended.fillIntensity
    L.amb.intensity = blended.ambient

    // water + shared uniforms
    const worldPos = new THREE.Vector3()
    w.root.getWorldPosition(worldPos)
    waterRef.current.apply({
      waterY: s.water.waterY,
      hasWater: s.water.hasWater,
      impactQ: s.water.impactQ,
      underwaterMix: s.water.underwaterMix,
      causticStrength: blended.caustic * s.water.underwaterMix,
      time: reducedMotion ? 0 : state.clock.elapsedTime,
      watchWorldX: worldPos.x,
      watchWorldZ: worldPos.z,
      calm: s.water.calm,
    })
    sharedUniforms.uWaterY.value = s.water.waterY
    sharedUniforms.uUnderwaterMix.value = s.water.hasWater
    sharedUniforms.uCausticStrength.value = blended.caustic * s.water.underwaterMix * 0.9
    sharedUniforms.uTime.value = reducedMotion ? 0 : state.clock.elapsedTime

    // registry stats
    const st = fpsRef.current
    st.frames++
    const now = performance.now()
    if (now - st.last > 500) {
      st.value = Math.round((st.frames * 1000) / (now - st.last))
      st.frames = 0
      st.last = now
      registry.stats.fps = st.value
      registry.stats.draws = state.gl.info.render.calls
      registry.stats.tris = state.gl.info.render.triangles
      registry.stats.p = p
      registry.reducedMotion = reducedMotion
      registry.mechState =
        !s.secondsRunning ? 'TIME_SETTING'
        : s.explode.crystal > 0.02 || s.explode.caseback > 0.02 ? 'EXPLODED_INSPECTION'
        : s.dateSpin > 0.02 && s.dateSpin < 1.98 ? 'DATE_SETTING'
        : s.crownOut > 0.02 || Math.abs(s.crownAngle) > 0.02 ? 'CROWN_DEMO'
        : Math.abs(s.bezelAngle) > 0.02 ? 'BEZEL_ADJUSTMENT'
        : s.water.hasWater > 0.5 && s.water.impactQ < 0.2 ? 'PRE_DIVE'
        : s.water.underwaterMix > 0.5 ? (s.water.calm > 0.7 ? 'FINALE' : 'UNDERWATER')
        : s.lume > 0.4 ? 'LUME_DISPLAY'
        : 'NORMAL_TIMEKEEPING'
    }
    // same-frame capture for QA (one-off ReadPixels stall only when requested)
    if (registry.captureRequest) {
      registry.captureRequest = false
      try {
        registry.lastCapture = gl.domElement.toDataURL('image/png')
      } catch {
        registry.lastCapture = null
      }
    }
  })

  return <></>
}

type BlendedEnvFn = (
  b: BlendedEnv,
  time: number,
  camY: number,
  waterY: number,
  waterActive: number,
  oceanTop: THREE.Color,
  oceanBottom: THREE.Color,
) => void

export function WatchCanvas({ reducedMotion }: SceneProps): React.JSX.Element {
  const dprRef = useRef<[number, number]>([1, 2])
  const minimal = typeof location !== 'undefined' && location.hash.includes('minimal')
  return (
    <Canvas
      style={{ position: 'fixed', inset: 0, zIndex: 0 }}
      dpr={dprRef.current}
      camera={{ position: [0.002, 0.011, 0.082], fov: 36, near: 0.002, far: 6 }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        gl.setClearColor('#0e1c2e', 1)
      }}
    >
      {minimal ? (
        <mesh>
          <boxGeometry />
          <meshNormalMaterial />
        </mesh>
      ) : (
        <SceneContent reducedMotion={reducedMotion} />
      )}
    </Canvas>
  )
}








