/**
 * Authoritative dimensions for the Rolex Submariner Date 126613LB, modelled in
 * metres (case diameter = 0.041). Values follow published specifications
 * (41 mm case, 47.6 mm lug-to-lug, 12.5 mm thickness, 21 mm lug width) and
 * researched product photography; internal movement geometry is a
 * representative approximation, documented in docs/MECHANICAL_ASSUMPTIONS.md.
 *
 * Local axes: +Z = dial normal (front), +Y = 12 o'clock, +X = 3 o'clock (crown).
 */
export const SPEC = {
  case: {
    diameter: 0.041,
    radius: 0.0205,
    lugToLug: 0.0476,
    lugWidth: 0.021,
    thickness: 0.0125,
    bandTopZ: -0.0004,
    bandBottomZ: -0.0092,
    lugThickness: 0.0031,
    lugOuterX: 0.0135,
    lugTipY: 0.0238,
  },
  bezel: {
    outerRadius: 0.0204,
    insertOuterRadius: 0.01985,
    insertInnerRadius: 0.01565,
    carrierInnerRadius: 0.0156,
    topZ: 0.00235,
    insertZ: 0.00145,
    teeth: 96,
    toothDepth: 0.00016,
  },
  dial: {
    radius: 0.0155,
    z: 0,
    thickness: 0.0006,
    markerRadius: 0.0114,
    dateCenterX: 0.01035,
    dateCenterY: 0,
    dateWidth: 0.0033,
    dateHeight: 0.00185,
    chapterRadius: 0.01455,
  },
  crystal: {
    radius: 0.01585,
    edgeZ: 0.0001,
    topZ: 0.00175,
    thickness: 0.0014,
    dome: 0.00022,
  },
  cyclops: {
    x: 0.01035,
    y: 0,
    radius: 0.00425,
    sagitta: 0.00115,
    z: 0.0019,
  },
  caseback: {
    radius: 0.0192,
    frontZ: -0.0092,
    backZ: -0.0107,
    dome: 0.0006,
    gasketRadius: 0.0183,
  },
  crown: {
    x: 0.0262,
    radius: 0.00315,
    height: 0.0025, // along X
    tubeStartX: 0.0203,
    tubeEndX: 0.0232,
    tubeRadius: 0.00162,
    travelMax: 0.00195,
  },
  hands: {
    hourLength: 0.0092,
    minuteLength: 0.0137,
    secondsLength: 0.0151,
    hourZ: 0.00072,
    minuteZ: 0.00098,
    secondsZ: 0.00124,
  },
  movement: {
    radius: 0.0146,
    frontZ: -0.0015,
    backZ: -0.0089,
    mainplateZ: -0.0074,
    rotorZ: -0.00915,
    balanceCenter: [0.0071, 0.0061] as const,
    barrelCenter: [-0.0049, 0.0044] as const,
  },
  bracelet: {
    widthAtCase: 0.021,
    widthAtClasp: 0.0165,
    thickness: 0.00265,
    centerLinkWidth: 0.0066,
    outerLinkWidth: 0.0071,
    startY: 0.0234,
    startZ: -0.0034,
    linkCount: 12,
    loopBackZ: -0.0555,
    claspLength: 0.026,
    claspWidth: 0.0172,
  },
  waterLevel: 0,
} as const;

export const DEG = Math.PI / 180;

export const WATCH_BOUNDS = {
  radius: 0.0205,
  height: 0.0125,
  braceletY: 0.04,
  braceletZ: -0.057,
} as const;
