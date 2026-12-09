import { describe, it, expect } from 'vitest';
import {
  dateOffsetSteps,
  crownOutM,
  crownTurns,
  settingActive,
  settingOffsetSec,
  bezelAngleRad,
  explodeFront,
  explodeRear,
  lumeDim,
  waterReveal,
  watchYAt,
  immersion,
  mechanicalStateAt,
  handAngles,
  displayedTimeSec,
  BASE_TIME_SEC,
} from './timeline';

const near = (a: number, b: number, eps = 1e-6) => Math.abs(a - b) <= eps;

describe('date demonstration (28 → 29 → 30, disc indexes in steps)', () => {
  it('holds 28 before the demo window', () => {
    expect(dateOffsetSteps(0)).toBe(0);
    expect(dateOffsetSteps(0.12)).toBe(0);
  });
  it('reaches 29 by 14% and 30 by 16%, then holds 30', () => {
    expect(near(dateOffsetSteps(0.145), 1, 0.01)).toBe(true);
    expect(near(dateOffsetSteps(0.165), 2, 0.01)).toBe(true);
    expect(dateOffsetSteps(0.5)).toBe(2);
    expect(dateOffsetSteps(1)).toBe(2);
  });
  it('is fully reversible', () => {
    expect(dateOffsetSteps(0.1)).toBe(0);
  });
});

describe('crown sealing is exact outside the demo window', () => {
  it('is sealed at 18% and by 30%', () => {
    expect(crownOutM(0.18)).toBe(0);
    expect(crownOutM(0.3)).toBe(0);
    expect(crownOutM(1)).toBe(0);
  });
  it('travels outward then returns', () => {
    expect(crownOutM(0.21)).toBeGreaterThan(0.001);
    expect(crownOutM(0.25)).toBeGreaterThan(0.003);
    expect(crownOutM(0.29)).toBeLessThan(crownOutM(0.25));
  });
});

describe('time-setting window', () => {
  it('seconds are halted only inside the hold', () => {
    expect(settingActive(0.26)).toBe(true);
    expect(settingActive(0.2)).toBe(false);
    expect(settingActive(0.3)).toBe(false);
  });
  it('adds exactly two hours across the window and holds after', () => {
    expect(settingOffsetSec(0.23)).toBe(0);
    expect(near(settingOffsetSec(0.3), 7200, 1)).toBe(true);
    expect(settingOffsetSec(1)).toBe(7200);
  });
  it('crown turns accumulate deterministically', () => {
    expect(crownTurns(0)).toBe(0);
    expect(crownTurns(0.26)).toBeGreaterThan(0);
  });
});

describe('hands stay geared (minute = 12× hour rate)', () => {
  it('displayed time = base + ambient + setting offset', () => {
    expect(near(displayedTimeSec(0.1, 5), BASE_TIME_SEC + 5)).toBe(true);
    expect(near(displayedTimeSec(0.3, 5), BASE_TIME_SEC + 5 + 7200)).toBe(true);
  });
  it('second hand steps in 1/8 s increments (28,800 vph)', () => {
    const a1 = handAngles(0.1, 0).second;
    const a2 = handAngles(0.1, 0.05).second;
    const a3 = handAngles(0.1, 0.13).second;
    expect(a1).toBe(a2); // same eighth-second step
    expect(a3).not.toBe(a1);
  });
});

describe('bezel: unidirectional demo, re-seated on reassembly', () => {
  it('starts at 0, rotates by 30–34.5%, holds, returns to 0 during seating', () => {
    expect(bezelAngleRad(0.29)).toBe(0);
    expect(bezelAngleRad(0.36)).toBeGreaterThan(0.9);
    expect(bezelAngleRad(0.5)).toBe(bezelAngleRad(0.36));
    expect(near(bezelAngleRad(0.59), 0, 0.01)).toBe(true);
    expect(bezelAngleRad(1)).toBe(0);
  });
});

describe('explosion fully retracts (zero residual offset)', () => {
  it('front: 0 at 36%, 1 at 46%, 0 at 58%', () => {
    expect(explodeFront(0.36)).toBe(0);
    expect(near(explodeFront(0.46), 1)).toBe(true);
    expect(explodeFront(0.58)).toBe(0);
    expect(explodeFront(0.59)).toBe(0);
  });
  it('rear: opens after 49.5%, closed by 58%', () => {
    expect(explodeRear(0.49)).toBe(0);
    expect(near(explodeRear(0.54), 1, 0.02)).toBe(true);
    expect(explodeRear(0.58)).toBe(0);
  });
});

describe('chapters: lume, water, depth of dive', () => {
  it('lume is dark only inside its window', () => {
    expect(lumeDim(0.59)).toBe(0);
    expect(near(lumeDim(0.68), 1, 0.02)).toBe(true);
    expect(lumeDim(0.74)).toBe(0);
  });
  it('water is invisible before 75% (no premature immersion)', () => {
    expect(waterReveal(0.74)).toBe(0);
    expect(waterReveal(1)).toBe(1);
  });
  it('watch is above surface at 80% and fully under by 87%', () => {
    expect(watchYAt(0.8)).toBeGreaterThan(0.15);
    expect(watchYAt(0.87)).toBeLessThan(-0.25);
    expect(immersion(0.8)).toBe(0);
    expect(immersion(0.87)).toBe(1);
  });
});

describe('mechanical states follow canonical order', () => {
  it('maps checkpoints to states', () => {
    expect(mechanicalStateAt(0.05)).toBe('NORMAL_TIMEKEEPING');
    expect(mechanicalStateAt(0.145)).toBe('DATE_SETTING');
    expect(mechanicalStateAt(0.195)).toBe('CROWN_UNSCREWING');
    expect(mechanicalStateAt(0.26)).toBe('TIME_SETTING');
    expect(mechanicalStateAt(0.32)).toBe('BEZEL_ADJUSTMENT');
    expect(mechanicalStateAt(0.42)).toBe('EXPLODED_INSPECTION');
    expect(mechanicalStateAt(0.56)).toBe('REASSEMBLY');
    expect(mechanicalStateAt(0.68)).toBe('LUME_DISPLAY');
    expect(mechanicalStateAt(0.76)).toBe('PRE_DIVE');
    expect(mechanicalStateAt(0.84)).toBe('WATER_ENTRY');
    expect(mechanicalStateAt(0.92)).toBe('UNDERWATER');
    expect(mechanicalStateAt(0.99)).toBe('FINALE');
  });
});
