import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { getState, smooth } from './timeline'
import { ambient, debugApi } from '../state/progress'

/**
 * The real-water system: one shared world-space plane revealed at 77%,
 * a deterministic splash crown + expanding ripple rings + bubble trail at the
 * impact moment, all pure functions of p (seeded, reversible, seek-safe).
 */

export const WATER_Y = -0.05

function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const WATER_VERT = /* glsl */ `
uniform float uTime;
uniform float uCalm;
varying vec3 vWorld;

float waveH(vec2 p, float t) {
  float h = 0.0;
  h += sin(p.x * 42.0 + t * 1.1) * 0.00055;
  h += sin((p.x + p.y * 0.8) * 57.0 - t * 1.7) * 0.00038;
  h += sin(p.y * 71.0 + t * 2.3) * 0.00026;
  h += sin(dot(p, vec2(0.8, 0.6)) * 95.0 + t * 2.9) * 0.00016;
  h += sin(dot(p, vec2(-0.6, 0.9)) * 128.0 - t * 3.4) * 0.00012;
  return h;
}

void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  wp.y += waveH(wp.xz, uTime) * uCalm;
  vWorld = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`

const WATER_FRAG = /* glsl */ `
uniform vec3 uDeep;
uniform vec3 uShallow;
uniform vec3 uSky;
uniform float uReveal;
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform vec3 uCamPos;
varying vec3 vWorld;

void main() {
  vec3 dx = dFdx(vWorld);
  vec3 dy = dFdy(vWorld);
  vec3 n = normalize(cross(dx, dy));
  vec3 viewDir = normalize(uCamPos - vWorld);
  float ndv = clamp(dot(n, viewDir), 0.0, 1.0);
  float fres = pow(1.0 - ndv, 3.0);
  float dist = length(uCamPos - vWorld);

  vec3 col;
  float alpha;
  if (gl_FrontFacing) {
    // above: deep tone near the camera, sky mirror at grazing angles
    col = mix(uDeep, uSky, clamp(fres, 0.0, 0.85));
    col = mix(col, uDeep, clamp(dist * 1.4, 0.0, 0.6));
    // subtle crest glitter only on genuinely tilted facets
    float crest = clamp((1.0 - n.y) * 8.0, 0.0, 1.0);
    col += uSky * pow(crest, 3.0) * 0.25;
    alpha = 0.97;
  } else {
    // below: shallow tone up close, deepening with distance
    col = mix(uShallow, uSky, fres * 0.55);
    col = mix(col, uDeep, clamp(dist * 1.2, 0.0, 0.7));
    alpha = 0.94;
  }

  // manual exp² fog so the plane matches the scene below water
  float fogF = 1.0 - exp(-pow(uFogDensity * dist, 2.0));
  col = mix(col, uFogColor, clamp(fogF, 0.0, 0.9));

  gl_FragColor = vec4(col, alpha * uReveal);
}
`

function Surface() {
  const { camera } = useThree()
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uCalm: { value: 0.35 },
          uReveal: { value: 0 },
          uDeep: { value: new THREE.Color('#0b4770') },
          uShallow: { value: new THREE.Color('#1e6fa6') },
          uSky: { value: new THREE.Color('#dae8f2') },
          uFogColor: { value: new THREE.Color('#dae8f2') },
          uFogDensity: { value: 0 },
          uCamPos: { value: new THREE.Vector3() },
        },
        vertexShader: WATER_VERT,
        fragmentShader: WATER_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    [],
  )
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(3.2, 3.2, 110, 110)
    g.rotateX(-Math.PI / 2)
    return g
  }, [])
  const mesh = useRef<THREE.Mesh>(null!)

  useFrame(() => {
    const s = getState()
    // The surface is part of the environment: it stays visible for clean
    // plates (?hide=1 hides the watch/labels, not the water itself).
    const vis = s.waterReveal > 0.002
    mesh.current.visible = vis
    if (!vis) return
    mat.uniforms.uTime.value = ambient.t * 0.9
    mat.uniforms.uCalm.value = s.waterCalm
    mat.uniforms.uReveal.value = s.waterReveal
    mat.uniforms.uFogColor.value.copy(s.fogColor)
    mat.uniforms.uFogDensity.value = s.fogDensity
    mat.uniforms.uCamPos.value.copy(camera.position)
  })

  return <mesh ref={mesh} geometry={geo} material={mat} position={[0, WATER_Y, 0]} frustumCulled={false} renderOrder={2} />
}

