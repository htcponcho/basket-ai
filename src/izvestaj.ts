import type { OpisSnimka, RezultatMerenja } from './obrada/poruke.ts';

/** Broj sa zarezom, kako se piše kod nas. */
export function broj(v: number, decimala = 0): string {
  return v.toFixed(decimala).replace('.', ',');
}

export function trajanje(sekundi: number): string {
  if (sekundi < 60) return `${broj(sekundi, sekundi < 10 ? 1 : 0)} s`;
  const s = Math.round(sekundi);
  return `${Math.floor(s / 60)} min ${s % 60} s`;
}

export function megabajta(bajtova: number): string {
  return `${broj(bajtova / 1024 / 1024, 1)} MB`;
}

export function redoviOpisa(o: OpisSnimka, bajtova: number, obicanRadi: boolean | null): [string, string][] {
  const fps = broj(o.frejmovi.fps, 1);
  const redovi: [string, string][] = [
    ['Format', `${(o.kodek ?? 'nepoznat').toUpperCase()}${o.kodekTacno ? ` (${o.kodekTacno})` : ''}`],
    ['Slika', `${o.sirina} × ${o.visina}${o.rotacija ? `, okrenuta za ${o.rotacija}°` : ''}`],
    ['Slika u sekundi', fps],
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

export function redoviMerenja(r: RezultatMerenja, o: OpisSnimka): [string, string][] {
  return [
    ['Priprema', trajanje(r.pripremaMs / 1000)],
    ['Obrada jedne slike', `${broj(r.poSliciMs, 1)} ms`],
    ['Telo pronađeno', `${r.saTelom} od ${r.frejmova} slika`],
    ['Minut ovakvog snimka', `oko ${trajanje((60 * o.frejmovi.fps * r.poSliciMs) / 1000)} obrade`],
  ];
}

export function tekstIzvestaja(delovi: [string, [string, string][]][]): string {
  return delovi
    .map(([naslov, redovi]) => [naslov, ...redovi.map(([a, b]) => `- ${a}: ${b}`)].join('\n'))
    .join('\n\n');
}
