import type * as THREE from 'three';
import type { WatchBuild } from '../watch/buildWatch';
import type { WaterFx } from '../watch/waterfx';
import type { CameraPose, EnvironmentState } from '../timeline/choreography';

export interface SceneApi {
  gl: THREE.WebGLRenderer | null;
  scene: THREE.Scene | null;
  camera: THREE.PerspectiveCamera | null;
  watch: WatchBuild | null;
  water: WaterFx | null;
  lastPose: CameraPose | null;
  lastEnv: EnvironmentState | null;
  lastRootMatrixWorld: number[] | null;
  lensRendered: boolean;
  lensFov: number;
  frameIndex: number;
  renderMs: number;
  envPreset: string;
  recoverContextLoss?: () => void;
}

export const sceneApi: SceneApi = {
  gl: null,
  scene: null,
  camera: null,
  watch: null,
  water: null,
  lastPose: null,
  lastEnv: null,
  lastRootMatrixWorld: null,
  lensRendered: false,
  lensFov: 0,
  frameIndex: 0,
  renderMs: 0,
  envPreset: 'studio',
};
