import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer, PerformanceMonitor } from '@react-three/drei'
import { EffectComposer, Bloom } from '@react-three/postprocessing'
import { getState } from './timeline'
import { causticsUniforms } from '../watch/materials'
import { Watch } from '../watch/Watch'
import { Water } from './Water'
import { BackdropTitles } from './BackdropTitles'
import { ambient, debugApi, progress } from '../state/progress'

/**
 * One persistent scene: one camera rig, one watch, crossfading environments.
 * Background color, fog, exposure and light intensities are all p-derived so
 * reverse scrolling and random seeks are exact.
 */

type BloomLike = { intensity: number }

const round4 = (v: number) => Math.round(v * 1e4) / 1e4

function CameraRig() {
  const { camera } = useThree()
  const target = useMemo(() => new THREE.Vector3(), [])
  useFrame(() => {
    const s = getState()
    camera.position.copy(s.camPos)
    target.copy(s.camTarget)
    camera.lookAt(target)
    const cam = camera as THREE.PerspectiveCamera
    if (Math.abs(cam.fov - s.camFov) > 0.02) {
      cam.fov = s.camFov
      cam.updateProjectionMatrix()
    }
  })
  return null
}

function SceneDriver({ bloomRef }: { bloomRef: { current: BloomLike | null } }) {
  const { scene, gl } = useThree()
  const key = useRef<THREE.DirectionalLight>(null!)
  const fill = useRef<THREE.DirectionalLight>(null!)
  const rim = useRef<THREE.DirectionalLight>(null!)
  const rear = useRef<THREE.DirectionalLight>(null!)
  const ambientLight = useRef<THREE.AmbientLight>(null!)

  useEffect(() => {
    scene.background = getState().bgColor
    scene.fog = new THREE.FogExp2(getState().fogColor, 0)
    scene.environmentIntensity = 1
    return () => {
      scene.fog = null
    }
  }, [scene])

  useFrame((_, dt) => {
    debugApi.frames++
    if (!progress.reducedMotion) ambient.t += Math.min(dt, 0.05)
    const s = getState()
    scene.background = s.bgColor
    const fog = scene.fog as THREE.FogExp2
    fog.color.copy(s.fogColor)
    fog.density = s.fogDensity
    scene.environmentIntensity = s.envIntensity
    gl.toneMappingExposure = s.exposure

    key.current.intensity = s.keyIntensity
    key.current.color.copy(s.keyColor)
    fill.current.intensity = s.fillIntensity
    rim.current.intensity = s.rimIntensity
    rim.current.color.copy(s.rimColor)
    rear.current.intensity = s.rearIntensity
    ambientLight.current.intensity = 0.16 * s.envIntensity

    causticsUniforms.uCausticsTime.value = ambient.t * 0.55
    causticsUniforms.uCausticsIntensity.value = s.caustics * 1.15

    if (bloomRef.current) bloomRef.current.intensity = s.bloomIntensity
  })

  return (
    <>
      <directionalLight ref={key} position={[0.4, 0.9, 0.65]} intensity={1.7} />
      <directionalLight ref={fill} position={[-0.8, -0.25, 0.4]} intensity={0.5} color="#cfe0ee" />
      <directionalLight ref={rim} position={[-0.35, 0.6, -1]} intensity={0.8} />
      <directionalLight ref={rear} position={[0.25, 0.35, -1.1]} intensity={0} color="#eaf2fa" />
      <ambientLight ref={ambientLight} intensity={0.16} />
    </>
  )
}

