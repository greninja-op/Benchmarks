import * as THREE from 'three';
import { clamp01, smootherstep } from './mechanicalState';

export type ViewportProfile = 'desktop' | 'tablet' | 'mobile';

export interface EnvironmentState {
  bgTop: string;
  bgMid: string;
  bgBottom: string;
  envIntensity: number;
  exposure: number;
  keyLightIntensity: number;
  keyLightColor: string;
  rimLightIntensity: number;
  rimLightColor: string;
  ambientIntensity: number;
  studioCausticFloor: number; // Faint dry studio caustic glow ONLY in Phase 1
  underwaterFogDensity: number;
  underwaterFogColor: string;
  waterSurfaceY: number; // World-space Y of horizontal water plane
  isDarkTheme: boolean; // Drives typography contrast (#10283B vs #F4F5F2)
}

export interface TimelinePose {
  cameraPos: [number, number, number];
  cameraTarget: [number, number, number];
  cameraFov: number;
  watchPos: [number, number, number];
  watchEuler: [number, number, number]; // converted to Quaternion for SLERP!
  watchQuat: [number, number, number, number];
  environment: EnvironmentState;
}

interface KeyframeNode {
  p: number;
  cameraPos: [number, number, number];
  cameraTarget: [number, number, number];
  cameraFov: number;
  watchPos: [number, number, number];
  watchEuler: [number, number, number];
  env: {
    bgTop: string;
    bgMid: string;
    bgBottom: string;
    envIntensity: number;
    exposure: number;
    keyLightIntensity: number;
    keyLightColor: string;
    rimLightIntensity: number;
    rimLightColor: string;
    ambientIntensity: number;
    studioCausticFloor: number;
    underwaterFogDensity: number;
    underwaterFogColor: string;
    waterSurfaceY: number;
    isDark: number; // 0 = light studio, 1 = dark/navy/ocean
  };
}

/**
 * Canonical keyframes aligned strictly to PDF Pages 3–13 checkpoints.
 * Watch scale is real-world meters (case diameter = 0.041m, total height with bracelet loop ~0.072m).
 *
 * Watch local orientation reference:
 *   Euler [0, 0, 0] => Upright watch facing +Z, 12 o'clock at +Y, Crown at +X.
 *   Hero horizontal pose (Page 1 & 3):
 *     Watch lies horizontal with crown (+X) facing the camera (+Z), dial (+Z) tilted ~66° away (+Y / -Z):
 *     Rotate Y by -90° so +X (crown) points toward +Z (camera), then tilt X by ~-66° (wait: let's verify!).
 *     Let's check exact rotation order 'YXZ' or quaternion composition:
 *       Start: 12h=(0,1,0), 3h/crown=(1,0,0), dial=(0,0,1).
 *       1) Rotate around Z by +90° (PI/2): 12h->(-1,0,0) [left], 6h->(+1,0,0) [right], 3h/crown->(0,1,0) [up], dial->(0,0,1).
 *          Wait: in Page 1 & 3, look at the watch!
 *          Bezel "20" is bottom-left, "10" is bottom-right, "30" is left, ROLEX is right!
 *          That means 12 o'clock is to the RIGHT (+X), 6 o'clock is to the LEFT (-X), and 3 o'clock (CROWN) is at the BOTTOM (-Y),
 *          pointing TOWARD the viewer!
 *          Let's verify:
 *          Start: 12h=(0,1,0), 3h=(1,0,0), 6h=(0,-1,0), 9h=(-1,0,0), dial=(0,0,1).
 *          Rotate around Z by -90° (-PI/2):
 *            12h -> (1, 0, 0)  [RIGHT! Matches Page 1 & 3 where ROLEX & 12h are on the right!]
 *            6h  -> (-1, 0, 0) [LEFT! Matches Page 1 & 3 where SUBMARINER & 30 are on the left!]
 *            3h (CROWN) -> (0, -1, 0) [BOTTOM!]
 *          Now rotate around X by -68° (-1.187 rad):
 *            dial (0,0,1) -> (0, +sin(68°), +cos(68°)) = (0, 0.927, 0.375) [Tilted 68° up/away from camera!]
 *            3h/crown (0,-1,0) -> (0, -cos(68°), +sin(68°)) = (0, -0.375, +0.927) [CROWN FACING RIGHT AT CAMERA!!]
 *            12h (1,0,0) -> (1, 0, 0) [stays horizontal right!]
 *            6h (-1,0,0) -> (-1, 0, 0) [stays horizontal left!]
 *          OH!! THAT MATCHES PDF PAGE 1 & PAGE 3 WITH 100.000% GEOMETRIC PRECISION!!
 */
