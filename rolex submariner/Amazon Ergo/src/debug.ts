export interface DebugControls {
  paused: boolean;
  timeScale: number;
  timeOverride: number | null;
  annotations: boolean;
}

export interface RuntimeSnapshot {
  progress: number;
  targetProgress: number;
  elapsed: number;
  mechanicalState: string;
  cameraPosition: number[];
  cameraQuaternion: number[];
  cameraTarget: number[];
  cameraFov: number;
  watchPosition: number[];
  watchQuaternion: number[];
  environmentState: string;
  waterState: string;
  typographyState: string;
  fps: number;
  drawCalls: number;
  triangles: number;
}

export const initialDebugControls = (): DebugControls => ({
  paused: false,
  timeScale: 1,
  timeOverride: null,
  annotations: true,
});

export const vectorArray = (v: { x: number; y: number; z: number }) => [v.x, v.y, v.z].map((n) => Number(n.toFixed(7)));
export const quaternionArray = (q: { x: number; y: number; z: number; w: number }) => [q.x, q.y, q.z, q.w].map((n) => Number(n.toFixed(7)));
