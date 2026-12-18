import * as THREE from 'three';
import { buildAirPodsMaxRig, type AirPodsMaxRig } from './airpodsMax';
import { computeChoreography, type StageId } from './choreography';
import { AIRPODS_FINISHES, type AirPodsFinish, type FinishId } from './finishes';
import { createStudioRig, type StudioRig } from './studioEnv';
import { getProceduralTextures } from './textures';

export interface CalloutDomRef {
  id: keyof ReturnType<typeof computeChoreography>['callouts'];
  pathEl: SVGPathElement | null;
  outerDotEl: SVGCircleElement | null;
  innerDotEl: SVGCircleElement | null;
  cardEl: HTMLDivElement | null;
  /** Desired screen-space anchor offset for the card relative to projected point */
  offsetX: number;
  offsetY: number;
  align: 'left' | 'right';
}

export interface SceneCallbacks {
  onStageChange: (stage: StageId) => void;
  onActiveFinishChange: (finishId: FinishId) => void;
  onProgressUpdate: (progress: number) => void;
}

const LIGHT_TOP = new THREE.Color('#f7f7f9');
const LIGHT_MID = new THREE.Color('#eceef2');
const LIGHT_BOT = new THREE.Color('#dfe2e8');

const DARK_TOP = new THREE.Color('#757982');
const DARK_MID = new THREE.Color('#4a4e56');
const DARK_BOT = new THREE.Color('#272a30');

const SCRATCH_TOP = new THREE.Color();
const SCRATCH_MID = new THREE.Color();
const SCRATCH_BOT = new THREE.Color();
const TINT_MIX = new THREE.Color();

export class SceneController {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private studio: StudioRig;
  private rig: AirPodsMaxRig;
  private callbacks: SceneCallbacks;
  private callouts: CalloutDomRef[] = [];

  private rafId = 0;
  private disposed = false;
  private lastTime = 0;

  private targetScroll = 0;
  private smoothedScroll = 0;
  private mouseX = 0;
  private mouseY = 0;
  private smoothMouseX = 0;
  private smoothMouseY = 0;

  private pinnedFinishId: FinishId | null = null;
  private currentFinishIdx = 0;
  private smoothedFinishCursor = 0;

  private lastStage: StageId = 'hero';
  private lastReportedFinish: FinishId = 'silver';

  private projVec = new THREE.Vector3();
  private width = 1280;
  private height = 720;
  private prefersReducedMotion = false;

  constructor(container: HTMLElement, callbacks: SceneCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    this.width = Math.max(1, container.clientWidth || window.innerWidth);
    this.height = Math.max(1, container.clientHeight || window.innerHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(this.width, this.height);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(32, this.width / this.height, 0.08, 40);
    this.camera.position.set(0, 0.08, 4.35);

    this.studio = createStudioRig(this.renderer, this.scene);
    const textures = getProceduralTextures();
    this.rig = buildAirPodsMaxRig(textures);
    this.scene.add(this.rig.root);

    this.handleResize = this.handleResize.bind(this);
    this.handleMouseMove = this.handleMouseMove.bind(this);
    this.tick = this.tick.bind(this);

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('mousemove', this.handleMouseMove, { passive: true });

    // Initial synchronous render so first paint is populated immediately!
    this.applyFrame(0, 0.016);
    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this.tick);
  }

  public setCalloutRefs(refs: CalloutDomRef[]) {
    this.callouts = refs;
  }

  public setScrollProgress(progress: number) {
    this.targetScroll = Math.max(0, Math.min(1, progress));
    if (this.prefersReducedMotion) {
      this.smoothedScroll = this.targetScroll;
    }
  }

  public setPinnedFinish(finishId: FinishId | null) {
    this.pinnedFinishId = finishId;
    if (finishId) {
      const idx = AIRPODS_FINISHES.findIndex((f) => f.id === finishId);
      if (idx >= 0) this.currentFinishIdx = idx;
    }
  }

  private handleResize() {
    this.width = Math.max(1, this.container.clientWidth || window.innerWidth);
    this.height = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(this.width, this.height);
  }

  private handleMouseMove(e: MouseEvent) {
    if (this.prefersReducedMotion) return;
    this.mouseX = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    this.mouseY = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
  }

  private tick(now: number) {
    if (this.disposed) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    // Smooth exponential damping for effortless 60fps scroll choreography
    const scrollLerp = 1 - Math.exp(-dt * 9.5);
    this.smoothedScroll += (this.targetScroll - this.smoothedScroll) * scrollLerp;

    const mouseLerp = 1 - Math.exp(-dt * 4.5);
    this.smoothMouseX += (this.mouseX - this.smoothMouseX) * mouseLerp;
    this.smoothMouseY += (this.mouseY - this.smoothMouseY) * mouseLerp;

    this.applyFrame(this.smoothedScroll, dt);
    this.rafId = requestAnimationFrame(this.tick);
  }

