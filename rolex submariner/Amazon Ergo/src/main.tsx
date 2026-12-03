import React, { Component, type ErrorInfo, type ReactNode } from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';

class WebGLErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: Error, info: ErrorInfo) { console.error('Renderer initialization failed', error, info); }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="webgl-fallback">
        <p>ROLEX</p>
        <h1>Submariner Date</h1>
        <h2>Reference 126613LB</h2>
        <p>The interactive 3D presentation needs a WebGL2-capable browser. The watch is a 41 mm yellow Rolesor Submariner with a blue Cerachrom bezel, blue sunray dial and Oyster bracelet.</p>
        <ul>
          <li>Calibre 3235 · approximately 70-hour power reserve</li>
          <li>Water resistance · 300 m / 1,000 ft</li>
          <li>Chromalight display · Oysterlock clasp with Glidelock extension</li>
        </ul>
      </main>
    );
  }
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <WebGLErrorBoundary>
    <App />
  </WebGLErrorBoundary>,
);
