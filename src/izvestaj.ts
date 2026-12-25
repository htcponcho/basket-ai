import { type Jezik, jezik, tr } from './jezik.ts';
import type { MerenjeObrade, OpisSnimka } from './obrada/poruke.ts';

export type Red = [naziv: string, vrednost: string];

/** Kod nas se decimale pišu sa zarezom, a na engleskom sa tačkom. */
export function broj(v: number, decimala = 0): string {
  const s = v.toFixed(decimala);
  return tr(s.replace('.', ','), s);
}

export function trajanje(sekundi: number): string {
  if (sekundi < 59.5) return `${broj(sekundi, sekundi < 9.95 ? 1 : 0)} s`;
  const s = Math.round(sekundi);
  return `${Math.floor(s / 60)} min ${s % 60} s`;
}

/** Preostalo vreme, grubo, da ne poskakuje na ekranu. */
export function preostalo(sekundi: number): string {
  if (sekundi < 10) return tr('Još malo', 'Almost done');
  const polovina = Math.round(sekundi / 30);
  const t = sekundi < 55 ? `${Math.ceil(sekundi / 10) * 10} s` : `${broj(polovina / 2, polovina % 2)} min`;
  return tr(`Još oko ${t}`, `About ${t} left`);
}

export function megabajta(bajtova: number): string {
  return `${broj(bajtova / 1024 / 1024, 1)} MB`;
}

const slikaUSekundi = (v: number) => tr(`${broj(v)} slika u sekundi`, `${broj(v)} frames per second`);

/** Kratko, za ispod dugmeta. */
export function ukratko(o: OpisSnimka): string {
  return `${o.sirina} × ${o.visina}, ${slikaUSekundi(o.frejmovi.fps * o.usporenje)}, ${trajanje(o.frejmovi.trajanje / o.usporenje)}`;
}

export function redoviOpisa(o: OpisSnimka, bajtova: number, obicanRadi: boolean | null): Red[] {
  const razmak = broj(o.frejmovi.najveciRazmak, 1);
  const redovi: Red[] = [
    [tr('Format', 'Format'), `${o.kodek?.toUpperCase() ?? tr('nepoznat', 'unknown')}${o.kodekTacno ? ` (${o.kodekTacno})` : ''}`],
    [tr('Slika', 'Picture'), `${o.sirina} × ${o.visina}${o.rotacija ? tr(`, okrenuta za ${o.rotacija}°`, `, rotated by ${o.rotacija}°`) : ''}`],
    [tr('Slika u sekundi', 'Frames per second'), broj(o.frejmovi.fps, 1)],
    [tr('Ukupno slika', 'Total frames'), String(o.frejmovi.broj)],
    [tr('Trajanje', 'Length'), trajanje(o.frejmovi.trajanje)],
    [tr('Veličina fajla', 'File size'), megabajta(bajtova)],
    [tr('Najveći razmak između slika', 'Largest gap between frames'), tr(`${razmak} × uobičajeni`, `${razmak} × the usual one`)],
  ];
  if (o.fpsKamere) redovi.push([tr('Kamera je snimala na', 'Camera recorded at'), slikaUSekundi(o.fpsKamere)]);
  if (o.usporenje > 1) {
    const puta = broj(o.usporenje, 1);
    redovi.push([tr('Usporen snimak', 'Slow motion'), tr(`${puta} puta`, `${puta} times slower`)]);
  }
  redovi.push([
    tr('Tačno čitanje slika', 'Exact frame reading'),
    o.mozeTacno ? tr('radi', 'works') : tr('ne radi za ovaj format', 'does not work for this format'),
  ]);
  if (obicanRadi !== null) redovi.push([tr('Obično puštanje', 'Normal playback'), obicanRadi ? tr('radi', 'works') : tr('ne radi', 'does not work')]);
  return redovi;
}

/** Koliko je telefon bio nagnut, rečima. Kad su uspravne stvari na slici nagnute ulevo, telefon je nagnut udesno. */
export function opisNagiba(nagib: number | null): string {
  if (nagib === null) return tr('nije poznat', 'not known');
  if (Math.abs(nagib) < 0.05) return tr('telefon je stajao pravo', 'the phone was level');
  return `${broj(Math.abs(nagib), 1)}° ${nagib < 0 ? tr('udesno', 'to the right') : tr('ulevo', 'to the left')}`;
}

/** Vreme u odnosu na izbačaj, rečima. */
export function odIzbacaja(s: number): string {
  if (Math.abs(s) < 0.002) return tr('izbačaj', 'release');
  const t = `${broj(Math.abs(s), 2)} s`;
  return s < 0 ? tr(`${t} pre izbačaja`, `${t} before release`) : tr(`${t} posle izbačaja`, `${t} after release`);
}

/** Sat i minut, na primer 9:05. */
export function sati(vreme: number): string {
  const v = new Date(vreme);
  return `${v.getHours()}:${String(v.getMinutes()).padStart(2, '0')}`;
}

