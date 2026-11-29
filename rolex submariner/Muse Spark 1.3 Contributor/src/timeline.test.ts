import { describe, it, expect } from 'vitest';
import { band, bezelAt, crownAt, dateIndexAt, explodeAmount, lumeAt, mechStateAt, waterAt } from './three/timeline';

describe('master timeline determinism', () => {
  it('explode rises then fully reassembles', () => {
    expect(explodeAmount(0.3)).toBe(0);
    expect(explodeAmount(0.46)).toBeGreaterThan(0.99);
    expect(explodeAmount(0.59)).toBe(0);
  });
  it('crown seals before water', () => {
    const c = crownAt(0.79);
    expect(c.pull).toBe(0);
    expect(mechStateAt(0.79)).toBe('PRE_DIVE');
  });
  it('date indexes discretely', () => {
    expect(dateIndexAt(0.10)).toBe(0);
    expect(dateIndexAt(0.2)).toBe(2);
  });
  it('bezel monotonic CCW, dial untouched', () => {
    expect(bezelAt(0.36)).toBeGreaterThan(bezelAt(0.30));
  });
  it('dry before dive, wet after', () => {
    expect(waterAt(0.77).immersion).toBe(0);
    expect(waterAt(0.77).surfaceVisible).toBe(true);
    expect(waterAt(0.90).immersion).toBe(1);
  });
  it('lume only in dark window', () => {
    expect(lumeAt(0.5)).toBe(0);
    expect(lumeAt(0.67)).toBeGreaterThan(0.9);
  });
  it('reverse-safe bands', () => {
    expect(band(0.5, 0.4, 0.6)).toBeGreaterThan(0);
  });
});
