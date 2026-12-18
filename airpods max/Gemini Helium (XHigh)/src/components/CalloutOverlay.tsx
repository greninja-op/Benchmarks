import { useEffect, useRef } from 'react';
import type { CalloutDomRef } from '../scene/SceneController';

interface CalloutDef {
  id: CalloutDomRef['id'];
  title: string;
  desc: string;
  offsetX: number;
  offsetY: number;
  align: 'left' | 'right';
}

const CALLOUT_DEFS: CalloutDef[] = [
  {
    id: 'crown',
    title: 'Digital Crown',
    desc: 'Turn for precise volume. Press to play, pause, skip tracks, or summon Siri.',
    offsetX: 118,
    offsetY: -122,
    align: 'right',
  },
  {
    id: 'noiseControl',
    title: 'Noise control button',
    desc: 'Switch instantly between Active Noise Cancellation and Transparency mode.',
    offsetX: 185,
    offsetY: 44,
    align: 'right',
  },
  {
    id: 'canopy',
    title: 'Knit-mesh canopy',
    desc: 'Breathable woven mesh distributes weight evenly to reduce on-head pressure.',
    offsetX: 165,
    offsetY: 96,
    align: 'right',
  },
  {
    id: 'shell',
    title: 'Anodized aluminum cup',
    desc: 'Machined shell pivots independently on a stainless steel yoke.',
    offsetX: -72,
    offsetY: -102,
    align: 'left',
  },
  {
    id: 'chassis',
    title: 'Internal chassis',
    desc: 'Rigid inner frame anchors mounting bosses, hinge bearings, and flex traces.',
    offsetX: -62,
    offsetY: 112,
    align: 'left',
  },
  {
    id: 'electronics',
    title: 'H1 chip and sensors',
    desc: 'Ten audio cores run computational audio across twin battery cells.',
    offsetX: -12,
    offsetY: -108,
    align: 'right',
  },
  {
    id: 'driver',
    title: '40 mm dynamic driver',
    desc: 'Dual-neodymium ring magnet motor holds total harmonic distortion under 1%.',
    offsetX: 48,
    offsetY: 120,
    align: 'right',
  },
  {
    id: 'baffle',
    title: 'Acoustic baffle',
    desc: 'Perforated rear housing seals the ear chamber and houses optical sensors.',
    offsetX: 98,
    offsetY: -135,
    align: 'right',
  },
  {
    id: 'cushion',
    title: 'Memory foam cushion',
    desc: 'Acoustically engineered knit textile attaches cleanly via hidden magnets.',
    offsetX: 96,
    offsetY: 102,
    align: 'right',
  },
];

interface CalloutOverlayProps {
  onRefsReady: (refs: CalloutDomRef[]) => void;
}

export function CalloutOverlay({ onRefsReady }: CalloutOverlayProps) {
  const pathRefs = useRef<Record<string, SVGPathElement | null>>({});
  const outerDotRefs = useRef<Record<string, SVGCircleElement | null>>({});
  const innerDotRefs = useRef<Record<string, SVGCircleElement | null>>({});
  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    const assembled: CalloutDomRef[] = CALLOUT_DEFS.map((def) => ({
      id: def.id,
      pathEl: pathRefs.current[def.id] ?? null,
      outerDotEl: outerDotRefs.current[def.id] ?? null,
      innerDotEl: innerDotRefs.current[def.id] ?? null,
      cardEl: cardRefs.current[def.id] ?? null,
      offsetX: def.offsetX,
      offsetY: def.offsetY,
      align: def.align,
    }));
    onRefsReady(assembled);
  }, [onRefsReady]);

  return (
    <div className="callout-layer" aria-hidden="true">
      <svg className="callout-svg">
        {CALLOUT_DEFS.map((def) => (
          <g key={def.id}>
            <path
              ref={(el) => {
                pathRefs.current[def.id] = el;
              }}
              className="leader-path"
              style={{ opacity: 0 }}
            />
            <circle
              ref={(el) => {
                outerDotRefs.current[def.id] = el;
              }}
              className="leader-dot-outer"
              r={7}
              style={{ opacity: 0 }}
            />
            <circle
              ref={(el) => {
                innerDotRefs.current[def.id] = el;
              }}
              className="leader-dot-inner"
              r={2.8}
              style={{ opacity: 0 }}
            />
          </g>
        ))}
      </svg>

      {CALLOUT_DEFS.map((def) => (
        <div
          key={def.id}
          ref={(el) => {
            cardRefs.current[def.id] = el;
          }}
          className="callout-card"
        >
          <p className="callout-title">{def.title}</p>
          <p className="callout-desc">{def.desc}</p>
        </div>
      ))}
    </div>
  );
}