/* ---------------------------------------------------------- ripple rings */

function Ripples() {
  const group = useRef<THREE.Group>(null!)
  const mats = useRef<THREE.MeshBasicMaterial[]>([])
  const meshes = useRef<THREE.Mesh[]>([])
  const geo = useMemo(() => {
    const g = new THREE.RingGeometry(0.0016, 0.0023, 64)
    g.rotateX(-Math.PI / 2)
    return g
  }, [])

  useMemo(() => {
    mats.current = [0, 1, 2, 3, 4].map(
      () => new THREE.MeshBasicMaterial({ color: '#d8ecf8', transparent: true, opacity: 0, depthWrite: false }),
    )
  }, [])

  useFrame(() => {
    const s = getState()
    const anyVisible = s.waterReveal > 0.5 && s.p > 0.818 && s.p < 0.94 && !debugApi.hidden
    group.current.visible = anyVisible
    if (!anyVisible) return
    for (let i = 0; i < 5; i++) {
      const t0 = 0.822 + i * 0.011
      const span = 0.07 + i * 0.008
      const k = (s.p - t0) / span
      const mesh = meshes.current[i]
      const mat = mats.current[i]
      if (k <= 0 || k >= 1) {
        mesh.visible = false
        continue
      }
      const R = 0.014 + 0.17 * smooth(k)
      mesh.visible = true
      mesh.scale.set(R, 1, R)
      mat.opacity = Math.pow(1 - k, 1.6) * 0.55 * (i === 0 ? 1 : 0.85)
    }
  })

  return (
    <group ref={group} position={[0, WATER_Y + 0.0006, 0]} visible={false}>
      {[0, 1, 2, 3, 4].map((i) => (
        <mesh
          key={i}
          ref={(m) => {
            if (m) meshes.current[i] = m
          }}
          geometry={geo}
          material={mats.current[i]}
          frustumCulled={false}
          renderOrder={3}
        />
      ))}
    </group>
  )
}

/* --------------------------------------------------------- splash crown */

const SPLASH_COUNT = 130
const SPLASH_K = 14.0 // seconds per unit of p at the impact window

function Splash() {
  const mesh = useRef<THREE.InstancedMesh>(null!)
  const mat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#eaf4fb',
        roughness: 0.3,
        metalness: 0,
        transparent: true,
        opacity: 0.9,
      }),
    [],
  )
  const geo = useMemo(() => new THREE.SphereGeometry(0.00055, 6, 5), [])
  const data = useMemo(() => {
    const rand = mulberry32(20260613)
    return Array.from({ length: SPLASH_COUNT }, () => {
      const a = rand() * Math.PI * 2
      const out = 0.06 + rand() * 0.24
      return {
        vx: Math.cos(a) * out,
        vz: Math.sin(a) * out,
        vy: 0.45 + rand() * 0.5,
        delay: rand() * 0.02,
        life: 0.4 + rand() * 0.35,
        size: 0.7 + rand() * 0.9,
      }
    })
  }, [])

  const tmp = useMemo(
    () => ({
      m: new THREE.Matrix4(),
      q: new THREE.Quaternion(),
      pos: new THREE.Vector3(),
      scale: new THREE.Vector3(),
    }),
    [],
  )

  useFrame(() => {
    const s = getState()
    const active = s.waterReveal > 0.5 && s.p > 0.819 && s.p < 0.9 && !debugApi.hidden
    mesh.current.visible = active
    if (!active) return
    for (let i = 0; i < SPLASH_COUNT; i++) {
      const d = data[i]
      const tau = (s.p - 0.822 - d.delay) * SPLASH_K
      let sc = 0
      if (tau > 0 && tau < d.life) {
        const y = WATER_Y + 0.001 + d.vy * tau - 4.9 * tau * tau
        if (y > WATER_Y - 0.001) {
          tmp.pos.set(d.vx * tau, y, d.vz * tau)
          sc = d.size * (1 - tau / d.life)
        }
      }
      tmp.scale.setScalar(Math.max(sc, 0.000001))
      tmp.m.compose(tmp.pos, tmp.q, tmp.scale)
      mesh.current.setMatrixAt(i, tmp.m)
    }
    mesh.current.instanceMatrix.needsUpdate = true
    mat.opacity = 0.55 + s.splash * 0.4
  })

  return <instancedMesh ref={mesh} args={[geo, mat, SPLASH_COUNT]} frustumCulled={false} renderOrder={4} />
}

