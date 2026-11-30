import { describe, it, expect } from 'vitest'
import { samplePose, ramp, WATER_Y } from './phases'

/** Deterministic timeline logic tests (brief section 5: Vitest for animation logic). */
describe('ramp', () => {
  it('is 0 before a and 1 after b', () => {
    expect(ramp(-1, 0.2, 0.4)).toBe(0)
    expect(ramp(0.1, 0.2, 0.4)).toBe(0)
    expect(ramp(0.5, 0.2, 0.4)).toBe(1)
    expect(ramp(2, 0.2, 0.4)).toBe(1)
  })
  it('is monotonic and clamped', () => {
    let prev = 0
    for (let p = 0; p <= 1.001; p += 0.05) {
      const v = ramp(p, 0.3, 0.6)
      expect(v).toBeGreaterThanOrEqual(prev)
      expect(v).toBeLessThanOrEqual(1)
      prev = v
    }
  })
})

describe('samplePose continuity', () => {
  it('is a pure function: same input, same output', () => {
    const a = samplePose(0.42)
    const b = samplePose(0.42)
    expect(a.watchQuat.equals(b.watchQuat)).toBe(true)
    expect(a.camPos.equals(b.camPos)).toBe(true)
  })

  it('stays continuous across a dense sweep (no teleporting)', () => {
    let prevCam = samplePose(0).camPos
    let prevWatch = samplePose(0).watchPos
    for (let i = 1; i <= 1000; i++) {
      const s = samplePose(i / 1000)
      expect(s.camPos.distanceTo(prevCam)).toBeLessThan(0.02)
      expect(s.watchPos.distanceTo(prevWatch)).toBeLessThan(0.02)
      prevCam = s.camPos
      prevWatch = s.watchPos
    }
  })

  it('clamps out-of-range progress', () => {
    const a = samplePose(-0.5)
    const b = samplePose(0)
    expect(a.watchQuat.equals(b.watchQuat)).toBe(true)
    const c = samplePose(1.5)
    const d = samplePose(1)
    expect(c.watchQuat.equals(d.watchQuat)).toBe(true)
  })

  it('keeps the crown sealed outside the demo and before water entry', () => {
    for (let i = 0; i <= 180; i++) {
      expect(samplePose(i / 1000).crownOut).toBe(0)
    }
    for (let i = 310; i <= 795; i++) {
      expect(samplePose(i / 1000).crownOut).toBe(0)
    }
  })

  it('stops the seconds hand only during the demonstrated time-setting window', () => {
    expect(samplePose(0.10).secondsRunning).toBe(true)
    expect(samplePose(0.25).secondsRunning).toBe(false)
    expect(samplePose(0.28).secondsRunning).toBe(true)
    expect(samplePose(0.50).secondsRunning).toBe(true)
  })

  it('keeps the watch dry before 77% and wet after the impact', () => {
    expect(samplePose(0.70).water.hasWater).toBe(0)
    expect(samplePose(0.80).water.hasWater).toBeGreaterThan(0)
    expect(samplePose(0.95).water.underwaterMix).toBe(1)
  })

  it('reserves the waterline constant', () => {
    expect(WATER_Y).toBe(-0.031)
  })

  it('returns lume only in the chromalight window', () => {
    expect(samplePose(0.40).lume).toBe(0)
    expect(samplePose(0.67).lume).toBeGreaterThan(0.9)
    expect(samplePose(0.90).lume).toBe(0)
  })

  it('explodes and fully reassembles around the engineering section', () => {
    const mid = samplePose(0.46)
    expect(mid.explode.crystal).toBe(1)
    expect(mid.explode.dial).toBe(1)
    const rear = samplePose(0.50)
    expect(rear.explode.caseback).toBe(1)
    expect(rear.explode.rotor).toBe(1)
    const end = samplePose(0.62)
    for (const v of Object.values(end.explode)) expect(v).toBeLessThan(0.001)
  })

  it('completes the date quick-set from 28 to 30', () => {
    expect(samplePose(0.13).dateSpin).toBe(0)
    expect(samplePose(0.153).dateSpin).toBeCloseTo(1, 5)
    expect(samplePose(0.18).dateSpin).toBe(2)
  })

  it('restores the bezel to its start alignment after the demo', () => {
    expect(samplePose(0.30).bezelAngle).toBe(0)
    const mid = samplePose(0.325)
    expect(mid.bezelAngle).toBeLessThan(0)
    expect(samplePose(0.36).bezelAngle).toBeCloseTo(0, 5)
  })
})
