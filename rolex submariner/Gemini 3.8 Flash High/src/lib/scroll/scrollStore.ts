import { useEffect } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

/**
 * Single normalized scroll progress p = 0..1 derived from a tall scroll track.
 * GSAP ScrollTrigger scrub keeps updates smooth; the value is shared through a
 * module store read by the R3F frame loop (no React re-render per frame).
 */
gsap.registerPlugin(ScrollTrigger)

interface ScrollStore {
  p: number
  /** target from scroll (pre-smoothing) */
  raw: number
  frozen: boolean
  listeners: Set<(p: number) => void>
}

const store: ScrollStore = { p: 0, raw: 0, frozen: false, listeners: new Set() }

export function getScrollP(): number {
  return store.p
}

export function setScrollP(v: number): void {
  store.raw = THREEclamp(v)
}

function THREEclamp(v: number): number {
  return Math.min(1, Math.max(0, v))
}

export function useScrollSetup(trackRef: React.RefObject<HTMLDivElement | null>): void {
  useEffect(() => {
    const track = trackRef.current
    if (!track) return
    const st = ScrollTrigger.create({
      trigger: track,
      start: 'top top',
      end: 'bottom bottom',
      onUpdate: (self) => {
        if (!store.frozen) store.raw = self.progress
      },
    })
    // smoothing loop: p chases raw (scrub-like), frame-rate independent
    let raf = 0
    let last = performance.now()
    const tick = (now: number): void => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      if (!store.frozen) {
        const k = 1 - Math.exp(-dt * 6.5)
        const next = store.p + (store.raw - store.p) * k
        if (Math.abs(next - store.p) > 1e-6) {
          store.p = next
          for (const l of store.listeners) l(next)
        }
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      st.kill()
    }
  }, [trackRef])
}

/** Debug/test API: seek directly to a normalized progress. */
export function seekTo(p: number, instant = true): void {
  store.frozen = false
  store.raw = THREEclamp(p)
  if (instant) store.p = THREEclamp(p)
  const track = document.getElementById('scroll-track')
  if (track) {
    const max = track.scrollHeight - window.innerHeight
    window.scrollTo({ top: max * THREEclamp(p), behavior: 'instant' as ScrollBehavior })
  }
  for (const l of store.listeners) l(store.p)
}

export function freezeScroll(frozen: boolean): void {
  store.frozen = frozen
}

