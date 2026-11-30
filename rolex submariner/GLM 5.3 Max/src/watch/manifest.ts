import { FRONT_WINDOWS, REAR_WINDOWS } from '../experience/timeline'

/**
 * Manifest of watch parts: stable pivots, separation axes, assembled local
 * transforms (positions relative to watchRoot) and exploded offsets.
 * Front layers separate along +Z (dial axis); rear layers along −Z.
 * This is the single source of truth referenced by Watch.tsx and exported
 * for the capture manifest / README.
 */

export interface PartEntry {
  name: string
  /** pivot / assembled local position in watch space (meters) */
  pivot: [number, number, number]
  /** separation axis (watch space) */
  axis: [number, number, number]
  /** assembled position of the node origin */
  assembled: [number, number, number]
  /** exploded offset (meters, along axis) at full separation */
  explodeDist: number
  /** separation window in p (from the timeline windows) */
  window: { up: [number, number]; down: [number, number] }
  note: string
}

export const CASE_DIAMETER = 0.041
export const DIAL_Z = 0.0055
export const CROWN_X = 0.0242

export const FRONT_PARTS: PartEntry[] = [
  {
    name: 'crystal',
    pivot: [0, 0, 0.009],
    axis: [0, 0, 1],
    assembled: [0, 0, 0],
    explodeDist: 0.03,
    window: FRONT_WINDOWS.crystal,
    note: 'sapphire crystal, IOR 1.76',
  },
  {
    name: 'cyclops',
    pivot: [0.0125, 0, 0.011],
    axis: [0, 0, 1],
    assembled: [0.0125, 0, 0.0106],
    explodeDist: 0.033,
    window: FRONT_WINDOWS.cyclops,
    note: 'Cyclops lens over the date window',
  },
  {
    name: 'bezelCarrier',
    pivot: [0, 0, 0.0044],
    axis: [0, 0, 1],
    assembled: [0, 0, 0],
    explodeDist: 0.023,
    window: FRONT_WINDOWS.bezelCarrier,
    note: 'knurled bezel carrier ring',
  },
  {
    name: 'bezelInsert',
    pivot: [0, 0, 0.0066],
    axis: [0, 0, 1],
    assembled: [0, 0, 0.0062],
    explodeDist: 0.026,
    window: FRONT_WINDOWS.bezelInsert,
    note: 'blue Cerachrom insert (child of carrier, +0.003 relative)',
  },
  {
    name: 'pip',
    pivot: [0, 0.0182, 0.0066],
    axis: [0, 0, 1],
    assembled: [0, 0.0182, 0.0015],
    explodeDist: 0.0265,
    window: FRONT_WINDOWS.pip,
    note: 'luminous bezel pip at 12',
  },
  {
    name: 'hands',
    pivot: [0, 0, 0.0064],
    axis: [0, 0, 1],
    assembled: [0, 0, 0],
    explodeDist: 0.019,
    window: FRONT_WINDOWS.hands,
    note: 'hour / minute / seconds hand stack',
  },
  {
    name: 'dial',
    pivot: [0, 0, DIAL_Z],
    axis: [0, 0, 1],
    assembled: [0, 0, 0],
    explodeDist: 0.0145,
    window: FRONT_WINDOWS.dial,
    note: 'sunray dial with 3 o’clock date aperture',
  },
  {
    name: 'dateDisc',
    pivot: [0, 0, 0.0042],
    axis: [0, 0, 1],
    assembled: [0, 0, 0],
    explodeDist: 0.011,
    window: FRONT_WINDOWS.dateDisc,
    note: '31-position date wheel behind the dial',
  },
  {
    name: 'calendar',
    pivot: [0.0095, 0, 0.0008],
    axis: [0, 0, 1],
    assembled: [0.0095, 0, 0.0008],
    explodeDist: 0.0085,
    window: FRONT_WINDOWS.calendar,
    note: 'instant-change calendar module',
  },
  {
    name: 'movement',
    pivot: [0, 0, -0.0012],
    axis: [0, 0, 1],
    assembled: [0, 0, 0],
    explodeDist: 0.005,
    window: FRONT_WINDOWS.movement,
    note: 'mainplate, barrel, gear train, balance, escapement',
  },
]

export const REAR_PARTS: PartEntry[] = [
  {
    name: 'caseback',
    pivot: [0, 0, -0.0074],
    axis: [0, 0, 1],
    assembled: [0, 0, -0.0074],
    explodeDist: -0.034,
    window: REAR_WINDOWS.caseback,
    note: 'domed Oyster caseback',
  },
  {
    name: 'caseGasket',
    pivot: [0, 0, -0.0062],
    axis: [0, 0, 1],
    assembled: [0, 0, -0.0062],
    explodeDist: -0.024,
    window: REAR_WINDOWS.caseGasket,
    note: 'caseback gasket',
  },
  {
    name: 'rotor',
    pivot: [0, 0, -0.0054],
    axis: [0, 0, 1],
    assembled: [0, 0, -0.0054],
    explodeDist: -0.017,
    window: REAR_WINDOWS.rotor,
    note: 'perpetual winding rotor',
  },
  {
    name: 'bridges',
    pivot: [0, 0, -0.004],
    axis: [0, 0, 1],
    assembled: [0, 0, -0.004],
    explodeDist: -0.013,
    window: REAR_WINDOWS.bridges,
    note: 'rhodium bridges',
  },
  {
    name: 'gearTrain',
    pivot: [0, 0, -0.0019],
    axis: [0, 0, 1],
    assembled: [0, 0, -0.0019],
    explodeDist: -0.01,
    window: REAR_WINDOWS.gearTrain,
    note: 'going train wheels',
  },
  {
    name: 'barrel',
    pivot: [-0.0068, 0.0045, -0.0016],
    axis: [0, 0, 1],
    assembled: [-0.0068, 0.0045, -0.0016],
    explodeDist: -0.009,
    window: REAR_WINDOWS.barrel,
    note: 'mainspring barrel',
  },
  {
    name: 'escapement',
    pivot: [0.0068, -0.0052, -0.0022],
    axis: [0, 0, 1],
    assembled: [0.0068, -0.0052, -0.0022],
    explodeDist: -0.011,
    window: REAR_WINDOWS.escapement,
    note: 'pallet lever and escape wheel',
  },
  {
    name: 'balance',
    pivot: [0.0035, -0.0075, -0.0022],
    axis: [0, 0, 1],
    assembled: [0.0035, -0.0075, -0.0022],
    explodeDist: -0.007,
    window: REAR_WINDOWS.balance,
    note: 'balance wheel',
  },
]

export const WATCH_MANIFEST = {
  model: 'Submariner Date 126613LB (independent concept)',
  caseDiameterMeters: CASE_DIAMETER,
  crownAssembledX: CROWN_X,
  crownUnscrewTravel: 0.0013,
  crownPullTravel: 0.0026,
  dateStepRad: (2 * Math.PI) / 31,
  bezelClickRad: (2 * Math.PI) / 60,
  front: FRONT_PARTS,
  rear: REAR_PARTS,
}
