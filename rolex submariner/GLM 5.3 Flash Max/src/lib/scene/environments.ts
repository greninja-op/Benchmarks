import * as THREE from 'three'

/** Environment states AÃ¢â‚¬â€œE (brief pages 3Ã¢â‚¬â€œ13, 14). */
export interface EnvState {
  name: string
  top: string
  bottom: string
  caustic: number
  causticScale: number
  bgExposure: number
  envKey: 'studio' | 'navy' | 'dark' | 'ocean'
  envIntensity: number
  keyIntensity: number
  keyColor: string
  rimIntensity: number
  rimColor: string
  fillIntensity: number
  ambient: number
  underwaterFog: number
  waterY: number | null
}

export const ENVIRONMENTS: Record<string, EnvState> = {
  studioWhite: {
    name: 'A Ã¢â‚¬â€ White studio',
    top: '#eef4f8', bottom: '#c9dcea',
    caustic: 0.22, causticScale: 8.0, bgExposure: 1.0,
    envKey: 'studio', envIntensity: 0.8,
    keyIntensity: 0.6, keyColor: '#ffffff',
    rimIntensity: 1.1, rimColor: '#dceeff',
    fillIntensity: 0.5, ambient: 0.26, underwaterFog: 0, waterY: null,
  },
  dryBlue: {
    name: 'B Ã¢â‚¬â€ Dry blue studio',
    top: '#16355c', bottom: '#0c2540',
    caustic: 0.28, causticScale: 9.0, bgExposure: 0.9,
    envKey: 'navy', envIntensity: 0.95,
    keyIntensity: 1.5, keyColor: '#cfe4ff',
    rimIntensity: 2.2, rimColor: '#ffd9a0',
    fillIntensity: 0.7, ambient: 0.35, underwaterFog: 0, waterY: null,
  },
  dryNavy: {
    name: 'B2 Ã¢â‚¬â€ Dry navy',
    top: '#0d2c4d', bottom: '#081C30',
    caustic: 0.30, causticScale: 9.5, bgExposure: 0.85,
    envKey: 'navy', envIntensity: 0.85,
    keyIntensity: 1.4, keyColor: '#cfe4ff',
    rimIntensity: 2.6, rimColor: '#ffd9a0',
    fillIntensity: 0.6, ambient: 0.3, underwaterFog: 0, waterY: null,
  },
  engineeringWhite: {
    name: 'C Ã¢â‚¬â€ Engineering white',
    top: '#ffffff', bottom: '#f2f5f8',
    caustic: 0.0, causticScale: 6.0, bgExposure: 1.06,
    envKey: 'studio', envIntensity: 0.95,
    keyIntensity: 1.5, keyColor: '#ffffff',
    rimIntensity: 0.7, rimColor: '#e8eef5',
    fillIntensity: 0.65, ambient: 0.4, underwaterFog: 0, waterY: null,
  },
  lumeDark: {
    name: 'D Ã¢â‚¬â€ Chromalight darkness',
    top: '#02060A', bottom: '#02060A',
    caustic: 0.0, causticScale: 6.0, bgExposure: 0.32,
    envKey: 'dark', envIntensity: 0.06,
    keyIntensity: 0.12, keyColor: '#9ec8ff',
    rimIntensity: 0.35, rimColor: '#4d76a8',
    fillIntensity: 0.02, ambient: 0.05, underwaterFog: 0, waterY: null,
  },
  prediveAir: {
    name: 'E Ã¢â‚¬â€ Dry pre-dive air',
    top: '#e8f2fa', bottom: '#a8c6dd',
    caustic: 0.25, causticScale: 7.0, bgExposure: 1.02,
    envKey: 'studio', envIntensity: 0.78,
    keyIntensity: 1.5, keyColor: '#ffffff',
    rimIntensity: 1.2, rimColor: '#d8ecff',
    fillIntensity: 0.65, ambient: 0.4, underwaterFog: 0, waterY: -0.031,
  },
  oceanBlue: {
    name: 'E2 Ã¢â‚¬â€ Ocean blue',
    top: '#0d6cb4', bottom: '#07518A',
    caustic: 0.8, causticScale: 8.0, bgExposure: 0.9,
    envKey: 'ocean', envIntensity: 0.7,
    keyIntensity: 1.1, keyColor: '#bfe6ff',
    rimIntensity: 1.1, rimColor: '#9fd8ff',
    fillIntensity: 0.5, ambient: 0.35, underwaterFog: 1, waterY: -0.031,
  },
  oceanDepths: {
    name: 'E3 Ã¢â‚¬â€ Ocean depths',
    top: '#0a3a63', bottom: '#031B2C',
    caustic: 0.65, causticScale: 8.5, bgExposure: 0.72,
    envKey: 'ocean', envIntensity: 0.4,
    keyIntensity: 0.8, keyColor: '#a8d8ff',
    rimIntensity: 0.8, rimColor: '#8fc6f0',
    fillIntensity: 0.35, ambient: 0.25, underwaterFog: 1, waterY: -0.031,
  },
}

