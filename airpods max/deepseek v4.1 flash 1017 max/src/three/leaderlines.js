/* ============================================================
   Precision leader lines — 3D anchor world positions projected
   into screen space every frame, with animated technical cards.
   ============================================================ */

import * as THREE from 'three';

const CALLS = [
  /* ---- Act 3 · controls ---- */
  {
    id: 'crown',
    anchor: 'crown',
    range: [0.298, 0.446],
    side: 'right',
    slot: 0.54,
    eyebrow: 'PRECISION CONTROL',
    title: 'Digital Crown',
    body: 'Turn for volume. Press to play, pause, skip — or summon Siri.',
  },
  {
    id: 'button',
    anchor: 'button',
    range: [0.332, 0.446],
    side: 'right',
    slot: 0.78,
    eyebrow: 'ONE PRESS',
    title: 'Noise Control',
    body: 'Switch between Active Noise Cancellation and Transparency.',
  },
  /* ---- Act 4 · materials (no projected labels: the macro speaks for itself) ---- */
  /* ---- Act 6 · engineering ---- */
  {
    id: 'shell',
    anchor: 'shellRight',
    range: [0.752, 0.878],
    side: 'left',
    slot: 0.26,
    eyebrow: 'ANODIZED ALUMINUM',
    title: 'Ear cup shell',
    body: 'Machined, bead-blasted and color-anodized as a single seamless form.',
  },
  {
    id: 'electronics',
    anchor: 'electronics',
    range: [0.766, 0.878],
    side: 'left',
    slot: 0.47,
    eyebrow: 'APPLE H1',
    title: 'Computational audio',
    body: 'Ten audio cores in each cup. Twenty in total. 9 microphones.',
  },
  {
    id: 'driver',
    anchor: 'driver',
    range: [0.776, 0.878],
    side: 'right',
    slot: 0.53,
    eyebrow: '40 MM DRIVER',
    title: 'Dynamic driver',
    body: 'Apple-designed for deep bass, low distortion and effortless dynamics.',
  },
  {
    id: 'baffle',
    anchor: 'baffle',
    range: [0.786, 0.878],
    side: 'right',
    slot: 0.69,
    eyebrow: 'ACOUSTIC BAFFLE',
    title: 'Precision perforated',
    body: 'Channels sound through the cushion while shielding the driver.',
  },
  {
    id: 'cushion',
    anchor: 'cushionInnerRight',
    range: [0.796, 0.878],
    side: 'right',
    slot: 0.85,
    eyebrow: 'KNIT-MESH CUSHION',
    title: 'Magnetic. Detachable.',
    body: 'Memory foam seated by magnets — removed and reseated in a second.',
  },
];

const SVG_NS = 'http://www.w3.org/2000/svg';

