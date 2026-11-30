import { useEffect, useRef } from 'react'
import { getState, smooth, CHAPTERS } from '../experience/timeline'
import { CAPTION_BLOCKS, DEPTH_BLOCK, FINALE_BLOCK } from './content'
import { debugApi } from '../state/progress'

/**
 * DOM overlay: chapter captions, hero hint, depth specification, finale
 * identification and the chapter HUD — all styled per frame from the
 * timeline state (no React re-renders in the scroll loop).
 */

export function Overlay() {
  const capRefs = useRef<Record<string, HTMLDivElement | null>>({})
  const hintRef = useRef<HTMLDivElement>(null)
  const depthRef = useRef<HTMLDivElement>(null)
  const finaleRef = useRef<HTMLDivElement>(null)
  const hudRef = useRef<HTMLDivElement>(null)
  const tickRefs = useRef<(HTMLDivElement | null)[]>([])

  useEffect(() => {
    const windowOpacity = (p: number, a: number, b: number, soft = 0.01) => {
      if (p <= a || p >= b) return 0
      return Math.min(smooth((p - a) / soft), 1 - smooth((p - (b - soft)) / soft))
    }
    let raf = 0
    const loop = () => {
      const s = getState()
      for (const b of CAPTION_BLOCKS) {
        const el = capRefs.current[b.id]
        if (el) {
          const o = debugApi.hidden ? 0 : windowOpacity(s.p, b.window[0], b.window[1])
          el.style.opacity = o.toFixed(3)
          el.style.transform = `translateY(${((1 - o) * 16).toFixed(1)}px)`
        }
      }
      if (hintRef.current) {
        hintRef.current.style.opacity = (debugApi.hidden ? 0 : windowOpacity(s.p, 0.004, 0.09, 0.015)).toFixed(3)
      }
      if (depthRef.current) {
        depthRef.current.style.opacity = (debugApi.hidden ? 0 : s.depthTextOpacity).toFixed(3)
      }
      if (finaleRef.current) {
        finaleRef.current.style.opacity = (debugApi.hidden ? 0 : s.finaleSubOpacity).toFixed(3)
      }
      if (hudRef.current) {
        hudRef.current.style.opacity = windowOpacity(s.p, 0.02, 0.985, 0.02).toFixed(3)
        const lum = 0.2126 * s.bgColor.r + 0.7152 * s.bgColor.g + 0.0722 * s.bgColor.b
        hudRef.current.classList.toggle('on-dark', lum < 0.34)
        for (let j = 0; j < tickRefs.current.length; j++) {
          tickRefs.current[j]?.classList.toggle('active', j === s.chapterIndex)
        }
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [])

  return (
    <div id="overlay">
      {CAPTION_BLOCKS.map((b) => (
        <div
          key={b.id}
          ref={(el) => {
            capRefs.current[b.id] = el
          }}
          className={`caption ${b.side} ${b.tone === 'dark' ? 'on-dark' : 'on-light'}`}
          style={{ opacity: 0 }}
        >
          <div className="kicker">{b.kicker}</div>
          <h2>{b.title}</h2>
          <p>{b.body}</p>
        </div>
      ))}

      <div className="hero-hint" ref={hintRef} style={{ opacity: 0 }}>
        <span className="line" />
        <span>Scroll</span>
      </div>

      <div className="depth-block" ref={depthRef} style={{ opacity: 0 }}>
        <div className="meters">
          {DEPTH_BLOCK.meters} <em>/ {DEPTH_BLOCK.feet}</em>
        </div>
        <div className="rating">{DEPTH_BLOCK.rating}</div>
        <div className="note">{DEPTH_BLOCK.note}</div>
      </div>

      <div className="finale-block" ref={finaleRef} style={{ opacity: 0 }}>
        <div className="model">{FINALE_BLOCK.model}</div>
        <div className="ref">{FINALE_BLOCK.ref}</div>
        <div className="spec">{FINALE_BLOCK.spec}</div>
      </div>

      <div id="hud" ref={hudRef}>
        {CHAPTERS.map((c, i) => (
          <div
            key={c.id}
            className="tick"
            ref={(el) => {
              tickRefs.current[i] = el
            }}
          >
            <span>{String(c.index).padStart(2, '0')}</span>
            <span className="bar" />
          </div>
        ))}
      </div>
    </div>
  )
}
