/* ============================================================
   Scroll choreography — one persistent AirPods Max model, seven
   acts. A deterministic keyframe engine maps smoothed scroll
   progress (0..1) to camera, model, hardware state, colorway
   sweep and studio lighting.
   ============================================================ */

import * as THREE from 'three';
import { clamp01 } from './geometry.js';

const EASE = {
  linear: (t) => t,
  smooth: (t) => t * t * (3 - 2 * t),
  inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  out: (t) => 1 - Math.pow(1 - t, 3),
  in: (t) => t * t * t,
  outQuart: (t) => 1 - Math.pow(1 - t, 4),
  settle: (t) => (t < 0.7 ? Math.pow(t / 0.7, 0.72) * 1.04 : 1.04 - 0.04 * Math.pow((t - 0.7) / 0.3, 1.6)),
};

const DEFAULTS = {
  fov: 30,
  camX: 0,
  camY: 2.2,
  camZ: 48,
  lookX: 0,
  lookY: 0.6,
  lookZ: 0,
  camOffsetX: 0,
  camOffsetY: 0,
  camOffsetZ: 0,
  lookOffsetX: 0,
  lookOffsetY: 0,
  lookOffsetZ: 0,
  modelX: 0,
  modelY: 0,
  modelZ: 0,
  modelRotX: 0,
  modelRotY: -0.18,
  modelRotZ: 0,
  modelScale: 1,
  cupYawL: -0.95,
  cupYawR: 0.95,
  cupTiltX: 0,
  cupTiltZ: 0,
  detach: 0,
  explode: 0,
  explodeL: 0,
  crownSpin: 0,
  caseReveal: 0,
  caseFlap: 1,
  caseDrop: 0,
  colorSweep: 0,
  bgLight: 0,
  shadow: 0.9,
  envRot: 0.35,
  keyAzimuth: 0.6,
  keyHeight: 17,
  keyIntensity: 2.4,
  rimIntensity: 2.45,
  fillIntensity: 0.5,
  envIntensity: 1.05,
  areaIntensity: 1,
};

function shot(p, partial = {}) {
  return { p, ease: 'inOut', ...DEFAULTS, ...partial };
}

function buildShots() {
  const shots = _buildShots();
  for (const s of shots) {
    if (s.p >= 0.255) s.colorSweep = 5.0;
    if (s.p >= 0.435) s.crownSpin = 2.15;
  }
  return shots;
}

