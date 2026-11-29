import { describe, expect, it } from 'vitest';
import { evaluateMechanicalState } from '../src/timeline/mechanicalState';
import { evaluateMasterTimeline } from '../src/timeline/masterTimeline';
import { COMPONENT_MANIFEST, WATCH_SPECS, type WatchNodeId } from '../src/watch/watchManifest';

describe('Submariner 126613LB Deterministic Mechanical & Timeline Verification', () => {
  it('models real-world case diameter 41mm (0.041m) and defines all 28 required nodes', () => {
    expect(WATCH_SPECS.caseDiameter).toBe(0.041);
    const requiredNodes: WatchNodeId[] = [
      'watchRoot', 'case', 'caseback', 'caseGasket', 'crystal', 'cyclops',
      'bezelCarrier', 'bezelInsert', 'pip', 'dial', 'hourHand', 'minuteHand',
      'secondsHand', 'dateDisc', 'crown', 'stem', 'tube', 'seals', 'mainplate',
      'calendar', 'barrel', 'gearTrain', 'balance', 'escapement', 'bridges',
      'rotor', 'braceletLinks', 'clasp',
    ];
    for (const node of requiredNodes) {
      expect(COMPONENT_MANIFEST[node]).toBeDefined();
    }
  });

  it('maintains 8 ticks/sec continuous seconds hand in normal mode and halts ONLY during TIME_SETTING', () => {
    const t0 = evaluateMechanicalState(0.06, 0);
    const t1 = evaluateMechanicalState(0.06, 0.125); // 1/8th second
    expect(t0.secondsHalted).toBe(false);
    expect(t1.secondsAngle).not.toBe(t0.secondsAngle);

    // During TIME_SETTING (p=0.255), seconds MUST halt
    const set0 = evaluateMechanicalState(0.255, 0);
    const set1 = evaluateMechanicalState(0.255, 5.0);
    expect(set0.state).toBe('TIME_SETTING');
    expect(set0.secondsHalted).toBe(true);
    expect(set1.secondsAngle).toBe(set0.secondsAngle);
  });

  it('indexes physical date disc discretely 28 -> 29 -> 30 without morphing', () => {
    const p12 = evaluateMechanicalState(0.12, 0);
    const p148 = evaluateMechanicalState(0.148, 0);
    const p17 = evaluateMechanicalState(0.17, 0);
    expect(p12.displayedDate).toBe(28);
    expect(p148.displayedDate).toBe(29);
    expect(p17.displayedDate).toBe(30);
    expect(p148.dateDiscAngle).toBeGreaterThan(p12.dateDiscAngle);
    expect(p17.dateDiscAngle).toBeGreaterThan(p148.dateDiscAngle);
  });

  it('preserves strict 12:1 minute-to-hour hand gearing during crown time setting and seals crown before dive', () => {
    const before = evaluateMechanicalState(0.23, 0);
    const after = evaluateMechanicalState(0.275, 0);
    const dMin = after.minuteAngle - before.minuteAngle;
    const dHour = after.hourAngle - before.hourAngle;
    expect(Math.abs(dMin)).toBeGreaterThan(0.5);
    expect(dMin / dHour).toBeCloseTo(12, 4);

    // Crown must be 100% sealed after Phase 3 and strictly before water entry
    for (const p of [0.30, 0.59, 0.75, 0.80, 0.84, 0.92, 1.0]) {
      const s = evaluateMechanicalState(p, 0);
      expect(s.crownSealed).toBe(true);
      expect(s.crownAxialOffset).toBe(0);
    }
  });

  it('rotates bezel counterclockwise independently in Phase 4 and returns to 0 alignment for engineering', () => {
    const bMid = evaluateMechanicalState(0.325, 0);
    expect(bMid.bezelAngle).toBeGreaterThan(0); // Positive Z rotation = CCW
    const bAfter = evaluateMechanicalState(0.36, 0);
    expect(bAfter.bezelAngle).toBe(0);
  });

  it('explodes cleanly in Phases 5-6 and reassembles with EXACT zero residual offset by p=0.59', () => {
    const exp = evaluateMechanicalState(0.46, 0);
    expect(exp.explosionFactor).toBeGreaterThan(0.95);
    expect(exp.componentExplodeOffsets.crystal[2]).toBeGreaterThan(0.04);
    expect(exp.componentExplodeOffsets.caseback[2]).toBeLessThan(-0.03);

    const reassembled = evaluateMechanicalState(0.59, 0);
    expect(reassembled.explosionFactor).toBe(0);
    for (const key of Object.keys(reassembled.componentExplodeOffsets) as WatchNodeId[]) {
      const [ox, oy, oz] = reassembled.componentExplodeOffsets[key];
      expect(ox).toBe(0);
      expect(oy).toBe(0);
      expect(oz).toBe(0);
    }
  });

  it('confines Chromalight lume strictly to Phase 7 and keeps watch 100% DRY before p=0.80', () => {
    expect(evaluateMechanicalState(0.46, 0).lumeIntensity).toBe(0);
    expect(evaluateMechanicalState(0.68, 0).lumeIntensity).toBeGreaterThan(0.95);
    expect(evaluateMechanicalState(0.76, 0).lumeIntensity).toBe(0);

    // Strictly ZERO splashes, droplets, bubbles, or immersion for all p <= 0.80
    for (let p = 0; p <= 0.80; p += 0.04) {
      const s = evaluateMechanicalState(p, 2.0);
      expect(s.immersionFraction).toBe(0);
      expect(s.splashIntensity).toBe(0);
      expect(s.bubbleDensity).toBe(0);
    }

    // Dry pre-dive air gap check at p=0.798: watch lowest bracelet (~watchPos.y - 0.034) is strictly ABOVE waterSurfaceY
    const preDivePose = evaluateMasterTimeline(0.798, 1, 'desktop');
    const lowestWatchPointY = preDivePose.watchPos[1] - 0.034;
    expect(lowestWatchPointY).toBeGreaterThan(preDivePose.environment.waterSurfaceY);
  });

  it('produces impact splash & immersion across 80-87%, dissipates all bubbles by settled 100% finale, and is 100% reversible', () => {
    const impact = evaluateMechanicalState(0.842, 0);
    expect(impact.immersionFraction).toBeGreaterThan(0.2);
    expect(impact.immersionFraction).toBeLessThan(0.9);
    expect(impact.splashIntensity).toBeGreaterThan(0.5);

    const finale = evaluateMechanicalState(1.0, 12.5);
    expect(finale.immersionFraction).toBe(1);
    expect(finale.bubbleDensity).toBe(0); // Settled finale has ZERO distracting bubbles!
    expect(finale.causticsIntensity).toBeGreaterThan(0.9);

    // Determinism / reverse scrolling check
    const fwd = evaluateMechanicalState(0.42, 3.5);
    const rev = evaluateMechanicalState(0.42, 3.5);
    expect(rev).toEqual(fwd);
  });
});
