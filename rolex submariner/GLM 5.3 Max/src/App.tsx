import { useEffect, useMemo, useRef } from 'react'
import { Experience } from './experience/Experience'
import { Overlay } from './ui/Overlay'
import { StaticChapters } from './ui/StaticChapters'
import { usePrefersReducedMotion, useScrollTimeline } from './hooks/motion'
import { debugApi, progress, setProgress } from './state/progress'
import { getState, snapshot } from './experience/timeline'

/**
 * SUBMARINER — a journey into depth.
 *
 * Normal mode: fixed 3D stage + DOM overlay over a 1400vh scroll track.
 * Reduced motion: static chapter sections with readable content.
 * Capture helpers: ?p=0.46 sets a fixed progress, ?hide=1 hides the watch
 * and labels for clean environment plates.
 */

export function App() {
  const reduced = usePrefersReducedMotion()
  const veilRef = useRef<HTMLDivElement>(null)

  const urlState = useMemo(() => {
    const params = new URLSearchParams(window.location.search)
    return {
      p: params.get('p'),
      hide: !!params.get('hide'),
      dpr: params.get('dpr') ? parseFloat(params.get('dpr')!) : undefined,
      capture: params.get('capture') === '1',
    }
  }, [])

  if (urlState.hide) debugApi.hidden = true

  // scroll → normalized progress (skipped for reduced motion or ?p= capture)
  useScrollTimeline(reduced, reduced || urlState.p !== null)

  // after the ScrollTrigger has initialized, a ?p= capture request overrides
  useEffect(() => {
    if (urlState.p !== null) setProgress(parseFloat(urlState.p))
  }, [urlState.p])

  useEffect(() => {
    progress.reducedMotion = reduced
  }, [reduced])

  useEffect(() => {
    debugApi.getState = () => snapshot(getState())
  }, [])

  // loading veil: fonts + two rendered frames, with a failsafe
  useEffect(() => {
    let hidden = false
    const hideVeil = () => {
      if (hidden) return
      hidden = true
      veilRef.current?.classList.add('hidden')
    }
    document.fonts.ready.then(() =>
      requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(hideVeil, 250))),
    )
    const t = setTimeout(hideVeil, 4500)
    return () => clearTimeout(t)
  }, [])

  return (
    <>
      {reduced ? <StaticChapters /> : <div id="scroll-track" aria-hidden="true" />}
      <Experience maxDpr={urlState.dpr} capture={urlState.capture} />
      {!reduced && <Overlay />}
      <div id="veil" ref={veilRef}>
        <div className="mark">SUBMARINER</div>
        <div className="rule" />
        <div className="status">A journey into depth</div>
      </div>
    </>
  )
}
