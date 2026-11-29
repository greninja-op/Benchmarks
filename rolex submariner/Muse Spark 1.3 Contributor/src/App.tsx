import { useRef } from 'react';
import { SceneCanvas } from './three/SceneRig';
import { Overlays } from './components/Overlays';
import './index.css';

export default function App() {
  const progressRef = useRef(0);
  const timeRef = useRef(0);

  // Debug / test API: ?p=0.42 seeks, window.__SUBMARINER__ exposes state (dev only visual hook hidden in prod)
  const params = new URLSearchParams(window.location.search);
  const qp = params.get('p');
  if (qp && !isNaN(parseFloat(qp))) {
    const target = Math.min(1, Math.max(0, parseFloat(qp)));
    requestAnimationFrame(() => {
      const h = document.documentElement;
      window.scrollTo(0, target * (h.scrollHeight - h.clientHeight));
    });
  }
  (window as unknown as { __SUBMARINER__: unknown }).__SUBMARINER__ = {
    seek: (p: number) => {
      const h = document.documentElement;
      window.scrollTo(0, Math.min(1, Math.max(0, p)) * (h.scrollHeight - h.clientHeight));
    },
    get progress() { return progressRef.current; },
  };

  return (
    <>
      <div className="stage">
        <SceneCanvas progressRef={progressRef} timeRef={timeRef} />
      </div>
      <Overlays progressRef={progressRef} />
    </>
  );
}
