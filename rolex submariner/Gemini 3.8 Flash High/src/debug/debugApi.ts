/**
 * Development-only debug/test API exposed on window.__sub.
 * Not linked from the production interface; used by Playwright QA and developers.
 * (Brief section 18 Ã¢â‚¬â€ seek, freeze, deterministic clock, state inspection, capture.)
 */
import * as THREE from 'three'
import { registry } from '../lib/scene/registry'
import { seekTo, freezeScroll } from '../lib/scroll/scrollStore'
import { samplePose } from '../lib/timeline/phases'
import { createDateWheelTexture } from '../lib/watch/textures'
import { applyLume, applyBezel, applyCrown, applyDate, applyExplode, applyHands, ZERO_EXPLODE } from '../lib/watch/watch'

interface DebugApi {
  seek: (p: number) => void
  freeze: (v: boolean) => void
  setClock: (seconds: number) => void
  state: () => Record<string, unknown>
  annotations: (v: boolean) => void
  capture: () => string
  lastCapture: () => string | null
  setLume: (v: number) => void
  setBezel: (deg: number) => void
  setCrown: (out: number, angleDeg: number) => void
  setDate: (day: number) => void
  poseAt: (p: number) => unknown
  setWatchRot: (xDeg: number, yDeg: number, zDeg: number) => void
  setVisible: (name: string, v: boolean) => void
  setWheelRotation: (deg: number) => void
  setWheelPreRot: (deg: number) => void
  setMatProp: (mat: 'sapphire' | 'cyclops', prop: string, v: number) => void
  matInfo: (mat: string) => unknown
  nodeMatInfo: (node: string) => unknown
  nodeWorld: (node: string) => unknown
  setNodeColor: (node: string, hex: string) => void
  dumpTexture: (node: string) => string
  setTestDateTexture: () => void
}

