import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import Scene from './three/Scene';
import { FINISHES } from './lib/finishes';
import './App.css';

gsap.registerPlugin(ScrollTrigger);

const STAGES = [
  { id: 'overview', label: 'Overview', short: '01' },
  { id: 'finishes', label: 'Finishes', short: '02' },
  { id: 'controls', label: 'Controls', short: '03' },
  { id: 'materials', label: 'Materials', short: '04' },
  { id: 'cushions', label: 'Cushions', short: '05' },
  { id: 'engineering', label: 'Engineering', short: '06' },
  { id: 'smart-case', label: 'Smart Case', short: '07' },
];

const STAGE_ENDS = [0.12, 0.26, 0.44, 0.58, 0.72, 0.88];

function ArrowIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <path d="M4 10h11M11 6l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Leader({ id }) {
  return (
    <g id={`${id}-leader`} className="leader-group">
      <path id={`${id}-path`} className="leader-path" />
      <circle id={`${id}-dot`} className="leader-dot" cx="-100" cy="-100" r="3" />
    </g>
  );
}

function StageCopy({ activeStage, onNavigate, activeColor }) {
  return (
    <div className="stage-copy-layer" aria-live="polite">
      <article className={`stage-copy hero-copy ${activeStage === 0 ? 'is-active' : ''}`}>
        <p className="eyebrow">AirPods Max</p>
        <h1>Sound, in its<br />most iconic form.</h1>
        <p className="lede">A high-fidelity study of acoustic engineering, tactile materials, and industrial design.</p>
        <div className="scroll-cue"><span />Scroll to explore</div>
      </article>

      <article className={`stage-copy finish-copy ${activeStage === 1 ? 'is-active' : ''}`}>
        <p className="eyebrow">Five signature finishes</p>
        <h2>Color. In full form.</h2>
        <p className="lede">Anodized aluminum, knitted textile, and Smart Case—tuned to one harmonious finish.</p>
      </article>

      <article className={`stage-copy controls-copy ${activeStage === 2 ? 'is-active' : ''}`}>
        <p className="eyebrow">Precision controls</p>
        <h2>At your fingertips.</h2>
        <p className="lede">Tactile, immediate, and exactly where you expect them.</p>
      </article>

      <article className={`stage-copy material-copy ${activeStage === 3 ? 'is-active' : ''}`}>
        <p className="eyebrow">Acoustically engineered knit</p>
        <h2>Breathable by design.</h2>
        <p className="lede">A custom-woven canopy and pressure-distributing memory foam cushions create an exceptional seal without the squeeze.</p>
      </article>

      <article className={`stage-copy cushion-copy ${activeStage === 4 ? 'is-active' : ''}`}>
        <p className="eyebrow">Magnetic attachment</p>
        <h2>A satisfying<br />connection.</h2>
        <p className="lede">Each cushion seats itself magnetically. Scroll to unseat the cushions and reveal the acoustic architecture beneath.</p>
      </article>

      <article className={`stage-copy engineering-copy ${activeStage === 5 ? 'is-active' : ''}`}>
        <p className="eyebrow">Inside AirPods Max</p>
        <h2>Every layer.<br />Considered.</h2>
        <p className="lede">Custom drivers, computational audio, and precision-machined components working as one.</p>
      </article>

      <article className={`stage-copy finale-copy ${activeStage === 6 ? 'is-active' : ''}`}>
        <p className="eyebrow">AirPods Max · {FINISHES[activeColor].name}</p>
        <h2>Made to move<br />with you.</h2>
        <p className="lede">The intelligent Smart Case enters an ultra-low-power state while protecting every surface.</p>
        <ul className="spec-list" aria-label="Product highlights">
          <li><strong>40 mm</strong><span>Dynamic driver</span></li>
          <li><strong>H1</strong><span>Apple silicon</span></li>
          <li><strong>20 hr</strong><span>Listening time</span></li>
        </ul>
        <div className="finale-actions">
          <button type="button" className="primary-cta" onClick={() => onNavigate('overview')}>
            Replay the film <ArrowIcon />
          </button>
          <button type="button" className="text-cta" onClick={() => onNavigate('finishes')}>
            Change finish
          </button>
        </div>
      </article>
    </div>
  );
}

