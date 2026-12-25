import { execSync } from 'node:child_process';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { ADRESA, csp, CSP_RAZVOJ } from './src/zastita/csp.ts';

const ubaciCsp: Plugin = {
  name: 'ubaci-csp',
  apply: 'build',
  transformIndexHtml: () => [
    {
      tag: 'meta',
      attrs: { 'http-equiv': 'Content-Security-Policy', content: csp(process.env.ADRESA ?? ADRESA) },
      injectTo: 'head-prepend',
    },
  ],
};

/** Datum i oznaka poslednje izmene, da se u aplikaciji vidi koja je verzija na telefonu. */
const verzija = execSync('git log -1 --format=%cs/%H', { encoding: 'utf8' }).trim().slice(0, 18);

export default defineConfig({
  base: './',
  define: { VERZIJA: JSON.stringify(verzija) },
  plugins: [react(), ubaciCsp],
  server: { port: 5173, strictPort: true, headers: { 'Content-Security-Policy': CSP_RAZVOJ } },
  // Bez zaglavlja, kao GitHub Pages: inače bi preuzeo blokadu iz `server` i proba ne bi ništa dokazala.
  preview: { port: 4173, strictPort: true, headers: {} },
});
