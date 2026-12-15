export type PhaseId =
  | 'arrival'
  | 'optics'
  | 'crown'
  | 'bezel'
  | 'anatomy'
  | 'architecture'
  | 'chromalight'
  | 'predive'
  | 'impact'
  | 'depth'
  | 'finale';

export type Theme = 'light' | 'blue' | 'dark' | 'white' | 'ocean';

export interface Checkpoint {
  p: number;
  label: string;
  short: string;
}

export interface PhaseDef {
  id: PhaseId;
  index: number;
  pdfPage: number;
  start: number;
  end: number;
  navLabel: string;
  eyebrow: string;
  title: string;
  body: string;
  theme: Theme;
  checkpoints: Checkpoint[];
  meta: { label: string; value: string }[];
  bigStat?: { value: string; unit: string; label: string; note: string };
}

export const PHASES: PhaseDef[] = [
  {
    id: 'arrival',
    index: 1,
    pdfPage: 3,
    start: 0,
    end: 0.1,
    navLabel: 'Arrival',
    eyebrow: 'Oyster Perpetual · Submariner Date',
    title: 'A journey into depth',
    body: 'The Submariner Date, reference 126613LB, in Oystersteel and yellow gold. Blue sunray dial. Blue Cerachrom bezel. One watch, considered from every angle.',
    theme: 'light',
    checkpoints: [
      { p: 0.0, label: 'Initial position below the frame', short: 'Below frame' },
      { p: 0.03, label: 'Halfway rise into the studio', short: 'Halfway rise' },
      { p: 0.06, label: 'Settled hero composition', short: 'Settled hero' },
      { p: 0.1, label: 'Orbit toward the dial begins', short: 'Orbit begins' },
    ],
    meta: [
      { label: 'Reference', value: '126613LB' },
      { label: 'Case', value: '41 mm · Yellow Rolesor' },
      { label: 'Dial', value: 'Royal blue sunray' },
    ],
  },
  {
    id: 'optics',
    index: 2,
    pdfPage: 4,
    start: 0.1,
    end: 0.18,
    navLabel: 'Date & optics',
    eyebrow: 'Cyclops lens · Sapphire optics',
    title: 'Time, magnified.',
    body: 'A Cyclops lens rises over the date aperture, enlarging the calendar 2.5 times. Beneath the dial, the date disc indexes in discrete steps from the 28th to the 30th.',
    theme: 'blue',
    checkpoints: [
      { p: 0.1, label: 'Full dial, front-on', short: 'Full dial' },
      { p: 0.12, label: 'Date becomes the primary focus', short: 'Date centred' },
      { p: 0.14, label: 'Date indexes from 28 to 29', short: '28 → 29' },
      { p: 0.16, label: 'Date indexes from 29 to 30', short: '29 → 30' },
      { p: 0.18, label: 'Pull back toward the crown', short: 'Toward crown' },
    ],
    meta: [
      { label: 'Lens', value: 'Cyclops · 2.5×' },
      { label: 'Crystal', value: 'Sapphire · IOR 1.76' },
      { label: 'Calendar', value: 'Instantaneous date' },
    ],
  },
  {
    id: 'crown',
    index: 3,
    pdfPage: 5,
    start: 0.18,
    end: 0.3,
    navLabel: 'Crown & setting',
    eyebrow: 'Triplock winding crown',
    title: 'Sealed by design.',
    body: 'The Triplock crown unscrews on its tube and draws out to the setting position, stopping the seconds. Turn it and the hour and minute hands advance together. Screw it home; time resumes.',
    theme: 'dark',
    checkpoints: [
      { p: 0.18, label: 'Crown fully sealed', short: 'Sealed' },
      { p: 0.21, label: 'Crown unscrewed on its tube', short: 'Unscrewed' },
      { p: 0.23, label: 'Crown pulled to time-setting position', short: 'Setting position' },
      { p: 0.26, label: 'Crown turns; hands respond; seconds stopped', short: 'Hands advance' },
      { p: 0.28, label: 'Crown pushed inward and screwed down', short: 'Resealed' },
      { p: 0.3, label: 'Normal timekeeping resumes', short: 'Time resumes' },
    ],
    meta: [
      { label: 'Winding', value: 'Triplock · three sealing zones' },
      { label: 'Calibre', value: '3235 · automatic' },
      { label: 'Reserve', value: '≈ 70 hours' },
    ],
  },
  {
    id: 'bezel',
    index: 4,
    pdfPage: 6,
    start: 0.3,
    end: 0.36,
    navLabel: 'Cerachrom bezel',
    eyebrow: 'Unidirectional 60-minute bezel',
    title: 'One direction. One purpose.',
    body: 'A 60-minute Cerachrom insert in blue ceramic, with gold-coated graduations. The bezel turns only counter-clockwise, in measured clicks. The dial never moves.',
    theme: 'dark',
    checkpoints: [
      { p: 0.3, label: 'Bezel close-up', short: 'Bezel macro' },
      { p: 0.32, label: 'Incremental unidirectional rotation', short: 'Indexed rotation' },
      { p: 0.34, label: 'Orbit and widen toward the full watch', short: 'Orbit & widen' },
      { p: 0.36, label: 'Vertical side-rest position; complete bracelet visible', short: 'Side rest' },
    ],
    meta: [
      { label: 'Bezel', value: '120-click · unidirectional' },
      { label: 'Insert', value: 'Blue Cerachrom ceramic' },
      { label: 'Graduations', value: 'Gold-coated numerals' },
    ],
  },
  {
    id: 'anatomy',
    index: 5,
    pdfPage: 7,
    start: 0.36,
    end: 0.49,
    navLabel: 'Front anatomy',
    eyebrow: 'The anatomy · exploded inspection',
    title: 'Beneath the surface.',
    body: 'Sapphire, ceramic, gold and steel part along their true assembly axes. The crystal and bezel lift clear; the hands, sunray dial and calendar follow, exposing the calibre within.',
    theme: 'white',
    checkpoints: [
      { p: 0.36, label: 'Assembled vertical side-rest position', short: 'Assembled' },
      { p: 0.39, label: 'Crystal and bezel release', short: 'Crystal & bezel' },
      { p: 0.42, label: 'Hands, dial and calendar separate', short: 'Dial layers' },
      { p: 0.46, label: 'Full front separation', short: 'Full explosion' },
      { p: 0.49, label: 'Camera begins orbiting toward the rear', short: 'Rear approach' },
    ],
    meta: [
      { label: 'Crystal', value: 'Domed sapphire' },
      { label: 'Bezel', value: 'Cerachrom on gold carrier' },
      { label: 'Movement', value: 'Calibre 3235' },
    ],
  },
  {
    id: 'architecture',
    index: 6,
    pdfPage: 8,
    start: 0.49,
    end: 0.59,
    navLabel: 'Rear architecture',
    eyebrow: 'Calibre 3235 · rear architecture',
    title: 'Engineered in every direction.',
    body: 'The caseback and gasket withdraw to expose the Perpetual rotor, barrel, gear train, balance wheel and escapement. Then every part retraces its path and seats.',
    theme: 'white',
    checkpoints: [
      { p: 0.49, label: 'Rear approach', short: 'Rear approach' },
      { p: 0.52, label: 'Rear mechanical detail: rotor, bridges, gears', short: 'Rear detail' },
      { p: 0.55, label: 'Reassembly begins', short: 'Reassembly' },
      { p: 0.58, label: 'All components seated', short: 'All seated' },
      { p: 0.59, label: 'Vertical side-rest position', short: 'Side rest' },
    ],
    meta: [
      { label: 'Calibre', value: '3235 · self-winding' },
      { label: 'Frequency', value: '28,800 vph · 4 Hz' },
      { label: 'Power reserve', value: '≈ 70 hours' },
    ],
  },
  {
    id: 'chromalight',
    index: 7,
    pdfPage: 9,
    start: 0.59,
    end: 0.72,
    navLabel: 'Chromalight',
    eyebrow: 'Chromalight display',
    title: 'Light, held in reserve.',
    body: 'As the studio falls to black, only the luminous inserts are lit: hour markers, hands and the bezel pip, glowing a restrained ice blue. Nothing else emits.',
    theme: 'dark',
    checkpoints: [
      { p: 0.59, label: 'Face-on, bright studio', short: 'Face-on bright' },
      { p: 0.63, label: 'Intermediate lighting reduction', short: 'Halfway dim' },
      { p: 0.67, label: 'Near-black environment with Chromalight glow', short: 'Blue lume' },
      { p: 0.7, label: 'Illuminated hold with the seconds hand moving', short: 'Lume hold' },
      { p: 0.72, label: 'Lighting rises toward the pre-dive scene', short: 'Light returns' },
    ],
    meta: [
      { label: 'Display', value: 'Chromalight' },
      { label: 'Emission', value: 'Ice blue · #56CFFF' },
      { label: 'Lit surfaces', value: 'Markers · hands · pip only' },
    ],
  },
  {
    id: 'predive',
    index: 8,
    pdfPage: 10,
    start: 0.72,
    end: 0.8,
    navLabel: 'Dry pre-dive',
    eyebrow: 'Before the dive · dry air',
    title: 'The last breath of air.',
    body: 'The crown is fully sealed. Suspended above a calm surface, the entire watch remains dry — a clear gap separates steel and gold from the water below.',
    theme: 'ocean',
    checkpoints: [
      { p: 0.72, label: 'Bright dry studio lighting returns', short: 'Light restored' },
      { p: 0.75, label: 'Wide three-quarter side view', short: 'Wide side view' },
      { p: 0.77, label: 'Calm water plane becomes visible below', short: 'Water revealed' },
      { p: 0.8, label: 'Fully dry watch suspended above the surface', short: 'Dry above water' },
    ],
    meta: [
      { label: 'Crown', value: 'Fully sealed' },
      { label: 'Watch', value: 'Dry · no contact' },
      { label: 'Water', value: 'Calm · y = 0' },
    ],
  },
  {
    id: 'impact',
    index: 9,
    pdfPage: 11,
    start: 0.8,
    end: 0.87,
    navLabel: 'Water impact',
    eyebrow: 'The moment of impact',
    title: 'The crossing.',
    body: 'The sealed watch breaks the surface. Ripples spread, a brief crown of spray rises, and the water takes the lower links first. One continuous object, two optical worlds.',
    theme: 'ocean',
    checkpoints: [
      { p: 0.8, label: 'Watch fully above the surface', short: 'Above surface' },
      { p: 0.82, label: 'First contact with the water', short: 'First contact' },
      { p: 0.84, label: 'Partial immersion across the waterline', short: 'Partial immersion' },
      { p: 0.87, label: 'Complete immersion', short: 'Fully immersed' },
    ],
    meta: [
      { label: 'Water', value: 'IOR ≈ 1.333' },
      { label: 'Surface', value: 'Shared world-space y = 0' },
      { label: 'Watch', value: 'Whole · in frame' },
    ],
  },
  {
    id: 'depth',
    index: 10,
    pdfPage: 12,
    start: 0.87,
    end: 0.95,
    navLabel: 'Depth & rating',
    eyebrow: 'Depth · performance',
    title: 'Built for the deep.',
    body: 'Caustic light travels across ceramic, gold and sapphire as the bubble trail thins. The rating holds: 300 metres, 1,000 feet. A cinematic study of depth — not a pressure test.',
    theme: 'ocean',
    checkpoints: [
      { p: 0.87, label: 'Underwater with transient turbulence', short: 'Underwater' },
      { p: 0.9, label: 'Depth-rating typography appears', short: '300 m / 1,000 ft' },
      { p: 0.93, label: 'Soft caustics; bubbles dissipate', short: 'Caustics calm' },
      { p: 0.95, label: 'Frontal rotation begins', short: 'Rotation begins' },
    ],
    meta: [
      { label: 'Water resistance', value: '300 m / 1,000 ft' },
      { label: 'Case', value: 'Oyster · 41 mm' },
      { label: 'Crown', value: 'Triplock · sealed' },
    ],
    bigStat: {
      value: '300',
      unit: 'm',
      label: 'Water resistance',
      note: '1,000 ft · Cinematic visualization of the rated depth. Not a pressure test.',
    },
  },
  {
    id: 'finale',
    index: 11,
    pdfPage: 13,
    start: 0.95,
    end: 1.0,
    navLabel: 'Final signature',
    eyebrow: 'The final signature',
    title: 'SUBMARINER',
    body: 'Reference 126613LB. Oystersteel and yellow gold, 41 mm. Water-resistant to 300 m / 1,000 ft.',
    theme: 'ocean',
    checkpoints: [
      { p: 0.95, label: 'Three-quarter underwater pose', short: 'Three-quarter' },
      { p: 0.97, label: 'Halfway rotation toward front', short: 'Halfway to front' },
      { p: 0.99, label: 'Upright pose; title begins to appear', short: 'Upright; title' },
      { p: 1.0, label: 'Complete final composition; ambient motion continues', short: 'Final frame' },
    ],
    meta: [
      { label: 'Reference', value: '126613LB' },
      { label: 'Case', value: '41 mm · Oystersteel & yellow gold' },
      { label: 'Rating', value: '300 m / 1,000 ft' },
    ],
  },
];

