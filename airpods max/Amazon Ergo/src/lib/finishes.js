export const FINISHES = [
  {
    name: 'Silver',
    aluminum: '#d9dbdc',
    canopy: '#c6c8c7',
    cushion: '#dedfda',
    case: '#c6c5c1',
    swatch: '#d9dbdc',
  },
  {
    name: 'Space Gray',
    aluminum: '#555658',
    canopy: '#414244',
    cushion: '#505153',
    case: '#494a4c',
    swatch: '#555658',
  },
  {
    name: 'Sky Blue',
    aluminum: '#a8bfd2',
    canopy: '#91a8ba',
    cushion: '#b7c8d4',
    case: '#9db3c2',
    swatch: '#a8bfd2',
  },
  {
    name: 'Pink',
    aluminum: '#e5bec2',
    canopy: '#cda8ac',
    cushion: '#e8c9cb',
    case: '#d6b2b6',
    swatch: '#e5bec2',
  },
  {
    name: 'Green',
    aluminum: '#a8b8a5',
    canopy: '#919f8e',
    cushion: '#b6c2b2',
    case: '#9eac9b',
    swatch: '#a8b8a5',
  },
];

export const clamp01 = (value) => Math.min(1, Math.max(0, value));

export const smoothstep = (start, end, value) => {
  const x = clamp01((value - start) / (end - start));
  return x * x * (3 - 2 * x);
};

export const rangeWeight = (start, peakStart, peakEnd, end, value) =>
  smoothstep(start, peakStart, value) * (1 - smoothstep(peakEnd, end, value));

export const lerp = (a, b, t) => a + (b - a) * t;
