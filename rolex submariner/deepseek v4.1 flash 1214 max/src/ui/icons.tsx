export function CrownGlyph({ size = 26, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      className={className}
      width={size}
      height={size * 0.78}
      viewBox="0 0 64 50"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <g stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M31.9 40.2 L11.2 18.1" />
        <path d="M31.9 40.2 L22.4 10.2" />
        <path d="M32.1 40.2 L32.1 6.4" />
        <path d="M32.1 40.2 L41.6 10.2" />
        <path d="M32.1 40.2 L52.8 18.1" />
        <circle cx="11.2" cy="15.8" r="3.4" fill="currentColor" stroke="none" />
        <circle cx="22.4" cy="7.8" r="3.4" fill="currentColor" stroke="none" />
        <circle cx="32.1" cy="4.2" r="3.7" fill="currentColor" stroke="none" />
        <circle cx="41.6" cy="7.8" r="3.4" fill="currentColor" stroke="none" />
        <circle cx="52.8" cy="15.8" r="3.4" fill="currentColor" stroke="none" />
        <ellipse cx="32" cy="41.2" rx="18.4" ry="6.3" strokeWidth="2.4" />
        <ellipse cx="32" cy="41.2" rx="9.5" ry="3.1" fill="currentColor" stroke="none" opacity="0.92" />
      </g>
    </svg>
  );
}

export function ArrowRightGlyph({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M2 8h11M9 3.5 13.5 8 9 12.5" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function CloseGlyph({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M3.5 3.5l13 13M16.5 3.5l-13 13" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" />
    </svg>
  );
}
