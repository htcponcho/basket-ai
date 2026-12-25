// Pravi dist/sw.js: u alati/sw.js upiše sve fajlove gotove aplikacije i njihove otiske.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const dist = new URL('../dist/', import.meta.url);
const fajlovi = Object.fromEntries(
  readdirSync(dist, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile())
    .map((f) => `${f.parentPath}/${f.name}`.replaceAll('\\', '/').split('/dist/').pop().replace(/^\/+/, ''))
    .filter((p) => p !== 'sw.js')
    .sort()
    .map((p) => [p, createHash('sha256').update(readFileSync(new URL(p, dist))).digest('hex')]),
);
const kod = readFileSync(new URL('sw.js', import.meta.url), 'utf8')
  .replace('const FAJLOVI = {};', () => `const FAJLOVI = ${JSON.stringify(fajlovi, null, 2)};`);
writeFileSync(new URL('sw.js', dist), kod);
console.log(`dist/sw.js: ${Object.keys(fajlovi).length} fajlova`);