function _buildShots() {
  return [
    /* ==================== ACT 1 · HERO ==================== */
    shot(0.0, {
      ease: 'smooth',
      camX: 2.2,
      camY: 2.4,
      camZ: 51.0,
      lookX: -3.05,
      lookY: 0.7,
      modelRotY: -0.2,
      envRot: 0.3,
      keyAzimuth: 0.58,
    }),
    shot(0.055, {
      ease: 'smooth',
      camX: 2.6,
      camY: 2.8,
      camZ: 49.8,
      lookX: -2.85,
      lookY: 0.9,
      modelRotY: -0.245,
      envRot: 0.36,
      keyAzimuth: 0.62,
    }),
    /* ==================== ACT 2 · FINISHES ==================== */
    shot(0.12, {
      ease: 'inOut',
      camX: 0.8,
      camY: 2.5,
      camZ: 48.0,
      lookX: -2.75,
      lookY: 0.8,
      modelRotY: -0.12,
      colorSweep: 0,
      envRot: 0.44,
      keyAzimuth: 0.66,
    }),
    shot(0.165, {
      ease: 'smooth',
      camX: -2.6,
      camY: 2.8,
      camZ: 48.5,
      lookX: -0.9,
      lookY: 0.9,
      modelRotY: 0.06,
      colorSweep: 0.9,
      envRot: 0.54,
      keyAzimuth: 0.73,
    }),
    shot(0.205, {
      ease: 'smooth',
      camX: -3.8,
      camY: 2.4,
      camZ: 49.0,
      lookX: 0.2,
      lookY: 0.8,
      modelRotY: 0.18,
      colorSweep: 2.2,
      envRot: 0.64,
      keyAzimuth: 0.8,
    }),
    shot(0.245, {
      ease: 'smooth',
      camX: -0.6,
      camY: 2.2,
      camZ: 48.0,
      lookX: -2.7,
      lookY: 0.75,
      modelRotY: 0.05,
      colorSweep: 4.0,
      envRot: 0.74,
      keyAzimuth: 0.87,
    }),
    /* ==================== ACT 3 · CONTROLS ==================== */
    shot(0.26, {
      ease: 'inOut',
      camX: 7.0,
      camY: 3.6,
      camZ: 28.0,
      lookX: 3.2,
      lookY: 0.2,
      modelRotY: 0.02,
      cupYawR: 1.35,
      cupYawL: -0.95,
      colorSweep: 5.0,
      envRot: 0.82,
      keyAzimuth: 0.94,
      shadow: 0.75,
    }),
    shot(0.3, {
      ease: 'inOut',
      camAnchor: 'crown',
      camOffsetX: 13.5,
      camOffsetY: 2.0,
      camOffsetZ: 12.0,
      lookOffsetX: -1.1,
      lookOffsetY: 1.1,
      fov: 29,
      cupYawR: 0.8,
      cupYawL: -0.82,
      crownSpin: 0.25,
      modelRotY: 0,
      shadow: 0.75,
      envRot: 1.02,
      keyAzimuth: 1.04,
      keyIntensity: 2.2,
      rimIntensity: 3.4,
      envIntensity: 0.95,
    }),
    shot(0.335, {
      ease: 'smooth',
      camAnchor: 'crown',
      camOffsetX: 11.5,
      camOffsetY: 1.8,
      camOffsetZ: 10.0,
      lookOffsetX: -0.9,
      lookOffsetY: 1.0,
      fov: 28,
      cupYawR: 0.62,
      cupYawL: -0.82,
      crownSpin: 0.85,
      modelRotY: 0,
      shadow: 0.72,
      envRot: 1.12,
      keyAzimuth: 1.1,
    }),
    shot(0.385, {
      ease: 'smooth',
      camAnchor: 'crown',
      camOffsetX: 14.0,
      camOffsetY: 2.2,
      camOffsetZ: 11.5,
      lookOffsetX: -1.2,
      lookOffsetY: 1.1,
      fov: 29,
      cupYawR: 0.7,
      cupYawL: -0.82,
      crownSpin: 1.7,
      modelRotY: 0,
      shadow: 0.7,
      envRot: 1.24,
      keyAzimuth: 1.16,
      keyHeight: 15.5,
    }),
    shot(0.435, {
      ease: 'smooth',
      camAnchor: 'button',
      camOffsetX: 12.0,
      camOffsetY: 1.6,
      camOffsetZ: 10.5,
      lookOffsetX: -1.0,
      lookOffsetY: 0.6,
      fov: 29,
      cupYawR: 0.82,
      cupYawL: -0.82,
      crownSpin: 2.1,
      modelRotY: 0,
      shadow: 0.7,
      envRot: 1.34,
      keyAzimuth: 1.22,
    }),
    /* ==================== ACT 4 · MATERIALS ==================== */
    shot(0.455, {
      ease: 'inOut',
      camAnchor: 'canopy',
      camOffsetX: 7.5,
      camOffsetY: 10.5,
      camOffsetZ: 30.0,
      lookOffsetX: -2.8,
      lookOffsetY: -1.6,
      fov: 30,
      cupYawL: -1.9,
      cupYawR: 1.9,
      modelRotY: 0.02,
      shadow: 0.6,
      envRot: 1.45,
      keyAzimuth: 1.3,
    }),
    shot(0.49, {
      ease: 'smooth',
      camAnchor: 'canopy',
      camOffsetX: 5.5,
      camOffsetY: 7.5,
      camOffsetZ: 23.0,
      lookOffsetX: -2.4,
      lookOffsetY: -1.2,
      fov: 29,
      cupYawL: -2.6,
      cupYawR: 2.6,
      modelRotY: 0.04,
      shadow: 0.55,
      envRot: 1.56,
      keyAzimuth: 1.38,
    }),
    shot(0.53, {
      ease: 'inOut',
      camAnchor: 'cushionInnerLeft',
      camOffsetX: 8.0,
      camOffsetY: 6.5,
      camOffsetZ: 28.0,
      lookOffsetX: -3.2,
      lookOffsetY: -1.2,
      fov: 30,
      cupYawL: -2.86,
      cupYawR: 2.86,
      modelRotY: 0,
      shadow: 0.6,
      envRot: 1.66,
      keyAzimuth: 1.44,
    }),
    shot(0.56, {
      ease: 'smooth',
      camAnchor: 'cushionInnerLeft',
      camOffsetX: 6.0,
      camOffsetY: 4.6,
      camOffsetZ: 23.0,
      lookOffsetX: -2.6,
      lookOffsetY: -1.0,
      fov: 29,
      cupYawL: -2.86,
      cupYawR: 2.86,
      modelRotY: 0,
      shadow: 0.55,
      envRot: 1.78,
      keyAzimuth: 1.5,
    }),
    /* ================== ACT 5 · MAGNETIC CUSHIONS ================== */
    shot(0.59, {
      ease: 'inOut',
      camX: 1.4,
      camY: 2.2,
      camZ: 44.0,
      lookX: -3.0,
      lookY: -0.8,
      fov: 30,
      cupYawL: -2.86,
      cupYawR: 2.86,
      modelRotY: 0,
      modelScale: 0.95,
      shadow: 0.85,
      envRot: 1.85,
      keyAzimuth: 1.56,
    }),
    shot(0.63, {
      ease: 'smooth',
      camX: -0.8,
      camY: 1.8,
      camZ: 42.0,
      lookX: -2.6,
      lookY: -1.1,
      fov: 30,
      cupYawL: -2.86,
      cupYawR: 2.86,
      detach: 0.55,
      modelRotY: -0.02,
      modelScale: 0.95,
      shadow: 0.9,
      envRot: 1.95,
      keyAzimuth: 1.62,
    }),
    shot(0.665, {
      ease: 'smooth',
      camX: 0.8,
      camY: 2.0,
      camZ: 43.0,
      lookX: -2.8,
      lookY: -1.0,
      fov: 30,
      cupYawL: -2.9,
      cupYawR: 2.9,
      detach: 1,
      modelRotY: 0.02,
      modelScale: 0.95,
      shadow: 0.9,
      envRot: 2.05,
      keyAzimuth: 1.68,
    }),
    shot(0.692, {
      ease: 'out',
      camX: 1.0,
      camY: 2.2,
      camZ: 44.0,
      lookX: -2.8,
      lookY: -0.9,
      fov: 30,
      cupYawL: -2.9,
      cupYawR: 2.9,
      detach: 0.15,
      modelScale: 0.95,
      shadow: 0.9,
      envRot: 2.12,
      keyAzimuth: 1.72,
    }),
    shot(0.703, {
      ease: 'settle',
      camX: 1.0,
      camY: 2.3,
      camZ: 44.5,
      lookX: -2.8,
      lookY: -0.8,
      fov: 30,
      cupYawL: -2.88,
      cupYawR: 2.88,
      detach: -0.04,
      modelScale: 0.95,
      shadow: 0.9,
      envRot: 2.18,
      keyAzimuth: 1.76,
    }),
    shot(0.715, {
      ease: 'out',
      camX: 0.6,
      camY: 2.2,
      camZ: 45.0,
      lookX: -2.8,
      lookY: -0.8,
      fov: 30,
      cupYawL: -2.86,
      cupYawR: 2.86,
      detach: 0,
      modelScale: 0.95,
      shadow: 0.9,
      envRot: 2.22,
      keyAzimuth: 1.8,
    }),
    /* ==================== ACT 6 · ENGINEERING ==================== */
    shot(0.735, {
      ease: 'inOut',
      camX: 3.2,
      camY: 2.8,
      camZ: 48.0,
      lookX: 1.6,
      lookY: -0.6,
      fov: 30,
      modelX: -3.5,
      cupYawL: 0,
      cupYawR: 0,
      modelRotY: -0.22,
      explode: 0,
      shadow: 0.95,
      envRot: 2.3,
      keyAzimuth: 1.9,
      keyIntensity: 3.0,
      rimIntensity: 2.6,
    }),
    shot(0.765, {
      ease: 'smooth',
      camX: 6.0,
      camY: 4.2,
      camZ: 60.0,
      lookX: 5.5,
      lookY: -1.0,
      fov: 30,
      modelX: -3.5,
      cupYawL: 0,
      cupYawR: 0,
      modelRotY: -0.22,
      explode: 0.35,
      shadow: 0.95,
      envRot: 2.4,
      keyAzimuth: 1.98,
      keyIntensity: 3.1,
      rimIntensity: 2.8,
      areaIntensity: 1.15,
    }),
    shot(0.805, {
      ease: 'smooth',
      camX: 8.0,
      camY: 4.6,
      camZ: 66.0,
      lookX: 12.0,
      lookY: -1.2,
      fov: 30,
      modelX: -3.5,
      cupYawL: 0,
      cupYawR: 0,
      modelRotY: -0.22,
      explode: 1,
      shadow: 0.95,
      envRot: 2.52,
      keyAzimuth: 2.05,
      keyIntensity: 3.2,
      rimIntensity: 3.0,
      areaIntensity: 1.2,
    }),
    shot(0.845, {
      ease: 'smooth',
      camX: 8.4,
      camY: 4.7,
      camZ: 66.5,
      lookX: 13.0,
      lookY: -1.2,
      fov: 30,
      modelX: -3.5,
      cupYawL: 0,
      cupYawR: 0,
      modelRotY: -0.22,
      explode: 1,
      shadow: 0.95,
      envRot: 2.62,
      keyAzimuth: 2.12,
      keyIntensity: 3.2,
      rimIntensity: 3.0,
      areaIntensity: 1.2,
    }),
    /* ==================== ACT 7 · SMART CASE ==================== */
    shot(0.88, {
      ease: 'inOut',
      camX: 7.0,
      camY: 4.0,
      camZ: 50.0,
      lookX: 0,
      lookY: 0.6,
      fov: 30,
      cupYawL: 1.2,
      cupYawR: 1.2,
      modelRotY: -0.25,
      explode: 0,
      shadow: 0.9,
      envRot: 2.7,
      keyAzimuth: 2.2,
      keyIntensity: 2.8,
      rimIntensity: 2.4,
      areaIntensity: 1,
    }),
    shot(0.905, {
      ease: 'inOut',
      camX: 4.5,
      camY: 3.2,
      camZ: 55.0,
      lookX: -4.0,
      lookY: 0.6,
      fov: 30,
      cupYawL: -1.5,
      cupYawR: 1.5,
      modelRotY: 0,
      caseReveal: 0.35,
      caseFlap: 0,
      shadow: 0.55,
      envRot: 2.8,
      keyAzimuth: 0.16,
      keyHeight: 13,
      keyIntensity: 3.2,
    }),
    shot(0.935, {
      ease: 'smooth',
      camX: 0.0,
      camY: 3.5,
      camZ: 56.0,
      lookX: -5.8,
      lookY: 0.3,
      fov: 30,
      modelY: -0.3,
      cupYawL: -1.5,
      cupYawR: 1.5,
      caseReveal: 1,
      caseFlap: 0.05,
      caseDrop: 1,
      bgLight: 0.25,
      shadow: 0.3,
      envRot: 2.9,
      keyAzimuth: 0.18,
      keyHeight: 13,
      keyIntensity: 3.3,
      rimIntensity: 1.2,
    }),
    shot(0.962, {
      ease: 'inOut',
      camX: 0.0,
      camY: 3.4,
      camZ: 56.5,
      lookX: -6.0,
      lookY: 0.2,
      fov: 30,
      modelY: -0.35,
      cupYawL: -1.5,
      cupYawR: 1.5,
      caseReveal: 1,
      caseFlap: 1,
      caseDrop: 1,
      bgLight: 0.85,
      shadow: 0.16,
      envRot: 3.0,
      keyAzimuth: 0.2,
      keyHeight: 13,
      keyIntensity: 3.3,
      rimIntensity: 1.0,
      fillIntensity: 0.9,
      envIntensity: 0.92,
      areaIntensity: 0.85,
    }),
    shot(1.0, {
      ease: 'smooth',
      camX: 0.0,
      camY: 3.3,
      camZ: 55.5,
      lookX: -6.0,
      lookY: 0.2,
      fov: 30,
      modelY: -0.35,
      cupYawL: -1.5,
      cupYawR: 1.5,
      caseReveal: 1,
      caseFlap: 1,
      caseDrop: 1,
      bgLight: 1,
      shadow: 0.1,
      envRot: 3.05,
      keyAzimuth: 0.22,
      keyHeight: 13,
      keyIntensity: 3.3,
      rimIntensity: 0.95,
      fillIntensity: 0.9,
      envIntensity: 0.9,
      areaIntensity: 0.8,
    }),
  ];
}

