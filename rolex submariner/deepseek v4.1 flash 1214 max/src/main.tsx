import { createRoot } from 'react-dom/client';
import '@fontsource/bodoni-moda/400.css';
import '@fontsource/bodoni-moda/500.css';
import '@fontsource/bodoni-moda/600.css';
import '@fontsource/bodoni-moda/400-italic.css';
import '@fontsource/bodoni-moda/500-italic.css';
import '@fontsource/inter/300.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/rajdhani/600.css';
import '@fontsource/rajdhani/700.css';
import './ui/ui.css';
import App from './App';
import { installInspectApi } from './inspect';

async function boot() {
  try {
    await Promise.all([
      document.fonts.load('500 120px "Bodoni Moda"'),
      document.fonts.load('600 120px "Bodoni Moda"'),
      document.fonts.load('italic 500 64px "Bodoni Moda"'),
      document.fonts.load('500 48px Inter'),
      document.fonts.load('600 48px Inter'),
      document.fonts.load('700 150px Inter'),
      document.fonts.load('700 180px Rajdhani'),
    ]);
    await document.fonts.ready;
  } catch {
    // System fallbacks remain usable if a webfont fails.
  }
  // The authoring/debug surface is development-only, or explicitly opted into
  // with ?inspect=1 for reproducible benchmark captures. Production visitors
  // get the public navigation helpers instead.
  if (import.meta.env.DEV || new URLSearchParams(window.location.search).has('inspect')) {
    installInspectApi();
  }
  const root = document.getElementById('root');
  if (root) createRoot(root).render(<App />);
}

void boot();
