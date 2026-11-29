import { describe, expect, it } from "vitest";
import { createMechanicalSample, sampleMechanics } from "../src/core/mechanics";
import { DEG } from "../src/three/spec";

const at = (p: number, clock = 12.5) => sampleMechanics(p, clock, createMechanicalSample());

describe("mechanical behaviour", () => {
  it("runs the seconds hand continuously in normal timekeeping", () => {
    const a = at(0.05, 10);
    const b = at(0.05, 10.25);
    expect(a.secondsRunning).toBe(1);
    expect(b.secondsAngle).not.toBe(a.secondsAngle);
  });

  it("moves the seconds hand in eight discrete beats per second", () => {
    const angles = new Set<number>();
    for (let i = 0; i < 8; i++) angles.add(at(0.05, 20 + i / 8).secondsAngle);
    // 8 beats span one second -> 8 distinct positions plus wrap
    expect(angles.size).toBe(8);
    for (const a of angles) {
      const beats = Math.round((-a / (0.75 * DEG)) % 8);
      expect(beats).toBeGreaterThanOrEqual(0);
    }
  });

  it("stops the seconds while the crown is in the setting position", () => {
    expect(at(0.26, 10).secondsRunning).toBe(0);
    expect(at(0.26, 25).secondsRunning).toBe(0);
    expect(at(0.3, 10).secondsRunning).toBe(1);
  });

  it("links hour and minute hands during the time-setting demonstration", () => {
    const before = at(0.23);
    const after = at(0.27);
    const minuteDelta = (after.minuteAngle - before.minuteAngle) / DEG;
    const hourDelta = (after.hourAngle - before.hourAngle) / DEG;
    // hour hand advances 1/12 of the minute hand
    expect(Math.abs(hourDelta - minuteDelta / 12)).toBeLessThan(0.001);
    expect(after.setOffsetMinutes).toBeGreaterThan(30);
  });

  it("indexes the date discretely 28 -> 29 -> 30 without morphing", () => {
    const at28 = at(0.1);
    const at29 = at(0.15);
    const at30 = at(0.17);
    expect(at28.dateValue).toBe(28);
    expect(at29.dateValue).toBe(29);
    expect(at30.dateValue).toBe(30);
    // disc rotation is a rigid rotation of the same wheel: advancing one day
    // rotates the wheel by exactly one 31st (negative = forward indexing)
    const step = (at29.dateAngle - at28.dateAngle) / ((Math.PI * 2) / 31);
    expect(step).toBeGreaterThan(-1.02);
    expect(step).toBeLessThan(-0.98);
    // and the date does not move during ordinary timekeeping
    expect(at(0.1).dateAngle).toBe(at(0.05).dateAngle);
    expect(at(0.6).dateAngle).toBe(at(0.17).dateAngle);
  });

  it("rotates the bezel in discrete unidirectional clicks and reseats exactly", () => {
    const angles = [at(0.302), at(0.312), at(0.321), at(0.331), at(0.34)].map((m) => m.bezelAngle);
    expect(angles[0]).toBe(0);
    for (let i = 1; i < angles.length; i++) expect(angles[i]!).toBeGreaterThanOrEqual(angles[i - 1]!);
    expect(at(0.58).bezelAngle).toBe(0);
    // exactly three 6° clicks
    expect(Math.abs(angles[angles.length - 1]! / DEG - 18)).toBeLessThan(0.01);
  });

  it("seals the crown before water entry", () => {
    for (const p of [0.72, 0.8, 0.87, 0.95, 1]) {
      expect(at(p).crownPull, `crown at ${p}`).toBe(0);
    }
    expect(at(0.23).crownPull).toBeGreaterThan(0.9);
  });

  it("stops the movement animation while exploded and resumes after reassembly", () => {
    expect(at(0.3).run).toBe(1);
    expect(at(0.46).run).toBeLessThan(0.01);
    expect(at(0.58).run).toBeGreaterThan(0.5);
  });
});