export function createChoreography({ model, materials, studio, camera }) {
  const shots = buildShots();
  const anchorMap = model.anchors;
  const state = { ...DEFAULTS };

  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  const camPos = new THREE.Vector3();
  const camTarget = new THREE.Vector3();
  const tmpA = new THREE.Vector3();
  const tmpC = new THREE.Vector3();
  const tmpTarget = new THREE.Vector3();
  const right = new THREE.Vector3();
  const up = new THREE.Vector3();
  const worldUp = new THREE.Vector3(0, 1, 0);
  const lookMatrix = new THREE.Matrix4();

  function findSegment(p) {
    if (p <= shots[0].p) return { a: shots[0], b: shots[0], t: 0 };
    if (p >= shots[shots.length - 1].p) {
      const last = shots[shots.length - 1];
      return { a: last, b: last, t: 0 };
    }
    let lo = 0;
    let hi = shots.length - 1;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if (shots[mid].p <= p) lo = mid;
      else hi = mid;
    }
    const a = shots[lo];
    const b = shots[hi];
    const t = (p - a.p) / (b.p - a.p || 1);
    return { a, b, t };
  }

  function resolveCamera(s) {
    if (s.camAnchor && anchorMap[s.camAnchor]) {
      anchorMap[s.camAnchor].getWorldPosition(tmpA);
      return {
        pos: new THREE.Vector3(tmpA.x + s.camOffsetX, tmpA.y + s.camOffsetY, tmpA.z + s.camOffsetZ),
        target: new THREE.Vector3(
          tmpA.x + s.lookOffsetX,
          tmpA.y + s.lookOffsetY,
          tmpA.z + s.lookOffsetZ
        ),
      };
    }
    return {
      pos: new THREE.Vector3(s.camX, s.camY, s.camZ),
      target: new THREE.Vector3(s.lookX, s.lookY, s.lookZ),
    };
  }

  function sample(p) {
    const { a, b, t } = findSegment(p);
    const ease = EASE[b.ease] || EASE.smooth;
    const k = ease(clamp01(t));
    const out = state;
    for (const key of Object.keys(DEFAULTS)) {
      const av = a[key];
      const bv = b[key];
      if (typeof av === 'number' && typeof bv === 'number') out[key] = av + (bv - av) * k;
    }
    const ca = resolveCamera(a);
    const cb = resolveCamera(b);
    camPos.lerpVectors(ca.pos, cb.pos, k);
    camTarget.lerpVectors(ca.target, cb.target, k);
    out._k = k;
    return out;
  }

  function applyModel(s) {
    model.root.position.set(s.modelX, s.modelY, s.modelZ);
    model.root.rotation.set(s.modelRotX, s.modelRotY, s.modelRotZ);
    model.root.scale.setScalar(s.modelScale);
    model.state.cupYawL = s.cupYawL;
    model.state.cupYawR = s.cupYawR;
    model.state.cupTiltX = s.cupTiltX;
    model.state.cupTiltZ = s.cupTiltZ;
    model.state.detach = s.detach;
    model.state.explode = s.explode;
    model.state.explodeL = s.explodeL;
    model.state.crownSpin = s.crownSpin;
    model.state.caseReveal = s.caseReveal;
    model.state.caseFlap = s.caseFlap;
    model.state.caseDrop = s.caseDrop;
    model.update();
  }

  function applyLighting(s) {
    studio.setLighting({
      envRot: s.envRot,
      keyAzimuth: s.keyAzimuth,
      keyHeight: s.keyHeight,
      keyIntensity: s.keyIntensity,
      rimIntensity: s.rimIntensity,
      fillIntensity: s.fillIntensity,
      envIntensity: s.envIntensity,
      areaIntensity: s.areaIntensity,
      shadowOpacity: s.shadow,
      contactScale: 1,
    });
  }

  let selectionFloat = 0;
  let selectionTarget = 0;

  function setSelection(index) {
    selectionTarget = index;
  }

  function dampSelection(dt) {
    const count = 5;
    let diff = selectionTarget - selectionFloat;
    if (diff > count / 2) diff -= count;
    if (diff < -count / 2) diff += count;
    selectionFloat += diff * Math.min(1, dt * 5.5);
    if (Math.abs(selectionTarget - selectionFloat) < 0.0005) selectionFloat = selectionTarget;
    return ((selectionFloat % count) + count) % count;
  }

  function update(p, dt, mouseInput) {
    const s = sample(p);
    applyModel(s);
    model.root.updateMatrixWorld(true);

    if (mouseInput) {
      mouse.tx = mouseInput.x;
      mouse.ty = mouseInput.y;
    }
    mouse.x += (mouse.tx - mouse.x) * Math.min(1, dt * 2.4);
    mouse.y += (mouse.ty - mouse.y) * Math.min(1, dt * 2.4);

    const aspect = camera.aspect || 1.6;
    if (aspect < 1.2) {
      const fit = Math.min(1.9, Math.pow(1.18 / aspect, 0.55));
      camPos.sub(camTarget).multiplyScalar(fit).add(camTarget);
    }

    // Portrait finale: crop the product into the upper two-fifths so the
    // stacked editorial column gets the lower half of the phone screen.
    if (aspect < 0.9 && p > 0.885) {
      const w = Math.min(1, (p - 0.885) / 0.045);
      camPos.lerp(new THREE.Vector3(0, -10.0, 86), w);
      camTarget.lerp(new THREE.Vector3(0, -13.5, 0), w);
    }
    const dist = camPos.distanceTo(camTarget);
    const parallax = THREE.MathUtils.clamp(dist / 34, 0, 1) * 1.05;
    tmpTarget.copy(camTarget);
    tmpC.copy(camPos);
    lookMatrix.lookAt(camPos, camTarget, worldUp);
    right.setFromMatrixColumn(lookMatrix, 0).normalize();
    up.setFromMatrixColumn(lookMatrix, 1).normalize();
    tmpC.addScaledVector(right, mouse.x * parallax);
    tmpC.addScaledVector(up, mouse.y * parallax * 0.65);
    tmpTarget.addScaledVector(right, mouse.x * parallax * 0.18);
    tmpTarget.addScaledVector(up, mouse.y * parallax * 0.12);

    camera.position.copy(tmpC);
    camera.fov = s.fov;
    camera.updateProjectionMatrix();
    camera.lookAt(tmpTarget);

    // macro acts use raking light for material definition
    if (p > 0.275 && p < 0.45) {
      s.keyIntensity = Math.min(s.keyIntensity, 2.1);
      s.rimIntensity = Math.max(s.rimIntensity, 3.3);
      s.envIntensity = Math.min(s.envIntensity, 0.95);
    } else if (p > 0.45 && p < 0.585) {
      s.keyIntensity = Math.max(s.keyIntensity, 2.6);
      s.rimIntensity = Math.max(s.rimIntensity, 3.0);
    }

    applyLighting(s);
    studio.update(dt, mouseInput);

    dampSelection(dt);
    materials.setFinish(selectionFloat + s.colorSweep);
    const wrapped = ((selectionFloat + s.colorSweep) % 5 + 5) % 5;
    s._displayFinish = Math.round(wrapped) % 5;

    return s;
  }

  function anchorWorld(name, target) {
    const a = anchorMap[name];
    if (!a) return null;
    return a.getWorldPosition(target);
  }

  return {
    shots,
    state,
    update,
    setSelection,
    dampSelection,
    anchorWorld,
  };
}
