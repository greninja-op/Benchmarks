import { useEffect, useRef } from 'react';
import { projectionState, type ProjectedAnchor } from '../timeline/projection';
import { runtime } from '../timeline/runtime';

export const ANNOTATION_META: { id: string; index: string; priority: 1 | 2 }[] = [
  { id: 'crystal', index: '01', priority: 1 },
  { id: 'bezel', index: '02', priority: 1 },
  { id: 'hands', index: '03', priority: 2 },
  { id: 'dial', index: '04', priority: 1 },
  { id: 'date', index: '05', priority: 2 },
  { id: 'movement', index: '06', priority: 1 },
  { id: 'caseback', index: '07', priority: 1 },
  { id: 'gasket', index: '08', priority: 2 },
  { id: 'rotor', index: '09', priority: 1 },
  { id: 'barrel', index: '10', priority: 2 },
  { id: 'balance', index: '11', priority: 1 },
  { id: 'bridges', index: '12', priority: 2 },
];

interface LabelLayout {
  id: string;
  x: number;
  y: number;
  side: 'left' | 'right';
  alpha: number;
  anchorX: number;
  anchorY: number;
  meta: ProjectedAnchor | undefined;
}

export function Annotations({ hidden = false }: { hidden?: boolean }) {
  const layerRef = useRef<HTMLDivElement>(null);
  const labelRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const lineRefs = useRef<Record<string, SVGPolylineElement | null>>({});
  const dotRefs = useRef<Record<string, SVGCircleElement | null>>({});
  const hiddenRef = useRef(hidden);
  hiddenRef.current = hidden;

  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const layer = layerRef.current;
      if (layer) {
        const W = window.innerWidth;
        const H = window.innerHeight;
        const mobile = W < 720;
        const p = projectionState.cameraProgress;
        const active = !hiddenRef.current && !runtime.reducedMotion && runtime.annotationsVisible && p > 0.38 && p < 0.592;
        if (!active) {
          layer.style.opacity = '0';
          layer.style.visibility = 'hidden';
        } else {
          layer.style.visibility = 'visible';
          const anchors = projectionState.anchors;
          const map = new Map(anchors.map((a) => [a.id, a]));
          const padX = mobile ? 10 : Math.max(28, W * 0.026);
          const labelW = mobile ? 122 : Math.min(236, W * 0.175);
          // On phones the exploded stack occupies the central third; the
          // assembled engineering labels move into a two-column legend below
          // it with leaders still reaching their true 3D anchors.
          const topBound = mobile ? Math.round(H * 0.67) : Math.max(206, H * 0.31);
          const bottomBound = H - (mobile ? 80 : 94);
          const gap = mobile ? 38 : 58;

          const candidates = ANNOTATION_META.map((m) => {
            const a = map.get(m.id);
            return { m, a };
          }).filter(({ a, m }) => {
            if (!a || !a.visible || a.alpha < 0.01) return false;
            if (mobile && m.priority === 2) return false;
            return true;
          });

          const sides: Record<'left' | 'right', LabelLayout[]> = { left: [], right: [] };
          for (const { m, a } of candidates) {
            if (!a) continue;
            const side = a.side;
            const desired = Math.min(bottomBound, Math.max(topBound, a.y - 15));
            sides[side].push({
              id: m.id,
              x: 0,
              y: desired,
              side,
              alpha: a.alpha,
              anchorX: a.x,
              anchorY: a.y,
              meta: a,
            });
          }
          for (const side of ['left', 'right'] as const) {
            const arr = sides[side].sort((a, b) => a.y - b.y);
            let cursor = topBound;
            for (const item of arr) {
              item.y = Math.max(item.y, cursor);
              cursor = item.y + gap;
            }
            // If the stack overflowed the safe area, compress upward from the bottom.
            let limit = bottomBound;
            for (let i = arr.length - 1; i >= 0; i--) {
              if (arr[i].y > limit) arr[i].y = limit;
              limit = arr[i].y - gap;
            }
            // Re-clamp top after compression.
            for (const item of arr) {
              item.y = Math.max(topBound, item.y);
              item.x = side === 'left' ? padX : W - padX - labelW;
            }
          }
          const all = [...sides.left, ...sides.right];
          layer.style.opacity = String(Math.max(...all.map((a) => a.alpha), 0));
          for (const m of ANNOTATION_META) {
            const el = labelRefs.current[m.id];
            const line = lineRefs.current[m.id];
            const dot = dotRefs.current[m.id];
            const item = all.find((a) => a.id === m.id);
            if (!el || !line || !dot) continue;
            if (!item) {
              el.style.opacity = '0';
              el.style.visibility = 'hidden';
              line.style.opacity = '0';
              dot.style.opacity = '0';
              continue;
            }
            const text = item.meta?.label ?? '';
            const noteEl = el.querySelector('.annotation-note');
            const labelEl = el.querySelector('.annotation-label');
            if (labelEl && labelEl.textContent !== text) labelEl.textContent = text;
            const noteText = item.meta?.note ?? '';
            if (noteEl && noteEl.textContent !== noteText) noteEl.textContent = noteText;
            el.style.visibility = 'visible';
            el.style.opacity = String(item.alpha);
            el.style.transform = `translate3d(${item.x.toFixed(1)}px, ${item.y.toFixed(1)}px, 0)`;
            const yc = item.y + (mobile ? 16 : 20);
            const edgeX = item.side === 'left' ? item.x + labelW + 8 : item.x - 8;
            const elbowX = item.side === 'left' ? edgeX + 22 : edgeX - 22;
            line.setAttribute('points', `${item.anchorX.toFixed(1)},${item.anchorY.toFixed(1)} ${elbowX.toFixed(1)},${yc.toFixed(1)} ${edgeX.toFixed(1)},${yc.toFixed(1)}`);
            line.style.opacity = String(item.alpha * 0.9);
            dot.setAttribute('cx', item.anchorX.toFixed(1));
            dot.setAttribute('cy', item.anchorY.toFixed(1));
            dot.style.opacity = String(item.alpha);
          }
        }
      }
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, []);

  return (
    <div className="annotation-layer" ref={layerRef} aria-hidden="true">
      <svg className="annotation-leaders" xmlns="http://www.w3.org/2000/svg">
        {ANNOTATION_META.map((m) => (
          <g key={m.id}>
            <polyline
              className="annotation-leader"
              ref={(el) => {
                lineRefs.current[m.id] = el;
              }}
              points="0,0 0,0 0,0"
            />
            <circle
              className="annotation-dot"
              ref={(el) => {
                dotRefs.current[m.id] = el;
              }}
              cx="0"
              cy="0"
              r="3.2"
            />
          </g>
        ))}
      </svg>
      {ANNOTATION_META.map((m) => (
        <div
          key={m.id}
          className={`annotation annotation-${m.id}`}
          data-priority={m.priority}
          ref={(el) => {
            labelRefs.current[m.id] = el;
          }}
        >
          <span className="annotation-index">{m.index}</span>
          <div className="annotation-copy">
            <span className="annotation-label" />
            <span className="annotation-note" />
          </div>
        </div>
      ))}
    </div>
  );
}
