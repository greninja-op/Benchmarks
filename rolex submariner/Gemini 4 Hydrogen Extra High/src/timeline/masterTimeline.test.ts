import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { WATCH_NODES_MANIFEST } from '../config/watchSpec';
import { evaluateTimeline, PHASE_RANGES } from './masterTimeline';

describe('Master Timeline Deterministic Mechanical & Continuity Invariants', () => {
  it('covers normalized range 0..1 continuously across all 11 phases', () => {
    expect(PHASE_RANGES).toHaveLength(11);
    expect(PHASE_RANGES[0]?.start).toBe(0);
    expect(PHASE_RANGES[10]?.end).toBe(1);
    for (let i = 1; i < PHASE_RANGES.length; i++) {
      expect(PHASE_RANGES[i]!.start).toBeCloseTo(PHASE_RANGES[i - 1]!.end, 6);
    }
  });

  it('produces identical state regardless of scroll direction (deterministic reversibility)', () => {
    const forward = [0, 0.06, 0.14, 0.25, 0.32, 0.46, 0.52, 0.67, 0.80, 0.84, 0.91, 1.0];
    const backward = [...forward].reverse();
    const fwdResults = forward.map((p) => evaluateTimeline(p, 12.5, 1, 16 / 9));
    const bwdResults = backward.map((p) => evaluateTimeline(p, 12.5, 1, 16 / 9)).reverse();
    expect(bwdResults).toEqual(fwdResults);
  });

  it('Phase 01 entrance keeps watch below frame at entrance=0, halfway at 0.5, settled at 1', () => {
    const s0 = evaluateTimeline(0, 0, 0);
    const sHalf = evaluateTimeline(0, 0, 0.5);
    const sSettled = evaluateTimeline(0.06, 0, 1);
    expect(s0.watchPosition[1]).toBeLessThan(-0.03);
    expect(sHalf.watchPosition[1]).toBeGreaterThan(s0.watchPosition[1]);
    expect(sHalf.watchPosition[1]).toBeLessThan(0);
    expect(sSettled.watchPosition[1]).toBeCloseTo(0, 5);
    expect(sSettled.waterVisible).toBe(false);
    expect(sSettled.bubbleDensity).toBe(0);
  });

  it('Phase 02 steps date discretely 28 -> 29 -> 30 without premature/continuous cycling', () => {
    expect(evaluateTimeline(0.10, 0, 1).displayedDate).toBe(28);
    expect(evaluateTimeline(0.12, 0, 1).displayedDate).toBe(28);
    expect(evaluateTimeline(0.15, 0, 1).displayedDate).toBe(29);
    expect(evaluateTimeline(0.17, 0, 1).displayedDate).toBe(30);
    expect(evaluateTimeline(0.17, 1000, 1).displayedDate).toBe(30); // elapsed time does not randomly cycle date
    expect(evaluateTimeline(0.14, 0, 1).waterVisible).toBe(false);
  });

  it('Phase 03 unscrews, halts seconds while adjusting linked minute/hour hands (12:1), then reseals', () => {
    const sealedStart = evaluateTimeline(0.18, 5.0, 1);
    const unscrewed = evaluateTimeline(0.212, 5.0, 1);
    const pulled = evaluateTimeline(0.232, 5.0, 1);
    const settingA = evaluateTimeline(0.24, 5.0, 1);
    const settingB = evaluateTimeline(0.265, 5.0, 1);
    const settingClockChange = evaluateTimeline(0.265, 99.0, 1);
    const resealed = evaluateTimeline(0.30, 5.0, 1);

    expect(sealedStart.crownSealed).toBe(true);
    expect(unscrewed.crownSealed).toBe(false);
    expect(unscrewed.crownOutOffset).toBeGreaterThan(0.001);
    expect(pulled.crownOutOffset).toBeGreaterThan(unscrewed.crownOutOffset);

    expect(settingA.secondsHalted).toBe(true);
    expect(settingB.secondsHalted).toBe(true);
    // Elapsed clock changes do NOT tick seconds during TIME_SETTING
    expect(settingClockChange.secondsHandAngleRad).toBe(settingB.secondsHandAngleRad);

    // Linked 12:1 gearing between minute and hour hand
    const deltaMin = settingB.minuteHandAngleRad - settingA.minuteHandAngleRad;
    const deltaHr = settingB.hourHandAngleRad - settingA.hourHandAngleRad;
    expect(Math.abs(deltaMin)).toBeGreaterThan(0.1);
    expect(deltaMin / deltaHr).toBeCloseTo(12, 5);

    expect(resealed.crownSealed).toBe(true);
    expect(resealed.crownOutOffset).toBeCloseTo(0, 6);
    expect(resealed.secondsHalted).toBe(false);
  });

  it('Phase 04 rotates bezel counterclockwise in discrete 120-click increments and resets cleanly before 0.36', () => {
    const b0 = evaluateTimeline(0.30, 0, 1);
    const b1 = evaluateTimeline(0.32, 0, 1);
    const bEnd = evaluateTimeline(0.36, 0, 1);
    expect(b0.bezelAngleRad).toBeCloseTo(0, 6);
    expect(b1.bezelAngleRad).toBeGreaterThan(0); // +Z = CCW
    // Verify discrete 3-degree click quantization
    const clickUnit = (Math.PI * 2) / 120;
    expect(b1.bezelAngleRad % clickUnit).toBeCloseTo(0, 5);
    expect(bEnd.bezelAngleRad).toBeCloseTo(0, 6);
  });

  it('Phase 05-06 explodes cleanly and reassembles to zero residual offset by 0.585', () => {
    const before = evaluateTimeline(0.36, 0, 1);
    const fullFront = evaluateTimeline(0.46, 0, 1);
    const rear = evaluateTimeline(0.52, 0, 1);
    const reassembled = evaluateTimeline(0.585, 0, 1);

    expect(before.explosionFactor).toBe(0);
    expect(fullFront.explosionFactor).toBeGreaterThan(0.95);
    expect(rear.explosionFactor).toBeGreaterThan(0.95);
    expect(reassembled.explosionFactor).toBe(0);
    Object.values(reassembled.layerFactors).forEach((val) => {
      expect(val).toBe(0);
    });
    expect(reassembled.crownSealed).toBe(true);
  });

  it('Phase 07 activates Chromalight lume only during dark phase and keeps seconds moving', () => {
    const bright = evaluateTimeline(0.59, 10, 1);
    const dark = evaluateTimeline(0.67, 10, 1);
    const darkTick = evaluateTimeline(0.67, 11, 1);
    expect(bright.lumeIntensity).toBeCloseTo(0, 3);
    expect(dark.lumeIntensity).toBeGreaterThan(0.9);
    expect(darkTick.secondsHandAngleRad).not.toBe(dark.secondsHandAngleRad);
    expect(dark.waterVisible).toBe(false);
  });

  it('Phase 08 keeps watch completely dry above water plane with visible air gap before p=0.80', () => {
    const preDive = evaluateTimeline(0.80, 0, 1);
    expect(preDive.waterVisible).toBe(true);
    // Watch bottom = watchPosition.y - 0.044 (88mm full bracelet half-height)
    const lowestBraceletY = preDive.watchPosition[1] - 0.044;
    expect(lowestBraceletY).toBeGreaterThan(preDive.waterSurfaceY + 0.01);
    expect(preDive.impactProgress).toBe(0);
    expect(preDive.bubbleDensity).toBe(0);
    expect(preDive.crownSealed).toBe(true);
  });

  it('Phase 09-11 crosses waterline, enters underwater, shows 300m rating, and ends calm & alive', () => {
    const contact = evaluateTimeline(0.82, 0, 1);
    const partial = evaluateTimeline(0.84, 0, 1);
    const immersed = evaluateTimeline(0.87, 0, 1);
    const depth = evaluateTimeline(0.91, 0, 1);
    const finale = evaluateTimeline(1.0, 0, 1);
    const finaleTick = evaluateTimeline(1.0, 2.0, 1);

    expect(contact.watchPosition[1] - 0.044).toBeCloseTo(contact.waterSurfaceY, 3);
    expect(partial.watchPosition[1]).toBeGreaterThan(partial.waterSurfaceY - 0.01);
    expect(partial.watchPosition[1] - 0.044).toBeLessThan(partial.waterSurfaceY);
    expect(immersed.watchPosition[1] + 0.044).toBeLessThan(immersed.waterSurfaceY - 0.015);
    expect(depth.watchPosition[1] + 0.044).toBeLessThan(depth.waterSurfaceY - 0.04);
    expect(finale.watchPosition[1] + 0.044).toBeLessThan(finale.waterSurfaceY - 0.08);
    expect(depth.depthRatingOpacity).toBeGreaterThan(0.8);
    expect(finale.finaleTitleOpacity).toBeGreaterThan(0.9);
    expect(finale.bubbleDensity).toBe(0);
    expect(finaleTick.secondsHandAngleRad).not.toBe(finale.secondsHandAngleRad);
  });

  it('Reproduces 8 beats per second motion on the seconds hand', () => {
    const s0 = evaluateTimeline(0.06, 0.0, 1);
    const sHalfStep = evaluateTimeline(0.06, 0.05, 1);
    const sOneStep = evaluateTimeline(0.06, 0.13, 1);
    expect(sHalfStep.secondsHandAngleRad).toBe(s0.secondsHandAngleRad);
    expect(sOneStep.secondsHandAngleRad).not.toBe(s0.secondsHandAngleRad);
  });

  it('Maintains monotonic axial explosion separation between rear and front watch assemblies', () => {
    const zOrder = [
      WATCH_NODES_MANIFEST.caseback.explodedOffset[2],
      WATCH_NODES_MANIFEST.caseGasket.explodedOffset[2],
      WATCH_NODES_MANIFEST.case.explodedOffset[2],
      WATCH_NODES_MANIFEST.rotor.explodedOffset[2],
      WATCH_NODES_MANIFEST.bridges.explodedOffset[2],
      WATCH_NODES_MANIFEST.balance.explodedOffset[2],
      WATCH_NODES_MANIFEST.gearTrain.explodedOffset[2],
      WATCH_NODES_MANIFEST.mainplate.explodedOffset[2],
      WATCH_NODES_MANIFEST.calendar.explodedOffset[2],
      WATCH_NODES_MANIFEST.dateDisc.explodedOffset[2],
      WATCH_NODES_MANIFEST.dial.explodedOffset[2],
      WATCH_NODES_MANIFEST.secondsHand.explodedOffset[2],
      WATCH_NODES_MANIFEST.bezelCarrier.explodedOffset[2],
      WATCH_NODES_MANIFEST.crystal.explodedOffset[2],
    ];
    for (let i = 1; i < zOrder.length; i++) {
      expect(zOrder[i]!).toBeGreaterThan(zOrder[i - 1]!);
    }
  });

  it('Confines bloom & lume strictly away from dry studio and pre-dive phases', () => {
    for (const p of [0.0, 0.06, 0.14, 0.26, 0.32, 0.46, 0.52, 0.75, 0.80, 0.84]) {
      const ev = evaluateTimeline(p, 1.25, 1);
      expect(ev.lumeIntensity).toBe(0);
      expect(ev.bloomIntensity).toBe(0);
    }
  });

  it('Orbits rear architecture clearly toward camera in Phase 06 and hides caption before p=0.87', () => {
    const rear = evaluateTimeline(0.525, 0, 1);
    const q = new THREE.Quaternion(...rear.watchQuaternion);
    const rearNormal = new THREE.Vector3(0, 0, -1).applyQuaternion(q);
    // Rear -Z normal must face noticeably toward +Z camera (> 40 deg off edge-on)
    expect(rearNormal.z).toBeGreaterThan(0.60);

    const p87 = evaluateTimeline(0.87, 0, 1);
    expect(p87.chapterCardOpacity).toBe(0);

    // Crown pushed & screwed down by p=0.285 and annotations retract across rear orbit p=0.49
    expect(evaluateTimeline(0.285, 0, 1).crownSealed).toBe(true);
    expect(evaluateTimeline(0.49, 0, 1).annotationsOpacity).toBe(0);
    expect(evaluateTimeline(0.525, 0, 1).annotationsOpacity).toBeGreaterThan(0.95);
  });

  it('Halts seconds smoothly at the active clock reading without teleporting backward/forward', () => {
    const tBefore = 15.375;
    const pre = evaluateTimeline(0.231, tBefore, 1, 16 / 9, tBefore);
    const entered = evaluateTimeline(0.232, tBefore, 1, 16 / 9, tBefore);
    const held = evaluateTimeline(0.255, tBefore + 8.0, 1, 16 / 9, tBefore);
    const exited = evaluateTimeline(0.269, tBefore, 1, 16 / 9, tBefore);

    expect(pre.secondsHalted).toBe(false);
    expect(entered.secondsHalted).toBe(true);
    expect(entered.secondsHandAngleRad).toBeCloseTo(pre.secondsHandAngleRad, 10);
    expect(held.secondsHandAngleRad).toBeCloseTo(pre.secondsHandAngleRad, 10);
    expect(exited.secondsHalted).toBe(false);
    expect(exited.secondsHandAngleRad).toBeCloseTo(pre.secondsHandAngleRad, 10);
  });

  it('Contains all 28 required PDF page 16 model nodes and normalized quaternions across 0..1', () => {
    const required = [
      'watchRoot','case','caseback','caseGasket','crystal','cyclops','bezelCarrier','bezelInsert',
      'pip','dial','hourHand','minuteHand','secondsHand','dateDisc','crown','stem','tube','seals',
      'mainplate','calendar','barrel','gearTrain','balance','escapement','bridges','rotor',
      'braceletLinks','clasp',
    ] as const;
    for (const id of required) {
      expect(WATCH_NODES_MANIFEST[id]).toBeDefined();
    }
    for (let i = 0; i <= 100; i++) {
      const ev = evaluateTimeline(i / 100, 1.25, 1, 16 / 9);
      const qNorm = Math.hypot(...ev.watchQuaternion);
      expect(qNorm).toBeCloseTo(1, 5);
      expect(Number.isFinite(ev.cameraFov)).toBe(true);
      expect(Number.isFinite(ev.exposure)).toBe(true);
    }
  });
});
