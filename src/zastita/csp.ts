/**
 * Pravila koja pregledač sprovodi: aplikacija sme da priča samo sa svojom adresom.
 *
 * GitHub Pages ne dozvoljava slanje zaglavlja, pa pravila idu u <meta> oznaku.
 * Takva pravila nasleđuje samo radnik napravljen iz blob adrese (`?worker&inline`). Jedini drugi koji sme da se
 * pokrene je sw.js, naš kratak fajl za rad bez interneta, pa je upisana njegova cela adresa, a ne `'self'`.
 */
export const ADRESA = 'https://htcponcho.github.io/basket-ai/';

const pravila = (adresa: string) => ({
  'default-src': ["'none'"],
  'script-src': ["'self'", "'wasm-unsafe-eval'"],
  'worker-src': ['blob:', `${adresa}sw.js`],
  'connect-src': ["'self'"],
  'img-src': ["'self'", 'blob:', 'data:'],
  'media-src': ['blob:'],
  'style-src': ["'self'"],
  'font-src': ["'self'"],
  'manifest-src': ["'self'"],
  'base-uri': ["'none'"],
  'form-action': ["'none'"],
});

function uTekst(p: Record<string, string[]>): string {
  return Object.entries(p)
    .map(([ime, vrednosti]) => `${ime} ${vrednosti.join(' ')}`)
    .join('; ');
}

export const csp = (adresa: string): string => uTekst(pravila(adresa));

/** Za razvojni server: Vite ubacuje svoje skripte i stilove i drži vezu sa lokalnim serverom. */
const objavljena = pravila(ADRESA);
export const CSP_RAZVOJ = uTekst({
  ...objavljena,
  'script-src': [...objavljena['script-src'], "'unsafe-inline'"],
  'style-src': [...objavljena['style-src'], "'unsafe-inline'"],
  'worker-src': ["'self'", 'blob:'],
});
