import { describe, expect, it } from 'vitest';
import { WATER_LEVEL_Y } from '../src/scene/constants';
import { evaluateTimeline, PHASES } from '../src/timeline/masterTimeline';
import { TRANSFORM_MANIFEST } from '../src/scene/transformManifest';

describe('Transform manifest contract (PDF p16)', () => {
  const required = [
    'watchRoot',
    'case',
    'caseback',
    'caseGasket',
    'crystal',
    'cyclops',
    'bezelCarrier',
    'bezelInsert',
    'pip',
    'dial',
    'hourHand',
    'minuteHand',
    'secondsHand',
    'dateDisc',
    'crown',
    'stem',
    'tube',
    'seals',
    'mainplate',
    'calendar',
    'barrel',
    'gearTrain',
    'balance',
    'escapement',
    'bridges',
    'rotor',
    'braceletLinks',
    'clasp',
  ];

  it('contains all 28 required named scene graph nodes', () => {
    const ids = new Set(TRANSFORM_MANIFEST.map((m) => m.nodeId));
    for (const id of required) {
      expect(ids.has(id), `missing node ${id}`).toBe(true);
    }
  });
});

describe('Master timeline mechanical & continuity invariants', () => {
  it('covers 0..1 continuously with no gaps or overlaps', () => {
    expect(PHASES[0].start).toBe(0);
    expect(PHASES[PHASES.length - 1].end).toBe(1);
    for (let i = 1; i < PHASES.length; i++) {
      expect(PHASES[i].start).toBeCloseTo(PHASES[i - 1].end, 6);
    }
  });

  it('keeps the watch strictly dry with zero water effects before pre-dive water reveal', () => {
    for (let p = 0; p < 0.74; p += 0.02) {
      const s = evaluateTimeline(p, { elapsedSeconds: 1.5 });
      expect(s.water.visible).toBe(false);
      expect(s.water.bubbleDensity).toBe(0);
      expect(s.water.splashStrength).toBe(0);
      expect(s.water.underwaterMaskActive).toBe(false);
    }
  });

  it('holds the complete bracelet visibly dry above waterline at pre-dive p=0.80', () => {
    const s = evaluateTimeline(0.8, { elapsedSeconds: 1.0 });
    expect(s.water.visible).toBe(true);
    expect(s.water.bubbleDensity).toBe(0);
    expect(s.water.splashStrength).toBe(0);
    expect(s.water.underwaterMaskActive).toBe(true);
    // Watch center +0.029 minus ~0.0365 bracelet loop = -0.0075 > -0.022 water level!
    expect(s.watchPosition[1] - 0.0365).toBeGreaterThan(WATER_LEVEL_Y + 0.01);
  });

  it('demonstrates discrete date indexing 28 -> 29 -> 30 in Phase 02', () => {
    expect(evaluateTimeline(0.12, { elapsedSeconds: 0 }).mechanical.datePosition).toBeCloseTo(28, 3);
    expect(evaluateTimeline(0.15, { elapsedSeconds: 0 }).mechanical.datePosition).toBeCloseTo(29, 3);
    expect(evaluateTimeline(0.17, { elapsedSeconds: 0 }).mechanical.datePosition).toBeCloseTo(30, 3);
  });

  it('halts seconds and links hour:minute strictly 1:12 during crown time-setting', () => {
    const t0 = evaluateTimeline(0.24, { elapsedSeconds: 2.0 });
    const t1 = evaluateTimeline(0.24, { elapsedSeconds: 9.5 });
    expect(t0.mechanical.secondsHalted).toBe(true);
    expect(t1.mechanical.secondsAngle).toBeCloseTo(t0.mechanical.secondsAngle, 6);

    const a = evaluateTimeline(0.23, { elapsedSeconds: 0 }).mechanical;
    const b = evaluateTimeline(0.275, { elapsedSeconds: 0 }).mechanical;
    const dMin = b.minuteAngle - a.minuteAngle;
    const dHr = b.hourAngle - a.hourAngle;
    expect(dMin).toBeGreaterThan(0.1);
    expect(dHr).toBeCloseTo(dMin / 12, 6);
  });

  it('seals the crown completely before water entry (p >= 0.30)', () => {
    for (let p = 0.3; p <= 1.0; p += 0.02) {
      const s = evaluateTimeline(p, { elapsedSeconds: 1.0 });
      expect(s.mechanical.crownSealed).toBe(true);
      expect(s.mechanical.crownPullOffset).toBe(0);
    }
  });

  it('fully reassembles with zero residual exploded offsets at p=0.59', () => {
    const s = evaluateTimeline(0.59, { elapsedSeconds: 0 });
    expect(s.mechanical.explosionFactor).toBe(0);
    Object.values(s.mechanical.explosionGroups).forEach((v) => {
      expect(v).toBe(0);
    });
  });

  it('emits Chromalight lume only during darkness phase 07', () => {
    expect(evaluateTimeline(0.5, { elapsedSeconds: 0 }).mechanical.lumeIntensity).toBe(0);
    expect(evaluateTimeline(0.68, { elapsedSeconds: 0 }).mechanical.lumeIntensity).toBeGreaterThan(0.9);
    expect(evaluateTimeline(0.85, { elapsedSeconds: 0 }).mechanical.lumeIntensity).toBe(0);
  });

  it('settles bubble-free at p=1.0 finale and is 100% deterministic for reverse seeking', () => {
    const finalA = evaluateTimeline(1.0, { elapsedSeconds: 4.0, freezeAmbient: true });
    expect(finalA.water.bubbleDensity).toBe(0);
    expect(finalA.typography.finaleTitleOpacity).toBe(1);

    // Seeking forward then backward returns bit-identical state
    evaluateTimeline(0.92, { elapsedSeconds: 2.0, freezeAmbient: true });
    const seekBackA = evaluateTimeline(0.44, { elapsedSeconds: 2.0, freezeAmbient: true });
    const seekBackB = evaluateTimeline(0.44, { elapsedSeconds: 2.0, freezeAmbient: true });
    expect(seekBackA).toEqual(seekBackB);
  });
});
