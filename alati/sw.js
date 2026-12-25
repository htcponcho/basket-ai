// Čuva celu aplikaciju na telefonu, da radi i bez interneta. Spisak fajlova upisuje alati/napravi-sw.mjs.
// Namerno je kratak i bez tuđeg koda, jer na njega ne važi blokada iz index.html: čita samo fajlove sa spiska,
// sa svoje adrese, i ništa ne šalje.
const FAJLOVI = {}; // putanja: SHA-256

const OSTAVA = 'basket-ai';
/** Otisak je deo adrese, pa stara i nova verzija istog fajla mogu da stoje jedna pored druge. */
const adresa = (putanja) => `${registration.scope}${putanja}?${FAJLOVI[putanja]}`;

async function preuzmi(ostava, putanja) {
  // Ne preuzima se ponovo ono što se od prethodne verzije nije promenilo, ni ono što je stiglo pre prekida.
  if (await ostava.match(adresa(putanja))) return;
  const odgovor = await fetch(registration.scope + putanja, { cache: 'no-cache' });
  if (!odgovor.ok) throw new Error(`${putanja}: ${odgovor.status}`);
  const sadrzaj = await odgovor.arrayBuffer();
  const otisak = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', sadrzaj)), (b) => b.toString(16).padStart(2, '0')).join('');
  // Dok objavljivanje traje, server ume da vrati pomešane verzije.
  if (otisak !== FAJLOVI[putanja]) throw new Error(`${putanja} nije iz ove verzije`);
  await ostava.put(adresa(putanja), new Response(sadrzaj, { headers: { 'Content-Type': odgovor.headers.get('Content-Type') ?? '' } }));
}

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(OSTAVA).then(async (ostava) => {
    for (const putanja of Object.keys(FAJLOVI)) await preuzmi(ostava, putanja);
  }));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.open(OSTAVA).then(async (ostava) => {
    const potrebne = new Set(Object.keys(FAJLOVI).map(adresa));
    for (const { url } of await ostava.keys()) if (!potrebne.has(url)) await ostava.delete(url);
    await clients.claim();
  }));
});

self.addEventListener('message', (e) => {
  if (e.data === 'zameni') skipWaiting();
});

self.addEventListener('fetch', (e) => {
  const { method, url } = e.request;
  if (method !== 'GET' || !url.startsWith(registration.scope)) return;
  const putanja = url.slice(registration.scope.length).split(/[?#]/)[0] || 'index.html';
  if (!Object.hasOwn(FAJLOVI, putanja)) return;
  e.respondWith(caches.match(adresa(putanja), { cacheName: OSTAVA }).then((sacuvan) => sacuvan ?? fetch(e.request)));
});
