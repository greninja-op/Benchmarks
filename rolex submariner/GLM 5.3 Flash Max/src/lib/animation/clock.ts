/**
 * Ambient elapsed-time clock. 28,800 vph = 8 semi-steps per second for the
 * seconds hand (brief section 11). The clock keeps running whenever scrolling
 * stops and freezes only during the demonstrated time-setting window.
 * A deterministic frozen mode supports reproducible QA captures.
 */
export interface MechanicalClock {
  /** total elapsed seconds (float) */
  t: number
  /** advance the clock; returns the new time */
  advance: (dt: number) => void
  /** current hand angles (radians, clock-frame) */
  angles: () => { hour: number; minute: number; seconds: number }
  /** quantised seconds angle with 8 sub-steps */
  secondsAngle: () => number
  reset: (t: number) => void
}

const STEP = (Math.PI * 2) / 60 / 8

export function createClock(startSeconds = 10 * 3600 + 10 * 60 + 31): MechanicalClock {
  let t = startSeconds
  return {
    get t() {
      return t
    },
    set t(v: number) {
      t = v
    },
    advance(dt: number) {
      t += dt
    },
    angles() {
      const s = t % 60
      const m = (t / 60) % 60
      const h = (t / 3600) % 12
      return {
        hour: (h / 12) * Math.PI * 2,
        minute: (m / 60) * Math.PI * 2,
        seconds: (s / 60) * Math.PI * 2,
      }
    },
    secondsAngle() {
      const s = t % 60
      return Math.floor(s * 8) / 8 * ((Math.PI * 2) / 60)
    },
    reset(v: number) {
      t = v
    },
  }
}

export { STEP as SECOND_SUBSTEP }
