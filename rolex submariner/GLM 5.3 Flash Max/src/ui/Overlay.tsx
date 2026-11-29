import { useEffect, useRef } from 'react'
import { registry } from '../lib/scene/registry'
import { seekTo } from '../lib/scroll/scrollStore'

/**
 * Live HTML typography overlays (brief: final underwater typography is live HTML).
 * Opacities driven per frame from the timeline sample; no re-render per frame.
 */
export function Overlay(): React.JSX.Element {
  const heroRef = useRef<HTMLDivElement>(null)
  const depthRef = useRef<HTMLDivElement>(null)
  const finaleRef = useRef<HTMLDivElement>(null)
  const finaleSubRef = useRef<HTMLDivElement>(null)
  const hudRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let raf = 0
    const tick = (): void => {
      raf = requestAnimationFrame(tick)
      const s = registry.lastSample
      if (!s) return
      if (heroRef.current) {
        const o = s.overlay.heroTitle * registry.introT
        heroRef.current.style.opacity = String(o)
        heroRef.current.style.transform = `translateY(${(1 - registry.introT) * 22}px)`
      }
      if (depthRef.current) depthRef.current.style.opacity = String(s.overlay.depthRating)
      if (finaleRef.current) finaleRef.current.style.opacity = String(s.overlay.finaleTitle)
      if (finaleSubRef.current) {
        finaleSubRef.current.style.opacity = String(s.overlay.finaleSub)
        finaleSubRef.current.style.transform = `translateY(${(1 - s.overlay.finaleSub) * 14}px)`
      }
      if (hudRef.current) {
        hudRef.current.querySelector('.hud-phase')!.textContent = s.overlay.phaseLabel
      }
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  const jump = (p: number) => () => seekTo(p, false)

  return (
    <>
      {/* Hero title behind the watch */}
      <div className="hero-title" ref={heroRef} aria-hidden="true">
        <div className="hero-brand">OYSTER PERPETUAL</div>
        <h1 className="hero-word">SUBMARINER</h1>
        <div className="hero-rule" />
      </div>

      {/* Depth rating */}
      <div className="depth-block" ref={depthRef} aria-live="polite">
        <div className="depth-number">300 m <span>/</span> 1,000 ft</div>
        <div className="depth-caption">Water resistance · Oyster case</div>
      </div>

      {/* Finale signature */}
      <div className="finale" aria-live="polite">
        <div className="finale-title" ref={finaleRef}>
          <div className="finale-crown" aria-hidden="true">
            <svg width="34" height="26" viewBox="0 0 34 26" fill="currentColor" role="img">
              <path d="M2 20 L5 8 L11 15 L17 3 L23 15 L29 8 L32 20 Z" />
              <rect x="4" y="21" width="26" height="3" rx="1.2" />
              <circle cx="5" cy="6.6" r="1.8" />
              <circle cx="17" cy="1.8" r="1.8" />
              <circle cx="29" cy="6.6" r="1.8" />
            </svg>
          </div>
          <div className="finale-word">SUBMARINER</div>
        </div>
        <div className="finale-sub" ref={finaleSubRef}>
          <span>Oyster Perpetual · 41 mm · Yellow Rolesor</span>
          <span className="finale-depth">300 m / 1,000 ft</span>
        </div>
      </div>

      {/* Chapter HUD */}
      <div className="hud" ref={hudRef}>
        <span className="hud-phase">01 · Arrival</span>
        <div className="hud-jumps" role="navigation" aria-label="Chapter navigation">
          {[
            ['Hero', 0.06], ['Date', 0.13], ['Crown', 0.24], ['Bezel', 0.32],
            ['Anatomy', 0.46], ['Rear', 0.52], ['Lume', 0.70], ['Pre-dive', 0.78],
            ['Impact', 0.84], ['Depth', 0.91], ['Finale', 1.0],
          ].map(([label, p]) => (
            <button key={label as string} type="button" className="hud-jump" onClick={jump(p as number)}>
              {label as string}
            </button>
          ))}
        </div>
      </div>
    </>
  )
}
