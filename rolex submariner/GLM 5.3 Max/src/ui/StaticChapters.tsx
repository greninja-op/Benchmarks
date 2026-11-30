import { useEffect } from 'react'
import { CHAPTERS } from '../experience/timeline'
import { CAPTION_BLOCKS, DEPTH_BLOCK, FINALE_BLOCK } from './content'
import { setProgress } from '../state/progress'

/**
 * Reduced-motion fallback: a normal-flow document with readable chapters and
 * no pinned long scroll. The fixed 3D stage simply holds each chapter pose
 * while its section is in view.
 */
export function StaticChapters() {
  useEffect(() => {
    const sections = Array.from(document.querySelectorAll<HTMLElement>('[data-pose]'))
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            setProgress(parseFloat((e.target as HTMLElement).dataset.pose || '0'))
          }
        }
      },
      { threshold: 0.5 },
    )
    sections.forEach((s) => io.observe(s))
    return () => io.disconnect()
  }, [])

  return (
    <div id="static-page">
      {CHAPTERS.map((c, i) => {
        const cap = CAPTION_BLOCKS[i]
        return (
          <section key={c.id} className="static-section" data-pose={c.poseP} aria-label={c.title}>
            <div className="spacer" />
            <div className={`caption ${cap?.tone === 'dark' ? 'on-dark' : 'on-light'}`}>
              {i === 9 ? (
                <>
                  <div className="kicker">10 — Depth</div>
                  <h2>
                    {DEPTH_BLOCK.meters} / {DEPTH_BLOCK.feet}
                  </h2>
                  <p>
                    {DEPTH_BLOCK.rating}. {DEPTH_BLOCK.note}
                  </p>
                </>
              ) : i === 10 ? (
                <>
                  <div className="kicker">11 — The final signature</div>
                  <h2>{FINALE_BLOCK.model}</h2>
                  <p>
                    {FINALE_BLOCK.ref}. {FINALE_BLOCK.spec}
                  </p>
                </>
              ) : cap ? (
                <>
                  <div className="kicker">{cap.kicker}</div>
                  <h2>{cap.title}</h2>
                  <p>{cap.body}</p>
                </>
              ) : null}
            </div>
          </section>
        )
      })}
    </div>
  )
}
