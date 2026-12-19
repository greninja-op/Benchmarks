import React, { useMemo } from 'react';
import { CALLOUT_SPECS, type CalloutSpec } from '../timeline/constants';
import { clamp01 } from '../timeline/math';
import type { ProjectedCalloutPoint } from '../scene/SubmarinerScene';

interface CalloutOverlayProps {
  mode: 'none' | 'front' | 'rear';
  reveal: number;
  points: ProjectedCalloutPoint[];
  p: number;
}

interface ResolvedLabel {
  spec: CalloutSpec;
  anchorX: number;
  anchorY: number;
  labelX: number;
  labelY: number;
  opacity: number;
}

/**
 * Resolves vertical collisions cleanly along each side column so callout labels
 * NEVER overlap regardless of viewport height or camera angle.
 */
function resolveColumnLayout(
  items: Array<{ spec: CalloutSpec; pt: ProjectedCalloutPoint; opacity: number }>,
  side: 'left' | 'right',
  vw: number,
  vh: number,
): ResolvedLabel[] {
  if (items.length === 0) return [];
  const isPortrait = vw < vh;
  const labelX = side === 'left' ? Math.max(28, vw * 0.036) : Math.min(vw - 66, vw * 0.945);

  const sorted = [...items].sort((a, b) => a.spec.preferredY - b.spec.preferredY);
  let ys: number[];

  if (isPortrait) {
    // On portrait phones/tablets, place callouts cleanly in upper band (0.14..0.32) and
    // lower band (0.68..0.86) so NO label ever touches the watch or steel clasp!
    const topItems = Math.ceil(sorted.length / 2);
    const botItems = sorted.length - topItems;
    ys = sorted.map((_it, idx) => {
      if (idx < topItems) {
        const span = Math.max(1, topItems - 1);
        const frac = topItems === 1 ? 0.22 : 0.14 + (idx / span) * 0.18;
        return frac * vh;
      } else {
        const bIdx = idx - topItems;
        const span = Math.max(1, botItems - 1);
        const frac = botItems === 1 ? 0.78 : 0.68 + (bIdx / span) * 0.18;
        return frac * vh;
      }
    });
  } else {
    const minGap = Math.max(54, vh * 0.095);
    const topBound = Math.max(88, vh * 0.15);
    const botBound = Math.min(vh - 68, vh * 0.86);
    ys = sorted.map((it) =>
      Math.min(botBound, Math.max(topBound, it.spec.preferredY * vh)),
    );

    // Forward pass: push overlapping labels down
    for (let i = 1; i < ys.length; i++) {
      if (ys[i] - ys[i - 1] < minGap) {
        ys[i] = ys[i - 1] + minGap;
      }
    }
    // Backward pass: clamp to bottom edge and push up if needed
    for (let i = ys.length - 1; i >= 0; i--) {
      if (i === ys.length - 1 && ys[i] > botBound) ys[i] = botBound;
      if (i < ys.length - 1 && ys[i + 1] - ys[i] < minGap) {
        ys[i] = ys[i + 1] - minGap;
      }
      if (ys[i] < topBound) ys[i] = topBound;
    }
  }

  return sorted.map((it, idx) => ({
    spec: it.spec,
    anchorX: it.pt.x,
    anchorY: it.pt.y,
    labelX,
    labelY: ys[idx],
    opacity: it.opacity,
  }));
}

export const CalloutOverlay: React.FC<CalloutOverlayProps> = ({
  mode,
  reveal,
  points,
  p,
}) => {
  const layout = useMemo(() => {
    if (mode === 'none' || reveal < 0.01 || points.length === 0) return [];
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1920;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 1080;
    const isNarrow = vw < 720;
    if (isNarrow) return []; // Hide dense side SVG leaders on tiny mobile widths to prevent overlap

    const ptMap = new Map(points.map((pt) => [pt.id, pt]));
    const phaseLocal =
      mode === 'front' ? clamp01((p - 0.388) / 0.085) : clamp01((p - 0.492) / 0.048);

    const leftItems: Array<{ spec: CalloutSpec; pt: ProjectedCalloutPoint; opacity: number }> = [];
    const rightItems: Array<{ spec: CalloutSpec; pt: ProjectedCalloutPoint; opacity: number }> = [];

    for (const spec of CALLOUT_SPECS) {
      if (spec.group !== mode) continue;
      const pt = ptMap.get(spec.id);
      if (!pt || !pt.visible) continue;
      const stagger = clamp01((phaseLocal - spec.revealAt * 0.65) / 0.28);
      const opacity = reveal * stagger;
      if (opacity < 0.02) continue;
      if (spec.side === 'left') leftItems.push({ spec, pt, opacity });
      else rightItems.push({ spec, pt, opacity });
    }

    return [
      ...resolveColumnLayout(leftItems, 'left', vw, vh),
      ...resolveColumnLayout(rightItems, 'right', vw, vh),
    ];
  }, [mode, reveal, points, p]);

  if (layout.length === 0) return null;

  const vw = typeof window !== 'undefined' ? window.innerWidth : 1920;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 1080;

  return (
    <div className="callout-overlay" aria-hidden="true">
      <svg className="callout-svg" viewBox={`0 0 ${vw} ${vh}`} preserveAspectRatio="none">
        {layout.map((item) => {
          const isLeft = item.spec.side === 'left';
          const elbowX = isLeft ? item.labelX + 205 : item.labelX - 205;
          const midX = (elbowX + item.anchorX) * 0.5;
          return (
            <g key={item.spec.id} style={{ opacity: item.opacity }}>
              <polyline
                points={`${elbowX},${item.labelY} ${midX},${item.labelY} ${item.anchorX},${item.anchorY}`}
                fill="none"
                stroke="#6E7A86"
                strokeWidth={1}
              />
              <circle
                cx={item.anchorX}
                cy={item.anchorY}
                r={2.8}
                fill="#10283B"
                stroke="#FFFFFF"
                strokeWidth={1.1}
              />
            </g>
          );
        })}
      </svg>

      {layout.map((item) => {
        const isLeft = item.spec.side === 'left';
        return (
          <div
            key={item.spec.id}
            className={`callout-label ${isLeft ? 'left' : 'right'}`}
            style={{
              left: isLeft ? item.labelX : undefined,
              right: !isLeft ? vw - item.labelX : undefined,
              top: item.labelY,
              opacity: item.opacity,
            }}
          >
            <div className="callout-title">{item.spec.label}</div>
            <div className="callout-detail">{item.spec.detail}</div>
          </div>
        );
      })}
    </div>
  );
};
