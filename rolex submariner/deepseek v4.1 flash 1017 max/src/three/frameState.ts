import {
  createCameraSample,
  createEnvironmentSample,
  createWatchPose,
  sampleAssembly,
  sampleCamera,
  sampleEnvironment,
  sampleWatchPose,
  type AssemblySample,
  type CameraSample,
  type EnvironmentSample,
  type WatchPose,
} from "../core/timeline";
import { createMechanicalSample, sampleMechanics, type MechanicalSample } from "../core/mechanics";
import { runtime } from "../core/runtime";
import { watchUniforms } from "./shaderUniforms";

/**
 * Shared per-frame state. A single driver updates every sampled value once per
 * frame; materials, lights, camera, water and overlays all read from here. This
 * keeps the scene a single coherent deterministic state rather than a set of
 * independent animations that could drift out of sync.
 */
export interface FrameState {
  p: number;
  entrance: number;
  ambient: number;
  camera: CameraSample;
  watch: WatchPose;
  env: EnvironmentSample;
  mech: MechanicalSample;
  assembly: AssemblySample;
}

export const frame: FrameState = {
  p: 0,
  entrance: 0,
  ambient: 0,
  camera: createCameraSample(),
  watch: createWatchPose(),
  env: createEnvironmentSample(),
  mech: createMechanicalSample(),
  assembly: { frontOpen: 0, rearOpen: 0, spread: 0 },
};

export const updateFrameState = (): void => {
  frame.p = runtime.p;
  frame.entrance = runtime.entrance;
  frame.ambient = runtime.frozen ? runtime.frozenElapsed : runtime.elapsed;
  sampleCamera(runtime.p, frame.camera);
  sampleWatchPose(runtime.p, frame.watch);
  sampleEnvironment(runtime.p, frame.env);
  sampleMechanics(runtime.p, runtime.clock, frame.mech);
  sampleAssembly(runtime.p, frame.assembly);

  // push shader uniforms shared by every watch material
  watchUniforms.uTime.value = frame.ambient;
  watchUniforms.uWaterActive.value = frame.env.waterVisible;
  watchUniforms.uWaterLevel.value = frame.env.waterY;
  watchUniforms.uCaustic.value = frame.env.causticWatch;
  watchUniforms.uUnderwater.value = frame.env.underwater;
};
