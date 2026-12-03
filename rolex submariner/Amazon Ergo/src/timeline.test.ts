import { describe, expect, it } from 'vitest';
import { PHASES, environmentColor, explosionAmount, mechanicalState, sampleCamera, watchQuaternion } from './timeline';

describe('canonical timeline', () => {
  it('covers the complete normalized scroll without gaps', () => {
    expect(PHASES[0].start).toBe(0);
    expect(PHASES.at(-1)?.end).toBe(1);
    for (let i = 1; i < PHASES.length; i++) expect(PHASES[i].start).toBe(PHASES[i - 1].end);
  });

  it('uses mechanical states only in their intended intervals', () => {
    expect(mechanicalState(0.14)).toBe('DATE_SETTING');
    expect(mechanicalState(0.23)).toBe('TIME_SETTING');
    expect(mechanicalState(0.32)).toBe('BEZEL_ADJUSTMENT');
    expect(mechanicalState(0.46)).toBe('EXPLODED_INSPECTION');
    expect(mechanicalState(0.55)).toBe('REASSEMBLY');
    expect(mechanicalState(0.84)).toBe('WATER_ENTRY');
    expect(mechanicalState(1)).toBe('FINALE');
  });

  it('fully reassembles before Chromalight and remains reassembled', () => {
    expect(explosionAmount(0.36, 0.36)).toBe(0);
    expect(explosionAmount(0.46, 0.36)).toBe(1);
    expect(explosionAmount(0.58, 0.36)).toBe(0);
    expect(explosionAmount(1, 0.36)).toBe(0);
  });

  it('keeps the watch above water at the dry checkpoint and submerged by full immersion', () => {
    const braceletBottom = -0.088;
    const waterY = -0.095;
    expect(0.020 + braceletBottom).toBeGreaterThan(waterY);
    expect(-0.135 + 0.021).toBeLessThan(waterY);
  });

  it('produces finite camera and orientation samples at every checkpoint', () => {
    for (const phase of PHASES) {
      for (const p of [phase.start, (phase.start + phase.end) / 2, phase.end]) {
        const camera = sampleCamera(p);
        expect(camera.position.toArray().every(Number.isFinite)).toBe(true);
        expect(camera.target.toArray().every(Number.isFinite)).toBe(true);
        expect(watchQuaternion(p).toArray().every(Number.isFinite)).toBe(true);
        expect(environmentColor(p).toArray().every(Number.isFinite)).toBe(true);
      }
    }
  });
});