export interface BlendedEnv {
  top: THREE.Color
  bottom: THREE.Color
  caustic: number
  causticScale: number
  bgExposure: number
  envKey: 'studio' | 'navy' | 'dark' | 'ocean'
  envIntensity: number
  keyIntensity: number
  keyColor: THREE.Color
  rimIntensity: number
  rimColor: THREE.Color
  fillIntensity: number
  ambient: number
  underwaterFog: number
  waterY: number
  hasWater: number
}

const scratchTop = new THREE.Color()
const scratchBottom = new THREE.Color()
const scratchKey = new THREE.Color()
const scratchRim = new THREE.Color()

export function blendEnv(a: EnvState, b: EnvState, t: number): BlendedEnv {
  const k = THREE.MathUtils.clamp(t, 0, 1)
  scratchTop.set(a.top).lerp(new THREE.Color(b.top), k)
  scratchBottom.set(a.bottom).lerp(new THREE.Color(b.bottom), k)
  scratchKey.set(a.keyColor).lerp(new THREE.Color(b.keyColor), k)
  scratchRim.set(a.rimColor).lerp(new THREE.Color(b.rimColor), k)
  return {
    top: scratchTop.clone(),
    bottom: scratchBottom.clone(),
    caustic: THREE.MathUtils.lerp(a.caustic, b.caustic, k),
    causticScale: THREE.MathUtils.lerp(a.causticScale, b.causticScale, k),
    bgExposure: THREE.MathUtils.lerp(a.bgExposure, b.bgExposure, k),
    envKey: k > 0.5 ? b.envKey : a.envKey,
    envIntensity: THREE.MathUtils.lerp(a.envIntensity, b.envIntensity, k),
    keyIntensity: THREE.MathUtils.lerp(a.keyIntensity, b.keyIntensity, k),
    keyColor: scratchKey.clone(),
    rimIntensity: THREE.MathUtils.lerp(a.rimIntensity, b.rimIntensity, k),
    rimColor: scratchRim.clone(),
    fillIntensity: THREE.MathUtils.lerp(a.fillIntensity, b.fillIntensity, k),
    ambient: THREE.MathUtils.lerp(a.ambient, b.ambient, k),
    underwaterFog: THREE.MathUtils.lerp(a.underwaterFog, b.underwaterFog, k),
    waterY: a.waterY === null && b.waterY === null ? -0.05 : THREE.MathUtils.lerp(a.waterY ?? b.waterY ?? -0.05, b.waterY ?? a.waterY ?? -0.05, k),
    hasWater: (a.waterY === null && b.waterY === null) ? 0 : k >= 0.999 ? 1 : (a.waterY !== null && b.waterY !== null ? 1 : THREE.MathUtils.smoothstep(k, 0.35, 0.75)),
  }
}

/** Procedural studio environment for PMREM (softboxes on a gradient room). */
function studioScene(key: 'studio' | 'navy' | 'dark' | 'ocean'): THREE.Scene {
  const s = new THREE.Scene()
  const room = new THREE.Mesh(
    new THREE.SphereGeometry(6, 32, 16),
    new THREE.MeshBasicMaterial({ side: THREE.BackSide }),
  )
  const roomMat = room.material as THREE.MeshBasicMaterial
  if (key === 'studio') roomMat.color = new THREE.Color('#454e58')
  else if (key === 'navy') roomMat.color = new THREE.Color('#0e2440')
  else if (key === 'dark') roomMat.color = new THREE.Color('#05070a')
  else roomMat.color = new THREE.Color('#0d5688')
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.MeshBasicMaterial({ color: key === 'studio' ? '#3a414a' : '#0a1c30' }))
  floor.rotation.x = -Math.PI / 2
  floor.position.y = -4.5
  s.add(room, floor)
  const softbox = (x: number, y: number, z: number, w: number, h: number, color: string, look: boolean) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color }))
    m.position.set(x, y, z)
    if (look) m.lookAt(0, 0, 0)
    s.add(m)
  }
  if (key === 'studio') {
    softbox(0, 5, 2, 8, 5, '#ffffff', true)      // key top
    softbox(-5, 1, 3, 5, 6, '#93a4b8', true)     // left fill
    softbox(5, 2, -1, 4, 6, '#7f93aa', true)     // right strip
    softbox(0, -2, 5, 7, 3, '#8b97a5', true)     // bottom bounce
  } else if (key === 'navy') {
    softbox(-4, 2.5, 2, 2.4, 6, '#ffe3b0', true) // gold rim strip
    softbox(4, 1.5, 2, 1.6, 5, '#a8c8ee', true)
    softbox(0, 4.5, 2.5, 6, 3, '#d8bd90', true)
    softbox(0, -3, 3, 5, 2, '#3d5c80', true)
  } else if (key === 'dark') {
    softbox(-3, 2, 2, 1.2, 4, '#22344a', true)
    softbox(3.4, 1.4, 1.5, 0.8, 3, '#1a2940', true)
    softbox(0, 4, 2, 3, 1.2, '#0e1a28', true)
  } else {
    softbox(0, 5, 0, 7, 7, '#bfe8ff', true)      // sun through water
    softbox(-4, 3, 2, 3, 5, '#2f7ab0', true)
    softbox(4, 2.5, -2, 3, 5, '#1e5f92', true)
    softbox(0, -4, 0, 8, 4, '#063a5e', true)
  }
  return s
}

