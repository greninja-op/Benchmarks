/**
 * AirPods Max — scroll-driven overlay UI.
 *
 * createUI({ onSeek, onSelectColorway }) → { setProgress, setColorway, setReady, hideLoader }
 *
 * The overlay is a pure function of progress: every stage panel, rail fill, theme
 * swap and HUD state is derived from the smoothed 0..1 value handed to setProgress.
 * There are no scroll listeners, no time-based stage animations and no external
 * imports. The only timers are the one-shot loader fade and toast dismissal.
 *
 * Layout contract: this module only ever adds DOM under #ui-root. The fixed
 * background layers sit at z-index 0 so the lead's WebGL canvas (z-index 1) draws
 * above them; interactive content lives at z-index 20–100.
 */

const FEATHER = 0.012;

const STAGES = [
  { key: 'hero', label: 'HERO', start: 0, end: 0.12, target: 0 },
  { key: 'finishes', label: 'FINISHES', start: 0.12, end: 0.26, target: 0.19 },
  { key: 'controls', label: 'CONTROLS', start: 0.26, end: 0.44, target: 0.35 },
  { key: 'materials', label: 'MATERIALS', start: 0.44, end: 0.58, target: 0.51 },
  { key: 'magnetic', label: 'MAGNETIC', start: 0.58, end: 0.72, target: 0.65 },
  { key: 'engineering', label: 'ENGINEERING', start: 0.72, end: 0.88, target: 0.8 },
  { key: 'case', label: 'SMART CASE', start: 0.88, end: 1, target: 0.95 },
];

const FINISHES = [
  { id: 'silver', name: 'Silver', label: 'SILVER', hex: '#D9DAD9' },
  { id: 'space-gray', name: 'Space Gray', label: 'SPACE GRAY', hex: '#6E7073' },
  { id: 'sky-blue', name: 'Sky Blue', label: 'SKY BLUE', hex: '#B7CEDD' },
  { id: 'pink', name: 'Pink', label: 'PINK', hex: '#EBC9CE' },
  { id: 'green', name: 'Green', label: 'GREEN', hex: '#C7D5C4' },
];

const NAV_LINKS = [
  { label: 'Overview', href: 'overview', target: 0, stages: ['hero'] },
  { label: 'Finishes', href: 'finishes', target: 0.16, stages: ['finishes'] },
  { label: 'Design', href: 'design', target: 0.34, stages: ['controls', 'materials'] },
  { label: 'Engineering', href: 'engineering', target: 0.79, stages: ['engineering'] },
];

const CAPTIONS = ['DETACH', 'SNAP', 'SEATED'];

const clamp = (value, min = 0, max = 1) => (value < min ? min : value > max ? max : value);

