import { TimelineEvaluation, MechanicalState, EnvironmentState } from '../types/watch';
import {
  clamp,
  lerp,
  smoothstep,
  easeInOutCubic,
  lerpArray,
  slerpEuler,
  interpolateColorHex,
  cleanZero,
} from './math';

export function evaluateTimeline(p: number, loadEntrance = 1.0): TimelineEvaluation {
  const progress = clamp(p, 0.0, 1.0);

  // Determine active phase
  let phaseIndex = 1;
  let phaseName = 'PHASE 01 — Arrival in the studio';
  let mechanicalState: MechanicalState = 'NORMAL_TIMEKEEPING';

  if (progress < 0.10) {
    phaseIndex = 1;
    phaseName = 'PHASE 01 — Arrival in the studio';
    mechanicalState = 'NORMAL_TIMEKEEPING';
  } else if (progress < 0.18) {
    phaseIndex = 2;
    phaseName = 'PHASE 02 — Date and sapphire optics';
    mechanicalState = 'DATE_SETTING';
  } else if (progress < 0.30) {
    phaseIndex = 3;
    phaseName = 'PHASE 03 — Crown and time adjustment';
    if (progress < 0.21) mechanicalState = 'NORMAL_TIMEKEEPING';
    else if (progress < 0.23) mechanicalState = 'CROWN_UNSCREWING';
    else if (progress < 0.28) mechanicalState = 'TIME_SETTING';
    else mechanicalState = 'CROWN_RESEALING';
  } else if (progress < 0.36) {
    phaseIndex = 4;
    phaseName = 'PHASE 04 — Ceramic bezel and transition to engineering';
    mechanicalState = 'BEZEL_ADJUSTMENT';
  } else if (progress < 0.49) {
    phaseIndex = 5;
    phaseName = 'PHASE 05 — Front exploded view';
    mechanicalState = 'EXPLODED_INSPECTION';
  } else if (progress < 0.59) {
    phaseIndex = 6;
    phaseName = 'PHASE 06 — Rear architecture and reassembly';
    mechanicalState = progress < 0.55 ? 'EXPLODED_INSPECTION' : 'REASSEMBLY';
  } else if (progress < 0.72) {
    phaseIndex = 7;
    phaseName = 'PHASE 07 — Chromalight illumination';
    mechanicalState = 'LUME_DISPLAY';
  } else if (progress < 0.80) {
    phaseIndex = 8;
    phaseName = 'PHASE 08 — Dry pre-dive preparation';
    mechanicalState = 'PRE_DIVE';
  } else if (progress < 0.87) {
    phaseIndex = 9;
    phaseName = 'PHASE 09 — Water impact and immersion';
    mechanicalState = 'WATER_ENTRY';
  } else if (progress < 0.95) {
    phaseIndex = 10;
    phaseName = 'PHASE 10 — Underwater depth and performance';
    mechanicalState = 'UNDERWATER';
  } else {
    phaseIndex = 11;
    phaseName = 'PHASE 11 — The final signature';
    mechanicalState = 'FINALE';
  }

  // Camera trajectory keyframes
  // [progress, pos, target, fov]
  const cameraKeyframes: Array<{
    p: number;
    pos: [number, number, number];
    target: [number, number, number];
    fov: number;
  }> = [
    { p: 0.00, pos: [0.00, 0.01, 0.19], target: [0.00, 0.00, 0.00], fov: 32 },
    { p: 0.06, pos: [0.00, 0.015, 0.18], target: [0.00, 0.00, 0.00], fov: 30 },
    { p: 0.10, pos: [0.00, 0.00, 0.15], target: [0.00, 0.00, 0.00], fov: 28 },
    { p: 0.14, pos: [0.012, 0.002, 0.065], target: [0.011, 0.00, 0.00], fov: 22 },
    { p: 0.18, pos: [0.035, 0.005, 0.11], target: [0.01, 0.00, 0.00], fov: 26 },
    { p: 0.23, pos: [0.055, 0.002, 0.07], target: [0.018, 0.00, 0.00], fov: 24 },
    { p: 0.28, pos: [0.055, 0.002, 0.07], target: [0.018, 0.00, 0.00], fov: 24 },
    { p: 0.30, pos: [0.00, 0.035, 0.09], target: [0.00, 0.015, 0.00], fov: 25 },
    { p: 0.34, pos: [0.02, 0.025, 0.14], target: [0.00, 0.00, 0.00], fov: 28 },
    { p: 0.36, pos: [0.045, 0.00, 0.16], target: [0.00, 0.00, 0.00], fov: 28 },
    { p: 0.46, pos: [0.08, 0.015, 0.18], target: [0.00, 0.00, 0.00], fov: 28 },
    { p: 0.52, pos: [-0.09, 0.015, -0.16], target: [0.00, 0.00, 0.00], fov: 28 },
    { p: 0.58, pos: [0.03, 0.00, 0.17], target: [0.00, 0.00, 0.00], fov: 28 },
    { p: 0.59, pos: [0.00, 0.00, 0.15], target: [0.00, 0.00, 0.00], fov: 27 },
    { p: 0.70, pos: [0.00, 0.00, 0.14], target: [0.00, 0.00, 0.00], fov: 26 },
    { p: 0.75, pos: [0.06, 0.01, 0.22], target: [0.00, -0.01, 0.00], fov: 32 },
    { p: 0.80, pos: [0.05, 0.00, 0.23], target: [0.00, -0.02, 0.00], fov: 32 },
    { p: 0.84, pos: [0.03, -0.02, 0.23], target: [0.00, -0.04, 0.00], fov: 31 },
    { p: 0.87, pos: [0.02, -0.03, 0.21], target: [0.00, -0.04, 0.00], fov: 30 },
    { p: 0.93, pos: [0.03, -0.02, 0.19], target: [0.00, -0.02, 0.00], fov: 28 },
    { p: 0.98, pos: [0.00, 0.00, 0.175], target: [0.00, 0.00, 0.00], fov: 27 },
    { p: 1.00, pos: [0.00, 0.00, 0.175], target: [0.00, 0.00, 0.00], fov: 27 },
  ];

  // Interpolate camera
  let camPos: [number, number, number] = [0, 0, 0.2];
  let camTarget: [number, number, number] = [0, 0, 0];
  let camFov = 30;

  for (let i = 0; i < cameraKeyframes.length - 1; i++) {
    const kA = cameraKeyframes[i];
    const kB = cameraKeyframes[i + 1];
    if (progress >= kA.p && progress <= kB.p) {
      const segT = easeInOutCubic((progress - kA.p) / (kB.p - kA.p));
      camPos = lerpArray(kA.pos, kB.pos, segT);
      camTarget = lerpArray(kA.target, kB.target, segT);
      camFov = lerp(kA.fov, kB.fov, segT);
      break;
    }
  }

  // Watch pose keyframes
  // [progress, pos, rotXYZ]
  const watchKeyframes: Array<{
    p: number;
    pos: [number, number, number];
    rot: [number, number, number];
  }> = [
    { p: 0.00, pos: [0.00, -0.08 * (1 - loadEntrance), 0.00], rot: [0.35, -0.65, 0.15] },
    { p: 0.06, pos: [0.00, 0.00, 0.00], rot: [0.35, -0.65, 0.15] },
    { p: 0.10, pos: [0.00, 0.00, 0.00], rot: [0.00, 0.00, 0.00] },
    { p: 0.14, pos: [0.00, 0.00, 0.00], rot: [0.00, -0.05, 0.00] },
    { p: 0.18, pos: [0.00, 0.00, 0.00], rot: [0.10, 0.70, -0.05] },
    { p: 0.26, pos: [0.00, 0.00, 0.00], rot: [0.10, 0.75, -0.05] },
    { p: 0.30, pos: [0.00, 0.00, 0.00], rot: [-0.45, 0.15, -0.10] },
    { p: 0.36, pos: [0.00, 0.00, 0.00], rot: [0.00, 1.45, 0.00] },
    { p: 0.46, pos: [0.00, 0.00, 0.00], rot: [0.08, 0.65, 0.00] },
    { p: 0.52, pos: [0.00, 0.00, 0.00], rot: [0.08, -2.45, 0.00] },
    { p: 0.58, pos: [0.00, 0.00, 0.00], rot: [0.00, 1.45, 0.00] },
    { p: 0.59, pos: [0.00, 0.00, 0.00], rot: [0.00, 0.00, 0.00] },
    { p: 0.70, pos: [0.00, 0.00, 0.00], rot: [0.00, 0.00, 0.00] },
    { p: 0.75, pos: [0.00, 0.045, 0.00], rot: [0.15, 0.55, -0.05] },
    { p: 0.80, pos: [0.00, 0.038, 0.00], rot: [0.15, 0.55, -0.05] }, // Dry air gap above water (waterline at y = -0.015)
    { p: 0.82, pos: [0.00, 0.005, 0.00], rot: [0.20, 0.50, -0.05] }, // First contact
    { p: 0.84, pos: [0.00, -0.035, 0.00], rot: [0.25, 0.45, -0.05] }, // Submerging
    { p: 0.87, pos: [0.00, -0.055, 0.00], rot: [0.25, 0.40, -0.05] }, // Fully submerged
    { p: 0.93, pos: [0.00, -0.045, 0.00], rot: [0.18, 0.30, -0.02] },
    { p: 0.98, pos: [0.00, 0.00, 0.00], rot: [0.00, 0.00, 0.00] },
    { p: 1.00, pos: [0.00, 0.00, 0.00], rot: [0.00, 0.00, 0.00] },
  ];

  let watchPos: [number, number, number] = [0, 0, 0];
  let watchRot: [number, number, number] = [0, 0, 0];

  for (let i = 0; i < watchKeyframes.length - 1; i++) {
    const kA = watchKeyframes[i];
    const kB = watchKeyframes[i + 1];
    if (progress >= kA.p && progress <= kB.p) {
      const segT = easeInOutCubic((progress - kA.p) / (kB.p - kA.p));
      watchPos = lerpArray(kA.pos, kB.pos, segT);
      watchRot = slerpEuler(kA.rot, kB.rot, segT);
      break;
    }
  }

  // Exploded Offsets
  // Phase 5 (0.36 - 0.49): Front explosion
  // Phase 6 (0.49 - 0.59): Rear explosion + reassembly back to 0
  let frontExplodeT = 0;
  let rearExplodeT = 0;

  if (progress >= 0.36 && progress <= 0.46) {
    frontExplodeT = smoothstep(0.36, 0.46, progress);
  } else if (progress > 0.46 && progress < 0.55) {
    frontExplodeT = 1.0;
  } else if (progress >= 0.55 && progress <= 0.58) {
    // Reassembly
    frontExplodeT = 1.0 - smoothstep(0.55, 0.58, progress);
  } else {
    frontExplodeT = 0.0;
  }

  if (progress >= 0.46 && progress <= 0.52) {
    rearExplodeT = smoothstep(0.46, 0.52, progress);
  } else if (progress > 0.52 && progress < 0.55) {
    rearExplodeT = 1.0;
  } else if (progress >= 0.55 && progress <= 0.58) {
    rearExplodeT = 1.0 - smoothstep(0.55, 0.58, progress);
  } else {
    rearExplodeT = 0.0;
  }

  const explodedOffsets = {
    crystal: cleanZero(frontExplodeT * 0.038),
    cyclops: cleanZero(frontExplodeT * 0.042),
    bezel: cleanZero(frontExplodeT * 0.024),
    bezelInsert: cleanZero(frontExplodeT * 0.028),
    handsSeconds: cleanZero(frontExplodeT * 0.016),
    handsMinute: cleanZero(frontExplodeT * 0.013),
    handsHour: cleanZero(frontExplodeT * 0.010),
    dial: cleanZero(frontExplodeT * 0.006),
    dateDisc: cleanZero(frontExplodeT * 0.003),
    calendarWheel: cleanZero(frontExplodeT * 0.001),
    caseback: cleanZero(-rearExplodeT * 0.032),
    caseGasket: cleanZero(-rearExplodeT * 0.025),
    rotor: cleanZero(-rearExplodeT * 0.018),
    bridges: cleanZero(-rearExplodeT * 0.012),
    gearTrain: cleanZero(-rearExplodeT * 0.007),
    balanceWheel: cleanZero(-rearExplodeT * 0.005),
  };

  // Date Setting (0.10 - 0.18): 28 -> 29 (at 0.14) -> 30 (at 0.16)
  let dateNumber = 28;
  let dateOffset = 0;
  if (progress < 0.138) {
    dateNumber = 28;
    dateOffset = 0;
  } else if (progress < 0.146) {
    const t = smoothstep(0.138, 0.146, progress);
    dateOffset = t; // indices from 28 to 29
    dateNumber = t >= 0.5 ? 29 : 28;
  } else if (progress < 0.158) {
    dateNumber = 29;
    dateOffset = 1.0;
  } else if (progress < 0.166) {
    const t = smoothstep(0.158, 0.166, progress);
    dateOffset = 1.0 + t; // indices from 29 to 30
    dateNumber = t >= 0.5 ? 30 : 29;
  } else {
    dateOffset = 2.0;
    dateNumber = 30;
  }

  // Crown Mechanics (0.18 - 0.30)
  // 0.18 -> 0.21: Unscrew (crown turns CCW, moves out by 0.0012)
  // 0.21 -> 0.23: Pull out to setting position (moves out by 0.0025)
  // 0.23 -> 0.28: Time setting (crown turns, hands turn, seconds halted)
  // 0.28 -> 0.30: Push in and screw down (resealed)
  let crownUnscrew = 0;
  let crownPull = 0;
  let crownTurn = 0;
  let secondsStopped = false;
  let handTimeOffset = 0;

  if (progress >= 0.18 && progress < 0.21) {
    crownUnscrew = smoothstep(0.18, 0.21, progress);
    crownTurn = crownUnscrew * Math.PI * 2;
  } else if (progress >= 0.21 && progress < 0.23) {
    crownUnscrew = 1.0;
    crownPull = smoothstep(0.21, 0.23, progress);
  } else if (progress >= 0.23 && progress < 0.28) {
    crownUnscrew = 1.0;
    crownPull = 1.0;
    secondsStopped = true;
    const setT = (progress - 0.23) / (0.28 - 0.23);
    crownTurn = setT * Math.PI * 6; // turns 3 full revolutions
    handTimeOffset = setT * 2.5; // advances 2.5 hours
  } else if (progress >= 0.28 && progress < 0.30) {
    const resealT = (progress - 0.28) / (0.30 - 0.28);
    crownPull = 1.0 - resealT;
    crownUnscrew = 1.0 - resealT;
    crownTurn = (1.0 - resealT) * Math.PI * 2;
    handTimeOffset = 2.5;
  } else if (progress >= 0.30) {
    crownUnscrew = 0;
    crownPull = 0;
    crownTurn = 0;
    handTimeOffset = 2.5;
  }

  // Bezel Rotation (0.30 - 0.36)
  // Discrete 120 clicks: 1 full rotation is 120 clicks, 1 click = 2pi / 120 = 0.05236 rad
  let bezelRotation = 0;
  if (progress >= 0.30 && progress < 0.34) {
    const rawClicks = Math.floor(smoothstep(0.30, 0.34, progress) * 30); // 30 clicks = 90 deg counter-clockwise
    bezelRotation = cleanZero(-rawClicks * (Math.PI * 2 / 60)); // 60 graduations
  } else if (progress >= 0.34) {
    bezelRotation = cleanZero(-30 * (Math.PI * 2 / 60));
  }

  // Environment Interpolation across 5 states:
  // A: White studio #F5F7FA to ice blue #C4DCEB (0 - 0.10)
  // B: Dry navy #102B46 / #081C30 (0.10 - 0.30)
  // C: Pure white engineering #FFFFFF (0.30 - 0.59)
  // D: Chromalight black #02060A (0.59 - 0.72)
  // E: Air/Water #DAE8F2 / #0B4770 (0.72 - 0.87)
  // F: Deep Ocean #07518A to #031B2C (0.87 - 1.00)
  let bgColor = '#F5F7FA';
  let fogColor = '#E8F0F8';
  let lightIntensity = 2.2;
  let ambientIntensity = 0.8;
  let spotColor = '#FFFFFF';
  let envType: EnvironmentState['envType'] = 'whiteStudio';
  let lumeIntensity = 0.0;
  const waterLevel = -0.015; // world Y plane
  let waterOpacity = 0.0;
  let causticsIntensity = 0.0;

  if (progress < 0.10) {
    const t = progress / 0.10;
    bgColor = interpolateColorHex('#F7F8FA', '#C4DCEB', t);
    fogColor = '#E2EFF7';
    lightIntensity = 2.4;
    ambientIntensity = 0.9;
    envType = 'whiteStudio';
  } else if (progress < 0.18) {
    const t = (progress - 0.10) / 0.08;
    bgColor = interpolateColorHex('#C4DCEB', '#102B46', t);
    fogColor = interpolateColorHex('#E2EFF7', '#102B46', t);
    lightIntensity = lerp(2.4, 2.8, t);
    ambientIntensity = lerp(0.9, 0.6, t);
    envType = 'navyStudio';
  } else if (progress < 0.30) {
    const t = (progress - 0.18) / 0.12;
    bgColor = interpolateColorHex('#102B46', '#081C30', t);
    fogColor = '#081C30';
    lightIntensity = 2.8;
    ambientIntensity = 0.5;
    envType = 'navyStudio';
  } else if (progress < 0.36) {
    const t = (progress - 0.30) / 0.06;
    bgColor = interpolateColorHex('#081C30', '#F7F8FA', t);
    fogColor = interpolateColorHex('#081C30', '#F7F8FA', t);
    lightIntensity = lerp(2.8, 2.5, t);
    ambientIntensity = lerp(0.5, 0.95, t);
    envType = 'engineeringWhite';
  } else if (progress < 0.59) {
    bgColor = '#FFFFFF';
    fogColor = '#FFFFFF';
    lightIntensity = 2.6;
    ambientIntensity = 1.0;
    envType = 'engineeringWhite';
  } else if (progress < 0.72) {
    envType = 'chromalightDark';
    if (progress < 0.63) {
      const t = (progress - 0.59) / 0.04;
      bgColor = interpolateColorHex('#FFFFFF', '#101820', t);
      fogColor = bgColor;
      lightIntensity = lerp(2.6, 0.6, t);
      ambientIntensity = lerp(1.0, 0.2, t);
      lumeIntensity = lerp(0.0, 0.5, t);
    } else if (progress < 0.67) {
      const t = (progress - 0.63) / 0.04;
      bgColor = interpolateColorHex('#101820', '#02060A', t);
      fogColor = bgColor;
      lightIntensity = lerp(0.6, 0.1, t);
      ambientIntensity = lerp(0.2, 0.05, t);
      lumeIntensity = lerp(0.5, 1.0, t);
    } else if (progress < 0.70) {
      bgColor = '#02060A';
      fogColor = '#02060A';
      lightIntensity = 0.08;
      ambientIntensity = 0.03;
      lumeIntensity = 1.0;
    } else {
      const t = (progress - 0.70) / 0.02;
      bgColor = interpolateColorHex('#02060A', '#DAE8F2', t);
      fogColor = bgColor;
      lightIntensity = lerp(0.08, 2.0, t);
      ambientIntensity = lerp(0.03, 0.7, t);
      lumeIntensity = lerp(1.0, 0.1, t);
    }
  } else if (progress < 0.80) {
    // Phase 8: Dry pre-dive
    const t = (progress - 0.72) / 0.08;
    bgColor = interpolateColorHex('#DAE8F2', '#B8D4E8', t);
    fogColor = bgColor;
    lightIntensity = 2.4;
    ambientIntensity = 0.8;
    envType = 'airWater';
    waterOpacity = smoothstep(0.76, 0.80, progress) * 0.85;
  } else if (progress < 0.87) {
    // Phase 9: Water impact
    const t = (progress - 0.80) / 0.07;
    bgColor = interpolateColorHex('#B8D4E8', '#07518A', t);
    fogColor = interpolateColorHex('#B8D4E8', '#07518A', t);
    lightIntensity = lerp(2.4, 2.0, t);
    ambientIntensity = lerp(0.8, 0.6, t);
    envType = 'airWater';
    waterOpacity = 0.92;
    causticsIntensity = smoothstep(0.82, 0.87, progress);
  } else if (progress < 0.95) {
    // Phase 10: Underwater depth
    const t = (progress - 0.87) / 0.08;
    bgColor = interpolateColorHex('#07518A', '#031B2C', t);
    fogColor = interpolateColorHex('#07518A', '#031B2C', t);
    lightIntensity = lerp(2.0, 1.6, t);
    ambientIntensity = lerp(0.6, 0.4, t);
    envType = 'deepOcean';
    waterOpacity = 0.95;
    causticsIntensity = 1.0;
  } else {
    // Phase 11: Final signature
    bgColor = '#031B2C';
    fogColor = '#031B2C';
    lightIntensity = 1.8;
    ambientIntensity = 0.45;
    spotColor = '#56CFFF';
    envType = 'deepOcean';
    waterOpacity = 0.95;
    causticsIntensity = 0.85;
  }

  // Water Simulation Transition values
  let contactProgress = 0.0;
  let splashIntensity = 0.0;
  let rippleRadius = 0.0;
  let submergedFraction = 0.0;

  if (progress >= 0.80 && progress < 0.87) {
    contactProgress = (progress - 0.80) / 0.07;
    if (progress < 0.84) {
      splashIntensity = smoothstep(0.80, 0.83, progress);
    } else {
      splashIntensity = 1.0 - smoothstep(0.83, 0.87, progress);
    }
    rippleRadius = (progress - 0.80) * 0.35;
    submergedFraction = smoothstep(0.81, 0.86, progress);
  } else if (progress >= 0.87) {
    contactProgress = 1.0;
    splashIntensity = 0.0;
    rippleRadius = 0.05;
    submergedFraction = 1.0;
  }

  // UI / Typography Opacities
  const typography = {
    heroTitleOpacity: smoothstep(0.01, 0.04, progress) * (1.0 - smoothstep(0.08, 0.11, progress)),
    dateOpticsOpacity: smoothstep(0.10, 0.13, progress) * (1.0 - smoothstep(0.16, 0.18, progress)),
    crownInfoOpacity: smoothstep(0.19, 0.22, progress) * (1.0 - smoothstep(0.28, 0.30, progress)),
    bezelInfoOpacity: smoothstep(0.30, 0.32, progress) * (1.0 - smoothstep(0.34, 0.36, progress)),
    engineeringAnnotationOpacity: smoothstep(0.38, 0.42, progress) * (1.0 - smoothstep(0.56, 0.59, progress)),
    chromalightInfoOpacity: smoothstep(0.60, 0.64, progress) * (1.0 - smoothstep(0.70, 0.72, progress)),
    preDiveInfoOpacity: smoothstep(0.73, 0.76, progress) * (1.0 - smoothstep(0.79, 0.81, progress)),
    depthRatingOpacity: smoothstep(0.88, 0.91, progress) * (1.0 - smoothstep(0.94, 0.96, progress)),
    finalTitleOpacity: smoothstep(0.96, 0.99, progress),
  };

  return {
    progress,
    phaseIndex,
    phaseName,
    mechanicalState,
    camera: {
      position: camPos,
      target: camTarget,
      fov: camFov,
    },
    watch: {
      position: watchPos,
      rotation: watchRot,
    },
    explodedOffsets,
    environment: {
      bgColor,
      fogColor,
      fogNear: envType === 'deepOcean' ? 0.08 : 0.12,
      fogFar: envType === 'deepOcean' ? 0.45 : 0.65,
      lightIntensity,
      ambientIntensity,
      spotColor,
      envType,
      lumeIntensity,
      waterLevel,
      waterOpacity,
      causticsIntensity,
    },
    dateNumber,
    dateOffset,
    bezelRotation,
    crownUnscrew,
    crownPull,
    crownTurn,
    secondsStopped,
    handTimeOffset,
    waterTransition: {
      contactProgress,
      splashIntensity,
      rippleRadius,
      submergedFraction,
    },
    typography,
  };
}