export function installDebugApi(): void {
  const api: DebugApi = {
    seek: (p) => {
      freezeScroll(true)
      seekTo(p, true)
    },
    freeze: (v) => {
      registry.frozen = v
      freezeScroll(v)
      if (v) registry.introDone = true
    },
    setClock: (seconds) => {
      const w = registry.watch
      if (!w) return
      const h = (seconds / 3600) % 12
      const m = (seconds / 60) % 60
      const s = seconds % 60
      applyHands(w, h, m, s)
    },
    state: () => {
      const s = registry.lastSample
      const cam = registry.camera
      const w = registry.watch
      return {
        p: registry.stats.p,
        mechanicalState: registry.mechState,
        dateDay: registry.dateDay,
        fps: registry.stats.fps,
        draws: registry.stats.draws,
        tris: registry.stats.tris,
        camera: cam
          ? {
              pos: cam.position.toArray().map((n) => Math.round(n * 1e5) / 1e5),
              fov: cam.fov,
              target: s ? s.camTarget.toArray().map((n) => Math.round(n * 1e5) / 1e5) : [],
            }
          : null,
        watch: w ? { pos: w.root.position.toArray(), quat: w.root.quaternion.toArray() } : null,
        explode: s?.explode ?? null,
        water: s?.water ?? null,
        overlay: s?.overlay ?? null,
        backdrop: registry.backdrop
          ? {
              top: '#' + (registry.backdrop.uniforms.uTop.value as THREE.Color).getHexString(),
              bottom: '#' + (registry.backdrop.uniforms.uBottom.value as THREE.Color).getHexString(),
              waterActive: registry.backdrop.uniforms.uWaterActive.value,
              split: registry.backdrop.uniforms.uSplit.value,
              caustic: registry.backdrop.uniforms.uCaustic.value,
              exposure: registry.backdrop.uniforms.uExposure.value,
            }
          : null,
      }
    },
    annotations: (v) => {
      registry.annotationsVisible = v
    },
    capture: () => {
      registry.lastCapture = null
      registry.captureRequest = true
      return '__CAPTURE_REQUESTED__'
    },
    lastCapture: () => registry.lastCapture,
    setLume: (v) => {
      const w = registry.watch
      if (w) applyLume(w, v)
    },
    setBezel: (deg) => {
      const w = registry.watch
      if (w) applyBezel(w, (deg * Math.PI) / 180)
    },
    setCrown: (out, angleDeg) => {
      const w = registry.watch
      if (w) applyCrown(w, out, (angleDeg * Math.PI) / 180)
    },
    setDate: (day) => {
      const w = registry.watch
      if (!w) return
      applyExplode(w, ZERO_EXPLODE)
      applyDate(w, Math.max(0, Math.min(2, day - 28)), 0)
    },
    poseAt: (p) => samplePose(p),
    setWatchRot: (xDeg, yDeg, zDeg) => {
      registry.overrideWatchRot = new THREE.Euler(
        (xDeg * Math.PI) / 180,
        (yDeg * Math.PI) / 180,
        (zDeg * Math.PI) / 180,
        'XYZ'
      )
    },
    setVisible: (name, v) => {
      const w = registry.watch
      if (!w) return
      w.root.traverse((o) => {
        if (o.name === name) o.visible = v
      })
    },
    setWheelRotation: (deg) => {
      const w = registry.watch
      if (!w) return
      w.movementNodes.dateDisc.rotation.z = (deg * Math.PI) / 180
    },
    setWheelPreRot: (deg) => {
      const w = registry.watch
      if (!w) return
      const tex = createDateWheelTexture(deg)
      const discMat = w.movementNodes.dateDisc.material as THREE.MeshStandardMaterial
      discMat.map = tex
      discMat.needsUpdate = true
      const lensMat = w.lensBackdrop.material as THREE.MeshStandardMaterial
      lensMat.map = tex
      lensMat.needsUpdate = true
    },
    setMatProp: (mat, prop, v) => {
      const w = registry.watch
      if (!w) return
      const m = (w.materials as unknown as Record<string, Record<string, unknown>>)[mat]
      if (m) m[prop] = v
    },
    nodeWorld: (node) => {
      const w = registry.watch
      if (!w) return null
      let found: THREE.Object3D | null = null
      w.root.traverse((o) => {
        if (o.name === node) found = o
      })
      if (!found) return { found: false }
      const o = found as THREE.Object3D
      const p = new THREE.Vector3()
      o.getWorldPosition(p)
      const mesh = o as THREE.Mesh
      const geo = mesh.geometry as THREE.BufferGeometry | undefined
      return {
        found: true,
        visible: o.visible,
        world: [p.x, p.y, p.z],
        children: o.children.length,
        verts: geo?.attributes?.position ? (geo.attributes.position as THREE.BufferAttribute).count : null,
      }
    },
    setNodeColor: (node, hex) => {
      const w = registry.watch
      if (!w) return
      w.root.traverse((o) => {
        const m = o as THREE.Mesh
        if (m.name === node && m.isMesh) {
          const mat = (m.material as THREE.MeshStandardMaterial).clone()
          mat.color = new THREE.Color(hex)
          m.material = mat
        }
      })
    },
    dumpTexture: (node) => {
      const w = registry.watch
      if (!w) return ''
      let found: THREE.Mesh | null = null
      w.root.traverse((o) => {
        const m = o as THREE.Mesh
        if (m.name === node && m.isMesh) found = m
      })
      const mat = found ? ((found as THREE.Mesh).material as THREE.MeshStandardMaterial) : null
      const map = mat?.map as unknown as { image?: HTMLCanvasElement } | null
      if (!map?.image) return ''
      try {
        return (map.image as HTMLCanvasElement).toDataURL('image/png')
      } catch {
        return ''
      }
    },
    nodeMatInfo: (node) => {
      const w = registry.watch
      if (!w) return null
      let found: THREE.Mesh | null = null
      w.root.traverse((o) => {
        const m = o as THREE.Mesh
        if (m.name === node && m.isMesh) found = m
      })
      if (!found) return { found: false }
      const mat = (found as THREE.Mesh).material as THREE.MeshStandardMaterial
      return {
        type: mat.type,
        color: mat.color?.getHexString?.(),
        hasMap: !!mat.map,
        mapIsCanvas: mat.map ? (mat.map as { image?: HTMLElement }).image?.constructor?.name : null,
        roughness: mat.roughness,
        metalness: mat.metalness,
        transparent: mat.transparent,
        opacity: mat.opacity,
        envMapIntensity: (mat as unknown as { envMapIntensity?: number }).envMapIntensity,
      }
    },
    matInfo: (mat) => {
      const w = registry.watch
      if (!w) return null
      const m = (w.materials as unknown as Record<string, Record<string, unknown & { getHexString?: () => string }>>)[mat]
      if (!m) return null
      const mm = m as unknown as Record<string, unknown>
      return {
        color: (mm.color as { getHexString: () => string })?.getHexString?.(),
        map: mm.map ? (mm.map as { name?: string; image?: { width?: number } }).image?.width : null,
        metalness: mm.metalness,
        roughness: mm.roughness,
        opacity: mm.opacity,
        transparent: mm.transparent,
        hasMap: !!mm.map,
      }
    },
    setTestDateTexture: () => {
      const w = registry.watch
      if (!w) return
      const c = document.createElement('canvas')
      c.width = 512
      c.height = 512
      const g = c.getContext('2d')!
      g.fillStyle = '#f5f4ee'
      g.fillRect(0, 0, 512, 512)
      g.fillStyle = '#c01030'
      g.font = '900 110px Arial'
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillText('F', 256, 80) // canvas top-center (the day-28 spot)
      g.fillStyle = '#101418'
      g.fillText('R', 440, 256) // canvas right-center
      g.fillText('1', 256, 440) // canvas bottom-center
      g.fillText('2', 70, 256) // canvas left-center
      const tex = new THREE.CanvasTexture(c)
      tex.colorSpace = THREE.SRGBColorSpace
      const discMat = w.movementNodes.dateDisc.material as THREE.MeshStandardMaterial
      discMat.map = tex
      discMat.needsUpdate = true
      const lensMat = w.lensBackdrop.material as THREE.MeshStandardMaterial
      lensMat.map = tex
      lensMat.needsUpdate = true
    },
  }
  ;(window as unknown as { __sub: DebugApi }).__sub = api
}