export function createLeaderLines({ container, anchors, camera }) {
  const wrap = document.createElement('div');
  wrap.className = 'fx-lines';
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', 'fx-svg');
  svg.setAttribute('width', '100%');
  svg.setAttribute('height', '100%');
  wrap.appendChild(svg);
  container.appendChild(wrap);

  const items = [];
  for (const cfg of CALLS) {
    const g = document.createElementNS(SVG_NS, 'g');
    g.setAttribute('class', 'fx-line');
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('class', 'fx-path');
    const dotHalo = document.createElementNS(SVG_NS, 'circle');
    dotHalo.setAttribute('class', 'fx-dot-halo');
    dotHalo.setAttribute('r', '8');
    const dot = document.createElementNS(SVG_NS, 'circle');
    dot.setAttribute('class', 'fx-dot');
    dot.setAttribute('r', '3');
    g.append(dotHalo, dot, path);
    svg.appendChild(g);

    const card = document.createElement('div');
    card.className = 'fx-card';
    card.dataset.side = cfg.side;
    card.innerHTML = `<span class="fx-eyebrow">${cfg.eyebrow}</span><span class="fx-title">${cfg.title}</span><span class="fx-body">${cfg.body}</span>`;
    wrap.appendChild(card);

    items.push({ ...cfg, g, path, dot, dotHalo, card, alpha: -1, cardW: 0, cardH: 0, measured: false });
  }

  const projected = new THREE.Vector3();
  let vw = window.innerWidth;
  let vh = window.innerHeight;

  function measure() {
    vw = window.innerWidth;
    vh = window.innerHeight;
    for (const it of items) {
      it.cardW = it.card.offsetWidth;
      it.cardH = it.card.offsetHeight;
      it.measured = true;
    }
  }
  measure();
  window.addEventListener('resize', measure, { passive: true });

  function windowAlpha(p, range) {
    const [a, b] = range;
    const feather = 0.017;
    if (p < a - feather || p > b + feather) return 0;
    if (p < a + feather) return Math.min(1, (p - (a - feather)) / (2 * feather));
    if (p > b - feather) return Math.min(1, (b + feather - p) / (2 * feather));
    return 1;
  }

  const tmp = new THREE.Vector3();

  function update(p) {
    const margin = Math.max(22, Math.min(96, vw * 0.055));

    for (const it of items) {
      const alpha = windowAlpha(p, it.range);
      if (alpha <= 0.001) {
        if (it.alpha !== 0) {
          it.g.style.opacity = '0';
          it.card.style.opacity = '0';
          it.card.style.visibility = 'hidden';
          it.alpha = 0;
        }
        continue;
      }
      it.card.style.visibility = 'visible';

      const anchor = anchors[it.anchor];
      if (!anchor) {
        it.g.style.opacity = '0';
        it.card.style.opacity = '0';
        continue;
      }
      anchor.getWorldPosition(tmp);
      const worldPos = tmp.clone();
      projected.copy(worldPos).project(camera);
      const behind = projected.z > 1;
      if (behind) {
        it.g.style.opacity = '0';
        it.card.style.opacity = '0';
        continue;
      }
      const ax = (projected.x * 0.5 + 0.5) * vw;
      const ay = (-projected.y * 0.5 + 0.5) * vh;

      const cardY = Math.round(vh * it.slot);
      let endX;
      if (it.cardW === 0) {
        it.cardW = it.card.offsetWidth || 210;
        it.cardH = it.card.offsetHeight || 90;
      }
      if (it.side === 'left') {
        it.card.style.left = `${margin}px`;
        endX = margin + it.cardW + 18;
      } else {
        it.card.style.right = `${margin}px`;
        endX = vw - margin - it.cardW - 18;
      }
      it.card.style.top = `${Math.round(cardY - it.cardH / 2)}px`;

      const dir = Math.sign(endX - ax) || -1;
      const elbowX = ax + dir * Math.min(46, Math.max(20, Math.abs(endX - ax) * 0.14));
      const path = `M ${ax.toFixed(1)} ${ay.toFixed(1)} L ${elbowX.toFixed(1)} ${ay.toFixed(1)} L ${elbowX.toFixed(1)} ${cardY.toFixed(1)} L ${endX.toFixed(1)} ${cardY.toFixed(1)}`;

      it.path.setAttribute('d', path);
      it.path.style.opacity = `${0.55 * alpha}`;
      const len = it.path.getTotalLength ? it.path.getTotalLength() : 400;
      it.path.style.strokeDasharray = `${len}`;
      it.path.style.strokeDashoffset = `${len * (1 - alpha * 0.999)}`;

      it.dot.setAttribute('cx', ax.toFixed(1));
      it.dot.setAttribute('cy', ay.toFixed(1));
      it.dotHalo.setAttribute('cx', ax.toFixed(1));
      it.dotHalo.setAttribute('cy', ay.toFixed(1));
      it.dot.style.opacity = `${alpha}`;
      it.dotHalo.style.opacity = `${0.24 * alpha}`;

      it.g.style.opacity = `${alpha}`;
      it.card.style.opacity = `${alpha}`;
      it.card.style.transform = `translateY(${((1 - alpha) * 14).toFixed(1)}px)`;
      it.alpha = alpha;
    }
  }

  function dispose() {
    window.removeEventListener('resize', measure);
    wrap.remove();
  }

  return { update, measure, dispose, wrap };
}