export default function App() {
  const progress = useRef(0);
  const manualColor = useRef(null);
  const lenisRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [activeStage, setActiveStage] = useState(0);
  const [activeColor, setActiveColor] = useState(0);

  useEffect(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let lenis;
    let raf;

    if (!reducedMotion) {
      lenis = new Lenis({
        duration: 1.12,
        smoothWheel: true,
        wheelMultiplier: 0.9,
        touchMultiplier: 1.05,
      });
      lenisRef.current = lenis;
      lenis.on('scroll', ScrollTrigger.update);
      raf = (time) => lenis.raf(time * 1000);
      gsap.ticker.add(raf);
      gsap.ticker.lagSmoothing(0);
    }

    const trigger = ScrollTrigger.create({
      trigger: '#story',
      start: 'top top',
      end: 'bottom bottom',
      onUpdate: (self) => {
        progress.current = self.progress;
        const nextStage = STAGE_ENDS.findIndex((end) => self.progress < end);
        setActiveStage(nextStage === -1 ? 6 : nextStage);
      },
    });

    ScrollTrigger.refresh();
    return () => {
      trigger.kill();
      if (lenis) {
        lenis.destroy();
        lenisRef.current = null;
      }
      if (raf) gsap.ticker.remove(raf);
    };
  }, []);

  const navigateTo = (id) => {
    const target = document.getElementById(id);
    if (!target) return;
    if (lenisRef.current) lenisRef.current.scrollTo(target, { duration: 1.6 });
    else target.scrollIntoView({ behavior: 'smooth' });
  };

  const selectColor = (index) => {
    manualColor.current = index;
    setActiveColor(index);
  };

  return (
    <div className={`experience ${ready ? 'is-ready' : ''}`}>
      <div className="loader" aria-hidden={ready}>
        <div className="loader-mark"><span />AirPods Max</div>
        <p>Assembling the details</p>
      </div>

      <header className="site-header">
        <button type="button" className="wordmark" onClick={() => navigateTo('overview')} aria-label="AirPods Max, back to overview">
          <span className="wordmark-glyph">AirPods</span>
          <span>Max</span>
        </button>
        <span className="header-meta">Interactive design study</span>
      </header>

      <div className="webgl-shell" aria-hidden="true">
        <Scene
          progress={progress}
          manualColor={manualColor}
          onAutoColor={setActiveColor}
          onReady={() => setReady(true)}
        />
      </div>

      <div className="ambient-wash" aria-hidden="true" />

      <svg className="leader-layer" aria-hidden="true">
        <Leader id="crown-card" />
        <Leader id="noise-card" />
        <Leader id="fabric-card" />
        <Leader id="shell-card" />
        <Leader id="driver-card" />
        <Leader id="electronics-card" />
      </svg>

      <div className="callout crown-card" id="crown-card">
        <span>Digital Crown</span>
        <strong>Turn. Press. Listen.</strong>
        <p>Adjust volume, control playback, or invoke Siri with a precise knurled dial.</p>
      </div>
      <div className="callout noise-card" id="noise-card">
        <span>Noise Control</span>
        <strong>Your sound. Your space.</strong>
        <p>Toggle between Active Noise Cancellation and Transparency mode.</p>
      </div>
      <div className="callout fabric-card" id="fabric-card">
        <span>Custom textile</span>
        <strong>Softness, engineered.</strong>
        <p>An acoustically tuned knit wraps pressure-distributing memory foam.</p>
      </div>
      <div className="callout shell-card" id="shell-card">
        <span>Outer shell</span>
        <strong>Anodized aluminum</strong>
        <p>A bead-blasted canopy with a precision chamfer and seamless form.</p>
      </div>
      <div className="callout driver-card" id="driver-card">
        <span>Acoustic engine</span>
        <strong>40 mm dynamic driver</strong>
        <p>A dual-neodymium ring magnet assembly drives low distortion and rich detail.</p>
      </div>
      <div className="callout electronics-card" id="electronics-card">
        <span>Computational audio</span>
        <strong>H1 + sensor array</strong>
        <p>Optical and position sensors adapt the listening experience in real time.</p>
      </div>

      <StageCopy activeStage={activeStage} onNavigate={navigateTo} activeColor={activeColor} />

      <nav className="chapter-rail" aria-label="Story chapters">
        {STAGES.map((stage, index) => (
          <button
            type="button"
            key={stage.id}
            className={activeStage === index ? 'is-active' : ''}
            onClick={() => navigateTo(stage.id)}
            aria-label={`Go to ${stage.label}`}
            aria-current={activeStage === index ? 'step' : undefined}
          >
            <span className="chapter-number">{stage.short}</span>
            <span className="chapter-label">{stage.label}</span>
            <span className="chapter-dot" />
          </button>
        ))}
      </nav>

      <div className={`color-dock ${activeStage === 1 ? 'is-visible' : ''}`}>
        <span className="color-name">{FINISHES[activeColor].name}</span>
        <div className="swatches" role="group" aria-label="Choose an AirPods Max finish">
          {FINISHES.map((finish, index) => (
            <button
              type="button"
              key={finish.name}
              className={activeColor === index ? 'is-active' : ''}
              style={{ '--swatch': finish.swatch }}
              onClick={() => selectColor(index)}
              aria-label={finish.name}
              aria-pressed={activeColor === index}
            />
          ))}
        </div>
      </div>

      <main id="story">
        {STAGES.map((stage, index) => (
          <section
            id={stage.id}
            key={stage.id}
            className={index === STAGES.length - 1 ? 'story-section is-last' : 'story-section'}
            style={{ '--span': STAGE_ENDS[index] ? STAGE_ENDS[index] - (STAGE_ENDS[index - 1] || 0) : 0.12 }}
            aria-label={stage.label}
          />
        ))}
      </main>
    </div>
  );
}
