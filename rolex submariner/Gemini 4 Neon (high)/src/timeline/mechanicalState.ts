import { COMPONENT_MANIFEST, WATCH_SPECS, type WatchNodeId } from '../watch/watchManifest';

export type MechanicalPhaseState =
  | 'NORMAL_TIMEKEEPING'
  | 'DATE_SETTING'
  | 'CROWN_UNSCREWING'
  | 'TIME_SETTING'
  | 'CROWN_RESEALING'
  | 'BEZEL_ADJUSTMENT'
  | 'EXPLODED_INSPECTION'
  | 'REASSEMBLY'
  | 'LUME_DISPLAY'
  | 'PRE_DIVE'
  | 'WATER_ENTRY'
  | 'UNDERWATER'
  | 'FINALE';

export interface MechanicalSnapshot {
  progress: number;
  state: MechanicalPhaseState;
  phaseIndex: number; // 1..11
  phaseName: string;

  // Hands (radians, clockwise negative around +Z in Three.js)
  hourAngle: number;
  minuteAngle: number;
  secondsAngle: number;
  secondsHalted: boolean;

  // Date disc (1..31 indexing)
  displayedDate: number; // 28, 29, 30
  dateDiscAngle: number; // radians around +Z

  // Crown operation (along local +X)
  crownAxialOffset: number; // meters (0 = sealed)
  crownSpinAngle: number; // radians around +X
  crownSealed: boolean;

  // Bezel unidirectional counterclockwise rotation (radians around +Z, positive = CCW)
  bezelAngle: number;
  bezelClickIndex: number;

  // Explosion progress 0..1 (0 = fully assembled, 1 = fully separated)
  explosionFactor: number;
  componentExplodeOffsets: Record<WatchNodeId, [number, number, number]>;
  rearMovementSpinActive: boolean;

  // Chromalight luminescence intensity 0..1 (only on luminous inserts!)
  lumeIntensity: number;

  // Water state (guaranteed 0 for all p <= 0.80!)
  waterVisible: boolean;
  waterImpactProgress: number; // 0 before p=0.80, 0..1 across 0.80..0.87, >1 underwater
  immersionFraction: number; // 0 = dry air, 0..1 crossing surface, 1 = submerged
  splashIntensity: number;
  bubbleDensity: number;
  causticsIntensity: number;
}

export function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge0 === edge1) return x < edge0 ? 0 : 1;
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export function smootherstep(edge0: number, edge1: number, x: number): number {
  if (edge0 === edge1) return x < edge0 ? 0 : 1;
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * t * (t * (t * 6 - 15) + 10);
}

export function remap(x: number, a: number, b: number): number {
  if (a === b) return 0;
  return clamp01((x - a) / (b - a));
}

// Base horological display time: 10:10:31 (iconic luxury watch framing leaving Rolex logo & date unobstructed!)
const BASE_HOURS = 10;
const BASE_MINUTES = 10;
const BASE_SECONDS = 31;

/**
 * Compute deterministic mechanical state from normalized scroll progress p in [0, 1]
 * and ambient elapsed time (seconds) for continuous live timekeeping.
 */
