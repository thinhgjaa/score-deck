import { defineConfig } from 'vite';

// Project site: https://<user>.github.io/score-deck/
export default defineConfig({
  base: '/score-deck/',
  server: {
    host: true,
  },
  preview: {
    host: true,
  },
  build: {
    // Keep hashes deterministic enough for cache busting; emptyOutDir clears stale assets
    emptyOutDir: true,
  },
});
