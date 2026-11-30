import * as THREE from 'three'
import type { WatchRefs } from '../watch/watch'

/** Shared frame registry between the 3D scene and DOM overlays. */
export interface SceneRegistry {
  watch: WatchRefs | null
  camera: THREE.PerspectiveCamera | null
  renderer: THREE.WebGLRenderer | null
  backdrop: { mesh: THREE.Mesh; uniforms: Record<string, { value: unknown }> } | null
  scene: THREE.Scene | null
  lastSample: import('../timeline/phases').PoseSample | null
  introT: number
  reducedMotion: boolean
  annotationsVisible: boolean
  stats: { fps: number; draws: number; tris: number; p: number }
  mechState: string
  dateDay: number
  frozen: boolean
  introDone: boolean
  overrideWatchRot: THREE.Euler | null
  overrideCamPos: THREE.Vector3 | null
  /** set true to request a same-frame canvas capture; result lands in lastCapture */
  captureRequest: boolean
  lastCapture: string | null
}

export const registry: SceneRegistry = {
  watch: null,
  camera: null,
  renderer: null,
  backdrop: null,
  scene: null,
  lastSample: null,
  introT: 1,
  reducedMotion: false,
  annotationsVisible: true,
  stats: { fps: 0, draws: 0, tris: 0, p: 0 },
  mechState: 'NORMAL_TIMEKEEPING',
  dateDay: 28,
  frozen: false,
  captureRequest: false,
  introDone: false,
  overrideWatchRot: null,
  overrideCamPos: null,
  lastCapture: null,
}


