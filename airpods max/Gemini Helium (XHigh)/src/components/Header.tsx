import type { StageId } from '../scene/choreography';

interface HeaderProps {
  scrolled: boolean;
  activeStage: StageId;
  progressRef: React.RefObject<HTMLDivElement | null>;
  onJumpTo: (selector: string) => void;
}

const NAV_ITEMS: Array<{ label: string; target: string; stages: StageId[]; hideMobile?: boolean }> = [
  { label: 'Finishes', target: '#stage-finishes', stages: ['finishes'] },
  { label: 'Controls', target: '#stage-controls', stages: ['controls'] },
  { label: 'Canopy', target: '#stage-canopy', stages: ['canopy'], hideMobile: true },
  { label: 'Inside', target: '#stage-exploded', stages: ['detach', 'exploded'] },
  { label: 'Case', target: '#stage-case', stages: ['case'] },
];

export function Header({ scrolled, activeStage, progressRef, onJumpTo }: HeaderProps) {
  return (
    <header className={`site-header${scrolled ? ' is-scrolled' : ''}`}>
      <a
        href="#stage-hero"
        className="site-wordmark"
        onClick={(e) => {
          e.preventDefault();
          onJumpTo('#stage-hero');
        }}
      >
        AirPods Max
      </a>
      <nav className="site-nav" aria-label="Sections">
        {NAV_ITEMS.map((item) => {
          const isActive = item.stages.includes(activeStage);
          return (
            <a
              key={item.target}
              href={item.target}
              className={`${isActive ? 'is-active' : ''}${item.hideMobile ? ' hide-mobile' : ''}`.trim()}
              onClick={(e) => {
                e.preventDefault();
                onJumpTo(item.target);
              }}
            >
              {item.label}
            </a>
          );
        })}
      </nav>
      <div className="scroll-progress-line" ref={progressRef} />
    </header>
  );
}