export function generateEnvironmentMaps(renderer: THREE.WebGLRenderer): Record<string, THREE.Texture> {
  const pmrem = new THREE.PMREMGenerator(renderer)
  const out: Record<string, THREE.Texture> = {}
  for (const key of ['studio', 'navy', 'dark', 'ocean'] as const) {
    const rt = pmrem.fromScene(studioScene(key), 0.04)
    out[key] = rt.texture
  }
  pmrem.dispose()
  return out
}

/** Environment backdrop: gradient dome with a true camera-relative air/water split. */
export function createBackdrop(): {
  mesh: THREE.Mesh
  update: (b: BlendedEnv, time: number, camY: number, waterY: number, waterActive: number, oceanTop: THREE.Color, oceanBottom: THREE.Color) => void
} {
  const geo = new THREE.SphereGeometry(1.6, 128, 64)
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: new THREE.Color('#ffffff') },
      uBottom: { value: new THREE.Color('#dddddd') },
      uOceanTop: { value: new THREE.Color('#0d6cb4') },
      uOceanBottom: { value: new THREE.Color('#031b2c') },
      uSplit: { value: 0 },
      uWaterActive: { value: 0 },
      uCaustic: { value: 0 },
      uCausticScale: { value: 6 },
      uExposure: { value: 1 },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize( position );
        gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      uniform vec3 uTop; uniform vec3 uBottom;
      uniform vec3 uOceanTop; uniform vec3 uOceanBottom;
      uniform float uSplit; uniform float uWaterActive;
      uniform float uCaustic; uniform float uCausticScale; uniform float uExposure; uniform float uTime;
      float hash( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
      float noise( vec2 p ) {
        vec2 i = floor( p ); vec2 f = fract( p );
        vec2 u = f * f * ( 3.0 - 2.0 * f );
        return mix( mix( hash( i ), hash( i + vec2( 1, 0 ) ), u.x ),
                    mix( hash( i + vec2( 0, 1 ) ), hash( i + vec2( 1, 1 ) ), u.x ), u.y );
      }
      void main() {
        float h = clamp( vDir.y * 0.5 + 0.5, 0.0, 1.0 );
        vec3 airCol = mix( uBottom, uTop, pow( h, 0.9 ) );
        float hw = clamp( vDir.y * 0.5 + 0.5, 0.0, 1.0 );
        vec3 waterCol = mix( uOceanTop, uOceanBottom, pow( hw, 0.75 ) );
        if ( uCaustic > 0.001 ) {
          vec2 p = vDir.xy * uCausticScale + vec2( uTime * 0.05, uTime * 0.03 );
          float n1 = noise( p * 1.6 );
          float n2 = noise( p * 3.1 + n1 * 1.4 );
          float caustic = pow( clamp( n1 * n2 * 2.4, 0.0, 1.0 ), 2.4 );
          waterCol += vec3( 0.85, 0.95, 1.0 ) * caustic * uCaustic * 0.5;
        }
        float below = smoothstep( uSplit - 0.012, uSplit + 0.012, -vDir.y * 0.0 + ( uSplit - vDir.y ) );
        vec3 col = mix( airCol, waterCol, below * uWaterActive );
        col *= uExposure;
        gl_FragColor = vec4( col, 1.0 );
      }
    `,
  })
  const mesh = new THREE.Mesh(geo, mat)
  mesh.name = 'backdrop'
  mesh.frustumCulled = false
  const update = (
    b: BlendedEnv,
    time: number,
    camY: number,
    waterY: number,
    waterActive: number,
    oceanTop: THREE.Color,
    oceanBottom: THREE.Color,
  ): void => {
    const u = mat.uniforms
    u.uTop.value.copy(b.top)
    u.uBottom.value.copy(b.bottom)
    u.uOceanTop.value.copy(oceanTop)
    u.uOceanBottom.value.copy(oceanBottom)
    u.uCaustic.value = b.caustic
    u.uCausticScale.value = b.causticScale
    u.uExposure.value = b.bgExposure
    u.uTime.value = time
    u.uWaterActive.value = waterActive
    // camera-relative split angle on the dome (radius 1.6)
    let split: number
    if (camY >= waterY) split = -Math.atan((camY - waterY) / 1.35)
    else split = Math.asin(Math.min(1, (waterY - camY) / 1.55))
    u.uSplit.value = split
  }
  return { mesh, update }
}








