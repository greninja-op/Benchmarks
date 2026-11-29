import '@fontsource-variable/inter';
import './styles/base.css';
import './styles/ui.css';
import './styles/fx.css';
import { Showcase, STAGE_CENTERS } from './three/App.js';

function parseInitialProgress() {
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('p');
  if (raw === null || raw === '') return null;
  const value = Number.parseFloat(raw);
  if (!Number.isFinite(value)) return null;
  return Math.min(1, Math.max(0, value));
}

const backdropEnhance = document.createElement('div');
backdropEnhance.id = 'backdrop-enhance';
document.body.insertBefore(backdropEnhance, document.getElementById('scene'));

const canvas = document.getElementById('scene');
const showcase = new Showcase({
  canvas,
  uiRoot: document.getElementById('ui-root'),
  fxRoot: document.getElementById('fx-root'),
  initialProgress: parseInitialProgress(),
});

const debugApi = {
  app: showcase,
  goTo: (p) => showcase.goTo(p),
  clearCapture: () => showcase.clearCapture(),
  colorway: (i) => showcase.setColorway(i),
  stage: (i) => showcase.goTo(STAGE_CENTERS[Math.max(0, Math.min(6, i))] ?? 0),
  get progress() {
    return showcase.progress;
  },
  get state() {
    return showcase.lastState;
  },
  get model() {
    return showcase.model;
  },
  get anchors() {
    return showcase.model?.anchors;
  },
};
window.__AIRPODS_MAX__ = debugApi;

const ready = showcase
  .init()
  .then(() => {
    showcase.start();
    const initial = parseInitialProgress();
    if (initial !== null) showcase.goTo(initial);
    window.__AIRPODS_MAX_READY__ = true;
    document.documentElement.classList.add('is-ready');
    window.dispatchEvent(new CustomEvent('airpods-ready'));
    return showcase;
  })
  .catch((err) => {
    console.error('[AirPods Max] failed to initialise', err);
    window.__AIRPODS_MAX_ERROR__ = String(err?.stack || err);
    if (!document.querySelector('.gl-fallback')) {
      showcase.showFallback(
        'This interactive showcase could not start. It needs WebGL 2 and a modern browser — try Chrome, Edge or Safari.'
      );
    }
    throw err;
  });

window.__AIRPODS_MAX_READY_PROMISE__ = ready;
