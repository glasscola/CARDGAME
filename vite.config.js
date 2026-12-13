import { defineConfig } from 'vite';

// Relative asset paths so the build works under GitHub Pages' /claw-machine/ subpath.
export default defineConfig(({ command }) => ({
  base: command === 'build' ? './' : '/',
  build: { chunkSizeWarningLimit: 4000 },
  // The simulation worker is an ES module, like the page.
  worker: { format: 'es' },
}));