/* -------------------------------------------------------- bubble trail */

const BUBBLE_COUNT = 80
const BUBBLE_K = 10.0

function Bubbles() {
  const mesh = useRef<THREE.InstancedMesh>(null!)
  const mat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#bfe0f2',
        roughness: 0.2,
        metalness: 0,
        transparent: true,
        opacity: 0.55,
        emissive: new THREE.Color('#2a6a9a'),
        emissiveIntensity: 0.3,
      }),
    [],
  )
  const geo = useMemo(() => new THREE.SphereGeometry(0.00042, 6, 5), [])
  const data = useMemo(() => {
    const rand = mulberry32(77100245)
    return Array.from({ length: BUBBLE_COUNT }, () => ({
      dx: (rand() - 0.5) * 0.024,
      dz: (rand() - 0.5) * 0.02,
      delay: rand() * 0.05,
      rate: 0.03 + rand() * 0.045,
      size: 0.6 + rand() * 1.1,
      phase: rand() * Math.PI * 2,
    }))
  }, [])

  const tmp = useMemo(
    () => ({
      m: new THREE.Matrix4(),
      q: new THREE.Quaternion(),
      pos: new THREE.Vector3(),
      scale: new THREE.Vector3(),
    }),
    [],
  )

  useFrame(() => {
    const s = getState()
    const active = s.bubbles > 0.02 && s.p > 0.838 && s.p < 0.95 && !debugApi.hidden
    mesh.current.visible = active
    if (!active) return
    for (let i = 0; i < BUBBLE_COUNT; i++) {
      const d = data[i]
      const tau = (s.p - 0.845 - d.delay) * BUBBLE_K
      let sc = 0
      if (tau > 0 && tau < 1.15) {
        const y = s.watchPos.y - 0.004 + tau * d.rate * 1.6
        const sway = Math.sin(ambient.t * 3 + d.phase) * 0.0012
        tmp.pos.set(d.dx + sway, y, d.dz + sway * 0.6)
        sc = d.size * (1 - tau / 1.15) * (0.35 + s.bubbles * 0.65)
      }
      tmp.scale.setScalar(Math.max(sc, 0.000001))
      tmp.m.compose(tmp.pos, tmp.q, tmp.scale)
      mesh.current.setMatrixAt(i, tmp.m)
    }
    mesh.current.instanceMatrix.needsUpdate = true
    mat.opacity = 0.3 + s.bubbles * 0.35
  })

  return <instancedMesh ref={mesh} args={[geo, mat, BUBBLE_COUNT]} frustumCulled={false} renderOrder={5} />
}

export function Water() {
  return (
    <group name="waterSystem">
      <Surface />
      <Ripples />
      <Splash />
      <Bubbles />
    </group>
  )
}
