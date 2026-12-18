import type { ProjectedLabel } from '../scene/components/SceneController';

interface EngineeringLabelsProps {
  labels: ProjectedLabel[];
}

/**
 * Refined SVG leader-lines + crisp dark-navy engineering typography
 * following live projected 3D anchor nodes (Phases 05 & 06).
 */
export function EngineeringLabels({ labels }: EngineeringLabelsProps) {
  if (labels.length === 0) return null;

  return (
    <div className="annotations-layer" aria-hidden="true">
      <svg className="annotations-svg">
        {labels.map((l) => {
          const elbowX = l.side === 'left' ? l.labelX + 26 : l.labelX - 26;
          const path = `M ${l.anchorX.toFixed(1)} ${l.anchorY.toFixed(1)} L ${elbowX.toFixed(1)} ${l.labelY.toFixed(1)} L ${(l.side === 'left' ? l.labelX + 8 : l.labelX - 8).toFixed(1)} ${l.labelY.toFixed(1)}`;
          return (
            <g key={l.id} opacity={l.opacity}>
              <path
                d={path}
                fill="none"
                stroke="#10283B"
                strokeWidth="0.9"
                strokeOpacity="0.48"
              />
              <circle cx={l.anchorX} cy={l.anchorY} r="2.6" fill="#10283B" fillOpacity="0.88" />
              <circle
                cx={l.anchorX}
                cy={l.anchorY}
                r="5.5"
                fill="none"
                stroke="#CBA66A"
                strokeWidth="0.85"
                strokeOpacity="0.72"
              />
            </g>
          );
        })}
      </svg>

      {labels.map((l) => (
        <div
          key={l.id}
          className={`eng-label ${l.side === 'left' ? 'side-left' : 'side-right'}`}
          style={{
            left: `${l.labelX.toFixed(1)}px`,
            top: `${l.labelY.toFixed(1)}px`,
            opacity: l.opacity,
          }}
        >
          <div className="eng-label-name">{l.name}</div>
          <div className="eng-label-detail">{l.detail}</div>
        </div>
      ))}
    </div>
  );
}
