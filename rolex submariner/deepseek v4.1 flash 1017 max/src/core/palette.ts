/** Shared palette — derived from the production brief (PDF p.14) and the campaign frames. */
export const PALETTE = {
  studioWhite: "#F7F8FA",
  iceBlue: "#C4DCEB",
  dryNavy: "#081C30",
  engineeringWhite: "#FFFFFF",
  charcoal: "#101820",
  lumeBlack: "#02060A",
  chromalight: "#56CFFF",
  oceanBlue: "#07518A",
  oceanDepths: "#031B2C",
  darkType: "#10283B",
  ivory: "#F4F5F2",
  gold: "#CBA66A",
  blueStudio: "#102B46",
  airSoft: "#DAE8F2",
  waterMid: "#0B4770",
} as const;

export type PaletteKey = keyof typeof PALETTE;
