import { Canvas } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useState } from "react";
import { ACESFilmicToneMapping, SRGBColorSpace, WebGLRenderer } from "three";
import { runtime, useUiStore } from "../core/runtime";
import { Backdrop } from "./Backdrop";
import { CameraRig, ClockDriver } from "./CameraRig";
import { Post } from "./Post";
import { StudioLighting } from "./StudioLighting";
import { GroundShadow } from "./GroundShadow";
import { Watch } from "./Watch";
import { WaterSystem } from "./env/WaterSystem";
import { Motes } from "./env/Motes";
import { detectInitialQuality } from "../debug/storeQuality";

/**
 * The single persistent WebGL canvas. It is pinned behind the whole document;
 * scroll only ever changes the normalized timeline value, never the scene
 * identity. All assets are procedural, so there is no model loading flash.
 */
export function SceneCanvas(): JSX.Element | null {
  const quality = useUiStore((s) => s.quality);
  const setBootError = useUiStore((s) => s.setBootError);
  const [failed, setFailed] = useState(false);
  const dpr = useMemo<[number, number]>(() => {
    const caps: Record<string, [number, number]> = {
      cinematic: [1, 1.75],
      balanced: [0.85, 1.35],
      safe: [0.7, 1],
    };
    return caps[quality] ?? [1, 1.6];
  }, [quality]);

  useEffect(() => {
    const q = detectInitialQuality();
    useUiStore.getState().setQuality(q);
    const probe = document.createElement("canvas");
    const gl = probe.getContext("webgl2") ?? probe.getContext("webgl");
    if (!gl) {
      setFailed(true);
      setBootError("WebGL is unavailable in this browser.");
      useUiStore.getState().setWebglFailed(true);
    }
    const onLost = (event: Event) => {
      event.preventDefault();
      setFailed(true);
      useUiStore.getState().setBootError("The WebGL context was lost. Please reload.");
    };
    const canvas = document.querySelector("canvas");
    canvas?.addEventListener("webglcontextlost", onLost);
    return () => canvas?.removeEventListener("webglcontextlost", onLost);
  }, [setBootError]);

  if (failed) return null;

  return (
    <div className="canvas-shell" aria-hidden="true">
      <Canvas
        dpr={dpr}
        frameloop="always"
        gl={{
          antialias: quality !== "cinematic",
          alpha: false,
          powerPreference: "high-performance",
          stencil: false,
          premultipliedAlpha: false,
          toneMapping: ACESFilmicToneMapping,
          outputColorSpace: SRGBColorSpace,
          preserveDrawingBuffer: true,
        }}
        camera={{ fov: 30, near: 0.0015, far: 40, position: [0.01, 0.1, 0.15] }}
        onCreated={({ gl, scene, camera }) => {
          runtime.debug.scene = scene;
          runtime.debug.camera = camera;
          runtime.debug.gl = gl;
          runtime.dpr = gl.getPixelRatio();
          const renderer = gl as WebGLRenderer;
          renderer.toneMapping = ACESFilmicToneMapping;
          renderer.toneMappingExposure = 1;
          renderer.setClearColor(0xf7f8fa, 1);
          scene.background = null;
        }}
      >
        <Suspense fallback={null}>
          <ClockDriver />
          <CameraRig />
          <StudioLighting />
          <Backdrop />
          <GroundShadow />
          <Watch />
          <WaterSystem />
          <Motes />
          <Post />
        </Suspense>
      </Canvas>
    </div>
  );
}

