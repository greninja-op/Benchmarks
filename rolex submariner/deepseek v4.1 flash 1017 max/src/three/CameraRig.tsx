import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { Vector3 } from "three";
import { clamp01, damp, track } from "../core/math";
import { runtime } from "../core/runtime";
import { frame, updateFrameState } from "./frameState";

/** Portrait recomposition multipliers — mobile is framed, not simply shrunk. */
const mobileDistance = track([
  [0.0, 1.26],
  [0.1, 1.2],
  [0.14, 1.14],
  [0.2, 1.18],
  [0.26, 1.12],
  [0.32, 1.2],
  [0.42, 1.58],
  [0.5, 1.68],
  [0.58, 1.5],
  [0.67, 1.24],
  [0.8, 1.38],
  [0.87, 1.4],
  [0.95, 1.34],
  [1.0, 1.32],
]);

const mobileShift = track([
  [0.0, -0.1],
  [0.1, -0.02],
  [0.2, 0.02],
  [0.36, 0.06],
  [0.5, 0.08],
  [0.59, 0.06],
  [0.72, 0.02],
  [0.8, -0.02],
  [0.95, -0.04],
  [1.0, -0.06],
]);

/**
 * ClockDriver advances the free-running movement clock. It pauses while the
 * crown is pulled (hacking seconds), matching calibre 3235 behaviour.
 */
export function ClockDriver(): null {
  useFrame((_state, delta) => {
    const dt = Math.min(delta, 0.1);
    if (runtime.frozen) return;
    runtime.elapsed += dt;
    const hacked = runtime.p >= 0.227 && runtime.p <= 0.284;
    if (!hacked && !runtime.reducedMotion) runtime.clock += dt;
  }, -110);
  return null;
}

/**
 * CameraRig damps scroll progress, refreshes the single shared frame state and
 * evaluates the authored world-space camera spline with responsive framing.
 */
export function CameraRig(): null {
  const camera = useThree((s) => s.camera) as import("three").PerspectiveCamera;
  const size = useThree((s) => s.size);
  const look = useMemo(() => new Vector3(), []);
  const desired = useMemo(() => new Vector3(), []);
  const target = useMemo(() => new Vector3(), []);
  const upAxis = useMemo(() => new Vector3(0, 1, 0), []);

  useEffect(() => {
    camera.near = 0.0015;
    camera.far = 40;
    camera.aspect = size.width / Math.max(1, size.height);
    camera.updateProjectionMatrix();
  }, [camera, size]);

  useFrame((_state, delta) => {
    const dt = Math.min(delta, 0.1);
    // smooth scroll progress; debug seek() writes p and pTarget together
    runtime.p = damp(runtime.p, runtime.pTarget, 11, dt);
    if (Math.abs(runtime.p - runtime.pTarget) < 0.00002) runtime.p = runtime.pTarget;
    updateFrameState();

    const aspect = size.width / Math.max(1, size.height);
    const mobile = clamp01((1.15 - aspect) / 0.68);

    const { position, target: trg } = frame.camera;
    const scale = 1 + (mobileDistance.sample(runtime.p) - 1) * mobile;
    desired
      .set(position.x - trg.x, position.y - trg.y, position.z - trg.z)
      .multiplyScalar(scale)
      .add(target.set(trg.x, trg.y, trg.z));
    desired.y += mobile * mobileShift.sample(runtime.p) * 0.16;
    desired.x *= 1 + mobile * 0.05;

    camera.position.copy(desired);
    look.copy(trg);
    look.y -= mobile * 0.011;
    camera.up.copy(upAxis);
    camera.lookAt(look);
    const fov = frame.camera.fov * (1 + mobile * 0.07);
    if (Math.abs(camera.fov - fov) > 1e-4) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }

    const inst = 1 / Math.max(dt, 1e-4);
    runtime.fps = runtime.fps * 0.94 + inst * 0.06;
    runtime.frameTimeMs = runtime.frameTimeMs * 0.94 + dt * 1000 * 0.06;
    runtime.width = size.width;
    runtime.height = size.height;
    runtime.scrollHeight = Math.max(1, document.documentElement.scrollHeight);
  }, -100);

  return null;
}
