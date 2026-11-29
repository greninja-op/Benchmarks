/**
 * Real-world dimensions of the Rolex Submariner Date 126613LB.
 * Modeled in meters (per brief page 15). Values marked (a) are documented approximations
 * derived from public product photography and horology references, since official CAD
 * data is not available. See docs/KNOWN-FIDELITY-LIMITATIONS.md.
 */

/** Case outside diameter: 41 mm */
export const CASE_DIAMETER = 0.041
export const R_CASE = CASE_DIAMETER / 2 // 0.0205

/** Mid-case radius at its widest (with crown guards) */
export const R_CASE_SIDE = 0.0218 // (a)

/** Case thickness approx (crystal top to caseback bottom ~12.3 mm) */
export const CASE_TOTAL_THICKNESS = 0.0123
/** Bezel/case midplane at z=0; dial plane */
export const DIAL_Z = 0.0032 // dial sits a few mm behind crystal
export const CRYSTAL_TOP_Z = 0.0054
export const CASEBACK_Z = -0.0062

/** Bezel: insert face outer radius ~ case radius, inner opening */
export const R_BEZEL_OUTER = 0.0205
export const R_BEZEL_INSERT_OUTER = 0.0189
export const R_BEZEL_INSERT_INNER = 0.0134
export const R_CRYSTAL_OPENING = 0.0130 // sapphire visible opening (seats on the rehaut)
export const BEZEL_HEIGHT = 0.0026

/** Crystal */
export const CRYSTAL_THICKNESS = 0.0022
export const CRYSTAL_DOME = 0.0006
/** Cyclops: date magnifier geometry */
export const CYCLOPS_RX = 0.0044
export const CYCLOPS_RY = 0.0033
export const CYCLOPS_DOME = 0.0007
export const CYCLOPS_Z = CRYSTAL_TOP_Z + 0.0008 // protrudes above flat crystal

/** Dial */
export const R_DIAL = 0.0128
export const DIAL_THICKNESS = 0.0006

/** Date aperture at 3 o'clock (+X) */
export const DATE_APERTURE_W = 0.0044
export const DATE_APERTURE_H = 0.0033
export const DATE_APERTURE_X = 0.0093

/** Date disc */
export const R_DATE_DISC = 0.0072
export const DATE_DISC_Z = DIAL_Z - 0.0009

/** Hands (lengths from center) */
export const HAND_HOUR_LEN = 0.0082
export const HAND_MINUTE_LEN = 0.0122
export const HAND_SECONDS_LEN = 0.0135
export const HAND_SECONDS_TAIL = 0.0042

/** Crown (Triplock), on +X axis */
export const CROWN_R = 0.00355
export const CROWN_LEN = 0.0029
export const CROWN_TUBE_LEN = 0.0021
export const CROWN_TUBE_R = 0.00135
export const CROWN_SEALED_X = R_CASE_SIDE + 0.0016 // crown body sits proud of crown guards (a)
export const CROWN_STEM_LEN = 0.006

/** Movement (Cal.3235): 28.5 mm, ~6 mm (a) */
export const R_MOVEMENT = 0.0122
export const MOVEMENT_MAINPLATE_Z = -0.0004
export const MOVEMENT_THICKNESS = 0.0055
export const R_ROTOR = 0.0132

/** Bracelet: 21 mm lug width tapering to ~16 mm */
export const BRACELET_WIDTH_LUG = 0.021
export const BRACELET_WIDTH_TAIL = 0.016
export const LINK_PITCH = 0.0058 // (a) per three-link row
export const LUG_GAP_Z = 0.0074 // half-distance between lug bar centers (a)
export const LUG_BAR_RADIUS = 0.0049 // bracelet curved radius when draped (a)

/** Lug geometry */
export const LUG_TIP_X = 0.0128 // lug tip extent from case center (a)
export const LUG_WIDTH = 0.0052 // lug width along z (a)

export const BEVEL_SEGMENT = 64

/** Date disc pivot in watch space (28 lands under the 3 o'clock aperture). */
export const DATE_DISC_CENTER = { x: 0.0034, y: 0 }





