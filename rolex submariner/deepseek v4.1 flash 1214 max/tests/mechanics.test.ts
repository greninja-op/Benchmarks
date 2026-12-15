import { describe, expect, it } from 'vitest';
import {
  BASE_CLOCK_SECONDS,
  CLICKS_PER_REVOLUTION,
  START_DATE,
  bezelStateAt,
  clockAngles,
  crownStateAt,
  dateStateAt,
  dateWheelAngleAt,
  formatClock,
  frontLayerFactor,
  lumeLevelAt,
  rearLayerFactor,
  secondsRunningAt,
  stateAt,
  waterMixAt,
  watchCenterYAt,
} from '../src/timeline/mechanics';
import { CHECKPOINTS, PHASES, phaseAt, phasePresence } from '../src/timeline/phases';

const TAU = Math.PI * 2;
const near = (a: number, b: number, eps = 1e-6) => Math.abs(a - b) <= eps;

describe('phase timeline', () => {
  it('covers the full scroll range with contiguous, ordered phases', () => {
    expect(PHASES[0].start).toBe(0);
    expect(PHASES[PHASES.length - 1].end).toBe(1);
    for (let i = 1; i < PHASES.length; i += 1) {
      expect(PHASES[i].start).toBeCloseTo(PHASES[i - 1].end, 10);
    }
    for (let i = 0; i < 101; i += 1) {
      const phase = phaseAt(i / 100);
      expect(phase.start).toBeLessThanOrEqual(i / 100 + 1e-9);
      expect(phase.end).toBeGreaterThanOrEqual(i / 100 - 1e-9);
    }
  });

  it('has non-decreasing checkpoints that stay inside their phase', () => {
    const ps = CHECKPOINTS.map(checkpoint => checkpoint.p);
    for (let i = 1; i < ps.length; i += 1) expect(ps[i]).toBeGreaterThanOrEqual(ps[i - 1]);
    for (const phase of PHASES) {
      for (const checkpoint of phase.checkpoints) {
        expect(checkpoint.p).toBeGreaterThanOrEqual(phase.start - 1e-9);
        expect(checkpoint.p).toBeLessThanOrEqual(phase.end + 1e-9);
      }
    }
  });

  it('hands copy over at the boundary without overlapping panels', () => {
    for (let i = 0; i < PHASES.length - 1; i += 1) {
      const a = PHASES[i];
      const b = PHASES[i + 1];
      const boundary = a.end;
      expect(phasePresence(boundary - 0.009, a).opacity).toBeGreaterThan(0.5);
      // The pre-dive -> impact hand-off deliberately holds the dry tableau and
      // brings "The crossing." in only once the watch reaches the water.
      expect(phasePresence(boundary + 0.016, b).opacity).toBeGreaterThan(0.5);
      expect(phasePresence(boundary, a).opacity + phasePresence(boundary, b).opacity).toBeLessThan(1.05);
    }
  });
});

describe('mechanical state machine', () => {
  it('maps the canonical checkpoints to the expected states', () => {
    expect(stateAt(0.06)).toBe('NORMAL_TIMEKEEPING');
    expect(stateAt(0.14)).toBe('DATE_SETTING');
    expect(stateAt(0.21)).toBe('CROWN_UNSCREWING');
    expect(stateAt(0.26)).toBe('TIME_SETTING');
    expect(stateAt(0.32)).toBe('BEZEL_ADJUSTMENT');
    expect(stateAt(0.46)).toBe('EXPLODED_INSPECTION');
    expect(stateAt(0.52)).toBe('EXPLODED_INSPECTION');
    expect(stateAt(0.57)).toBe('REASSEMBLY');
    expect(stateAt(0.67)).toBe('LUME_DISPLAY');
    expect(stateAt(0.79)).toBe('PRE_DIVE');
    expect(stateAt(0.80)).toBe('WATER_ENTRY');
    expect(stateAt(0.84)).toBe('WATER_ENTRY');
    expect(stateAt(0.90)).toBe('UNDERWATER');
    expect(stateAt(0.99)).toBe('FINALE');
  });
});

describe('date disc', () => {
  it('starts at 28 and holds 30 after the demonstration window', () => {
    for (const p of [0, 0.06, 0.1, 0.12]) {
      expect(dateStateAt(p).day).toBe(START_DATE);
    }
    for (const p of [0.17, 0.2, 0.5, 1]) expect(dateStateAt(p).day).toBe(30);
  });

  it('indexes 28 -> 29 -> 30 and holds 30', () => {
    expect(dateStateAt(0.14).day).toBe(29);
    expect(dateStateAt(0.16).day).toBe(30);
    expect(dateStateAt(0.18).day).toBe(30);
    expect(dateStateAt(0.99).day).toBe(30);
  });

  it('rotates rigidly by one 31-day step per day', () => {
    const step = TAU / 31;
    expect(dateWheelAngleAt(0.06)).toBeCloseTo(-((START_DATE - 1) * step), 6);
    expect(dateWheelAngleAt(0.16)).toBeCloseTo(-((START_DATE + 1) * step), 6);
  });
});