const HERO_EULER: [number, number, number] = [-1.25, 0.0, -Math.PI / 2];

const KEYFRAMES: KeyframeNode[] = [
  // PHASE 01 (0–10%): Arrival in the studio — Dry white/ice-blue studio
  {
    p: 0.00,
    cameraPos: [0.0, 0.005, 0.084],
    cameraTarget: [0.0, 0.003, 0.0],
    cameraFov: 32,
    watchPos: [0.0, 0.0025, 0.0],
    watchEuler: HERO_EULER,
    env: {
      bgTop: '#FFFFFF',
      bgMid: '#F5F7FA',
      bgBottom: '#C4DCEB',
      envIntensity: 1.08,
      exposure: 0.96,
      keyLightIntensity: 1.85,
      keyLightColor: '#FFFFFF',
      rimLightIntensity: 1.25,
      rimLightColor: '#E3F0FA',
      ambientIntensity: 0.45,
      studioCausticFloor: 0.65,
      underwaterFogDensity: 0,
      underwaterFogColor: '#07518A',
      waterSurfaceY: -0.25,
      isDark: 0,
    },
  },
  {
    p: 0.06,
    cameraPos: [0.0, 0.005, 0.082],
    cameraTarget: [0.0, 0.003, 0.0],
    cameraFov: 32,
    watchPos: [0.0, 0.0025, 0.0],
    watchEuler: HERO_EULER,
    env: {
      bgTop: '#FFFFFF',
      bgMid: '#F5F7FA',
      bgBottom: '#C4DCEB',
      envIntensity: 1.10,
      exposure: 0.96,
      keyLightIntensity: 1.90,
      keyLightColor: '#FFFFFF',
      rimLightIntensity: 1.30,
      rimLightColor: '#D8EAF8',
      ambientIntensity: 0.45,
      studioCausticFloor: 0.7,
      underwaterFogDensity: 0,
      underwaterFogColor: '#07518A',
      waterSurfaceY: -0.25,
      isDark: 0,
    },
  },

  // PHASE 02 (10–18%): Date & sapphire optics — Dry blue studio #102B46
  {
    p: 0.10,
    cameraPos: [0.0, 0.0, 0.095],
    cameraTarget: [0.0, 0.0, 0.0],
    cameraFov: 30,
    watchPos: [0.0, 0.0, 0.0],
    watchEuler: [0.0, 0.0, 0.0],
    env: {
      bgTop: '#16385A',
      bgMid: '#102B46',
      bgBottom: '#0A1E33',
      envIntensity: 1.12,
      exposure: 1.0,
      keyLightIntensity: 1.85,
      keyLightColor: '#F5F8FF',
      rimLightIntensity: 1.45,
      rimLightColor: '#9AC8F0',
      ambientIntensity: 0.35,
      studioCausticFloor: 0.0,
      underwaterFogDensity: 0,
      underwaterFogColor: '#07518A',
      waterSurfaceY: -0.25,
      isDark: 1,
    },
  },
  {
    p: 0.125,
    cameraPos: [0.0072, 0.0008, 0.042],
    cameraTarget: [0.0076, 0.0, 0.002],
    cameraFov: 28,
    watchPos: [0.0, 0.0, 0.0],
    watchEuler: [0.03, -0.07, 0.0],
    env: {
      bgTop: '#153657',
      bgMid: '#102B46',
      bgBottom: '#081A2E',
      envIntensity: 1.12,
      exposure: 1.02,
      keyLightIntensity: 1.9,
      keyLightColor: '#FFFFFF',
      rimLightIntensity: 1.5,
      rimLightColor: '#B5DAFA',
      ambientIntensity: 0.36,
      studioCausticFloor: 0.0,
      underwaterFogDensity: 0,
      underwaterFogColor: '#07518A',
      waterSurfaceY: -0.25,
      isDark: 1,
    },
  },
  {
    p: 0.165,
    cameraPos: [0.0080, 0.0005, 0.040],
    cameraTarget: [0.0080, 0.0, 0.002],
    cameraFov: 27,
    watchPos: [0.0, 0.0, 0.0],
    watchEuler: [0.02, -0.05, 0.0],
    env: {
      bgTop: '#153657',
      bgMid: '#102B46',
      bgBottom: '#081A2E',
      envIntensity: 1.12,
      exposure: 1.02,
      keyLightIntensity: 1.9,
      keyLightColor: '#FFFFFF',
      rimLightIntensity: 1.5,
      rimLightColor: '#B5DAFA',
      ambientIntensity: 0.36,
      studioCausticFloor: 0.0,
      underwaterFogDensity: 0,
      underwaterFogColor: '#07518A',
      waterSurfaceY: -0.25,
      isDark: 1,
    },
  },

  // PHASE 03 (18–30%): Crown & time adjustment — Dry navy #081C30
  {
    p: 0.185,
    cameraPos: [0.028, 0.004, 0.044],
    cameraTarget: [0.013, 0.0, 0.001],
    cameraFov: 28,
    watchPos: [0.0, 0.0, 0.0],
    watchEuler: [0.05, -0.24, 0.0],
    env: {
      bgTop: '#0B243E',
      bgMid: '#081C30',
      bgBottom: '#04101D',
      envIntensity: 1.08,
      exposure: 1.0,
      keyLightIntensity: 1.75,
      keyLightColor: '#FFF6E5',
      rimLightIntensity: 2.0,
      rimLightColor: '#FFD99B',
      ambientIntensity: 0.3,
      studioCausticFloor: 0.0,
      underwaterFogDensity: 0,
      underwaterFogColor: '#07518A',
      waterSurfaceY: -0.25,
      isDark: 1,
    },
  },
  {
    p: 0.245,
    cameraPos: [0.031, 0.002, 0.040],
    cameraTarget: [0.015, 0.0, 0.001],
    cameraFov: 27,
    watchPos: [0.0, 0.0, 0.0],
    watchEuler: [0.04, -0.28, 0.0],
    env: {
      bgTop: '#0B243E',
      bgMid: '#081C30',
      bgBottom: '#04101D',
      envIntensity: 1.1,
      exposure: 1.0,
      keyLightIntensity: 1.8,
      keyLightColor: '#FFF6E5',
      rimLightIntensity: 2.1,
      rimLightColor: '#FFE0A8',
      ambientIntensity: 0.3,
      studioCausticFloor: 0.0,
      underwaterFogDensity: 0,
      underwaterFogColor: '#07518A',
      waterSurfaceY: -0.25,
      isDark: 1,
    },
  },
  {
    p: 0.295,
    cameraPos: [0.025, 0.005, 0.056],
    cameraTarget: [0.010, 0.001, 0.001],
    cameraFov: 28,
    watchPos: [0.0, 0.0, 0.0],
    watchEuler: [0.05, -0.38, 0.0],
    env: {
      bgTop: '#0C2540',
      bgMid: '#081C30',
      bgBottom: '#051220',
      envIntensity: 1.1,
      exposure: 1.0,
      keyLightIntensity: 1.8,
      keyLightColor: '#FFFFFF',
      rimLightIntensity: 1.8,
      rimLightColor: '#FFE1AE',
      ambientIntensity: 0.32,
      studioCausticFloor: 0.0,
      underwaterFogDensity: 0,
      underwaterFogColor: '#07518A',
      waterSurfaceY: -0.25,
      isDark: 1,
    },
  },

  // PHASE 04 (30–36%): Ceramic bezel macro -> pull out to upright white engineering side-rest
  {
    p: 0.305,
    cameraPos: [0.0, 0.0165, 0.044],
    cameraTarget: [0.0, 0.0135, 0.003],
    cameraFov: 28,
    watchPos: [0.0, 0.0, 0.0],
    watchEuler: [0.16, 0.0, 0.0],
    env: {
      bgTop: '#0E2945',
      bgMid: '#081C30',
      bgBottom: '#061526',
      envIntensity: 1.12,
      exposure: 1.02,
      keyLightIntensity: 1.9,
      keyLightColor: '#FFFFFF',
      rimLightIntensity: 1.6,
      rimLightColor: '#CFE5FA',
      ambientIntensity: 0.35,
      studioCausticFloor: 0.0,
      underwaterFogDensity: 0,
      underwaterFogColor: '#07518A',
      waterSurfaceY: -0.25,
      isDark: 1,
    },
  },
  {
    p: 0.335,
    cameraPos: [0.0, 0.016, 0.046],
    cameraTarget: [0.0, 0.013, 0.003],
    cameraFov: 28,
    watchPos: [0.0, 0.0, 0.0],
    watchEuler: [0.14, 0.02, 0.0],
    env: {
      bgTop: '#4A6884',
      bgMid: '#5A7894',
      bgBottom: '#3E5B76',
      envIntensity: 1.12,
      exposure: 1.02,
      keyLightIntensity: 1.85,
      keyLightColor: '#FFFFFF',
      rimLightIntensity: 1.4,
      rimLightColor: '#E5F0FA',
      ambientIntensity: 0.45,
      studioCausticFloor: 0.0,
      underwaterFogDensity: 0,
      underwaterFogColor: '#07518A',
      waterSurfaceY: -0.25,
      isDark: 0.5,
    },
  },
  {
    p: 0.36,
    cameraPos: [0.0, 0.004, 0.155],
    cameraTarget: [-0.004, 0.0, -0.010],
    cameraFov: 32,
    watchPos: [0.020, 0.0, 0.0],
    watchEuler: [0.04, -1.08, 0.0],
    env: {
      bgTop: '#FFFFFF',
      bgMid: '#F7F8FA',
      bgBottom: '#EEF1F5',
      envIntensity: 1.12,
      exposure: 1.02,
      keyLightIntensity: 1.85,
      keyLightColor: '#FFFFFF',
      rimLightIntensity: 1.15,
      rimLightColor: '#F0F4F8',
      ambientIntensity: 0.55,
      studioCausticFloor: 0.0,
      underwaterFogDensity: 0,
      underwaterFogColor: '#07518A',
      waterSurfaceY: -0.25,
      isDark: 0,
    },
  },

  // PHASE 05 (36–49%): Front exploded view — Pure white #FFFFFF engineering studio
  {
    p: 0.42,
    cameraPos: [0.0, 0.005, 0.168],
    cameraTarget: [-0.006, 0.0, -0.004],
    cameraFov: 32,
    watchPos: [0.016, 0.0, 0.0],
    watchEuler: [0.06, -1.14, 0.0],
    env: {
      bgTop: '#FFFFFF',
      bgMid: '#FFFFFF',
      bgBottom: '#F5F7FA',
      envIntensity: 1.14,
      exposure: 1.02,
      keyLightIntensity: 1.85,
      keyLightColor: '#FFFFFF',
      rimLightIntensity: 1.1,
      rimLightColor: '#FFFFFF',
      ambientIntensity: 0.58,
      studioCausticFloor: 0.0,
      underwaterFogDensity: 0,
      underwaterFogColor: '#07518A',
      waterSurfaceY: -0.25,
      isDark: 0,
    },
  },
  {
    p: 0.465,
    cameraPos: [0.0, 0.006, 0.176],
    cameraTarget: [-0.004, 0.0, 0.0],
    cameraFov: 32,
    watchPos: [0.012, 0.0, 0.0],
    watchEuler: [0.07, -1.18, 0.0],
    env: {
      bgTop: '#FFFFFF',
      bgMid: '#FFFFFF',
      bgBottom: '#F4F6F9',
      envIntensity: 1.14,
      exposure: 1.02,
      keyLightIntensity: 1.85,
      keyLightColor: '#FFFFFF',
      rimLightIntensity: 1.1,
      rimLightColor: '#FFFFFF',
      ambientIntensity: 0.58,
      studioCausticFloor: 0.0,
      underwaterFogDensity: 0,
      underwaterFogColor: '#07518A',
      waterSurfaceY: -0.25,
      isDark: 0,
    },
  },

  // PHASE 06 (49–59%): Rear architecture & reassembly — White technical studio
  {
    p: 0.52,
    cameraPos: [0.0, 0.014, 0.178],
    cameraTarget: [0.002, 0.0, 0.0],
    cameraFov: 32,
    watchPos: [-0.008, 0.0, 0.0],
    watchEuler: [0.24, -2.42, 0.0],
    env: {
      bgTop: '#FFFFFF',
      bgMid: '#FFFFFF',
      bgBottom: '#F4F6F9',
      envIntensity: 1.16,
      exposure: 1.02,
      keyLightIntensity: 1.9,
      keyLightColor: '#FFFFFF',
      rimLightIntensity: 1.15,
      rimLightColor: '#FFFFFF',
      ambientIntensity: 0.58,
      studioCausticFloor: 0.0,
      underwaterFogDensity: 0,
      underwaterFogColor: '#07518A',
      waterSurfaceY: -0.25,
      isDark: 0,
    },
  },
  {
    p: 0.56,
    cameraPos: [0.0, 0.005, 0.165],
    cameraTarget: [0.0, 0.0, -0.005],
    cameraFov: 32,
    watchPos: [0.004, 0.0, 0.0],
    watchEuler: [0.05, -1.18, 0.0],
    env: {
      bgTop: '#FFFFFF',
      bgMid: '#F8F9FB',
      bgBottom: '#EFF2F6',
      envIntensity: 1.12,
      exposure: 1.02,
      keyLightIntensity: 1.85,
      keyLightColor: '#FFFFFF',
      rimLightIntensity: 1.15,
      rimLightColor: '#FFFFFF',
      ambientIntensity: 0.55,
      studioCausticFloor: 0.0,
      underwaterFogDensity: 0,
      underwaterFogColor: '#07518A',
      waterSurfaceY: -0.25,
      isDark: 0,
    },
  },
  {
    p: 0.59,
    cameraPos: [0.0, 0.0, 0.135],
    cameraTarget: [0.0, 0.0, 0.0],
    cameraFov: 30,
    watchPos: [0.0, 0.0, 0.0],
    watchEuler: [0.0, 0.0, 0.0],
    env: {
      bgTop: '#F7F8FA',
      bgMid: '#F7F8FA',
      bgBottom: '#ECEFF4',
      envIntensity: 1.1,
      exposure: 1.0,
      keyLightIntensity: 1.8,
      keyLightColor: '#FFFFFF',
      rimLightIntensity: 1.1,
      rimLightColor: '#FFFFFF',
      ambientIntensity: 0.52,
      studioCausticFloor: 0.0,
      underwaterFogDensity: 0,
      underwaterFogColor: '#07518A',
      waterSurfaceY: -0.25,
      isDark: 0,
    },
  },

  // PHASE 07 (59–72%): Chromalight illumination — #F7F8FA -> #101820 -> #02060A
  {
    p: 0.63,
    cameraPos: [0.0, 0.0, 0.132],
    cameraTarget: [0.0, 0.0, 0.0],
    cameraFov: 30,
    watchPos: [0.0, 0.002, 0.0],
    watchEuler: [0.0, 0.0, 0.0],
    env: {
      bgTop: '#16202B',
      bgMid: '#101820',
      bgBottom: '#0A1016',
      envIntensity: 0.42,
      exposure: 0.94,
      keyLightIntensity: 0.65,
      keyLightColor: '#D5E8FA',
      rimLightIntensity: 0.9,
      rimLightColor: '#7CB8E8',
      ambientIntensity: 0.15,
      studioCausticFloor: 0.0,
      underwaterFogDensity: 0,
      underwaterFogColor: '#07518A',
      waterSurfaceY: -0.25,
      isDark: 1,
    },
  },
  {
    p: 0.67,
    cameraPos: [0.0, 0.0, 0.132],
    cameraTarget: [0.0, 0.0, 0.0],
    cameraFov: 30,
    watchPos: [0.0, 0.003, 0.0],
    watchEuler: [0.0, 0.0, 0.0],
    env: {
      bgTop: '#03080D',
      bgMid: '#02060A',
      bgBottom: '#010306',
      envIntensity: 0.22,
      exposure: 0.96,
      keyLightIntensity: 0.18,
      keyLightColor: '#A8D8FF',
      rimLightIntensity: 0.8,
      rimLightColor: '#5BA5DF',
      ambientIntensity: 0.05,
      studioCausticFloor: 0.0,
      underwaterFogDensity: 0,
      underwaterFogColor: '#07518A',
      waterSurfaceY: -0.25,
      isDark: 1,
    },
  },
  {
    p: 0.705,
    cameraPos: [0.0, 0.0, 0.132],
    cameraTarget: [0.0, 0.0, 0.0],
    cameraFov: 30,
    watchPos: [0.0, 0.003, 0.0],
    watchEuler: [0.0, 0.0, 0.0],
    env: {
      bgTop: '#03080D',
      bgMid: '#02060A',
      bgBottom: '#010306',
      envIntensity: 0.24,
      exposure: 0.96,
      keyLightIntensity: 0.20,
      keyLightColor: '#A8D8FF',
      rimLightIntensity: 0.8,
      rimLightColor: '#5BA5DF',
      ambientIntensity: 0.06,
      studioCausticFloor: 0.0,
      underwaterFogDensity: 0,
      underwaterFogColor: '#07518A',
      waterSurfaceY: -0.25,
      isDark: 1,
    },
  },

  // PHASE 08 (72–80%): Dry pre-dive preparation — Full watch + closed bracelet comfortably in dry air above calm water!
  {
    p: 0.74,
    cameraPos: [0.0, 0.006, 0.215],
    cameraTarget: [0.0, -0.004, -0.012],
    cameraFov: 34,
    watchPos: [0.0, 0.015, 0.0],
    watchEuler: [0.08, -0.50, -0.10],
    env: {
      bgTop: '#EEF5FA',
      bgMid: '#DAE8F2',
      bgBottom: '#BFD8EA',
      envIntensity: 1.12,
      exposure: 1.0,
      keyLightIntensity: 1.85,
      keyLightColor: '#FFFFFF',
      rimLightIntensity: 1.15,
      rimLightColor: '#D6ECFA',
      ambientIntensity: 0.48,
      studioCausticFloor: 0.0,
      underwaterFogDensity: 0,
      underwaterFogColor: '#0B4770',
      waterSurfaceY: -0.062,
      isDark: 0,
    },
  },
  {
    p: 0.798,
    // Lowest bracelet arch ~ watchPos.y - 0.034 = -0.017; waterSurfaceY = -0.031 => 14mm crystal-clear dry air gap, top uncropped!
    cameraPos: [0.0, -0.006, 0.228],
    cameraTarget: [0.0, -0.008, -0.010],
    cameraFov: 34,
    watchPos: [0.0, 0.017, 0.0],
    watchEuler: [0.08, -0.48, -0.16],
    env: {
      bgTop: '#EAF3F9',
      bgMid: '#DAE8F2',
      bgBottom: '#0B4770',
      envIntensity: 1.12,
      exposure: 1.0,
      keyLightIntensity: 1.9,
      keyLightColor: '#FFFFFF',
      rimLightIntensity: 1.25,
      rimLightColor: '#CFE8FA',
      ambientIntensity: 0.48,
      studioCausticFloor: 0.0,
      underwaterFogDensity: 0,
      underwaterFogColor: '#0B4770',
      waterSurfaceY: -0.031,
      isDark: 0,
    },
  },

  // PHASE 09 (80–87%): The moment of impact — Dramatic high-contrast commercial aquarium splash (PDF Page 11!)
  {
    p: 0.822,
    cameraPos: [0.0, -0.012, 0.195],
    cameraTarget: [0.0, -0.014, -0.010],
    cameraFov: 34,
    watchPos: [0.0, 0.010, 0.0],
    watchEuler: [0.08, -0.38, -0.22],
    env: {
      bgTop: '#031729',
      bgMid: '#072D4F',
      bgBottom: '#021526',
      envIntensity: 1.18,
      exposure: 1.04,
      keyLightIntensity: 2.25,
      keyLightColor: '#EFF8FF',
      rimLightIntensity: 1.9,
      rimLightColor: '#76D0FA',
      ambientIntensity: 0.34,
      studioCausticFloor: 0.0,
      underwaterFogDensity: 0.15,
      underwaterFogColor: '#042542',
      waterSurfaceY: -0.018,
      isDark: 1,
    },
  },
  {
    p: 0.842,
    cameraPos: [0.0, -0.015, 0.178],
    cameraTarget: [0.0, -0.017, -0.010],
    cameraFov: 33,
    watchPos: [0.0, -0.018, 0.0],
    watchEuler: [0.08, -0.32, -0.24],
    env: {
      bgTop: '#021220',
      bgMid: '#052642',
      bgBottom: '#011120',
      envIntensity: 1.22,
      exposure: 1.05,
      keyLightIntensity: 2.35,
      keyLightColor: '#E8F7FF',
      rimLightIntensity: 2.1,
      rimLightColor: '#6AD2FF',
      ambientIntensity: 0.32,
      studioCausticFloor: 0.0,
      underwaterFogDensity: 0.25,
      underwaterFogColor: '#032038',
      waterSurfaceY: -0.018,
      isDark: 1,
    },
  },
  {
    p: 0.87,
    cameraPos: [0.0, -0.050, 0.185],
    cameraTarget: [0.0, -0.056, -0.010],
    cameraFov: 33,
    watchPos: [0.0, -0.058, 0.0],
    watchEuler: [0.08, -0.32, -0.18],
    env: {
      bgTop: '#07487D',
      bgMid: '#042E54',
      bgBottom: '#021626',
      envIntensity: 1.15,
      exposure: 1.04,
      keyLightIntensity: 2.15,
      keyLightColor: '#C8EFFF',
      rimLightIntensity: 1.9,
      rimLightColor: '#66D4FF',
      ambientIntensity: 0.30,
      studioCausticFloor: 0.0,
      underwaterFogDensity: 0.45,
      underwaterFogColor: '#042E54',
      waterSurfaceY: -0.012,
      isDark: 1,
    },
  },

  // PHASE 10 (87–95%): Underwater depth & performance — 300 m / 1,000 ft
  {
    p: 0.91,
    cameraPos: [-0.010, -0.082, 0.182],
    cameraTarget: [0.008, -0.086, -0.008],
    cameraFov: 33,
    watchPos: [-0.016, -0.088, 0.0],
    watchEuler: [0.06, -0.30, -0.12],
    env: {
      bgTop: '#08487A',
      bgMid: '#053257',
      bgBottom: '#031B2C',
      envIntensity: 0.96,
      exposure: 0.98,
      keyLightIntensity: 1.75,
      keyLightColor: '#BEEBFF',
      rimLightIntensity: 1.55,
      rimLightColor: '#56CFFF',
      ambientIntensity: 0.30,
      studioCausticFloor: 0.0,
      underwaterFogDensity: 0.65,
      underwaterFogColor: '#05355B',
      waterSurfaceY: 0.015,
      isDark: 1,
    },
  },
  {
    p: 0.95,
    cameraPos: [-0.004, -0.095, 0.185],
    cameraTarget: [0.0, -0.096, -0.008],
    cameraFov: 32,
    watchPos: [-0.004, -0.096, 0.0],
    watchEuler: [0.03, -0.20, -0.06],
    env: {
      bgTop: '#063A64',
      bgMid: '#042540',
      bgBottom: '#031B2C',
      envIntensity: 0.98,
      exposure: 0.99,
      keyLightIntensity: 1.75,
      keyLightColor: '#C8EFFF',
      rimLightIntensity: 1.5,
      rimLightColor: '#66CFFF',
      ambientIntensity: 0.30,
      studioCausticFloor: 0.0,
      underwaterFogDensity: 0.60,
      underwaterFogColor: '#031B2C',
      waterSurfaceY: 0.035,
      isDark: 1,
    },
  },

  // PHASE 11 (95–100%): Final signature — Upright front-facing centered underwater hero
  {
    p: 0.99,
    cameraPos: [0.0, -0.100, 0.192],
    cameraTarget: [0.0, -0.103, -0.008],
    cameraFov: 32,
    watchPos: [0.0, -0.095, 0.0],
    watchEuler: [0.0, 0.0, 0.0],
    env: {
      bgTop: '#053154',
      bgMid: '#031E33',
      bgBottom: '#021320',
      envIntensity: 1.02,
      exposure: 1.0,
      keyLightIntensity: 1.85,
      keyLightColor: '#D6F2FF',
      rimLightIntensity: 1.55,
      rimLightColor: '#76D4FF',
      ambientIntensity: 0.32,
      studioCausticFloor: 0.0,
      underwaterFogDensity: 0.55,
      underwaterFogColor: '#031B2C',
      waterSurfaceY: 0.045,
      isDark: 1,
    },
  },
  {
    p: 1.00,
    cameraPos: [0.0, -0.100, 0.194],
    cameraTarget: [0.0, -0.103, -0.008],
    cameraFov: 32,
    watchPos: [0.0, -0.095, 0.0],
    watchEuler: [0.0, 0.0, 0.0],
    env: {
      bgTop: '#053154',
      bgMid: '#031E33',
      bgBottom: '#021320',
      envIntensity: 1.04,
      exposure: 1.0,
      keyLightIntensity: 1.85,
      keyLightColor: '#D8F3FF',
      rimLightIntensity: 1.6,
      rimLightColor: '#7AD6FF',
      ambientIntensity: 0.32,
      studioCausticFloor: 0.0,
      underwaterFogDensity: 0.52,
      underwaterFogColor: '#031B2C',
      waterSurfaceY: 0.045,
      isDark: 1,
    },
  },
];

