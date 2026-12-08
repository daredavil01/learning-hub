// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const ROADMAP = resolve('data/roadmap.yaml');

// `import data from 'virtual:roadmap'`: the validated roadmap as one JS module, shared by every page and
// the React island (cached once in the browser instead of serialised into each page). Validation runs
// at build time through src/lib/roadmap.ts, so an invalid roadmap.yaml still fails `npm run build`.
function roadmap() {
  const id = 'virtual:roadmap';
  return {
    name: 'learning-hub-roadmap',
    /** @param {string} source */
    resolveId(source) {
      if (source === id) return '\0' + id;
    },
    /** @param {string} source */
    async load(source) {
      if (source !== '\0' + id) return;
      // @ts-ignore: this is a Rollup plugin context
      this.addWatchFile?.(ROADMAP);
      const { loadRoadmap } = await import(pathToFileURL(resolve('src/lib/roadmap.ts')).href);
      return `export default ${JSON.stringify(loadRoadmap(ROADMAP))};`;
    },
    /** @param {{ file: string, server: any }} ctx */
    handleHotUpdate({ file, server }) {
      if (file !== ROADMAP) return;
      const mod = server.moduleGraph.getModuleById('\0' + id);
      if (mod) server.moduleGraph.invalidateModule(mod);
      server.ws.send({ type: 'full-reload' });
      return [];
    },
  };
}

export default defineConfig({
  site: 'https://learn.sankettambare.in',
  integrations: [react()],
  // /plan/w3 → plan/w3.html, served without a trailing-slash redirect on Cloudflare.
  build: { format: 'file' },
  trailingSlash: 'never',
  vite: { plugins: [roadmap()] },
});