describe('crown', () => {
  it('is sealed at rest and returns to sealed after the demonstration', () => {
    expect(crownStateAt(0.06).extensionMm).toBeCloseTo(0, 6);
    expect(crownStateAt(0.06).sealed).toBe(true);
    expect(crownStateAt(0.32).extensionMm).toBeCloseTo(0, 6);
    expect(crownStateAt(0.32).sealed).toBe(true);
  });

  it('unscrews 1.4 mm then pulls a further 3.2 mm', () => {
    expect(crownStateAt(0.21).extensionMm).toBeGreaterThan(1.3);
    expect(crownStateAt(0.21).extensionMm).toBeLessThan(1.5);
    expect(crownStateAt(0.26).extensionMm).toBeGreaterThan(4.5);
    expect(crownStateAt(0.26).extensionMm).toBeLessThan(4.7);
  });

  it('stops the seconds only while the crown is out', () => {
    expect(secondsRunningAt(0.06)).toBe(true);
    expect(secondsRunningAt(0.24)).toBe(false);
    expect(secondsRunningAt(0.26)).toBe(false);
    expect(secondsRunningAt(0.3)).toBe(true);
  });

  it('advances the hands by 30 minutes during setting and holds the new time', () => {
    expect(crownStateAt(0.23).setOffsetMinutes).toBeCloseTo(0, 4);
    expect(crownStateAt(0.27).setOffsetMinutes).toBeCloseTo(30, 1);
    expect(crownStateAt(0.3).setOffsetMinutes).toBeCloseTo(30, 1);
    expect(crownStateAt(1).setOffsetMinutes).toBeCloseTo(30, 1);
  });
});

describe('bezel', () => {
  it('advances monotonically in discrete stages and completes a full turn', () => {
    let previous = -1;
    for (let i = 0; i <= 400; i += 1) {
      const { angle } = bezelStateAt(i / 400);
      expect(angle).toBeGreaterThanOrEqual(previous - 1e-9);
      previous = angle;
    }
    const end = bezelStateAt(0.36).angle;
    expect(end).toBeCloseTo(TAU, 3);
  });

  it('uses 120 clicks per revolution', () => {
    expect(CLICKS_PER_REVOLUTION).toBe(120);
    expect(bezelStateAt(0.32).clicks).toBeGreaterThan(0);
    expect(bezelStateAt(0.32).clicks).toBeLessThanOrEqual(8);
  });
});

describe('clock', () => {
  it('steps the seconds hand in eight beats per second', () => {
    const a = clockAngles(BASE_CLOCK_SECONDS + 0.01);
    const b = clockAngles(BASE_CLOCK_SECONDS + 0.02);
    const c = clockAngles(BASE_CLOCK_SECONDS + 0.9);
    expect(a.seconds).toBeCloseTo(b.seconds, 9);
    expect(c.seconds).not.toBeCloseTo(a.seconds, 3);
  });

  it('keeps minute and hour hands consistent with the same clock', () => {
    const total = BASE_CLOCK_SECONDS + 30 * 60;
    const angles = clockAngles(total);
    const minuteOfHour = -(((total % 3600) / 60) * (TAU / 60));
    expect(angles.minute).toBeCloseTo(minuteOfHour, 6);
    expect(angles.hour).toBeCloseTo(-(((total % 43200) / 43200) * TAU), 6);
  });

  it('formats the canonical 10:10:30 base time', () => {
    expect(formatClock(BASE_CLOCK_SECONDS)).toBe('10:10:30');
  });
});

describe('lume, explosion and water', () => {
  it('ramps lume up in the dark chapter and fades before the dive', () => {
    expect(lumeLevelAt(0.59)).toBeCloseTo(0, 6);
    expect(lumeLevelAt(0.67)).toBeGreaterThan(0.95);
    expect(lumeLevelAt(0.7)).toBeGreaterThan(0.95);
    expect(lumeLevelAt(0.75)).toBeCloseTo(0, 6);
  });

  it('seats every front and rear layer at the start and end of the inspection', () => {
    for (const order of [0, 0.2, 0.58, 0.64, 0.74, 1]) {
      expect(frontLayerFactor(0.36, order)).toBeCloseTo(0, 6);
      expect(frontLayerFactor(0.59, order)).toBeCloseTo(0, 6);
      expect(rearLayerFactor(0.36, order)).toBeCloseTo(0, 6);
      expect(rearLayerFactor(0.59, order)).toBeCloseTo(0, 6);
    }
    expect(frontLayerFactor(0.46, 0)).toBeGreaterThan(0.9);
    expect(rearLayerFactor(0.52, 1)).toBeGreaterThan(0.9);
  });

  it('keeps the watch dry above the surface and submerged after entry', () => {
    expect(waterMixAt(0.79)).toBeCloseTo(0, 6);
    expect(waterMixAt(0.9)).toBeGreaterThan(0.9);
    expect(watchCenterYAt(0.8)).toBeGreaterThan(0.1);
    expect(watchCenterYAt(0.9)).toBeLessThan(0);
  });
});
