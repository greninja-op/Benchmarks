import * as THREE from 'three'

export interface WaterInput {
  waterY: number
  hasWater: number
  /** impact progress 0..1 within the water-entry phase (deterministic, reversible) */
  impactQ: number
  underwaterMix: number
  causticStrength: number
  time: number
  watchWorldX: number
  watchWorldZ: number
  calm: number // 1 = settled finale (no splash, few bubbles)
}

/**
 * Shared world-space water: animated surface, splash crown, expanding ripples,
 * seeded droplets and bubble trail, additive caustic shafts. Every element is a
 * pure function of the input state, so reverse scrolling and random seeks stay
 * consistent (brief page 15 â€” no unbounded real-time physics).
 */
export interface WaterSystem {
  group: THREE.Group
  apply: (i: WaterInput) => void
}

export function createWaterSystem(): WaterSystem {
  const group = new THREE.Group()
  group.name = 'waterSystem'

  // ---- surface ---------------------------------------------------------------
  const surfGeo = new THREE.PlaneGeometry(2.4, 2.4, 96, 96)
  const surfMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uAir: { value: new THREE.Color('#dae8f2') },
      uDeep: { value: new THREE.Color('#0b4770') },
      uHasWater: { value: 0 },
      uCalm: { value: 0 },
      uSun: { value: new THREE.Vector3(0.35, 0.75, 0.55).normalize() },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      varying vec3 vNormalW;
      uniform float uTime;
      uniform float uCalm;
      float waveH( vec2 p, float t ) {
        float h = 0.0;
        h += 0.0060 * sin( p.x * 26.0 + t * 2.1 ) * sin( p.y * 21.0 - t * 1.7 );
        h += 0.0042 * sin( ( p.x + p.y ) * 34.0 + t * 2.9 );
        h += 0.0028 * sin( p.x * 47.0 - t * 3.3 ) * sin( p.y * 41.0 + t * 2.5 );
        return h * mix( 1.0, 0.16, uCalm );
      }
      vec3 waveNormal( vec2 p, float t ) {
        float e = 0.0016;
        float h0 = waveH( p, t ); float hx = waveH( p + vec2( e, 0.0 ), t ); float hy = waveH( p + vec2( 0.0, e ), t );
        return normalize( vec3( -( hx - h0 ) / e, 1.0, -( hy - h0 ) / e ) );
      }
      void main() {
        vec3 pos = position;
        vec4 wp = modelMatrix * vec4( pos, 1.0 );
        float h = waveH( wp.xz, uTime );
        wp.y += h;
        vWorld = wp.xyz;
        vNormalW = waveNormal( wp.xz, uTime );
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vWorld;
      varying vec3 vNormalW;
      uniform float uHasWater; uniform float uCalm;
      uniform vec3 uAir; uniform vec3 uDeep; uniform vec3 uSun;
      void main() {
        vec3 V = normalize( cameraPosition - vWorld );
        vec3 N = normalize( vNormalW );
        float fres = pow( 1.0 - abs( dot( N, V ) ), 3.0 );
        vec3 sky = mix( uAir, vec3( 1.0 ), 0.12 );
        vec3 col = mix( uDeep, sky, fres );
        // sun glints
        vec3 H = normalize( uSun + V );
        float spec = pow( max( dot( N, H ), 0.0 ), 140.0 );
        col += vec3( 1.0 ) * spec * 1.6;
        float alpha = mix( 0.55, 0.92, fres );
        gl_FragColor = vec4( col, alpha * uHasWater );
      }
    `,
  })
  const surface = new THREE.Mesh(surfGeo, surfMat)
  surface.name = 'waterSurface'
  surface.frustumCulled = false
  group.add(surface)

  // ---- splash crown -------------------------------------------------------------
  const crownGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.0005, 0),
      new THREE.Vector2(0.0035, 0.0022),
      new THREE.Vector2(0.0048, 0.0052),
      new THREE.Vector2(0.0032, 0.0082),
      new THREE.Vector2(0.0042, 0.0105),
    ],
    48,
  )
  const crownMat = new THREE.MeshPhysicalMaterial({
    color: '#dff2ff',
    transparent: true,
    opacity: 0.5,
    roughness: 0.15,
    transmission: 0.6,
    thickness: 0.002,
  })
  const crown = new THREE.Mesh(crownGeo, crownMat)
  crown.name = 'splashCrown'
  crown.visible = false
  group.add(crown)

  // ---- ripples -------------------------------------------------------------------
  const ripples: THREE.Mesh[] = []
  const rippleMat = new THREE.MeshBasicMaterial({
    color: '#cfeaff',
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  })
  for (let i = 0; i < 4; i++) {
    const r = new THREE.Mesh(new THREE.RingGeometry(0.92, 1.0, 64), rippleMat.clone())
    r.rotation.x = -Math.PI / 2
    r.visible = false
    r.name = `ripple${i}`
    ripples.push(r)
    group.add(r)
  }

  // ---- droplets (seeded ballistic) -------------------------------------------------
  const DROP_N = 42
  const dropGeo = new THREE.SphereGeometry(0.0009, 10, 8)
  const dropMat = new THREE.MeshPhysicalMaterial({
    color: '#e8f6ff',
    roughness: 0.05,
    transmission: 0.85,
    thickness: 0.001,
    transparent: true,
  })
  const drops = new THREE.InstancedMesh(dropGeo, dropMat, DROP_N)
  drops.name = 'droplets'
  drops.visible = false
  drops.frustumCulled = false
  group.add(drops)
  const dropSeeds: Array<{ a: number; v0: number; tilt: number; life: number; s: number }> = []
  for (let i = 0; i < DROP_N; i++) {
    dropSeeds.push({
      a: (i / DROP_N) * Math.PI * 2 + Math.sin(i * 12.9898) * 0.6,
      v0: 0.05 + 0.045 * Math.abs(Math.sin(i * 78.233)),
      tilt: 0.35 + 0.5 * Math.abs(Math.sin(i * 43.758)),
      life: 0.30 + 0.25 * Math.abs(Math.sin(i * 91.7)),
      s: 0.5 + 0.8 * Math.abs(Math.sin(i * 61.7)),
    })
  }
  const dropMatrix = new THREE.Matrix4()
  const dropScale = new THREE.Vector3()

  // ---- bubbles -----------------------------------------------------------------------
  const BUB_N = 64
  const bubGeo = new THREE.SphereGeometry(0.0011, 10, 8)
  const bubMat = new THREE.MeshPhysicalMaterial({
    color: '#cfeaff',
    roughness: 0.1,
    transmission: 0.7,
    thickness: 0.0012,
    transparent: true,
    opacity: 0.75,
  })
  const bubbles = new THREE.InstancedMesh(bubGeo, bubMat, BUB_N)
  bubbles.name = 'bubbles'
  bubbles.visible = false
  bubbles.frustumCulled = false
  group.add(bubbles)
  const bubSeeds: Array<{ ox: number; oz: number; rise: number; wob: number; s: number; phase: number }> = []
  for (let i = 0; i < BUB_N; i++) {
    bubSeeds.push({
      ox: (Math.sin(i * 12.9898) * 0.5 + Math.sin(i * 3.7) * 0.5) * 0.014,
      oz: (Math.sin(i * 78.233) * 0.5) * 0.012,
      rise: 0.010 + 0.012 * Math.abs(Math.sin(i * 43.758 + 1.3)),
      wob: 2.0 + 3.0 * Math.abs(Math.sin(i * 91.7)),
      s: 0.5 + 0.9 * Math.abs(Math.sin(i * 17.23)),
      phase: Math.abs(Math.sin(i * 27.19)),
    })
  }
  const bubMatrix = new THREE.Matrix4()
  const bubScale = new THREE.Vector3()

  // ---- caustic shafts -------------------------------------------------------------------
  const shaftMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: { uOpacity: { value: 0 }, uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uOpacity; uniform float uTime;
      void main() {
        float core = smoothstep( 0.0, 0.42, vUv.x ) * ( 1.0 - smoothstep( 0.5, 0.95, vUv.x ) );
        float fade = smoothstep( 0.0, 0.25, vUv.y ) * ( 1.0 - smoothstep( 0.6, 1.0, vUv.y ) );
        float flicker = 0.8 + 0.2 * sin( uTime * 0.7 + vUv.x * 9.0 );
        gl_FragColor = vec4( vec3( 0.72, 0.88, 1.0 ) * core * fade * uOpacity * flicker, 1.0 );
      }
    `,
  })
  const shafts: THREE.Mesh[] = []
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.9), shaftMat.clone())
    m.rotation.z = 0.3 + i * 0.09
    m.position.set((i - 2.5) * 0.05, -0.02, -0.05 - i * 0.012)
    m.name = `causticShaft${i}`
    shafts.push(m)
    group.add(m)
  }

  // ---- apply ---------------------------------------------------------------------------------
  const apply = (i: WaterInput): void => {
    const t = i.time
    group.position.y = 0
    surface.position.y = i.waterY
    surface.visible = i.hasWater > 0.01
    const su = surfMat.uniforms
    su.uTime.value = t
    su.uHasWater.value = i.hasWater
    su.uCalm.value = i.calm
    su.uAir.value.set('#dceaf4')
    su.uDeep.value.set('#0b4770')

    const q = THREE.MathUtils.clamp(i.impactQ, 0, 1)
    const impact = new THREE.Vector3(i.watchWorldX, i.waterY, i.watchWorldZ)

    // splash crown: rises 0.02â€“0.22, collapses 0.22â€“0.42
    const crownLive = q > 0.02 && q < 0.52 && i.calm < 0.5
    crown.visible = crownLive
    if (crownLive) {
      const rise = THREE.MathUtils.smoothstep(q, 0.02, 0.16)
      const fall = 1 - THREE.MathUtils.smoothstep(q, 0.2, 0.44)
      const s = Math.max(0.0001, (rise * fall) * (1.1 - 0.5 * fall))
      crown.position.copy(impact)
      crown.scale.setScalar(s)
      crown.rotation.y = t * 0.3
    }

    // ripples: born staggered, expand and fade
    for (let r = 0; r < ripples.length; r++) {
      const birth = 0.04 + r * 0.07
      const life = 0.38
      const lt = (q - birth) / life
      const mesh = ripples[r]
      if (lt <= 0 || lt >= 1 || i.calm > 0.6) {
        mesh.visible = false
        continue
      }
      mesh.visible = true
      const rad = 0.004 + lt * (0.035 + r * 0.008)
      mesh.position.set(impact.x, i.waterY + 0.0004, impact.z)
      mesh.scale.setScalar(rad)
      const matR = mesh.material as THREE.MeshBasicMaterial
      matR.opacity = (1 - lt) * 0.55 * (1 - lt * 0.4)
    }

    // droplets: ballistic arcs from the crown
    const dropsLive = q > 0.03 && q < 0.5 && i.calm < 0.5
    drops.visible = dropsLive
    if (dropsLive) {
      for (let d = 0; d < DROP_N; d++) {
        const s = dropSeeds[d]
        const lt = THREE.MathUtils.clamp((q - 0.03) / s.life, 0, 1)
        const vx = Math.cos(s.a) * s.v0 * s.tilt
        const vy = s.v0 * (1.4 - s.tilt)
        const vz = Math.sin(s.a) * s.v0 * s.tilt
        const g = 0.9
        const x = impact.x + vx * lt
        const y = i.waterY + vy * lt - 0.5 * g * lt * lt
        const z = impact.z + vz * lt
        dropScale.setScalar(s.s * (1 - lt * 0.4))
        dropMatrix.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), dropScale)
        drops.setMatrixAt(d, dropMatrix)
      }
      drops.instanceMatrix.needsUpdate = true
    }

    // bubbles: trail below the watch, dissipating as depth settles
    const bubLive = q > 0.25 && i.calm < 0.85
    bubbles.visible = bubLive
    if (bubLive) {
      const density = 1 - THREE.MathUtils.smoothstep(q, 0.55, 0.95)
      for (let b = 0; b < BUB_N; b++) {
        const s = bubSeeds[b]
        const age = (q - 0.25) * (0.6 + s.phase * 0.8)
        const y = impact.y - 0.012 - s.phase * 0.02 - s.rise * age * 2.2
        const x = impact.x + s.ox + Math.sin(t * s.wob + s.phase * 9) * 0.0016
        const z = impact.z + s.oz + Math.cos(t * s.wob * 0.8 + s.phase * 7) * 0.0014
        const vis = density * (1 - THREE.MathUtils.smoothstep(age, 0.8, 1.15))
        bubScale.setScalar(Math.max(0.0001, s.s * vis))
        bubMatrix.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), bubScale)
        bubbles.setMatrixAt(b, bubMatrix)
      }
      bubbles.instanceMatrix.needsUpdate = true
    }

    // caustic shafts
    for (let s = 0; s < shafts.length; s++) {
      const m = shafts[s]
      const mat = m.material as THREE.ShaderMaterial
      mat.uniforms.uOpacity.value = i.underwaterMix * 0.16 * (1 - i.calm * 0.3)
      mat.uniforms.uTime.value = t
      m.rotation.z = 0.3 + s * 0.09 + Math.sin(t * 0.11 + s) * 0.05
      m.position.x = (s - 2.5) * 0.05 + Math.sin(t * 0.07 + s * 1.7) * 0.008
    }
  }

  return { group, apply }
}


