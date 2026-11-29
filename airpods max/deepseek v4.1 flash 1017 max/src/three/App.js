/* ============================================================
   Showcase application — renderer, scroll engine, choreography,
   leader lines and UI wiring. One persistent 3D model.
   ============================================================ */

import * as THREE from 'three';
import Lenis from 'lenis';
import { createMaterialKit } from './materials.js';
import { createStudio } from './environment.js';
import { createAirPodsMax } from './model/airpodsMax.js';
import { createChoreography } from './choreography.js';
import { createLeaderLines } from './leaderlines.js';
import { createUI } from '../ui/overlay.js';

const clamp01 = (v) => Math.min(1, Math.max(0, v));

export const STAGE_CENTERS = [0.045, 0.19, 0.36, 0.51, 0.65, 0.81, 0.965];

export class Showcase {
  constructor({ canvas, uiRoot, fxRoot, initialProgress = null }) {
    this.canvas = canvas;
    this.uiRoot = uiRoot;
    this.fxRoot = fxRoot;
    this.mouse = { x: 0, y: 0 };
    this.progress = initialProgress ?? 0;
    this.testProgress = initialProgress;
    this.lastUI = -1;
    this.reduceMotion =
      typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.frameAcc = 0;
    this.frameCount = 0;
    this.fpsAvg = 1 / 60;
    this.lastAdapt = 0;
    this.maxDpr = Math.min(window.devicePixelRatio || 1, 2);
    this.dpr = this.maxDpr;
    this.running = false;
    this.colorIndex = 0;
  }

  maxScroll() {
    return Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  }