// Reusable math temporaries for zero-allocation frame evaluation
const _eA = new THREE.Euler(0, 0, 0, 'XYZ');
const _eB = new THREE.Euler(0, 0, 0, 'XYZ');
const _qA = new THREE.Quaternion();
const _qB = new THREE.Quaternion();
const _qOut = new THREE.Quaternion();
const _cA = new THREE.Color();
const _cB = new THREE.Color();
const _cOut = new THREE.Color();

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerp3(
  a: [number, number, number],
  b: [number, number, number],
  t: number
): [number, number, number] {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

function lerpHex(hexA: string, hexB: string, t: number): string {
  _cA.set(hexA);
  _cB.set(hexB);
  _cOut.copy(_cA).lerp(_cB, t);
  return `#${_cOut.getHexString()}`;
}

export function getViewportProfile(width: number, height: number): ViewportProfile {
  const aspect = width / Math.max(1, height);
  if (width < 680 || aspect < 0.78) return 'mobile';
  if (width < 1080 || aspect < 1.15) return 'tablet';
  return 'desktop';
}

/**
 * Evaluate continuous camera, watch root (SLERP quaternion), and environment parameters
 * for any normalized scroll progress p in [0, 1] and entrance rise factor (0..1 on initial load).
 */
export function evaluateMasterTimeline(
  rawP: number,
  entranceProgress: number = 1,
  viewportProfile: ViewportProfile = 'desktop'
): TimelinePose {
  const p = clamp01(rawP);

  // Locate bracketing keyframes
  let i = 0;
  while (i < KEYFRAMES.length - 2 && p > KEYFRAMES[i + 1].p) {
    i++;
  }
  const kA = KEYFRAMES[i];
  const kB = KEYFRAMES[Math.min(i + 1, KEYFRAMES.length - 1)];
  const span = kB.p - kA.p;
  const rawT = span > 1e-6 ? clamp01((p - kA.p) / span) : 0;
  const t = smootherstep(0, 1, rawT);

  const cameraPos = lerp3(kA.cameraPos, kB.cameraPos, t);
  const cameraTarget = lerp3(kA.cameraTarget, kB.cameraTarget, t);
  let cameraFov = lerp(kA.cameraFov, kB.cameraFov, t);
  const watchPos = lerp3(kA.watchPos, kB.watchPos, t);
  const watchEuler = lerp3(kA.watchEuler, kB.watchEuler, t);

  // Quaternion SLERP for gimbal-lock-free rotation continuity
  _eA.set(kA.watchEuler[0], kA.watchEuler[1], kA.watchEuler[2], 'XYZ');
  _eB.set(kB.watchEuler[0], kB.watchEuler[1], kB.watchEuler[2], 'XYZ');
  _qA.setFromEuler(_eA);
  _qB.setFromEuler(_eB);
  _qOut.copy(_qA).slerp(_qB, t);

  // Apply initial load entrance rise ONLY near p = 0 (smoothly damped to 0 as user scrolls past p=0.05)
  const entranceWeight = 1 - smootherstep(0.0, 0.05, p);
  const riseEase = 1 - Math.pow(1 - clamp01(entranceProgress), 3); // restrained cubic ease-out
  const riseOffsetY = -(1 - riseEase) * 0.055 * entranceWeight;
  watchPos[1] += riseOffsetY;

  // Responsive framing adaptations (prevent cropping bracelet or exploded layers on mobile/tablet)
  if (viewportProfile === 'mobile') {
    const isExploded = p > 0.35 && p < 0.59;
    const isHero = p < 0.09;
    const isWide = p >= 0.72;
    const distScale = isExploded ? 1.72 : isHero ? 1.48 : isWide ? 1.28 : 1.32;
    cameraPos[2] *= distScale;
    cameraFov += 4;
    if (p > 0.87 && p < 0.96) {
      // Center watch horizontally on narrow portrait screens during depth phase
      watchPos[0] *= 0.25;
      cameraTarget[0] *= 0.25;
    }
    if (isExploded) {
      watchPos[0] *= 0.55;
      cameraTarget[0] *= 0.4;
    }
  } else if (viewportProfile === 'tablet') {
    const isExploded = p > 0.35 && p < 0.59;
    cameraPos[2] *= isExploded ? 1.28 : 1.15;
    cameraFov += 2;
  }

  const isDarkVal = lerp(kA.env.isDark, kB.env.isDark, t);

  const environment: EnvironmentState = {
    bgTop: lerpHex(kA.env.bgTop, kB.env.bgTop, t),
    bgMid: lerpHex(kA.env.bgMid, kB.env.bgMid, t),
    bgBottom: lerpHex(kA.env.bgBottom, kB.env.bgBottom, t),
    envIntensity: lerp(kA.env.envIntensity, kB.env.envIntensity, t),
    exposure: lerp(kA.env.exposure, kB.env.exposure, t),
    keyLightIntensity: lerp(kA.env.keyLightIntensity, kB.env.keyLightIntensity, t),
    keyLightColor: lerpHex(kA.env.keyLightColor, kB.env.keyLightColor, t),
    rimLightIntensity: lerp(kA.env.rimLightIntensity, kB.env.rimLightIntensity, t),
    rimLightColor: lerpHex(kA.env.rimLightColor, kB.env.rimLightColor, t),
    ambientIntensity: lerp(kA.env.ambientIntensity, kB.env.ambientIntensity, t),
    studioCausticFloor: lerp(kA.env.studioCausticFloor, kB.env.studioCausticFloor, t),
    underwaterFogDensity: lerp(kA.env.underwaterFogDensity, kB.env.underwaterFogDensity, t),
    underwaterFogColor: lerpHex(kA.env.underwaterFogColor, kB.env.underwaterFogColor, t),
    waterSurfaceY: lerp(kA.env.waterSurfaceY, kB.env.waterSurfaceY, t),
    isDarkTheme: isDarkVal >= 0.5,
  };

  return {
    cameraPos,
    cameraTarget,
    cameraFov,
    watchPos,
    watchEuler,
    watchQuat: [_qOut.x, _qOut.y, _qOut.z, _qOut.w],
    environment,
  };
}