  private applyFrame(progress: number, dt: number) {
    const state = computeChoreography(progress);

    // Stage notifications (rarely fires, zero per-frame React churn!)
    if (state.stage !== this.lastStage) {
      this.lastStage = state.stage;
      this.callbacks.onStageChange(state.stage);
    }
    this.callbacks.onProgressUpdate(progress);

    // Subtle mobile framing pull-back so headphones stay generously centered on narrow screens
    const narrowScale = this.width < 640 ? 1.48 : this.width < 960 ? 1.18 : 1.0;

    // Apply micro mouse parallax damped gently away from macro focus edges
    const parallaxAmt = state.stage === 'controls' || state.stage === 'exploded' ? 0.035 : 0.09;
    this.camera.position.set(
      state.cameraPos[0] + this.smoothMouseX * parallaxAmt,
      state.cameraPos[1] - this.smoothMouseY * parallaxAmt * 0.65,
      state.cameraPos[2] * narrowScale
    );
    this.camera.fov = state.fov + (this.width < 640 ? 6 : 0);
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(state.cameraTarget[0], state.cameraTarget[1], state.cameraTarget[2]);

    // Apply headset transform
    this.rig.headsetGroup.position.x = state.headsetPos[0];
    this.rig.headsetGroup.position.z = state.headsetPos[2];
    this.rig.headsetGroup.rotation.set(
      state.headsetRot[0] + this.smoothMouseY * 0.025,
      state.headsetRot[1] + this.smoothMouseX * 0.04,
      state.headsetRot[2]
    );

    // Mechanical articulations
    this.rig.setMechanicalState({
      cupSwivel: state.cupSwivel,
      cupTilt: state.cupTilt,
      crownAngle: state.crownAngle,
      detachAmount: state.detachAmount,
      explodeAmount: state.explodeAmount,
      caseY: state.caseY,
      caseOpacity: state.caseOpacity,
      flapOpenAngle: state.flapOpenAngle,
      headsetOffsetY: state.headsetOffsetY,
      shadowOpacity: state.shadowOpacity,
    });

    // Live PBR Colorway Interpolation
    const targetCursor =
      this.pinnedFinishId !== null ? this.currentFinishIdx : state.autoFinishCursor;
    const fLerp = 1 - Math.exp(-dt * 6.5);
    this.smoothedFinishCursor += (targetCursor - this.smoothedFinishCursor) * fLerp;
    const clampedCursor = Math.max(
      0,
      Math.min(AIRPODS_FINISHES.length - 1, this.smoothedFinishCursor)
    );
    const idxA = Math.floor(clampedCursor);
    const idxB = Math.min(AIRPODS_FINISHES.length - 1, idxA + 1);
    const blend = clampedCursor - idxA;
    const finishA: AirPodsFinish = AIRPODS_FINISHES[idxA];
    const finishB: AirPodsFinish = AIRPODS_FINISHES[idxB];
    this.rig.applyFinish(finishA, finishB, blend);

    const nearestIdx = Math.round(clampedCursor);
    const nearestId = AIRPODS_FINISHES[nearestIdx].id;
    if (nearestId !== this.lastReportedFinish) {
      this.lastReportedFinish = nearestId;
      this.callbacks.onActiveFinishChange(nearestId);
    }

    // Dynamic studio light sweeping across aluminum curves
    this.studio.updateSweep(progress, state.darkStageAmount);

    // Dynamic backdrop tone & UI ink polarity sync
    this.updateBackdropVars(state.darkStageAmount, finishA.studioTint, finishB.studioTint, blend);

    // Render WebGL2 scene
    this.rig.root.updateMatrixWorld(true);
    this.renderer.render(this.scene, this.camera);

    // Same-frame exact Vector3.project(camera) SVG leader lines (ZERO lag!)
    this.updateCalloutOverlay(state.callouts);
  }

