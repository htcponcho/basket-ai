import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { CSP, CSP_RAZVOJ } from './src/zastita/csp.ts';

const ubaciCsp: Plugin = {
  name: 'ubaci-csp',
  apply: 'build',
  transformIndexHtml: () => [
    {
      tag: 'meta',
      attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP },
      injectTo: 'head-prepend',
    },
  ],
};

export default defineConfig({
  base: './',
  plugins: [react(), ubaciCsp],
  server: { port: 5173, strictPort: true, headers: { 'Content-Security-Policy': CSP_RAZVOJ } },
  // Bez zaglavlja, kao GitHub Pages: inače bi preuzeo blokadu iz `server` i proba ne bi ništa dokazala.
  preview: { port: 4173, strictPort: true, headers: {} },
});
