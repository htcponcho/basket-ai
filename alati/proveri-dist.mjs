// Zaustavlja objavljivanje ako gotova aplikacija nema blokadu spoljnih adresa.
import { readFileSync, readdirSync } from 'node:fs';

const dist = new URL('../dist/', import.meta.url);
const html = readFileSync(new URL('index.html', dist), 'utf8');
const greske = [];

const csp = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)"/)?.[1]?.replaceAll('&#39;', "'");
if (!csp) greske.push('index.html nema Content-Security-Policy');
else {
  if (!/connect-src 'self'(;|$)/.test(csp)) greske.push(`connect-src nije samo 'self': ${csp}`);
  // Jedina adresa je cela adresa našeg sw.js, i to samo za radnike.
  const bezNaseg = csp.replace(/(worker-src blob:) https?:\/\/[\w.:/-]+\/sw\.js(;|$)/, '$1$2');
  if (/https?:|\*/.test(bezNaseg)) greske.push(`CSP dozvoljava spoljnu adresu: ${csp}`);
  if (html.indexOf('Content-Security-Policy') > html.indexOf('<script')) greske.push('CSP mora biti pre prve skripte');
}
if (/(?:src|href)="https?:/.test(html)) greske.push('index.html učitava nešto sa spoljne adrese');

// Radnik mora biti ugrađen u glavni fajl: samo tako nasleđuje CSP stranice.
const radnici = readdirSync(new URL('assets/', dist)).filter((f) => /radnik/i.test(f));
if (radnici.length) greske.push(`Radnik je izdvojen u poseban fajl: ${radnici.join(', ')}`);

// Na sw.js ne važi blokada iz index.html, pa ne sme da ima nijednu adresu ni slanje. Bez celog spiska ne radi bez interneta.
const sw = readFileSync(new URL('sw.js', dist), 'utf8');
if (/https?:|wss?:|importScripts|XMLHttpRequest|sendBeacon|WebSocket|WebTransport|method:|body:/.test(sw)) greske.push('sw.js sme samo da čita svoje fajlove');
const fajlovi = readdirSync(dist, { recursive: true, withFileTypes: true }).filter((f) => f.isFile() && f.name !== 'sw.js').map((f) => f.name);
const zaboravljeni = fajlovi.filter((ime) => !new RegExp(`["/]${ime.replaceAll('.', '\\.')}": "[0-9a-f]{64}"`).test(sw));
if (zaboravljeni.length) greske.push(`sw.js ne čuva: ${zaboravljeni.join(', ')}`);

if (greske.length) {
  console.error('PROVERA NIJE PROŠLA:\n- ' + greske.join('\n- '));
  process.exit(1);
}
console.log('Provera blokade u dist/: u redu');