const datumPo = (sr: Intl.DateTimeFormatOptions, en = sr) => (vreme: number): string =>
  // Nemoguće vreme može da stigne iz adrese, a formatiranje bi tada oborilo ceo ekran.
  Number.isNaN(new Date(vreme).getTime())
    ? tr('nepoznat datum', 'unknown date')
    : new Intl.DateTimeFormat(tr('sr-Latn', 'en-GB'), tr(sr, en)).format(vreme);

/** Na primer: četvrtak, 24. decembar 2026. */
export const datum = datumPo({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

/** Na primer: 24. 12. 2026. Na engleskom je mesec rečju, jer se dan i mesec negde pišu obrnuto. */
export const kratakDatum = datumPo({ dateStyle: 'short' }, { dateStyle: 'medium' });

/** Na primer: 24. 12. */
export const danMesec = datumPo({ day: 'numeric', month: 'numeric' }, { day: 'numeric', month: 'short' });

/** Na primer: maj. */
export const mesec = datumPo({ month: 'long' });

/** Reč u oblicima koji idu uz broj: 1 šut, 2 šuta, 5 šuteva. */
export interface Reci extends Record<Jezik, readonly string[]> {
  sr: readonly [jedan: string, dva: string, pet: string];
  en: readonly [jedan: string, vise: string];
}

export function uzBroj(n: number, { sr: [jedan, dva, pet], en: [one, more] }: Reci): string {
  if (jezik() === 'en') return `${n} ${n === 1 ? one : more}`;
  const d = n % 10;
  const s = n % 100;
  if (d === 1 && s !== 11) return `${n} ${jedan}`;
  return `${n} ${d >= 2 && d <= 4 && (s < 12 || s > 14) ? dva : pet}`;
}
export const SUT: Reci = { sr: ['šut', 'šuta', 'šuteva'], en: ['shot', 'shots'] };
export const SNIMAK: Reci = { sr: ['snimak', 'snimka', 'snimaka'], en: ['clip', 'clips'] };
export const TRENING: Reci = { sr: ['trening', 'treninga', 'treninga'], en: ['session', 'sessions'] };
export const POGODAK: Reci = { sr: ['pogodak', 'pogotka', 'pogodaka'], en: ['make', 'makes'] };
export const PROMASAJ: Reci = { sr: ['promašaj', 'promašaja', 'promašaja'], en: ['miss', 'misses'] };

/** Na primer: 93 od 140. */
export const odUkupno = (deo: number, sve: number | string): string => tr(`${deo} od ${sve}`, `${deo} of ${sve}`);

export function redoviObrade(m: MerenjeObrade): Red[] {
  const { saka, lopta } = m;
  const slika = (n: number | string, ms: number) =>
    tr(`${n} slika za ${trajanje(ms / 1000)}`, `${n} frames in ${trajanje(ms / 1000)}`);
  const poSlici = broj(m.poSliciMs, 1);
  const redovi: Red[] = [
    [tr('Obrađuje', 'Processed by'), m.procesor === 'GPU' ? tr('grafički čip (GPU)', 'graphics chip (GPU)') : tr('procesor (CPU), sporije', 'processor (CPU), slower')],
    [tr('Priprema', 'Preparation'), trajanje(m.pripremaMs / 1000)],
    [tr('Traženje šuteva', 'Finding shots'), slika(m.pregledano, m.pregledMs)],
    [tr('Merenje šuteva', 'Measuring shots'), tr(`${m.slika} slika, ${poSlici} ms po slici`, `${m.slika} frames, ${poSlici} ms per frame`)],
    [tr('Cela obrada', 'Total processing time'), trajanje(m.ukupnoMs / 1000)],
    [tr('Telo pronađeno', 'Body found'), tr(`${m.saTelom} od ${m.slika} slika`, `in ${m.saTelom} of ${m.slika} frames`)],
    [tr('Ponovo provereno', 'Checked again'), tr(`${m.provereno} slika, nejasnih ostalo ${m.nejasnih}`, `${m.provereno} frames, ${m.nejasnih} still unclear`)],
  ];
  if (saka) {
    redovi.push([tr('Pomoćna šaka', 'Guide hand'), 'greska' in saka
      ? tr('nije merena: ', 'not measured: ') + tr(saka.greska)
      : tr('nađena na ', 'found in ') + slika(odUkupno(saka.nadjeno, saka.slika), saka.ukupnoMs)]);
  }
  if (lopta) {
    redovi.push([tr('Lopta', 'Ball'), 'greska' in lopta
      ? tr('nije praćena: ', 'not tracked: ') + tr(lopta.greska)
      : tr('praćena na ', 'tracked in ')
        + odUkupno(lopta.nadjeno, uzBroj(lopta.sutevi, { sr: ['šuta', 'šuta', 'šuteva'], en: SUT.en })) + `, ${slika(lopta.slika, lopta.ukupnoMs)}`]);
  }
  return redovi;
}

export function tekstIzvestaja(delovi: [string, Red[]][]): string {
  return delovi
    .map(([naslov, redovi]) => [naslov, ...redovi.map(([a, b]) => `- ${a}: ${b}`)].join('\n'))
    .join('\n\n');
}
