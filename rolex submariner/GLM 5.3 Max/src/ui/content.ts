/**
 * Chapter copy — shared by the scrolling overlay and the reduced-motion
 * static fallback so both modes present the same narrative.
 */

export interface CaptionBlock {
  id: string
  /** visibility window in p (soft edges applied in the overlay loop) */
  window: [number, number]
  side: 'left' | 'right'
  tone: 'light' | 'dark'
  kicker: string
  title: string
  body: string
}

export const CAPTION_BLOCKS: CaptionBlock[] = [
  {
    id: 'arrival',
    window: [0.02, 0.098],
    side: 'left',
    tone: 'light',
    kicker: '01 — Arrival',
    title: 'A journey into depth',
    body: 'The Submariner Date in yellow Rolesor rises into white studio light. One watch, one camera — from first light to the floor of the sea.',
  },
  {
    id: 'date',
    window: [0.108, 0.178],
    side: 'right',
    tone: 'light',
    kicker: '02 — Quick-set date',
    title: 'A wheel behind the dial',
    body: 'Behind the sapphire and its Cyclops lens the date wheel advances in one short indexing motion — 28, 29, 30.',
  },
  {
    id: 'crown',
    window: [0.185, 0.295],
    side: 'left',
    tone: 'light',
    kicker: '03 — Triplock crown',
    title: 'Setting the time',
    body: 'Unscrew, pull to the setting position, turn. The seconds halt while hour and minute hands answer the crown — then it reseals, as it must before water.',
  },
  {
    id: 'bezel',
    window: [0.304, 0.358],
    side: 'right',
    tone: 'light',
    kicker: '04 — Unidirectional bezel',
    title: 'Sixty exact clicks',
    body: 'The Cerachrom insert ratchets counter-clockwise in discrete increments, then returns to its starting alignment.',
  },
  {
    id: 'front',
    window: [0.366, 0.485],
    side: 'left',
    tone: 'light',
    kicker: '05 — The anatomy',
    title: 'Layer by layer',
    body: 'Crystal, bezel, hands, sunray dial, date wheel, calendar module, calibre — the watch opens along its axis in ordered layers.',
  },
  {
    id: 'rear',
    window: [0.494, 0.586],
    side: 'right',
    tone: 'light',
    kicker: '06 — Rear architecture',
    title: 'Calibre 3235',
    body: 'Rotor, bridges, gear train, balance, escapement. Then every part returns along its own path — seals seated, caseback closed, no gaps.',
  },
  {
    id: 'lume',
    window: [0.6, 0.712],
    side: 'left',
    tone: 'dark',
    kicker: '07 — Chromalight',
    title: 'Light in the dark',
    body: 'Only the luminous inserts respond — hands, hour markers, bezel pip — in a long blue glow while the seconds keep moving.',
  },
  {
    id: 'predive',
    window: [0.726, 0.792],
    side: 'right',
    tone: 'light',
    kicker: '08 — Before the dive',
    title: 'Dry air',
    body: 'The sealed watch waits above a calm surface. No contact, no droplets — an air gap between steel and sea.',
  },
  {
    id: 'impact',
    window: [0.806, 0.862],
    side: 'left',
    tone: 'light',
    kicker: '09 — The moment',
    title: 'First contact',
    body: 'The Oyster case breaks the surface — a crown of water, outward ripples, a short trail of bubbles.',
  },
]

export const DEPTH_BLOCK = {
  meters: '300 m',
  feet: '1,000 ft',
  rating: 'Water resistance',
  note: 'A cinematic representation of the rating, not a pressure test.',
}

export const FINALE_BLOCK = {
  model: 'Submariner Date',
  ref: '126613LB — Oystersteel & yellow gold',
  spec: 'Calibre 3235 · 70-hour power reserve · 300 m / 1,000 ft',
}
