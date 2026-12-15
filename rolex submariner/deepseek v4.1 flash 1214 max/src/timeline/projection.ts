export interface ProjectedAnchor {
  id: string;
  x: number; // CSS pixels
  y: number;
  visible: boolean;
  alpha: number;
  side: 'left' | 'right';
  label: string;
  note: string;
  kind: 'front' | 'rear';
  bearing: number; // projected Z in NDC, for diagnostics
}

export const projectionState: {
  width: number;
  height: number;
  anchors: ProjectedAnchor[];
  cameraProgress: number;
} = {
  width: 0,
  height: 0,
  anchors: [],
  cameraProgress: 0,
};
