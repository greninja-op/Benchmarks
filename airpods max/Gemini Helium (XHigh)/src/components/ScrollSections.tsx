import type { StageId } from '../scene/choreography';

interface ScrollSectionsProps {
  activeStage: StageId;
  onJumpTo: (selector: string) => void;
}

const SPECS = [
  { name: 'Dimensions', val: '187.3 × 168.6 × 83.4 mm' },
  { name: 'Weight', val: '384.8 g' },
  { name: 'Smart Case', val: '134.5 g' },
  { name: 'Driver', val: '40 mm dual-neodymium' },
  { name: 'Silicon', val: 'Dual Apple H1 chips' },
  { name: 'Listening time', val: 'Up to 20 hours' },
];

export function ScrollSections({ activeStage, onJumpTo }: ScrollSectionsProps) {
  const cls = (id: StageId, extra = '') =>
    `editorial-block${extra ? ` ${extra}` : ''} stage-fade${activeStage === id ? ' is-stage-on' : ' is-stage-off'}`;

  return (
    <main className="scroll-track">
      {/* Stage 1: Hero Entrance */}
      <section id="stage-hero" className="stage-section stage-hero">
        <h1 className="hero-title">AirPods Max</h1>
        <div className={`hero-bottom stage-fade${activeStage === 'hero' ? ' is-stage-on' : ' is-stage-off'}`}>
          <p className="hero-copy">
            High-fidelity audio paired with custom anodized aluminum and breathable knit mesh.
          </p>
          <button
            type="button"
            className="primary-cta"
            onClick={() => onJumpTo('#stage-finishes')}
          >
            Explore design
          </button>
        </div>
      </section>

      {/* Stage 2: Dynamic Colorway Morphing */}
      <section id="stage-finishes" className="stage-section stage-finishes">
        <div className={cls('finishes')}>
          <h2 className="stage-heading">Five finishes</h2>
          <p className="stage-copy">
            Silver, Space Gray, Sky Blue, Pink, and Green match anodized aluminum ear cups to
            custom-dyed textiles and Smart Case leather.
          </p>
        </div>
      </section>

      {/* Stage 3: Macro Zoom Digital Crown & Noise Control */}
      <section id="stage-controls" className="stage-section stage-controls">
        <div className={cls('controls')}>
          <h2 className="stage-heading">Tactile control</h2>
          <p className="stage-copy">
            A radial-knurled Digital Crown rotates with smooth resistance above the flush oval
            noise control button.
          </p>
        </div>
      </section>

      {/* Stage 4: Acoustic Knit-Mesh Canopy & Ear Cushions */}
      <section id="stage-canopy" className="stage-section stage-canopy">
        <div className={cls('canopy', 'is-right')}>
          <h2 className="stage-heading">Zero-pressure comfort</h2>
          <p className="stage-copy">
            The perforated canopy spans a stainless steel frame while memory foam cushions wrap in
            diamond-knit textile with woven left and right markings.
          </p>
        </div>
      </section>

      {/* Stage 5: Magnetic Ear Cushion Detach & Snap-Back */}
      <section id="stage-detach" className="stage-section stage-detach">
        <div className={cls('detach')}>
          <h2 className="stage-heading">Magnetic cushions</h2>
          <p className="stage-copy">
            Hidden perimeter magnets hold each cushion flush against the acoustic baffle and snap
            it back cleanly into alignment.
          </p>
        </div>
      </section>

      {/* Stage 6: Engineering 6-Layer Exploded View */}
      <section id="stage-exploded" className="stage-section stage-exploded">
        <div className={cls('exploded', 'is-centered')}>
          <h2 className="stage-heading">Engineered from within</h2>
          <p className="stage-copy">
            Six nested assemblies combine a rigid internal frame, curved H1 logic board, and
            40 mm dual-neodymium driver inside each cup.
          </p>
        </div>
      </section>

      {/* Stage 7: Smart Case Finale */}
      <section id="stage-case" className="stage-section stage-case">
        <div className={`case-panel stage-fade${activeStage === 'case' ? ' is-stage-on' : ' is-stage-off'}`}>
          <h2 className="stage-heading">Smart Case</h2>
          <p className="stage-copy">
            Cups swivel flat into a color-matched soft shell that folds shut magnetically to
            preserve battery charge in ultra-low-power state.
          </p>
          <ul className="spec-list" aria-label="Technical specifications">
            {SPECS.map((s) => (
              <li key={s.name} className="spec-row">
                <span className="spec-name">{s.name}</span>
                <span className="spec-val">{s.val}</span>
              </li>
            ))}
          </ul>
          <button
            type="button"
            className="primary-cta"
            onClick={() => onJumpTo('#stage-hero')}
          >
            Back to top
          </button>
        </div>
      </section>
    </main>
  );
}
