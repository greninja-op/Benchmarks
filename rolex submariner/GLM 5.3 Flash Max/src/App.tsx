import { useEffect, useRef, useState } from 'react'
import { WatchCanvas } from './lib/scene/WatchScene'
import { Overlay } from './ui/Overlay'
import { Annotations } from './ui/Annotations'
import { useScrollSetup } from './lib/scroll/scrollStore'
import { installDebugApi } from './debug/debugApi'

export default function App(): React.JSX.Element {
  const trackRef = useRef<HTMLDivElement>(null)
  const [reducedMotion] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const [webglOk, setWebglOk] = useState(true)

  useScrollSetup(trackRef)

  useEffect(() => {
    try {
      const c = document.createElement('canvas')
      const ok = !!(c.getContext('webgl2') ?? c.getContext('webgl'))
      setWebglOk(ok)
    } catch {
      setWebglOk(false)
    }
    installDebugApi()
  }, [])

  if (!webglOk) {
    return (
      <div className="webgl-fallback" role="main">
        <h1>SUBMARINER — A Journey Into Depth</h1>
        <p>
          This experience renders a live 3D product film and needs WebGL.
          Key facts: 41 mm Oyster case in Oystersteel and yellow gold, blue Cerachrom
          bezel, blue sunray dial, Chromalight display, automatic calibre,
          70-hour power reserve, 300 m / 1,000 ft water resistance.
        </p>
      </div>
    )
  }

  return (
    <>
      <WatchCanvas reducedMotion={reducedMotion} />
      <Overlay />
      <Annotations />
      <main>
        <div id="scroll-track" ref={trackRef} style={{ height: reducedMotion ? '100vh' : '1400vh' }} aria-hidden="true" />
      </main>
    </>
  )
}
