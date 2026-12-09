import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import WatchCanvas from './three/Scene';
import { runtime, CHECKPOINTS, checkpointAt } from './three/state';
import {
  sstep,
  settingActive,
  mechanicalStateAt,
  envAt,
  entranceEase,
} from './three/timeline';

gsap.registerPlugin(ScrollTrigger);

interface AnnotationDef {
  anchor: string;
  label: string;
  dx: number;
  dy: number;
  rear?: boolean;
  order: number;
}

const ANNOTATIONS: AnnotationDef[] = [
  { anchor: 'crystal', label: 'Sapphire crystal · Cyclops', dx: 150, dy: -78, order: 0 },
  { anchor: 'bezelInsert', label: 'Cerachrom insert', dx: -152, dy: -44, order: 1 },
  { anchor: 'bezelCarrier', label: 'Bezel · 120-click unidirectional', dx: 154, dy: -18, order: 2 },
  { anchor: 'dial', label: 'Dial · blue sunburst', dx: -156, dy: 8, order: 3 },
  { anchor: 'hourHand', label: 'Hands · Mercedes hour', dx: 142, dy: 30, order: 4 },
  { anchor: 'dateDisc', label: 'Date disc · quickset', dx: -142, dy: 62, order: 5 },
  { anchor: 'calendar', label: 'Calendar mechanism', dx: 144, dy: 118, order: 6 },
  { anchor: 'case', label: 'Oyster case · 904L Oystersteel', dx: 152, dy: -122, order: 7 },
  { anchor: 'crown', label: 'Triplock screw-down crown', dx: 140, dy: 74, order: 8 },
  { anchor: 'mainplate', label: 'Calibre 3235 · 31 jewels', dx: -144, dy: 112, order: 9 },
  { anchor: 'caseback', label: 'Screw-down caseback', dx: -128, dy: -30, rear: true, order: 0 },
  { anchor: 'rotor', label: 'Perpetual rotor', dx: 126, dy: -34, rear: true, order: 1 },
  { anchor: 'bridges', label: 'Bridges', dx: 124, dy: 26, rear: true, order: 2 },
  { anchor: 'balance', label: 'Balance · Parachrom hairspring', dx: -140, dy: 18, rear: true, order: 3 },
  { anchor: 'barrel', label: 'Mainspring barrel', dx: 122, dy: 88, rear: true, order: 4 },
  { anchor: 'gearTrain', label: 'Gear train', dx: -124, dy: 104, rear: true, order: 5 },
];

interface ChapterDef {
  id: string;
  title: string;
  body: string;
  win: [number, number, number, number]; // fadeIn0, fadeIn1, fadeOut0, fadeOut1
}

const CHAPTERS: ChapterDef[] = [
  {
    id: 'date',
    title: 'The date, magnified.',
    body: 'A curved sapphire Cyclops over an instantaneous date. Watch the wheel behind the dial index — 28, 29, 30.',
    win: [0.105, 0.125, 0.165, 0.182],
  },
  {
    id: 'crown',
    title: 'Set by hand.',
    body: 'Unscrewed, pulled, turned. The seconds hand halts while hour and minute follow the crown — then it seals down again.',
    win: [0.19, 0.21, 0.278, 0.298],
  },
  {
    id: 'bezel',
    title: 'Sixty minutes, guarded.',
    body: 'The Cerachrom bezel turns one way only, in positive clicks — sixty graduations to time a dive safely.',
    win: [0.302, 0.318, 0.345, 0.36],
  },
  {
    id: 'anatomy',
    title: 'Anatomy.',
    body: 'Crystal, bezel, dial, calendar, calibre — every layer separated along its own axis, every seal accounted for.',
    win: [0.375, 0.4, 0.475, 0.493],
  },
  {
    id: 'rear',
    title: 'Calibre 3235.',
    body: 'Seventy hours of reserve, a blue Parachrom hairspring, thirty-one jewels. Then it all comes back together.',
    win: [0.503, 0.525, 0.552, 0.57],
  },
  {
    id: 'lume',
    title: 'Chromalight.',
    body: 'As the light dies, the markers keep burning blue — legible long after the surface is gone.',
    win: [0.615, 0.645, 0.7, 0.72],
  },
  {
    id: 'predive',
    title: 'Before the dive.',
    body: 'Crown sealed, watch dry in the air. Below it, only the sea is waiting.',
    win: [0.735, 0.757, 0.785, 0.8],
  },
  {
    id: 'entry',
    title: 'Underwater in a second.',
    body: 'One sealed case, one crossing — and the pressure-proof Oyster begins its descent.',
    win: [0.812, 0.832, 0.862, 0.878],
  },
];