const smoothstep = (x, edge0, edge1) => {
  const t = clamp((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
};

const hexToRgb = (hex) => {
  const value = parseInt(hex.replace('#', ''), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255].join(', ');
};

/* --------------------------------------------------------------------------
   Markup
   -------------------------------------------------------------------------- */

function buildMarkup() {
  const navLinks = NAV_LINKS.map(
    (item) =>
      `<a class="am-nav__link" href="#${item.href}" data-seek="${item.target}" data-nav="${item.stages.join(
        ' ',
      )}">${item.label}</a>`,
  ).join('');

  const finishButtons = FINISHES.map(
    (finish, index) => `
        <button class="am-swatch" type="button" data-colorway="${index}" aria-pressed="false" aria-label="${finish.name} finish">
          <span class="am-swatch__chip am-fill--${finish.id}" aria-hidden="true"></span>
          <span class="am-swatch__label">${finish.name}</span>
        </button>`,
  ).join('');

  const edgeDots = FINISHES.map(
    (finish, index) =>
      `<span class="am-edge__dot am-fill--${finish.id}" data-edge-colorway="${index}"></span>`,
  ).join('');

  const railDots = FINISHES.map(
    (finish, index) =>
      `<span class="am-rail__dot am-fill--${finish.id}" data-rail-dot="${index}"></span>`,
  ).join('');

  const railSegments = STAGES.map(
    (stage, index) => `
        <button class="am-rail__seg" type="button" data-rail-target="${stage.target}"
          aria-label="Go to stage ${index + 1}: ${stage.label.toLowerCase()}">
          <span class="am-rail__segline"><span class="am-rail__fill" data-rail-fill="${index}"></span></span>
        </button>`,
  ).join('');

  const specs = [
    ['384.8 g', 'Weight'],
    ['20 hrs', 'Listening'],
    ['H1', 'Chip'],
    ['40 mm', 'Driver'],
    ['5', 'Finishes'],
    ['USB-C', 'Charging'],
  ]
    .map(
      ([value, label]) => `
        <div class="am-spec"><span class="am-spec__value">${value}</span><span class="am-spec__label">${label}</span></div>`,
    )
    .join('');

  const materialsChips = [
    ['01', 'ZERO-PRESSURE CANOPY'],
    ['02', 'MEMORY FOAM'],
    ['03', 'ACOUSTIC KNIT MESH'],
  ]
    .map(
      ([num, label]) =>
        `<span class="am-chip am-chip--sm am-chip--idx"><span class="am-chip__num">${num}</span>${label}</span>`,
    )
    .join('');

  return `
  <div class="am-bg" aria-hidden="true">
    <div class="am-bg__base am-bg__base--dark"></div>
    <div class="am-bg__base am-bg__base--light"></div>
    <div class="am-bg__glow"></div>
    <div class="am-bg__top"></div>
    <div class="am-bg__floor"></div>
    <div class="am-bg__vignette"></div>
    <div class="am-bg__grain"></div>
  </div>

  <header class="am-nav" role="banner">
    <div class="am-nav__brand">
      <span class="am-nav__wordmark">AirPods Max</span>
      <span class="am-nav__tag">OVER-EAR</span>
    </div>
    <nav class="am-nav__links" aria-label="Sections">${navLinks}</nav>
    <button class="am-nav__buy" type="button" data-buy aria-label="Buy AirPods Max">Buy</button>
  </header>

  <div class="am-stages">
    <section class="am-stage am-stage--hero" data-stage="hero" aria-label="Overview">
      <div class="am-stage__inner">
        <div class="am-block am-block--hero">
          <p class="am-eyebrow am-rise" style="--d:18px">OVER-EAR · SPATIAL AUDIO</p>
          <h1 class="am-display am-hero__title">AirPods Max</h1>
          <p class="am-lede am-rise" style="--d:28px">A flawless balance of sound and design. Now in five finishes.</p>
        </div>
        <div class="am-cue" aria-hidden="true">
          <span class="am-cue__label">SCROLL TO EXPLORE</span>
          <span class="am-cue__line"></span>
        </div>
      </div>
    </section>

    <section class="am-stage am-stage--finishes" data-stage="finishes" aria-label="Finishes">
      <div class="am-stage__inner">
        <div class="am-block am-block--finishes">
          <p class="am-eyebrow am-rise" style="--d:16px">FIVE FINISHES</p>
          <h2 class="am-h am-rise" style="--d:26px"><span class="am-hline">Five finishes.</span><span class="am-hline">One unmistakable look.</span></h2>
          <p class="am-body am-rise" style="--d:22px">Anodized aluminum, breathable knit mesh and memory foam — color-matched from canopy to case.</p>
          <div class="am-picker am-rise" style="--d:16px">
            <p class="am-finish-name"><span data-finish-name>SKY BLUE</span></p>
            <div class="am-swatches" role="group" aria-label="Choose a finish">${finishButtons}</div>
          </div>
        </div>
      </div>
    </section>

    <section class="am-stage am-stage--controls" data-stage="controls" aria-label="Controls">
      <div class="am-stage__inner">
        <div class="am-block am-block--right">
          <p class="am-eyebrow am-rise" style="--d:16px">DESIGN</p>
          <h2 class="am-h am-rise" style="--d:26px"><span class="am-hline">Every touch,</span><span class="am-hline">precisely tuned.</span></h2>
          <p class="am-body am-rise" style="--d:22px">A knurled Digital Crown and a flush Noise Control button. Every control within reach of a single finger.</p>
        </div>
      </div>
    </section>

    <section class="am-stage am-stage--materials" data-stage="materials" aria-label="Materials">
      <div class="am-stage__inner">
        <div class="am-block am-block--left">
          <p class="am-eyebrow am-rise" style="--d:16px">MATERIALS</p>
          <h2 class="am-h am-rise" style="--d:26px"><span class="am-hline">Knit to breathe.</span><span class="am-hline">Built to comfort.</span></h2>
          <p class="am-body am-rise" style="--d:22px">A breathable knit-mesh canopy distributes weight across the head. Memory-foam cushions wrapped in acoustic knit keep the pressure off.</p>
          <div class="am-chips am-chips--inline am-rise" style="--d:16px">${materialsChips}</div>
        </div>
      </div>
    </section>

    <section class="am-stage am-stage--magnetic" data-stage="magnetic" aria-label="Magnetic cushions">
      <div class="am-stage__inner">
        <div class="am-block am-block--left am-block--magnetic">
          <p class="am-eyebrow am-rise" style="--d:16px">MAGNETIC BY DESIGN</p>
          <h2 class="am-h am-rise" style="--d:26px"><span class="am-hline">Snap back.</span><span class="am-hline">Effortlessly.</span></h2>
          <p class="am-body am-rise" style="--d:22px">Both ear cushions attach magnetically. Detach to clean, then let them glide back — seated with a satisfying snap.</p>
        </div>
        <div class="am-caption" aria-label="Cushion state">
          <span class="am-caption__dots" aria-hidden="true"><i class="is-on"></i><i></i><i></i></span>
          <span class="am-caption__text" data-caption>DETACH</span>
        </div>
      </div>
    </section>

    <section class="am-stage am-stage--engineering" data-stage="engineering" aria-label="Engineering">
      <div class="am-stage__inner">
        <div class="am-block am-block--right">
          <p class="am-eyebrow am-rise" style="--d:16px">ENGINEERING</p>
          <h2 class="am-h am-rise" style="--d:26px"><span class="am-hline">Inside.</span><span class="am-hline">Out of the ordinary.</span></h2>
          <p class="am-body am-rise" style="--d:22px">An Apple-designed 40 mm dynamic driver, dual-neodymium ring magnet and the H1 chip. Computational audio in every cup.</p>
        </div>
      </div>
    </section>

    <section class="am-stage am-stage--case" data-stage="case" aria-label="Smart Case">
      <div class="am-stage__inner">
        <div class="am-case__head">
          <p class="am-eyebrow am-rise" style="--d:16px">THE FINALE</p>
          <h2 class="am-h am-rise" style="--d:26px"><span class="am-hline">It's a wrap.</span></h2>
          <p class="am-body am-rise" style="--d:22px">The color-matched Smart Case protects AirPods Max in ultra-low-power state. Magnetic flap. Perfect fit.</p>
        </div>
        <div class="am-specs am-rise" style="--d:16px">${specs}</div>
        <div class="am-case__actions am-rise" style="--d:14px">
          <p class="am-price">From $549</p>
          <button class="am-cta" type="button" data-buy aria-label="Buy AirPods Max">Buy AirPods Max</button>
          <a class="am-link" href="#finishes" data-seek="0.16">Compare finishes</a>
        </div>
        <p class="am-foot am-rise" style="--d:10px">Concept tribute showcase. Not affiliated with Apple Inc.</p>
      </div>
    </section>
  </div>

  <aside class="am-edge" aria-hidden="true">
    <span class="am-edge__label">FINISH</span>
    <div class="am-edge__list">${edgeDots}</div>
  </aside>

  <footer class="am-rail">
    <div class="am-rail__meta">
      <span class="am-rail__count"><span data-rail-num>01</span><span class="am-rail__of">/</span><span class="am-rail__of">07</span></span>
      <span class="am-rail__stage" data-rail-name>HERO</span>
    </div>
    <div class="am-rail__track" role="group" aria-label="Jump to stage">${railSegments}</div>
    <span class="am-rail__hint" aria-hidden="true">SCROLL</span>
    <div class="am-rail__dots" aria-hidden="true">${railDots}</div>
  </footer>

  <div class="am-loader" role="status" aria-live="polite">
    <div class="am-loader__inner">
      <span class="am-loader__brand">AIRPODS MAX</span>
      <span class="am-loader__track"><span class="am-loader__fill" data-loader-fill></span></span>
      <span class="am-loader__meta"><span>LOADING</span><span data-loader-pct>0%</span></span>
    </div>
  </div>

  <div class="am-toast" role="status" aria-live="polite"></div>
  `;
}

/* --------------------------------------------------------------------------
   Factory
   -------------------------------------------------------------------------- */

export function createUI(options = {}) {
  const onSeek = typeof options.onSeek === 'function' ? options.onSeek : () => {};
  const onSelectColorway =
    typeof options.onSelectColorway === 'function' ? options.onSelectColorway : () => {};

  let host = document.getElementById('ui-root');
  if (!host) {
    host = document.createElement('div');
    host.id = 'ui-root';
    document.body.appendChild(host);
  }
  // Re-mount safety for HMR / double factory calls.
  host.querySelectorAll(':scope > .am-root').forEach((node) => node.remove());

  const root = document.createElement('div');
  root.className = 'am-root';
  root.innerHTML = buildMarkup();
  host.appendChild(root);

  /* ---------------------------------------------------------------- refs */

  const panels = STAGES.map((stage) => {
    const el = root.querySelector(`.am-stage[data-stage="${stage.key}"]`);
    return {
      ...stage,
      el,
      inner: el.querySelector('.am-stage__inner'),
      state: { vis: -1, y: 1e9, inT: -1, hidden: null, interactive: null },
    };
  });

  const navLinks = Array.from(root.querySelectorAll('[data-nav]'));
  const swatchButtons = Array.from(root.querySelectorAll('.am-swatch[data-colorway]'));
  const edgeDots = Array.from(root.querySelectorAll('[data-edge-colorway]'));
  const railDots = Array.from(root.querySelectorAll('[data-rail-dot]'));
  const railFills = Array.from(root.querySelectorAll('[data-rail-fill]'));
  const railSegments = Array.from(root.querySelectorAll('[data-rail-target]'));
  const railNum = root.querySelector('[data-rail-num]');
  const railName = root.querySelector('[data-rail-name]');
  const finishName = root.querySelector('[data-finish-name]');
  const edge = root.querySelector('.am-edge');
  const cue = root.querySelector('.am-cue');
  const captionText = root.querySelector('[data-caption]');
  const captionDots = Array.from(root.querySelectorAll('.am-caption__dots i'));
  const loaderEl = root.querySelector('.am-loader');
  const loaderFill = root.querySelector('[data-loader-fill]');
  const loaderPct = root.querySelector('[data-loader-pct]');
  const toastEl = root.querySelector('.am-toast');

  /* --------------------------------------------------------------- state */

  let progress = 0;
  let colorway = -1;
  let ready = 0;
  let lightTheme = false;
  let navScrolled = false;
  let activeStage = -1;
  let captionState = -1;
  let edgeOpacity = -1;
  let cueOpacity = -1;
  const railLast = railFills.map(() => -1);
  let loaderHidden = false;
  let loaderDone = false;
  let loaderTimer = 0;
  let toastTimer = 0;

  /* -------------------------------------------------------------- loader */

  const finishLoaderFade = () => {
    if (loaderDone) return;
    loaderDone = true;
    root.classList.add('is-ready');
    loaderEl.style.visibility = 'hidden';
    loaderEl.style.pointerEvents = 'none';
    if (loaderTimer) {
      clearTimeout(loaderTimer);
      loaderTimer = 0;
    }
    loaderEl.removeEventListener('transitionend', onLoaderTransitionEnd);
  };

  function onLoaderTransitionEnd(event) {
    if (event.propertyName === 'opacity') finishLoaderFade();
  }

  function setReady(fraction) {
    const value = clamp(Number(fraction) || 0);
    ready = value;
    if (loaderFill) loaderFill.style.transform = `scaleX(${value})`;
    if (loaderPct) loaderPct.textContent = `${Math.round(value * 100)}%`;
  }

  function hideLoader() {
    if (loaderHidden) return;
    loaderHidden = true;
    if (loaderFill) loaderFill.style.transform = 'scaleX(1)';
    if (loaderPct) loaderPct.textContent = '100%';
    loaderEl.classList.add('is-done');
    loaderEl.addEventListener('transitionend', onLoaderTransitionEnd);
    loaderTimer = setTimeout(finishLoaderFade, 950);
  }

  /* ----------------------------------------------------------- colourway */

  function setColorway(index) {
    const next = clamp(Math.round(Number(index) || 0), 0, FINISHES.length - 1);
    colorway = next;
    const finish = FINISHES[next];
    const rgb = hexToRgb(finish.hex);
    const style = document.documentElement.style;
    style.setProperty('--accent', finish.hex);
    style.setProperty('--accent-glow', `rgba(${rgb}, 0.10)`);
    style.setProperty('--accent-faint', `rgba(${rgb}, 0.26)`);
    root.setAttribute('data-colorway', finish.id);

    swatchButtons.forEach((button) => {
      const active = Number(button.dataset.colorway) === next;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    edgeDots.forEach((dot) =>
      dot.classList.toggle('is-active', Number(dot.dataset.edgeColorway) === next),
    );
    railDots.forEach((dot) =>
      dot.classList.toggle('is-active', Number(dot.dataset.railDot) === next),
    );
    if (finishName) finishName.textContent = finish.label;
  }

  /* ------------------------------------------------------------ progress */

  function setProgress(value) {
    const p = clamp(Number.isFinite(value) ? value : 0);
    progress = p;

    /* Light theme finale — hysteresis avoids flicker while scrubbing the seam.
       The lead's index.html owns <html data-theme="dark">, so flip that attribute
       between "dark" and "light" rather than removing it. */
    const wantLight = lightTheme ? p >= 0.855 : p >= 0.875;
    if (wantLight !== lightTheme) {
      lightTheme = wantLight;
      document.documentElement.setAttribute('data-theme', wantLight ? 'light' : 'dark');
    }

    /* Nav glass once the page has moved. */
    const scrolled = p > 0.02;
    if (scrolled !== navScrolled) {
      navScrolled = scrolled;
      root.classList.toggle('is-scrolled', scrolled);
    }

    /* Stage panels ------------------------------------------------------- */
    let nextActive = 0;
    for (let index = 0; index < panels.length; index += 1) {
      const panel = panels[index];
      const { state } = panel;
      if (p >= panel.start) nextActive = index;

      /* Feather INSIDE the stage window: 0 → 1 over the first 0.012 of the
         window, 1 → 0 over the last 0.012. That keeps each stage's text fully
         off screen exactly outside [start, end] and hands off sequentially
         instead of cross-fading two copy blocks on top of each other. */
      const enter =
        panel.start === 0 ? 1 : clamp((p - panel.start) / FEATHER);
      const leave = panel.end === 1 ? 1 : clamp((panel.end - p) / FEATHER);
      const vis = Math.min(enter, leave);

      const easeIn = 1 - Math.pow(1 - enter, 3);
      const easeOut = leave * leave;
      const y = (1 - easeIn) * 30 - (1 - easeOut) * 22;
      const yRounded = Math.round(y * 10) / 10;
      const inRounded = Math.round(enter * 1000) / 1000;
      const hidden = vis <= 0.0015;
      const interactive = vis > 0.35;

      if (Math.abs(vis - state.vis) > 0.0005) {
        panel.inner.style.opacity = hidden ? '0' : String(Math.round(vis * 10000) / 10000);
        state.vis = vis;
      }
      if (yRounded !== state.y) {
        panel.el.style.setProperty('--stage-y', `${yRounded}px`);
        state.y = yRounded;
      }
      if (inRounded !== state.inT) {
        panel.el.style.setProperty('--in-t', String(inRounded));
        state.inT = inRounded;
      }
      if (hidden !== state.hidden) {
        panel.el.style.visibility = hidden ? 'hidden' : 'visible';
        state.hidden = hidden;
      }
      if (interactive !== state.interactive) {
        panel.el.inert = !interactive;
        state.interactive = interactive;
      }
    }

    /* Progress rail ------------------------------------------------------ */
    for (let index = 0; index < STAGES.length; index += 1) {
      const stage = STAGES[index];
      const fill = clamp((p - stage.start) / (stage.end - stage.start));
      const rounded = Math.round(fill * 1000) / 1000;
      if (rounded !== railLast[index]) {
        railFills[index].style.transform = `scaleX(${rounded})`;
        railLast[index] = rounded;
      }
    }

    if (nextActive !== activeStage) {
      activeStage = nextActive;
      const stage = STAGES[nextActive];
      if (railNum) railNum.textContent = String(nextActive + 1).padStart(2, '0');
      if (railName) railName.textContent = stage.label;
      railSegments.forEach((segment, index) => {
        segment.classList.toggle('is-active', index === nextActive);
        segment.classList.toggle('is-past', index < nextActive);
        if (index === nextActive) segment.setAttribute('aria-current', 'step');
        else segment.removeAttribute('aria-current');
      });
      navLinks.forEach((link) => {
        const active = link.dataset.nav.split(' ').includes(stage.key);
        link.classList.toggle('is-active', active);
        if (active) link.setAttribute('aria-current', 'true');
        else link.removeAttribute('aria-current');
      });
    }

    /* Hero scroll cue ---------------------------------------------------- */
    if (cue) {
      const nextCue = Math.round((1 - smoothstep(p, 0.004, 0.026)) * 1000) / 1000;
      if (nextCue !== cueOpacity) {
        cue.style.opacity = String(nextCue);
        cueOpacity = nextCue;
      }
    }

    /* Right-edge finish switcher: hero → finishes hand-off only, then clears
       the viewport so it can never sit on top of the macro/exploded callouts. */
    let nextEdge = 0;
    if (p >= 0.06 && p <= 0.3) {
      const fadeIn = smoothstep(p, 0.06, 0.08);
      const fadeOut = 1 - smoothstep(p, 0.25, 0.3);
      nextEdge = Math.round(Math.min(fadeIn, fadeOut) * 1000) / 1000;
    }
    if (nextEdge !== edgeOpacity) {
      edgeOpacity = nextEdge;
      edge.style.opacity = String(nextEdge);
      edge.style.visibility = nextEdge > 0 ? 'visible' : 'hidden';
    }

    /* Magnetic state caption --------------------------------------------- */
    if (captionText) {
      const magnetic = STAGES[4];
      const local = clamp((p - magnetic.start) / (magnetic.end - magnetic.start));
      const nextCaption = local < 0.4 ? 0 : local < 0.85 ? 1 : 2;
      if (nextCaption !== captionState) {
        captionState = nextCaption;
        captionText.textContent = CAPTIONS[nextCaption];
        captionDots.forEach((dot, index) => dot.classList.toggle('is-on', index <= nextCaption));
      }
    }
  }

  /* --------------------------------------------------------------- toast */

  function showToast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add('is-on');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.remove('is-on');
      toastTimer = 0;
    }, 2600);
  }

  /* -------------------------------------------------------------- events */

  root.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;

    const seekTarget = target.closest('[data-seek]');
    if (seekTarget) {
      event.preventDefault();
      onSeek(clamp(parseFloat(seekTarget.dataset.seek)));
      return;
    }

    const railTarget = target.closest('[data-rail-target]');
    if (railTarget) {
      onSeek(clamp(parseFloat(railTarget.dataset.railTarget)));
      return;
    }

    const swatchTarget = target.closest('[data-colorway]');
    if (swatchTarget) {
      const index = Number(swatchTarget.dataset.colorway);
      setColorway(index);
      onSelectColorway(index);
      return;
    }

    const edgeTarget = target.closest('[data-edge-colorway]');
    if (edgeTarget) {
      const index = Number(edgeTarget.dataset.edgeColorway);
      setColorway(index);
      onSelectColorway(index);
      return;
    }

    if (target.closest('[data-buy]')) {
      showToast('Concept tribute — checkout is not available.');
    }
  });

  /* --------------------------------------------------------- initialise */

  document.documentElement.setAttribute('data-theme', 'dark');
  setColorway(2);
  setProgress(0);

  return {
    setProgress,
    setColorway,
    setReady,
    hideLoader,
    /** Read-only diagnostics for previews / the lead's debug HUD. */
    getState() {
      return {
        progress,
        colorway,
        ready,
        stage: activeStage,
        stageKey: STAGES[Math.max(activeStage, 0)].key,
        loaderHidden,
        lightTheme,
      };
    },
  };
}

export { STAGES, FINISHES };