export function evaluateMechanicalState(
  rawP: number,
  elapsedSeconds: number
): MechanicalSnapshot {
  const p = clamp01(rawP);

  // 1. Determine canonical phase index (1..11) and MechanicalPhaseState
  let phaseIndex = 1;
  let phaseName = 'Arrival in the studio';
  let state: MechanicalPhaseState = 'NORMAL_TIMEKEEPING';

  if (p < 0.10) {
    phaseIndex = 1;
    phaseName = 'Arrival in the studio';
    state = 'NORMAL_TIMEKEEPING';
  } else if (p < 0.18) {
    phaseIndex = 2;
    phaseName = 'Date / sapphire optics';
    state = 'DATE_SETTING';
  } else if (p < 0.30) {
    phaseIndex = 3;
    phaseName = 'Crown / time adjustment';
    if (p < 0.23) state = 'CROWN_UNSCREWING';
    else if (p < 0.275) state = 'TIME_SETTING';
    else state = 'CROWN_RESEALING';
  } else if (p < 0.36) {
    phaseIndex = 4;
    phaseName = 'Bezel / transition to engineering';
    state = 'BEZEL_ADJUSTMENT';
  } else if (p < 0.49) {
    phaseIndex = 5;
    phaseName = 'The anatomy / front explosion';
    state = 'EXPLODED_INSPECTION';
  } else if (p < 0.59) {
    phaseIndex = 6;
    phaseName = 'Rear architecture / reassembly';
    state = p < 0.54 ? 'EXPLODED_INSPECTION' : 'REASSEMBLY';
  } else if (p < 0.72) {
    phaseIndex = 7;
    phaseName = 'Chromalight / light to darkness';
    state = 'LUME_DISPLAY';
  } else if (p < 0.80) {
    phaseIndex = 8;
    phaseName = 'Before the dive / dry air';
    state = 'PRE_DIVE';
  } else if (p < 0.87) {
    phaseIndex = 9;
    phaseName = 'The moment of impact';
    state = 'WATER_ENTRY';
  } else if (p < 0.95) {
    phaseIndex = 10;
    phaseName = 'Depth / performance';
    state = 'UNDERWATER';
  } else {
    phaseIndex = 11;
    phaseName = 'The final signature';
    state = 'FINALE';
  }

  // 2. Date wheel discrete indexing (28 -> 29 -> 30 in Phase 2: p=0.10..0.18)
  // Step 1: p in [0.132, 0.146] indexes 28 -> 29 with crisp mechanical jump
  // Step 2: p in [0.152, 0.166] indexes 29 -> 30
  // Stays at 30? Wait: let's check references: p=10..12 shows 28, p=14 transitions 28->29, p=16 transitions 29->30,
  // and later references (p=10/11/12/13) show 28 or 30 cleanly. Keeping it smoothly at 30 after p=0.166 is physically consistent
  // because the watch never mysteriously turns date backward unless scrolled backward!
  const step28to29 = smootherstep(0.132, 0.145, p);
  const step29to30 = smootherstep(0.152, 0.165, p);
  const dateFloat = 28 + step28to29 + step29to30; // 28.0 -> 29.0 -> 30.0
  const displayedDate = Math.round(dateFloat);
  const stepAngle = (Math.PI * 2) / WATCH_SPECS.dateDiscCount;
  // Index 0 on disc corresponds to date "1" at 3 o'clock; advancing date rotates disc cleanly
  const dateDiscAngle = (dateFloat - 1) * stepAngle;

  // 3. Crown unscrewing, pulling, time-setting, pushing & resealing (Phase 3: p=0.18..0.30)
  // 0.18..0.21: unscrewing (rotates 3.5 turns CCW, translates out by crownUnscrewTravel)
  // 0.21..0.23: pulled out to time-setting detent (+crownPullTravel)
  // 0.23..0.275: seconds hand HALTS; crown rotates continuously to advance minute hand by +38 minutes (and hour hand by +38/12)
  // 0.275..0.288: push back from setting detent
  // 0.288..0.30: screw down & reseal to exact 0.0 offset
  let crownAxialOffset = 0;
  let crownSpinAngle = 0;
  let timeSetMinutesDelta = 0;
  const secondsHalted = p >= 0.23 && p <= 0.275;

  if (p > 0.18 && p < 0.30) {
    const unscrewT = smootherstep(0.182, 0.212, p);
    const pullT = smootherstep(0.214, 0.230, p);
    const setT = smootherstep(0.232, 0.274, p);
    const pushBackT = smootherstep(0.275, 0.285, p);
    const screwInT = smootherstep(0.285, 0.298, p);

    const unscrewOut = unscrewT * (1 - screwInT);
    const pullOut = pullT * (1 - pushBackT);

    crownAxialOffset =
      unscrewOut * WATCH_SPECS.crownUnscrewTravel +
      pullOut * WATCH_SPECS.crownPullTravel;

    // Unscrewing spins 3 full turns; setting spins 2.5 turns; screwing down reverses 3 turns
    crownSpinAngle =
      unscrewT * Math.PI * 6 +
      setT * Math.PI * 5 -
      screwInT * Math.PI * 6;

    timeSetMinutesDelta = setT * 42; // advances 42 minutes (10:10 -> 10:52) during demo
  } else if (p >= 0.30) {
    // Preserve adjusted time cleanly after time-setting (or seamlessly hold 10:52 — actually wait!
    // Let's advance by +60 min (1 full hour, 10:10 -> 11:10) or +50 min so the hands still frame the ROLEX logo beautifully
    // in Phases 4-11! Wait: if timeSetMinutesDelta advances from 0 to +60 minutes, hands go 10:10 -> 11:10,
    // which keeps the iconic V-shape framing ROLEX at 12 o'clock AND shows clear visible 12:1 minute+hour hand movement!)
    timeSetMinutesDelta = 60;
  }

  // Wait: let's make timeSetMinutesDelta = setT * 60 inside Phase 3 so it is 100% continuous across p=0.30!
  if (p > 0.18 && p < 0.30) {
    const setT = smootherstep(0.232, 0.274, p);
    timeSetMinutesDelta = setT * 60;
  }

  const crownSealed = crownAxialOffset < 1e-6;

  // 4. Live timekeeping clock (28,800 vph = 8 discrete steps per second!)
  // Halts cleanly during TIME_SETTING; runs continuously in all other phases
  const effectiveElapsed = secondsHalted ? 0 : Math.max(0, elapsedSeconds);
  const quantizedSeconds = Math.floor(effectiveElapsed * 8) / 8;
  const totalSeconds = BASE_SECONDS + quantizedSeconds;
  const totalMinutes = BASE_MINUTES + timeSetMinutesDelta + totalSeconds / 60;
  const totalHours = BASE_HOURS + totalMinutes / 60;

  // In Three.js right-handed coordinates (+Z facing viewer), clockwise rotation is negative Z rotation
  const secondsAngle = -(totalSeconds / 60) * Math.PI * 2;
  const minuteAngle = -(totalMinutes / 60) * Math.PI * 2;
  const hourAngle = -((totalHours % 12) / 12) * Math.PI * 2;

  // 5. Unidirectional 120-click counterclockwise bezel rotation (Phase 4: p=0.30..0.36)
  // Rotates CCW by 18 discrete clicks (54 degrees = 9 minutes) across p=0.305..0.335,
  // then returns smoothly to 12 o'clock alignment off-macro / during widen (p=0.345..0.358)
  // via permissible forward/reset transition so Phase 5+ has pearl cleanly at 12 o'clock.
  let bezelClickIndex = 0;
  let bezelAngle = 0;
  if (p >= 0.302 && p <= 0.358) {
    const clickProgress = remap(p, 0.305, 0.336);
    const totalDemoClicks = 16; // 16 clicks = 48 degrees CCW
    if (p <= 0.340) {
      const rawClick = clickProgress * totalDemoClicks;
      const whole = Math.floor(rawClick);
      const frac = smootherstep(0.65, 1.0, rawClick - whole); // crisp mechanical detent snap
      bezelClickIndex = whole + frac;
    } else {
      // Smoothly return to 0 alignment during wide orbit transition
      const resetT = smootherstep(0.340, 0.356, p);
      bezelClickIndex = totalDemoClicks * (1 - resetT);
    }
    bezelAngle = (bezelClickIndex / 120) * Math.PI * 2; // +Z rotation is CCW!
  }

  // 6. Front & rear axial explosion (Phase 5: p=0.36..0.49, Phase 6: p=0.49..0.59)
  // 0.365..0.465: progressive separation 0 -> 1
  // 0.465..0.540: hold full explosion while orbiting to rear (p=0.49..0.52)
  // 0.540..0.585: exact reverse reassembly 1 -> 0 (0.0 guaranteed by p=0.585!)
  let explosionFactor = 0;
  if (p > 0.365 && p < 0.585) {
    if (p <= 0.465) {
      explosionFactor = smootherstep(0.365, 0.465, p);
    } else if (p <= 0.540) {
      explosionFactor = 1.0;
    } else {
      explosionFactor = 1.0 - smootherstep(0.540, 0.585, p);
    }
  }

  const componentExplodeOffsets = {} as Record<WatchNodeId, [number, number, number]>;
  (Object.keys(COMPONENT_MANIFEST) as WatchNodeId[]).forEach((id) => {
    const entry = COMPONENT_MANIFEST[id];
    const [winStart, winEnd] = entry.explosionWindow;
    const localT =
      explosionFactor <= 0
        ? 0
        : smootherstep(winStart, winEnd, explosionFactor);
    componentExplodeOffsets[id] =
      localT === 0
        ? [0, 0, 0]
        : [
            entry.explodedOffset[0] * localT,
            entry.explodedOffset[1] * localT,
            entry.explodedOffset[2] * localT,
          ];
  });

  const rearMovementSpinActive = p >= 0.48 && p <= 0.56;

  // 7. Chromalight lume intensity (Phase 7: p=0.59..0.72)
  // Fades up as studio dims to black (0.61 -> 0.665), holds 0.665..0.705, fades off 0.705..0.725
  let lumeIntensity = 0;
  if (p > 0.605 && p < 0.73) {
    const fadeIn = smootherstep(0.605, 0.665, p);
    const fadeOut = 1 - smootherstep(0.702, 0.728, p);
    lumeIntensity = fadeIn * fadeOut;
  }

  // 8. Water system (STRICT RULE: zero droplets/bubbles/contact for all p <= 0.80!)
  // Water plane becomes visible below dry watch at p >= 0.755 (Phase 8 pre-dive)
  // First contact at p = 0.818, half immersion at p = 0.840, complete immersion at p = 0.868
  const waterVisible = p >= 0.745;
  const waterImpactProgress = p <= 0.80 ? 0 : (p - 0.80) / 0.07;
  const immersionFraction = p <= 0.815 ? 0 : smootherstep(0.815, 0.868, p);

  // Splash crown peaks right at partial immersion (p=0.835..0.850) and settles by p=0.885
  const splashIntensity =
    p <= 0.816 || p >= 0.895
      ? 0
      : smootherstep(0.816, 0.838, p) * (1 - smootherstep(0.848, 0.892, p));

  // Bubbles appear ONLY after impact (p > 0.818), peak around 0.865, and completely dissipate by p = 0.955
  // so settled finale (p = 0.96..1.00) has ZERO distracting bubbles!
  const bubbleDensity =
    p <= 0.818 || p >= 0.965
      ? 0
      : smootherstep(0.818, 0.855, p) * (1 - smootherstep(0.905, 0.960, p));

  // Underwater caustics start only after immersion (p > 0.83) and remain calm & alive through p = 1.00
  const causticsIntensity = p <= 0.83 ? 0 : smootherstep(0.83, 0.89, p);

  return {
    progress: p,
    state,
    phaseIndex,
    phaseName,
    hourAngle,
    minuteAngle,
    secondsAngle,
    secondsHalted,
    displayedDate,
    dateDiscAngle,
    crownAxialOffset,
    crownSpinAngle,
    crownSealed,
    bezelAngle,
    bezelClickIndex,
    explosionFactor,
    componentExplodeOffsets,
    rearMovementSpinActive,
    lumeIntensity,
    waterVisible,
    waterImpactProgress,
    immersionFraction,
    splashIntensity,
    bubbleDensity,
    causticsIntensity,
  };
}
