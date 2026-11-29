import { describe, expect, it } from "vitest";
import {
  CHECKPOINTS,
  CHAPTERS,
  PHASES,
  createCameraSample,
  createEnvironmentSample,
  createWatchPose,
  phaseAt,
  sampleAssembly,
  sampleCamera,
  sampleEnvironment,
  sampleWatchPose,
} from "../src/core/timeline";
import { mechanicalStateName } from "../src/core/mechanics";

const close = (a: number, b: number, tolerance = 1e-6) => expect(Math.abs(a - b)).toBeLessThanOrEqual(tolerance);

describe("master timeline", () => {
  it("uses contiguous, non-overlapping phases covering 0..1", () => {
    expect(PHASES[0]!.start).toBe(0);
    expect(PHASES[PHASES.length - 1]!.end).toBe(1);
    for (let i = 1; i < PHASES.length; i++) {
      close(PHASES[i]!.start, PHASES[i - 1]!.end);
    }
  });

  it("maps progress to the canonical phase at every boundary", () => {
    expect(phaseAt(0).id).toBe("arrival");
    expect(phaseAt(0.1).id).toBe("date");
    expect(phaseAt(0.18).id).toBe("crown");
    expect(phaseAt(0.3).id).toBe("bezel");
    expect(phaseAt(0.36).id).toBe("front-explosion");
    expect(phaseAt(0.49).id).toBe("rear-reassembly");
    expect(phaseAt(0.59).id).toBe("chromalight");
    expect(phaseAt(0.72).id).toBe("pre-dive");
    expect(phaseAt(0.8).id).toBe("impact");
    expect(phaseAt(0.87).id).toBe("depth");
    expect(phaseAt(0.95).id).toBe("finale");
    expect(phaseAt(1).id).toBe("finale");
  });

  it("is deterministic: identical progress yields identical camera + watch pose", () => {
    for (const p of [0, 0.06, 0.14, 0.26, 0.36, 0.46, 0.52, 0.67, 0.8, 0.84, 0.9, 1]) {
      const a = sampleCamera(p, createCameraSample());
      const b = sampleCamera(p, createCameraSample());
      expect([a.position.x, a.position.y, a.position.z, a.target.x, a.target.y, a.target.z, a.fov]).toEqual([
        b.position.x,
        b.position.y,
        b.position.z,
        b.target.x,
        b.target.y,
        b.target.z,
        b.fov,
      ]);
      const wa = sampleWatchPose(p, createWatchPose());
      const wb = sampleWatchPose(p, createWatchPose());
      expect([wa.position.x, wa.position.y, wa.position.z, wa.rx, wa.ry, wa.rz]).toEqual([
        wb.position.x,
        wb.position.y,
        wb.position.z,
        wb.rx,
        wb.ry,
        wb.rz,
      ]);
    }
  });

  it("keeps the camera a safe distance from the watch at every checkpoint", () => {
    for (const checkpoint of CHECKPOINTS) {
      const cam = sampleCamera(checkpoint.p, createCameraSample());
      const distance = cam.position.distanceTo(cam.target);
      expect(distance, `${checkpoint.id} camera distance`).toBeGreaterThan(0.02);
      expect(Number.isFinite(distance)).toBe(true);
    }
  });

  it("assembles exactly at rest and separates at the engineering checkpoints", () => {
    const at = (p: number) => sampleAssembly(p, { frontOpen: 0, rearOpen: 0, spread: 0 });
    expect(at(0.2).frontOpen).toBe(0);
    expect(at(0.2).rearOpen).toBe(0);
    expect(at(0.46).frontOpen).toBeGreaterThan(0.98);
    expect(at(0.52).rearOpen).toBeGreaterThan(0.8);
    expect(at(0.58).frontOpen).toBe(0);
    expect(at(0.58).rearOpen).toBe(0);
    expect(at(1).spread).toBe(0);
  });

  it("never enables water before the pre-dive phase", () => {
    const env = createEnvironmentSample();
    for (const p of [0, 0.1, 0.18, 0.3, 0.36, 0.46, 0.52, 0.59, 0.67, 0.72]) {
      sampleEnvironment(p, env);
      expect(env.waterVisible, `water at ${p}`).toBe(0);
    }
    sampleEnvironment(0.8, env);
    expect(env.waterVisible).toBeGreaterThan(0.9);
    sampleEnvironment(1, env);
    expect(env.underwater).toBeGreaterThan(0.9);
  });

  it("keeps the crown sealed before the dive and the watch at final depth", () => {
    const pose = createWatchPose();
    sampleWatchPose(0.8, pose);
    expect(pose.position.y).toBeGreaterThan(0.04);
    sampleWatchPose(0.87, pose);
    expect(pose.position.y).toBeLessThan(-0.04);
    sampleWatchPose(1, pose);
    close(pose.position.y, -0.1, 1e-9);
    expect(pose.ry).toBe(0);
    expect(pose.rx).toBe(0);
  });

  it("has chapter copy and visibility windows for all eleven chapters", () => {
    expect(CHAPTERS).toHaveLength(11);
    for (const chapter of CHAPTERS) {
      expect(chapter.title.length).toBeGreaterThan(2);
      expect(chapter.visible[0]).toBeLessThan(chapter.visible[1]!);
      expect(chapter.visible[2]).toBeLessThan(chapter.visible[3]!);
    }
  });

  it("names mechanical states in canonical order", () => {
    expect(mechanicalStateName(0.05)).toBe("NORMAL_TIMEKEEPING");
    expect(mechanicalStateName(0.14)).toBe("DATE_SETTING");
    expect(mechanicalStateName(0.21)).toBe("CROWN_UNSCREWING");
    expect(mechanicalStateName(0.26)).toBe("TIME_SETTING");
    expect(mechanicalStateName(0.29)).toBe("CROWN_RESEALING");
    expect(mechanicalStateName(0.32)).toBe("BEZEL_ADJUSTMENT");
    expect(mechanicalStateName(0.46)).toBe("EXPLODED_INSPECTION");
    expect(mechanicalStateName(0.56)).toBe("REASSEMBLY");
    expect(mechanicalStateName(0.67)).toBe("LUME_DISPLAY");
    expect(mechanicalStateName(0.78)).toBe("PRE_DIVE");
    expect(mechanicalStateName(0.84)).toBe("WATER_ENTRY");
    expect(mechanicalStateName(0.9)).toBe("UNDERWATER");
    expect(mechanicalStateName(1)).toBe("FINALE");
  });
});