  private updateBackdropVars(darkAmt: number, tintA: string, tintB: string, blend: number) {
    const rootStyle = document.documentElement.style;
    TINT_MIX.set(tintA).lerp(new THREE.Color(tintB), blend);

    SCRATCH_TOP.copy(LIGHT_TOP).lerp(TINT_MIX, 0.35).lerp(DARK_TOP, darkAmt);
    SCRATCH_MID.copy(LIGHT_MID).lerp(TINT_MIX, 0.25).lerp(DARK_MID, darkAmt);
    SCRATCH_BOT.copy(LIGHT_BOT).lerp(DARK_BOT, darkAmt);

    rootStyle.setProperty('--bg-top', `#${SCRATCH_TOP.getHexString()}`);
    rootStyle.setProperty('--bg-mid', `#${SCRATCH_MID.getHexString()}`);
    rootStyle.setProperty('--bg-bottom', `#${SCRATCH_BOT.getHexString()}`);

    const useLightInk = darkAmt > 0.45;
    if (useLightInk) {
      rootStyle.setProperty('--ink-primary', '#f5f5f7');
      rootStyle.setProperty('--ink-secondary', '#d2d4da');
      rootStyle.setProperty('--ink-muted', '#adb1ba');
      rootStyle.setProperty('--surface-glass', 'rgba(28, 30, 36, 0.72)');
      rootStyle.setProperty('--surface-border', 'rgba(255, 255, 255, 0.16)');
      rootStyle.setProperty('--leader-stroke', 'rgba(245, 245, 247, 0.62)');
      rootStyle.setProperty('--leader-dot', '#f5f5f7');
      rootStyle.setProperty('--header-bg', 'rgba(40, 43, 50, 0.65)');
      rootStyle.setProperty('--header-border', 'rgba(255, 255, 255, 0.12)');
      rootStyle.setProperty('--btn-bg', '#f5f5f7');
      rootStyle.setProperty('--btn-fg', '#1d1d1f');
      rootStyle.setProperty('--btn-bg-hover', '#e2e4e8');
    } else {
      rootStyle.setProperty('--ink-primary', '#1d1d1f');
      rootStyle.setProperty('--ink-secondary', '#4e5057');
      rootStyle.setProperty('--ink-muted', '#64676f');
      rootStyle.setProperty('--surface-glass', 'rgba(255, 255, 255, 0.74)');
      rootStyle.setProperty('--surface-border', 'rgba(29, 29, 31, 0.12)');
      rootStyle.setProperty('--leader-stroke', 'rgba(29, 29, 31, 0.5)');
      rootStyle.setProperty('--leader-dot', '#1d1d1f');
      rootStyle.setProperty('--header-bg', 'rgba(247, 247, 249, 0.74)');
      rootStyle.setProperty('--header-border', 'rgba(29, 29, 31, 0.08)');
      rootStyle.setProperty('--btn-bg', '#1d1d1f');
      rootStyle.setProperty('--btn-fg', '#f5f5f7');
      rootStyle.setProperty('--btn-bg-hover', '#333338');
    }
  }

  private updateCalloutOverlay(calloutsState: ReturnType<typeof computeChoreography>['callouts']) {
    const mobileScale = this.width < 680 ? 0.55 : this.width < 960 ? 0.78 : 1.0;

    for (const ref of this.callouts) {
      const opacity = calloutsState[ref.id];
      const anchorObj = this.rig.anchors[ref.id];
      if (!anchorObj || opacity <= 0.005) {
        if (ref.pathEl) ref.pathEl.style.opacity = '0';
        if (ref.outerDotEl) ref.outerDotEl.style.opacity = '0';
        if (ref.innerDotEl) ref.innerDotEl.style.opacity = '0';
        if (ref.cardEl) ref.cardEl.style.opacity = '0';
        continue;
      }

      anchorObj.getWorldPosition(this.projVec);
      this.projVec.project(this.camera);

      const sx = (this.projVec.x * 0.5 + 0.5) * this.width;
      const sy = (-this.projVec.y * 0.5 + 0.5) * this.height;

      const cardWidth = this.width < 560 ? 162 : this.width < 900 ? 196 : 248;
      const ex = Math.max(
        cardWidth * 0.5 + 18,
        Math.min(this.width - cardWidth * 0.5 - 18, sx + ref.offsetX * mobileScale)
      );
      const ey = Math.max(88, Math.min(this.height - 96, sy + ref.offsetY * mobileScale));

      const elbowX = sx + (ex - sx) * 0.35;
      const d = `M ${sx.toFixed(1)} ${sy.toFixed(1)} L ${elbowX.toFixed(1)} ${ey.toFixed(1)} L ${ex.toFixed(1)} ${ey.toFixed(1)}`;

      if (ref.pathEl) {
        ref.pathEl.setAttribute('d', d);
        ref.pathEl.style.opacity = opacity.toFixed(3);
      }
      if (ref.outerDotEl) {
        ref.outerDotEl.setAttribute('cx', sx.toFixed(1));
        ref.outerDotEl.setAttribute('cy', sy.toFixed(1));
        ref.outerDotEl.style.opacity = (opacity * 0.5).toFixed(3);
      }
      if (ref.innerDotEl) {
        ref.innerDotEl.setAttribute('cx', sx.toFixed(1));
        ref.innerDotEl.setAttribute('cy', sy.toFixed(1));
        ref.innerDotEl.style.opacity = opacity.toFixed(3);
      }
      if (ref.cardEl) {
        const cardX = ref.align === 'right' ? ex : ex - cardWidth;
        const clampedX = Math.max(12, Math.min(this.width - cardWidth - 12, cardX));
        const clampedY = Math.max(70, Math.min(this.height - 110, ey - 32));
        ref.cardEl.style.transform = `translate3d(${clampedX.toFixed(1)}px, ${clampedY.toFixed(1)}px, 0)`;
        ref.cardEl.style.opacity = opacity.toFixed(3);
      }
    }
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('mousemove', this.handleMouseMove);
    this.rig.dispose();
    this.studio.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