const REDUCED_CHAPTER_P = [0, 0.06, 0.14, 0.24, 0.32, 0.42, 0.52, 0.65, 0.76, 0.84, 0.91, 1];

function chapterNameAt(p: number): string {
  if (p < 0.1) return 'Arrival';
  if (p < 0.18) return 'Date / sapphire';
  if (p < 0.3) return 'Crown / time setting';
  if (p < 0.36) return 'Bezel';
  if (p < 0.49) return 'Front explosion';
  if (p < 0.59) return 'Rear / reassembly';
  if (p < 0.72) return 'Chromalight';
  if (p <= 0.8) return 'Pre-dive';
  if (p < 0.87) return 'Water entry';
  if (p < 0.95) return 'Depth';
  return 'Finale';
}

function hasWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2'));
  } catch {
    return false;
  }
}

export default function App() {
  const trackRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const chapterRefs = useRef(new Map<string, HTMLElement>());
  const heroTitleRef = useRef<HTMLDivElement>(null);
  const depthRef = useRef<HTMLDivElement>(null);
  const finaleRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const chapterLabelRef = useRef<HTMLSpanElement>(null);
  const scrollHintRef = useRef<HTMLDivElement>(null);
  const veilRef = useRef<HTMLDivElement>(null);
  const annotRefs = useRef(new Map<string, HTMLDivElement>());
  const dotRefs = useRef(new Map<string, HTMLDivElement>());
  const lineRefs = useRef(new Map<string, HTMLDivElement>());
  const [failed, setFailed] = useState(() => !hasWebGL());
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    runtime.reducedMotion = mq.matches;
    const onMq = () => {
      runtime.reducedMotion = mq.matches;
    };
    mq.addEventListener('change', onMq);
    const unlockSeek = () => {
      runtime.seekLockUntil = 0;
      runtime.deterministicSeek = false;
    };
    window.addEventListener('wheel', unlockSeek, { passive: true });
    window.addEventListener('touchstart', unlockSeek, { passive: true });

    // --- debug contract (scene resolves `ready` after its first frame)
    const w = window as unknown as Record<string, unknown>;
    let resolveReady: () => void = () => undefined;
    const readyPromise = new Promise<void>((res) => {
      resolveReady = res;
    });
    w.__resolveInspectReady = () => {
      resolveReady();
      window.setTimeout(() => setReady(true), 200);
    };
    const trackMax = () => {
      const t = trackRef.current;
      return t ? Math.max(0, t.offsetTop + t.offsetHeight - window.innerHeight) : 0;
    };
    const seekTo = (p: number) => {
      const clamped = Math.min(1, Math.max(0, p));
      proxy.p = clamped;
      runtime.targetP = clamped;
      runtime.p = clamped;
      runtime.maxP = Math.max(runtime.maxP, clamped);
      runtime.deterministicSeek = true;
      runtime.seekP = clamped;
      runtime.seekLockUntil = performance.now() + 1100;
      window.scrollTo(0, clamped * trackMax());
    };
    w.__INSPECT__ = {
      ready: readyPromise,
      viewpoints: CHECKPOINTS.map((c) => c.name),
      teleport: (nameOrP: string | number) => {
        if (typeof nameOrP === 'number') seekTo(nameOrP);
        else {
          const found = CHECKPOINTS.find((c) => c.name === nameOrP);
          if (found) seekTo(found.p);
        }
      },
      screenshotReady: () =>
        new Promise<boolean>((r) => {
          requestAnimationFrame(() =>
            requestAnimationFrame(() => window.setTimeout(() => r(true), 40)),
          );
        }),
      getState: () => ({
        progress: runtime.p,
        targetProgress: runtime.targetP,
        ambient: runtime.ambient,
        mechanicalState: mechanicalStateAt(runtime.p),
        checkpoint: checkpointAt(runtime.p),
        stats: { ...runtime.stats },
      }),
      getStats: () => ({ ...runtime.stats }),
      setState: (s: { progress?: number }) => {
        if (typeof s?.progress === 'number') seekTo(s.progress);
      },
      setFrozen: (b: boolean) => {
        runtime.frozen = Boolean(b);
      },
    };
    w.__SUBMARINER_DEBUG__ = {
      seek: seekTo,
      setFrozen: (b: boolean) => {
        runtime.frozen = Boolean(b);
      },
      getState: () => (w.__INSPECT__ as { getState: () => unknown }).getState(),
      getSceneState: () =>
        (w.__INSPECT__ as { getSceneState?: () => unknown }).getSceneState?.() ?? null,
    };

    // --- master timeline (GSAP ScrollTrigger, scrubbed proxy -> runtime)
    const proxy = { p: 0 };
    proxy.p =
      trackMax() > 0 ? Math.min(1, Math.max(0, window.scrollY / trackMax())) : 0;
    runtime.targetP = proxy.p;
    runtime.p = proxy.p;
    const tween = gsap.to(proxy, {
      p: 1,
      ease: 'none',
      scrollTrigger: {
        trigger: trackRef.current,
        start: 'top top',
        end: 'bottom bottom',
        scrub: 0.45,
        onUpdate: () => {
          if (performance.now() < runtime.seekLockUntil) return;
          runtime.targetP = proxy.p;
          runtime.deterministicSeek = false;
        },
      },
    });
    const refreshTimer = window.setTimeout(() => ScrollTrigger.refresh(), 120);

    // --- frame loop: smoothing, ambient clock, DOM overlays/annotations
    const proj = new THREE.Vector3();
    let raf = 0;
    let last = performance.now();
    let lastThemeDark: boolean | null = null;
    let lastChapterName = '';
    const loop = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;

      let target = runtime.targetP;
      if (now < runtime.seekLockUntil) {
        target = runtime.seekP;
        runtime.targetP = runtime.seekP;
      } else if (runtime.reducedMotion) {
        let best = REDUCED_CHAPTER_P[0];
        for (const cp of REDUCED_CHAPTER_P) {
          if (Math.abs(cp - target) < Math.abs(best - target)) best = cp;
        }
        target = best;
      }
      const k = runtime.deterministicSeek ? 1 : 1 - Math.exp(-dt * (runtime.reducedMotion ? 14 : 9));
      runtime.p += (target - runtime.p) * k;
      if (Math.abs(target - runtime.p) < 1e-5) runtime.p = target;
      runtime.maxP = Math.max(runtime.maxP, runtime.p);
      if (!runtime.frozen && !runtime.reducedMotion && !settingActive(runtime.p)) {
        runtime.ambient += dt;
      }
      const p = runtime.p;

      // theme (dark text on light env, ivory on dark env)
      const mid = envAt(p).mid;
      const lum = 0.2126 * mid[0] + 0.7152 * mid[1] + 0.0722 * mid[2];
      const dark = lum < 0.42;
      if (dark !== lastThemeDark) {
        lastThemeDark = dark;
        rootRef.current?.setAttribute('data-theme-set', dark ? 'dark' : 'light');
      }

      // hero monumental title (entrance-driven, fades as orbit begins)
      const loadElapsed = (now - runtime.loadT0) / 1000;
      if (heroTitleRef.current) {
        const ho = entranceEase(loadElapsed) * (1 - sstep(0.055, 0.095, p));
        heroTitleRef.current.style.opacity = ho.toFixed(3);
        heroTitleRef.current.style.transform = `translate(-50%, calc(-50% + ${(1 - entranceEase(loadElapsed)) * 24}px))`;
      }
      if (scrollHintRef.current) {
        scrollHintRef.current.style.opacity = (1 - sstep(0.008, 0.03, p)).toFixed(3);
      }

      // chapter blocks
      for (const ch of CHAPTERS) {
        const el = chapterRefs.current.get(ch.id);
        if (!el) continue;
        const [a0, a1, b0, b1] = ch.win;
        const o = sstep(a0, a1, p) * (1 - sstep(b0, b1, p));
        el.style.opacity = o.toFixed(3);
        el.style.transform = `translateY(${((1 - sstep(a0, a1, p)) * 18).toFixed(1)}px)`;
        el.setAttribute('aria-hidden', o < 0.05 ? 'true' : 'false');
      }

      // depth block + finale lockup
      if (depthRef.current) {
        const o = sstep(0.885, 0.915, p) * (1 - sstep(0.955, 0.972, p));
        depthRef.current.style.opacity = o.toFixed(3);
        depthRef.current.style.transform = `translateY(${((1 - sstep(0.885, 0.915, p)) * 16).toFixed(1)}px)`;
      }
      if (finaleRef.current) {
        const o = sstep(0.968, 0.995, p);
        finaleRef.current.style.opacity = o.toFixed(3);
      }
      if (progressRef.current) {
        progressRef.current.style.transform = `scaleY(${p.toFixed(4)})`;
      }
      const cName = chapterNameAt(p);
      if (chapterLabelRef.current && cName !== lastChapterName) {
        lastChapterName = cName;
        chapterLabelRef.current.textContent = cName;
      }

      // annotations: project 3D anchors to screen
      const cam = runtime.camera;
      if (cam && runtime.anchors.size) {
        const iw = window.innerWidth;
        const ih = window.innerHeight;
        const mobile = iw < 700;
        for (const def of ANNOTATIONS) {
          const chip = annotRefs.current.get(def.anchor);
          const dot = dotRefs.current.get(def.anchor);
          const line = lineRefs.current.get(def.anchor);
          if (!chip || !dot || !line) continue;
          const win = def.rear
            ? sstep(0.503 + def.order * 0.007, 0.518 + def.order * 0.007, p) *
              (1 - sstep(0.545, 0.562, p))
            : sstep(0.392 + def.order * 0.007, 0.407 + def.order * 0.007, p) *
              (1 - sstep(0.486, 0.5, p));
          const anchor = runtime.anchors.get(def.anchor);
          if (!anchor || win <= 0.003) {
            chip.style.opacity = '0';
            dot.style.opacity = '0';
            line.style.opacity = '0';
            continue;
          }
          proj.set(anchor[0], anchor[1], anchor[2]).project(cam);
          if (proj.z > 1 || proj.z < -1) {
            chip.style.opacity = '0';
            dot.style.opacity = '0';
            line.style.opacity = '0';
            continue;
          }
          const sx = (proj.x * 0.5 + 0.5) * iw;
          const sy = (-proj.y * 0.5 + 0.5) * ih;
          // Mobile: keep chips near their anchors horizontally and stagger
          // them vertically so labels never collide across the narrow frame.
          const lx = sx + (mobile ? Math.sign(def.dx) * 40 : def.dx);
          const ly = sy + (mobile ? def.dy * 1.9 : def.dy);
          const len = Math.hypot(lx - sx, ly - sy);
          const ang = Math.atan2(ly - sy, lx - sx);
          dot.style.opacity = win.toFixed(3);
          dot.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px) translate(-50%,-50%)`;
          chip.style.opacity = win.toFixed(3);
          chip.style.transform = `translate(${lx.toFixed(1)}px, ${ly.toFixed(1)}px) translate(-50%,-50%)`;
          line.style.opacity = (win * 0.85).toFixed(3);
          line.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px) rotate(${ang.toFixed(3)}rad)`;
          line.style.width = `${len.toFixed(1)}px`;
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(refreshTimer);
      tween.scrollTrigger?.kill();
      tween.kill();
      mq.removeEventListener('change', onMq);
      window.removeEventListener('wheel', unlockSeek);
      window.removeEventListener('touchstart', unlockSeek);
    };
  }, []);

  return (
    <div ref={rootRef} data-theme-set="light">
      <a className="skip-link" href="#specs">
        Skip to specifications
      </a>
      <h1 className="sr-only">
        Rolex Submariner Date 126613LB — an interactive mechanical product film
      </h1>

      <div className="stage-canvas">
        {!failed && <WatchCanvas onFail={() => setFailed(true)} />}
        {failed && (
          <div className="fallback" role="img" aria-label="Rolex Submariner Date 126613LB in yellow Rolesor with blue dial">
            <img className="fallback-img" src={`${import.meta.env.BASE_URL}fallback-hero.png`} alt="" />
            <p className="fallback-title">SUBMARINER</p>
            <p className="fallback-sub">
              Submariner Date 126613LB · 41 mm yellow Rolesor · Calibre 3235 · 300 m / 1,000 ft
            </p>
            <p className="fallback-note">
              Your browser could not start WebGL, so the 3D film is unavailable. The specifications
              below describe the watch in full.
            </p>
          </div>
        )}
      </div>

      <div className="scroll-track" ref={trackRef}>
        <section className="sr-only" aria-label="Experience chapters">
          <ul>
            <li>Arrival in the studio</li>
            <li>Date and sapphire optics</li>
            <li>Crown and time adjustment</li>
            <li>Ceramic bezel</li>
            <li>Front exploded view</li>
            <li>Rear architecture and reassembly</li>
            <li>Chromalight illumination</li>
            <li>Dry pre-dive preparation</li>
            <li>Water impact and immersion</li>
            <li>Underwater depth</li>
            <li>Final reveal</li>
          </ul>
        </section>
      </div>

      {/* annotations layer */}
      <div className="annotations" aria-hidden="true">
        {ANNOTATIONS.map((a) => (
          <div key={`l-${a.anchor}`} className="annot-line" ref={(el) => { if (el) lineRefs.current.set(a.anchor, el); }} />
        ))}
        {ANNOTATIONS.map((a) => (
          <div key={`d-${a.anchor}`} className="annot-dot" ref={(el) => { if (el) dotRefs.current.set(a.anchor, el); }} />
        ))}
        {ANNOTATIONS.map((a) => (
          <div
            key={`c-${a.anchor}`}
            className="annot-chip"
            ref={(el) => { if (el) annotRefs.current.set(a.anchor, el); }}
          >
            {a.label}
          </div>
        ))}
      </div>

      {/* header */}
      <header className="masthead">
        <span className="masthead-brand" aria-hidden="true">
          <svg className="crown-glyph" viewBox="0 0 64 44" aria-hidden="true">
            <path d="M6 36 L11 10 L23 26 L32 8 L41 26 L53 10 L58 36 Z M8 40 L56 40 L56 44 L8 44 Z" />
          </svg>
          <span>SUBMARINER</span>
        </span>
        <span className="masthead-ref">126613LB · 300 m</span>
      </header>

      {/* hero title */}
      <div className="hero-title" ref={heroTitleRef} aria-hidden="true">
        <p className="hero-title-word">SUBMARINER</p>
      </div>
      <div className="scroll-hint" ref={scrollHintRef} aria-hidden="true">
        <span>Scroll to dive</span>
        <i />
      </div>

      {/* chapters */}
      {CHAPTERS.map((ch) => (
        <section
          key={ch.id}
          className="chapter"
          aria-label={ch.title}
          ref={(el) => {
            if (el) chapterRefs.current.set(ch.id, el);
          }}
          style={{ opacity: 0 }}
        >
          <h2>{ch.title}</h2>
          <p>{ch.body}</p>
        </section>
      ))}

      {/* depth reveal */}
      <div className="depth-block" ref={depthRef} style={{ opacity: 0 }} aria-label="Water resistance 300 metres 1000 feet">
        <p className="depth-value">300 m <span>/ 1,000 ft</span></p>
        <p className="depth-label">Water resistance</p>
        <p className="depth-sub">Oyster case · Triplock crown · Calibre 3235</p>
      </div>

      {/* finale lockup */}
      <div className="finale-lockup" ref={finaleRef} style={{ opacity: 0 }} aria-hidden="true">
        <svg className="crown-glyph big" viewBox="0 0 64 44">
          <path d="M6 36 L11 10 L23 26 L32 8 L41 26 L53 10 L58 36 Z M8 40 L56 40 L56 44 L8 44 Z" />
        </svg>
        <p className="finale-title">SUBMARINER</p>
        <p className="finale-sub">Submariner Date · 126613LB</p>
        <p className="finale-depth">300 m / 1,000 ft</p>
      </div>

      {/* progress rail */}
      <div className="progress-rail" aria-hidden="true">
        <div className="progress-fill" ref={progressRef} />
      </div>
      <p className="chapter-label" aria-hidden="true">
        <span ref={chapterLabelRef}>Arrival</span>
      </p>

      {/* loading veil */}
      <div className={`veil${ready ? ' veil-done' : ''}`} ref={veilRef} aria-hidden="true">
        <p>SUBMARINER</p>
      </div>

      {/* accessible specifications footer */}
      <footer className="specs" id="specs">
        <h2>Submariner Date 126613LB</h2>
        <p className="specs-lead">
          The Oyster Perpetual Submariner Date in Oystersteel and yellow gold, with a Cerachrom
          bezel insert in blue ceramic and a royal-blue Chromalight dial.
        </p>
        <dl className="spec-grid">
          <div><dt>Model case</dt><dd>Oyster, 41 mm, Oystersteel and yellow gold</dd></div>
          <div><dt>Bezel</dt><dd>Unidirectional 60-minute graduations, Cerachrom insert in blue ceramic, gold-coated numerals</dd></div>
          <div><dt>Winding crown</dt><dd>Screw-down, Triplock triple waterproofness</dd></div>
          <div><dt>Crystal</dt><dd>Scratch-resistant sapphire, Cyclops lens over the date</dd></div>
          <div><dt>Water resistance</dt><dd>Waterproof to 300 metres / 1,000 feet</dd></div>
          <div><dt>Movement</dt><dd>Calibre 3235, Manufacture Rolex — perpetual, mechanical, self-winding</dd></div>
          <div><dt>Power reserve</dt><dd>Approximately 70 hours</dd></div>
          <div><dt>Oscillator</dt><dd>Paramagnetic blue Parachrom hairspring, Paraflex shock absorbers</dd></div>
          <div><dt>Functions</dt><dd>Centre hour, minute and seconds hands; instantaneous date with rapid setting; stop-seconds</dd></div>
          <div><dt>Bracelet</dt><dd>Oyster, three-piece solid links, yellow Rolesor</dd></div>
          <div><dt>Clasp</dt><dd>Folding Oysterlock safety clasp with Glidelock extension</dd></div>
          <div><dt>Dial</dt><dd>Royal blue, long-lasting blue Chromalight luminescence</dd></div>
          <div><dt>Certification</dt><dd>Superlative Chronometer</dd></div>
        </dl>
        <p className="specs-note">
          Independent concept experience. Not affiliated with or endorsed by Rolex. Watch geometry
          and Calibre 3235 layout are representative approximations built procedurally for this
          film — not manufacturer CAD. Specifications summarised from the official Rolex model
          page for reference 126613LB.
        </p>
        <p className="specs-controls">
          Scroll to travel the timeline — it runs forwards and backwards. Keyboard: Page Up /
          Page Down work natively. Reduced-motion preferences are honoured with stable chapter
          poses.
        </p>
      </footer>
    </div>
  );
}