export const CHECKPOINTS: Checkpoint[] = PHASES.flatMap((phase) => phase.checkpoints);

export function clamp01(x: number) {
  return Math.min(1, Math.max(0, x));
}

export function smoothstep(a: number, b: number, x: number) {
  if (a === b) return x >= b ? 1 : 0;
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

export function smootherstep(a: number, b: number, x: number) {
  if (a === b) return x >= b ? 1 : 0;
  const t = clamp01((x - a) / (b - a));
  return t * t * t * (t * (t * 6 - 15) + 10);
}

export function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

export function phaseAt(p: number): PhaseDef {
  const x = clamp01(p);
  for (let i = PHASES.length - 1; i >= 0; i--) {
    if (x >= PHASES[i].start) return PHASES[i];
  }
  return PHASES[0];
}

export function phaseLocal(p: number, phase: PhaseDef = phaseAt(p)) {
  const span = Math.max(1e-6, phase.end - phase.start);
  return clamp01((p - phase.start) / span);
}

export interface PhasePresence {
  opacity: number;
  inProgress: number;
  outProgress: number;
}

/** Fades copy panels gently at phase boundaries, while the hero holds across its chapter. */
export function phasePresence(p: number, phase: PhaseDef): PhasePresence {
  const x = clamp01(p);
  const isFirst = phase.start === 0;
  const isLast = phase.end >= 1;
  // Non-overlapping editorial hand-off: the outgoing panel is gone by the
  // boundary and the incoming panel is at full strength at the boundary.
  let fadeIn = isFirst ? 1 : smoothstep(phase.start - 0.007, phase.start + 0.001, x);
  let fadeOut = isLast ? 1 : 1 - smoothstep(phase.end - 0.008, phase.end - 0.002, x);
  let inside = x >= phase.start - 0.007 && x <= phase.end;
  // The 80% checkpoint belongs to the dry pre-dive tableau: keep "The last
  // breath of air." on screen through 80% and bring in "The crossing." as the
  // watch actually reaches the water at ~81%.
  if (phase.id === 'predive') {
    fadeOut = 1 - smoothstep(0.802, 0.808, x);
    inside = x >= phase.start - 0.007 && x <= 0.809;
  } else if (phase.id === 'impact') {
    fadeIn = smoothstep(0.806, 0.814, x);
    inside = x >= 0.805 && x <= phase.end;
  }
  const inStart = phase.id === 'impact' ? 0.806 : phase.start - 0.007;
  const inEnd = phase.id === 'impact' ? 0.818 : phase.start + 0.008;
  return {
    opacity: inside ? Math.min(fadeIn, fadeOut) : 0,
    inProgress: smoothstep(inStart, inEnd, x),
    outProgress: 1 - smoothstep(phase.end - 0.013, phase.end - 0.001, x),
  };
}
