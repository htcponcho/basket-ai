import type { MerenjeObrade, OpisSnimka } from './obrada/poruke.ts';

export type Red = [naziv: string, vrednost: string];

/** Broj sa zarezom, kako se piše kod nas. */
export function broj(v: number, decimala = 0): string {
  return v.toFixed(decimala).replace('.', ',');
}

export function trajanje(sekundi: number): string {
  if (sekundi < 59.5) return `${broj(sekundi, sekundi < 9.95 ? 1 : 0)} s`;
  const s = Math.round(sekundi);
  return `${Math.floor(s / 60)} min ${s % 60} s`;
}

/** Preostalo vreme, grubo, da ne poskakuje na ekranu. */
export function preostalo(sekundi: number): string {
  if (sekundi < 10) return 'još malo';
  if (sekundi < 55) return `još oko ${Math.ceil(sekundi / 10) * 10} s`;
  const polovina = Math.round(sekundi / 30);
  return `još oko ${broj(polovina / 2, polovina % 2)} min`;
}

export function megabajta(bajtova: number): string {
  return `${broj(bajtova / 1024 / 1024, 1)} MB`;
}

/** Kratko, za ispod dugmeta. */
export function ukratko(o: OpisSnimka): string {
  return `${o.sirina} × ${o.visina}, ${broj(o.frejmovi.fps * o.usporenje)} slika u sekundi, ${trajanje(o.frejmovi.trajanje / o.usporenje)}`;
}

export function redoviOpisa(o: OpisSnimka, bajtova: number, obicanRadi: boolean | null): Red[] {
  const redovi: Red[] = [
    ['Format', `${(o.kodek ?? 'nepoznat').toUpperCase()}${o.kodekTacno ? ` (${o.kodekTacno})` : ''}`],
    ['Slika', `${o.sirina} × ${o.visina}${o.rotacija ? `, okrenuta za ${o.rotacija}°` : ''}`],
    ['Slika u sekundi', broj(o.frejmovi.fps, 1)],
    ['Ukupno slika', String(o.frejmovi.broj)],
    ['Trajanje', trajanje(o.frejmovi.trajanje)],
    ['Veličina fajla', megabajta(bajtova)],
    ['Najveći razmak između slika', `${broj(o.frejmovi.najveciRazmak, 1)} × uobičajeni`],
  ];
  if (o.fpsKamere) redovi.push(['Kamera je snimala na', `${broj(o.fpsKamere)} slika u sekundi`]);
  if (o.usporenje > 1) redovi.push(['Usporen snimak', `${broj(o.usporenje, 1)} puta`]);
  redovi.push(['Tačno čitanje slika', o.mozeTacno ? 'radi' : 'ne radi za ovaj format']);
  if (obicanRadi !== null) redovi.push(['Obično puštanje', obicanRadi ? 'radi' : 'ne radi']);
  return redovi;
}

/** Koliko je telefon bio nagnut, rečima. Kad su uspravne stvari na slici nagnute ulevo, telefon je nagnut udesno. */
export function opisNagiba(nagib: number | null): string {
  if (nagib === null) return 'nije poznat';
  if (Math.abs(nagib) < 0.05) return 'telefon je stajao pravo';
  return `${broj(Math.abs(nagib), 1)}° ${nagib < 0 ? 'udesno' : 'ulevo'}`;
}

/** Sat i minut, na primer 9:05. */
export function sati(vreme: number): string {
  const v = new Date(vreme);
  return `${v.getHours()}:${String(v.getMinutes()).padStart(2, '0')}`;
}

/** Na primer: četvrtak, 24. decembar 2026. */
export const datum = (vreme: number): string =>
  new Intl.DateTimeFormat('sr-Latn', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(vreme);

/** Na primer: 24. 12. 2026. */
export const kratakDatum = (vreme: number): string => new Intl.DateTimeFormat('sr-Latn', { dateStyle: 'short' }).format(vreme);

/** Na primer: 24. 12. */
export const danMesec = (vreme: number): string => `${new Date(vreme).getDate()}. ${new Date(vreme).getMonth() + 1}.`;

/** Reč u obliku koji ide uz broj: 1 šut, 2 šuta, 5 šuteva. */
export function uzBroj(n: number, [jedan, dva, pet]: readonly [string, string, string]): string {
  const d = n % 10;
  const s = n % 100;
  if (d === 1 && s !== 11) return `${n} ${jedan}`;
  return `${n} ${d >= 2 && d <= 4 && (s < 12 || s > 14) ? dva : pet}`;
}
export const SUT = ['šut', 'šuta', 'šuteva'] as const;
export const SNIMAK = ['snimak', 'snimka', 'snimaka'] as const;
export const TRENING = ['trening', 'treninga', 'treninga'] as const;

export function redoviObrade(m: MerenjeObrade): Red[] {
  const { saka, lopta } = m;
  return [
    ['Obrađuje', m.procesor === 'GPU' ? 'grafički čip (GPU)' : 'procesor (CPU), sporije'],
    ['Priprema', trajanje(m.pripremaMs / 1000)],
    ['Traženje šuteva', `${m.pregledano} slika za ${trajanje(m.pregledMs / 1000)}`],
    ['Merenje šuteva', `${m.slika} slika, ${broj(m.poSliciMs, 1)} ms po slici`],
    ['Cela obrada', trajanje(m.ukupnoMs / 1000)],
    ['Telo pronađeno', `${m.saTelom} od ${m.slika} slika`],
    ['Ponovo provereno', `${m.provereno} slika, nejasnih ostalo ${m.nejasnih}`],
    ...(saka
      ? [['Pomoćna šaka', 'greska' in saka
        ? `nije merena: ${saka.greska}`
        : `nađena na ${saka.nadjeno} od ${saka.slika} slika, za ${trajanje(saka.ukupnoMs / 1000)}`] satisfies Red]
      : []),
    ...(lopta
      ? [['Lopta', 'greska' in lopta
        ? `nije praćena: ${lopta.greska}`
        : `praćena na ${lopta.nadjeno} od ${uzBroj(lopta.sutevi, ['šuta', 'šuta', 'šuteva'])}, ${lopta.slika} slika za ${trajanje(lopta.ukupnoMs / 1000)}`] satisfies Red]
      : []),
  ];
}

export function tekstIzvestaja(delovi: [string, Red[]][]): string {
  return delovi
    .map(([naslov, redovi]) => [naslov, ...redovi.map(([a, b]) => `- ${a}: ${b}`)].join('\n'))
    .join('\n\n');
}
