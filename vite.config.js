import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

/** Stamp a unique build ID into dist/sw.js so each deploy purges stale caches. */
function swVersionPlugin() {
  return {
    name: 'sw-version',
    apply: 'build',
    closeBundle() {
      const swPath = resolve(__dirname, 'dist/sw.js');
      try {
        const content = readFileSync(swPath, 'utf8');
        const buildId = Date.now().toString(36);
        writeFileSync(swPath, content.replace('__BUILD_ID__', buildId));
      } catch {
        /* ignore if sw.js is absent */
      }
    },
  };
}

// Project site: https://<user>.github.io/score-deck/
export default defineConfig({
  base: '/score-deck/',
  plugins: [swVersionPlugin()],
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