/** Procedural studio softboxes — no external HDR, offline safe. */
function EnvRig() {
  return (
    <Environment frames={1} resolution={256} background={false}>
      <Lightformer form="rect" intensity={5} color="#ffffff" position={[0, 1, 0.3]} scale={[1.2, 0.35, 1]} />
      <Lightformer form="rect" intensity={2.6} color="#ffffff" position={[1, 0.1, 0.35]} scale={[0.25, 1.1, 1]} />
      <Lightformer form="rect" intensity={1.4} color="#eaf2fa" position={[-1, 0.2, 0.5]} scale={[0.3, 0.9, 1]} />
      <Lightformer form="rect" intensity={1.1} color="#dce8f2" position={[0, 0.1, -1]} scale={[1.1, 0.5, 1]} />
      <Lightformer form="rect" intensity={0.5} color="#9fb8cc" position={[0, -1, 0]} scale={[1, 1, 1]} />
      <Lightformer form="circle" intensity={1.8} color="#ffffff" position={[0.4, 0.7, 0.8]} scale={[0.12, 0.12, 1]} />
    </Environment>
  )
}

/**
 * Capture mode (?capture=1): renders a few settle frames on demand, then the
 * loop goes idle so headless captures (software rasterizers) can screenshot a
 * stable frame instead of competing with a continuous render loop.
 */
function CaptureSettle() {
  const invalidate = useThree((s) => s.invalidate)
  useEffect(() => {
    const waves = [0, 1200, 2600, 4200, 6500].map((ms) => setTimeout(() => invalidate(), ms))
    return () => waves.forEach(clearTimeout)
  }, [invalidate])
  return null
}

export function Experience({ maxDpr, capture }: { maxDpr?: number; capture?: boolean }) {
  const [dpr, setDpr] = useState(maxDpr ?? 1.5)
  const bloomRef = useRef<BloomLike | null>(null)
  const top = maxDpr ?? 2
  // weak GPUs may fall back below 1.0 — motion beats sharpness there
  const floor = maxDpr !== undefined ? Math.min(1, maxDpr) : 0.75

  return (
    <div id="stage">
      <Canvas
        gl={{ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' }}
        dpr={dpr}
        frameloop={capture ? 'demand' : 'always'}
        camera={{ fov: 32, near: 0.01, far: 12, position: [0, 0.012, 0.16] }}
        onCreated={({ gl, scene }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping
          gl.domElement.addEventListener('webglcontextlost', (e) => {
            e.preventDefault()
            const veil = document.getElementById('veil')
            if (veil) {
              veil.classList.remove('hidden')
              const status = veil.querySelector('.status')
              if (status) status.textContent = 'Graphics context lost — please reload'
            }
          })
          debugApi.getScene = () => {
            const find = (name: string): THREE.Object3D | null => {
              let out: THREE.Object3D | null = null
              scene.traverse((o) => {
                if (!out && o.name === name) out = o
              })
              return out
            }
            const dd = find('dateDisc')
            const dial = find('dial')
            return {
              drawCalls: gl.info.render.calls,
              triangles: gl.info.render.triangles,
              geometries: gl.info.memory.geometries,
              programs: gl.info.programs?.length ?? null,
              sceneChildren: scene.children.length,
              sceneChildNames: scene.children.map((c) => `${c.type}:${c.name}`),
              background: scene.background ? (scene.background as THREE.Color).getHexString() : null,
              fog: scene.fog ? (scene.fog as THREE.FogExp2).density : null,
              dateDisc: dd
                ? {
                    visible: dd.visible,
                    z: round4(dd.position.z),
                    rot: round4(dd.rotation.z),
                    meshVisible: (dd.children[0] as THREE.Mesh | undefined)?.visible ?? null,
                  }
                : null,
              dial: dial ? { visible: dial.visible, z: round4(dial.position.z) } : null,
            }
          }
        }}
      >
        <PerformanceMonitor
          onIncline={() => setDpr(top)}
          onDecline={() => setDpr(floor)}
        />
        <CameraRig />
        <SceneDriver bloomRef={bloomRef} />
        <EnvRig />
        <Watch />
        <Water />
        <BackdropTitles />
        {capture && <CaptureSettle />}
        {!capture && (
          <EffectComposer enableNormalPass={false} frameBufferType={THREE.UnsignedByteType}>
            <Bloom
              ref={bloomRef as never}
              mipmapBlur
              intensity={0}
              luminanceThreshold={0.72}
              luminanceSmoothing={0.18}
              radius={0.75}
            />
          </EffectComposer>
        )}
      </Canvas>
    </div>
  )
}
