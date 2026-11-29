import { Canvas } from '@react-three/fiber'

export default function MinimalApp() {
  return (
    <Canvas camera={{ position: [0, 0, 5], fov: 50 }}>
      <mesh>
        <boxGeometry />
        <meshNormalMaterial />
      </mesh>
    </Canvas>
  )
}