  async init(onProgress = () => {}) {
    const boot = document.getElementById('boot');
    if (boot) {
      boot.classList.add('is-done');
      setTimeout(() => boot.remove(), 800);
    }

    const canvas = this.canvas;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: true,
        premultipliedAlpha: true,
        powerPreference: 'high-performance',
        stencil: false,
      });
    } catch (err) {
      this.showFallback();
      throw err;
    }
    this.renderer = renderer;
    renderer.setPixelRatio(this.dpr);
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.9;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.debug.checkShaderErrors = false;

    this.scene = new THREE.Scene();
    this.scene.matrixWorldAutoUpdate = true;
    this.camera = new THREE.PerspectiveCamera(30, window.innerWidth / window.innerHeight, 0.08, 400);
    this.camera.position.set(1.4, 1.7, 43.5);

    // UI is created first so the loader owns the screen while textures bake.
    this.ui = createUI({
      onSeek: (p) => this.seek(p),
      onSelectColorway: (i) => this.setColorway(i),
    });
    this.ui.setColorway(0);
    onProgress(0.03);

    this.materials = await createMaterialKit({
      renderer,
      onProgress: (f) => {
        this.ui.setReady(0.06 + f * 0.66);
        onProgress(0.06 + f * 0.66);
      },
    });

    this.studio = createStudio({
      renderer,
      scene: this.scene,
      shadowTexture: this.materials.contactShadowTexture,
      quality: this.maxDpr > 1.3 ? 0.8 : 1,
    });
    this.ui.setReady(0.78);

    this.model = createAirPodsMax({ materials: this.materials.materials });
    this.scene.add(this.model.root);

    this.choreography = createChoreography({
      model: this.model,
      materials: this.materials,
      studio: this.studio,
      camera: this.camera,
    });

    this.leader = createLeaderLines({
      container: this.fxRoot,
      anchors: this.model.anchors,
      camera: this.camera,
    });

    this.ui.setReady(0.92);
    this.bindInput();

    // Warm up / compile: drive the hero pose and render twice before reveal.
    const warm = this.testProgress ?? 0;
    this.progress = warm;
    this.choreography.update(warm, 1 / 60, this.mouse);
    this.camera.updateMatrixWorld();
    this.camera.matrixWorldInverse.copy(this.camera.matrixWorld).invert();
    this.leader.update(warm);
    this.ui.setProgress(warm);
    this.renderer.render(this.scene, this.camera);
    this.renderer.compile(this.scene, this.camera);

    this.ui.setReady(1);
    onProgress(1);
    this.canvas.classList.add('is-live');
    this.started = true;

    return this;
  }

  bindInput() {
    const onMove = (e) => {
      this.mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
      this.mouse.y = -((e.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    this._onMove = onMove;

    window.addEventListener(
      'resize',
      () => {
        this.resize();
      },
      { passive: true }
    );

    document.addEventListener('visibilitychange', () => {
      this._lastTime = 0;
    });

    if (this.reduceMotion) {
      this.mouse.x = 0;
      this.mouse.y = 0;
    }

    const lost = (e) => {
      e.preventDefault();
      this.showFallback('The 3D preview lost its WebGL context — reload to restore it.');
    };
    this.canvas.addEventListener('webglcontextlost', lost);
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.leader?.measure();
    this.ui?.setProgress(this.progress, true);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.lenis = new Lenis({
      lerp: this.reduceMotion ? 1 : 0.095,
      smoothWheel: !this.reduceMotion,
      wheelMultiplier: 1,
      touchMultiplier: 1.15,
      autoRaf: false,
    });
    this.ui.hideLoader();
    this._lastTime = 0;
    const loop = (time) => {
      if (!this.running) return;
      this._raf = requestAnimationFrame(loop);
      const dt = this._lastTime ? Math.min(0.05, Math.max(0.001, (time - this._lastTime) / 1000)) : 1 / 60;
      this._lastTime = time;
      this.lenis.raf(time);
      this.tick(dt);
    };
    this._raf = requestAnimationFrame(loop);
  }

  tick(dt) {
    const max = this.maxScroll();
    let target;
    if (this.testProgress !== null) {
      target = this.testProgress;
    } else {
      const y = this.lenis ? this.lenis.scroll : window.scrollY;
      target = clamp01(y / max);
    }
    const k = this.testProgress !== null ? 1 : 1 - Math.exp(-dt * 26);
    this.progress += (target - this.progress) * k;
    if (Math.abs(target - this.progress) < 0.00012) this.progress = target;

    const state = this.choreography.update(this.progress, dt, this.reduceMotion ? null : this.mouse);
    this.camera.updateMatrixWorld();
    this.camera.matrixWorldInverse.copy(this.camera.matrixWorld).invert();
    this.leader.update(this.progress);

    if (state && state._displayFinish !== undefined && state._displayFinish !== this.lastFinishShown) {
      this.lastFinishShown = state._displayFinish;
      this.ui.setColorway(state._displayFinish);
    }

    if (this.lastUI < 0 || Math.abs(this.progress - this.lastUI) > 0.00035) {
      this.ui.setProgress(this.progress);
      this.lastUI = this.progress;
    }

    this.renderer.render(this.scene, this.camera);
    this.adaptQuality(dt);
    this.lastState = state;
  }

  adaptQuality(dt) {
    this.frameAcc += dt;
    this.frameCount++;
    if (this.frameAcc < 1.2) return;
    const avg = this.frameAcc / this.frameCount;
    this.fpsAvg = avg;
    this.frameAcc = 0;
    this.frameCount = 0;
    if (this.testProgress !== null) return; // never adapt during deterministic captures
    const now = performance.now();
    if (now - this.lastAdapt < 1800) return;
    if (avg > 0.022 && this.dpr > 1.05) {
      this.dpr = Math.max(1, this.dpr - 0.2);
      this.renderer.setPixelRatio(this.dpr);
      this.renderer.setSize(window.innerWidth, window.innerHeight, false);
      this.lastAdapt = now;
    } else if (avg < 0.0138 && this.dpr < this.maxDpr - 0.05) {
      this.dpr = Math.min(this.maxDpr, this.dpr + 0.2);
      this.renderer.setPixelRatio(this.dpr);
      this.renderer.setSize(window.innerWidth, window.innerHeight, false);
      this.lastAdapt = now;
    }
  }

  seek(progress) {
    const p = clamp01(progress);
    const y = p * this.maxScroll();
    if (this.testProgress !== null) {
      this.goTo(p);
      return;
    }
    const behavior = this.reduceMotion ? { duration: 0.4 } : { duration: 1.55 };
    this.lenis.scrollTo(y, {
      ...behavior,
      easing: (t) => 1 - Math.pow(1 - t, 4),
    });
  }

  setColorway(index) {
    this.colorIndex = index;
    this.choreography?.setSelection(index);
    this.ui?.setColorway(index);
  }

  /** Deterministic capture helper (used by ?p= and automated QA). */
  goTo(progress) {
    const p = clamp01(progress);
    this.testProgress = p;
    this.progress = p;
    if (this.lenis) {
      this.lenis.scrollTo(p * this.maxScroll(), { immediate: true, force: true });
    }
    if (!this.choreography) return;
    this.choreography.update(p, 1 / 60, this.mouse);
    this.choreography.dampSelection(1);
    this.camera.updateMatrixWorld();
    this.camera.matrixWorldInverse.copy(this.camera.matrixWorld).invert();
    this.leader?.update(p);
    this.ui?.setProgress(p);
    if (this.lastState && this.lastState._displayFinish !== undefined) {
      this.ui?.setColorway(this.lastState._displayFinish);
    }
    this.lastUI = p;
    this.renderer?.render(this.scene, this.camera);
  }

  clearCapture() {
    this.testProgress = null;
    this.lastUI = -1;
  }

  showFallback(message = 'This experience needs WebGL 2. Try a recent version of Chrome, Safari or Edge.') {
    const el = document.createElement('div');
    el.className = 'gl-fallback';
    el.textContent = message;
    document.body.appendChild(el);
  }

  dispose() {
    this.running = false;
    cancelAnimationFrame(this._raf);
    this.lenis?.destroy?.();
    this.leader?.dispose?.();
    this.materials?.dispose?.();
    this.renderer?.dispose?.();
  }
}
