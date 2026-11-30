import { useEffect, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { setProgress } from '../state/progress'

/** Static poses for users who prefer reduced motion. */
export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const fn = () => setReduced(mq.matches)
    mq.addEventListener('change', fn)
    return () => mq.removeEventListener('change', fn)
  }, [])
  return reduced
}

/**
 * Single normalized timeline: fixed stage + tall scroll track, GSAP
 * ScrollTrigger with a 0.55s scrub. The tween's own onUpdate propagates the
 * smoothed value every tick while the scrub eases — reading it only from
 * scroll events would freeze p mid-catch-up after scrolling stops.
 * Reload-mid-page and resize are handled by refresh; reverse scrolling
 * mirrors the state exactly.
 */
export function useScrollTimeline(reduced: boolean, disabled = false): void {
  useEffect(() => {
    if (reduced || disabled) return
    gsap.registerPlugin(ScrollTrigger)
    const proxy = { v: 0 }
    const tween = gsap.to(proxy, {
      v: 1,
      ease: 'none',
      onUpdate: () => setProgress(proxy.v),
      scrollTrigger: {
        trigger: '#scroll-track',
        start: 'top top',
        end: 'bottom bottom',
        scrub: 0.55,
        onRefresh: (self) => {
          proxy.v = self.progress
          setProgress(proxy.v)
        },
      },
    })
    return () => {
      tween.scrollTrigger?.kill()
      tween.kill()
    }
  }, [reduced, disabled])
}
