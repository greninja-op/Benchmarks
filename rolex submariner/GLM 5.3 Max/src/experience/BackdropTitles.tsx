import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { getState } from './timeline'
import { makeTitleTexture, useFontsReady } from '../watch/textures'
import { debugApi } from '../state/progress'

/**
 * SUBMARINER backdrop typography rendered inside the 3D scene so the watch
 * physically occludes it — the hero reveal (0–10%) and the finale signature
 * (95–100%). Fonts load via @fontsource; textures rebuild once ready.
 */

export function BackdropTitles() {
  const fontsReady = useFontsReady()

  const hero = useMemo(() => makeTitleTexture('SUBMARINER', '#10283b', 900, 0.2), [fontsReady])
  const finale = useMemo(() => makeTitleTexture('SUBMARINER', '#f4f5f2', 700, 0.26), [fontsReady])

  const heroMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: hero,
        transparent: true,
        depthWrite: false,
        opacity: 0,
      }),
    [hero],
  )
  const finaleMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: finale,
        transparent: true,
        depthWrite: false,
        opacity: 0,
      }),
    [finale],
  )

  const heroRef = useRef<THREE.Mesh>(null!)
  const finaleRef = useRef<THREE.Mesh>(null!)

  useFrame(() => {
    const s = getState()
    const heroO = debugApi.hidden ? 0 : s.heroTitleOpacity
    heroMat.opacity = heroO
    heroRef.current.visible = heroO > 0.004

    const finO = debugApi.hidden ? 0 : s.finaleTitleOpacity
    finaleMat.opacity = finO * 0.95
    finaleRef.current.visible = finO > 0.004
  })

  return (
    <group>
      {/* hero: behind the raised watch in the white studio */}
      <mesh
        ref={heroRef}
        material={heroMat}
        position={[0, 0.008, -0.075]}
        rotation={[0, 0, 0]}
        visible={false}
      >
        <planeGeometry args={[0.24, 0.0375]} />
      </mesh>
      {/* finale: widely tracked line behind the submerged watch */}
      <mesh ref={finaleRef} material={finaleMat} position={[0, -0.316, -0.065]} visible={false}>
        <planeGeometry args={[0.33, 0.0515]} />
      </mesh>
    </group>
  )
}
