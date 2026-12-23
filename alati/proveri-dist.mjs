// Zaustavlja objavljivanje ako gotova aplikacija nema blokadu spoljnih adresa.
import { readFileSync, readdirSync } from 'node:fs';

const dist = new URL('../dist/', import.meta.url);
const html = readFileSync(new URL('index.html', dist), 'utf8');
const greske = [];

const csp = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)"/)?.[1]?.replaceAll('&#39;', "'");
if (!csp) greske.push('index.html nema Content-Security-Policy');
else {
  if (!/connect-src 'self'(;|$)/.test(csp)) greske.push(`connect-src nije samo 'self': ${csp}`);
  if (/https?:|\*/.test(csp)) greske.push(`CSP dozvoljava spoljnu adresu: ${csp}`);
  if (html.indexOf('Content-Security-Policy') > html.indexOf('<script')) greske.push('CSP mora biti pre prve skripte');
}
if (/(?:src|href)="https?:/.test(html)) greske.push('index.html učitava nešto sa spoljne adrese');

// Radnik mora biti ugrađen u glavni fajl: samo tako nasleđuje CSP stranice.
const radnici = readdirSync(new URL('assets/', dist)).filter((f) => /radnik/i.test(f));
if (radnici.length) greske.push(`Radnik je izdvojen u poseban fajl: ${radnici.join(', ')}`);

if (greske.length) {
  console.error('PROVERA NIJE PROŠLA:\n- ' + greske.join('\n- '));
  process.exit(1);
}
console.log('Provera blokade u dist/: u redu');
