import { describe, it, expect } from 'vitest';
import { evaluateTimeline } from '../src/utils/timelineController';

describe('Project Submariner Timeline Controller', () => {
  it('evaluates Phase 1 (0-10%) correctly', () => {
    const s0 = evaluateTimeline(0.0);
    expect(s0.phaseIndex).toBe(1);
    expect(s0.mechanicalState).toBe('NORMAL_TIMEKEEPING');
    expect(s0.crownUnscrew).toBe(0);

    const s6 = evaluateTimeline(0.06);
    expect(s6.phaseIndex).toBe(1);
    expect(s6.watch.position[1]).toBeCloseTo(0.0, 3);
  });

  it('evaluates Phase 2 Date setting (10-18%) correctly', () => {
    const s10 = evaluateTimeline(0.10);
    expect(s10.dateNumber).toBe(28);

    const s14 = evaluateTimeline(0.14);
    expect(s14.dateNumber).toBe(28); // or transitioning

    const s15 = evaluateTimeline(0.15);
    expect(s15.dateNumber).toBe(29);

    const s17 = evaluateTimeline(0.17);
    expect(s17.dateNumber).toBe(30);
  });

  it('evaluates Phase 3 Crown and Time adjustment (18-30%)', () => {
    const s22 = evaluateTimeline(0.22);
    expect(s22.crownUnscrew).toBe(1.0);

    const s25 = evaluateTimeline(0.25);
    expect(s25.secondsStopped).toBe(true);
    expect(s25.crownPull).toBe(1.0);
    expect(s25.handTimeOffset).toBeGreaterThan(0);

    const s30 = evaluateTimeline(0.30);
    expect(s30.secondsStopped).toBe(false);
    expect(s30.crownPull).toBe(0);
    expect(s30.crownUnscrew).toBe(0);
  });

  it('evaluates Phase 4 Bezel discrete click rotation (30-36%)', () => {
    const s30 = evaluateTimeline(0.30);
    expect(s30.bezelRotation).toBe(0);

    const s33 = evaluateTimeline(0.33);
    expect(s33.bezelRotation).toBeLessThan(0); // Rotates counterclockwise

    const s36 = evaluateTimeline(0.36);
    expect(s36.environment.envType).toBe('engineeringWhite');
  });

  it('evaluates Phase 5 and 6 Exploded views and reassembly (36-59%)', () => {
    const s46 = evaluateTimeline(0.46);
    expect(s46.explodedOffsets.crystal).toBeGreaterThan(0.03);
    expect(s46.explodedOffsets.dial).toBeGreaterThan(0.004);

    const s52 = evaluateTimeline(0.52);
    expect(s52.explodedOffsets.caseback).toBeLessThan(-0.02);

    // Reassembly at 59% must restore all offsets to zero
    const s59 = evaluateTimeline(0.59);
    expect(s59.explodedOffsets.crystal).toBe(0);
    expect(s59.explodedOffsets.caseback).toBe(0);
    expect(s59.explodedOffsets.dial).toBe(0);
  });

  it('evaluates Phase 7 Chromalight (59-72%)', () => {
    const s67 = evaluateTimeline(0.67);
    expect(s67.environment.lumeIntensity).toBeGreaterThan(0.9);
    expect(s67.environment.bgColor).toBe('#02060A');
    expect(s67.secondsStopped).toBe(false); // seconds hand moves in dark
  });

  it('evaluates Phase 8 Dry pre-dive (72-80%) - watch must be dry above water', () => {
    const s80 = evaluateTimeline(0.80);
    expect(s80.waterTransition.submergedFraction).toBe(0);
    expect(s80.watch.position[1]).toBeGreaterThan(s80.environment.waterLevel);
    expect(s80.crownUnscrew).toBe(0); // crown sealed
  });

  it('evaluates Phase 9 Water impact (80-87%)', () => {
    const s84 = evaluateTimeline(0.84);
    expect(s84.waterTransition.splashIntensity).toBeGreaterThan(0);
    expect(s84.waterTransition.submergedFraction).toBeGreaterThan(0);

    const s87 = evaluateTimeline(0.87);
    expect(s87.waterTransition.submergedFraction).toBe(1.0);
  });

  it('evaluates Phase 10 Underwater Depth (87-95%)', () => {
    const s90 = evaluateTimeline(0.90);
    expect(s90.environment.envType).toBe('deepOcean');
    expect(s90.typography.depthRatingOpacity).toBeGreaterThan(0.5);
  });

  it('evaluates Phase 11 Final Signature (95-100%)', () => {
    const s100 = evaluateTimeline(1.0);
    expect(s100.phaseIndex).toBe(11);
    expect(s100.typography.finalTitleOpacity).toBeGreaterThan(0.8);
    expect(s100.watch.rotation).toEqual([0, 0, 0]); // upright
  });
});
