import React from 'react';
import { DISCLAIMER_TEXT } from '../timeline/constants';

export const WebGLFallback: React.FC = () => (
  <div className="webgl-fallback">
    <div className="webgl-fallback-card">
      <p className="eyebrow">SUBMARINER 126613LB</p>
      <h1>WebGL2 Unavailable</h1>
      <p>
        This interactive 3D horological experience requires WebGL2 hardware or software
        rendering. Please enable WebGL2 or try a modern desktop or mobile browser.
      </p>
      <p className="fallback-meta">{DISCLAIMER_TEXT}</p>
    </div>
  </div>
);
