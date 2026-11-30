import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: './',
  build: {
    target: 'es2022',
    sourcemap: false,
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three') || id.includes('@react-three/fiber') || id.includes('@react-three/drei')) {
            return 'three-core';
          }
          if (id.includes('postprocessing')) {
            return 'postfx';
          }
          if (id.includes('gsap')) {
            return 'motion';
          }
          return undefined;
        },
      },
    },
  },
});
