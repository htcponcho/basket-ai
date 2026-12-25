/**
 * Jezik aplikacije. Svaki tekst u kodu stoji na oba jezika, jedan pored drugog, pa mu prevod ne može da nedostaje.
 * Stručni izrazi i odakle su: docs/struka.md, odeljak 6.
 */
import { zapamceno, zapamti } from './pamcenje.ts';

export type Jezik = 'sr' | 'en';

/** Tekst u tabelama i porukama. Nije niz, jer bi React niz bez greške ispisao na oba jezika. */
export type Dvojezicno = Readonly<Record<Jezik, string>>;

/** Tekst koji je na oba jezika jednak, na primer „100–125°“. */
export const isto = (tekst: string): Dvojezicno => ({ sr: tekst, en: tekst });

const KLJUC = 'jezik';

/** U pozadinskom radniku je uvek srpski, ali on ništa ne prikazuje: poruke šalje na oba jezika. */
let izabran: Jezik = zapamceno(KLJUC) === 'en' ? 'en' : 'sr';
const slusaoci = new Set<() => void>();

export const jezik = (): Jezik => izabran;

/** Tekst na izabranom jeziku. Zove se dok se ekran crta, nikad pri učitavanju fajla, jer jezik može da se promeni. */
export function tr(tekst: Dvojezicno): string;
export function tr<V>(sr: V, en: V): V;
export function tr(...a: [Dvojezicno] | [unknown, unknown]): unknown {
  return a.length === 1 ? a[0][izabran] : a[izabran === 'sr' ? 0 : 1];
}

export function promeniJezik(novi: Jezik): void {
  izabran = novi;
  zapamti(KLJUC, novi);
  slusaoci.forEach((f) => f());
}

export function pratiJezik(f: () => void): () => void {
  slusaoci.add(f);
  return () => slusaoci.delete(f);
}

/** Greška sa porukom za korisnika. */
export class Greska extends Error {
  tekst: Dvojezicno;
  constructor(sr: string, en: string) {
    super(sr);
    this.tekst = { sr, en };
  }
}

/** Ono što javi sam pregledač ostaje onako kako je napisao, a `uvod` ispred toga kaže šta to znači. */
export function porukaGreske(e: unknown, uvod?: Dvojezicno): Dvojezicno {
  if (e instanceof Greska) return e.tekst;
  const tudja = e instanceof Error ? e.message : String(e);
  return uvod ? { sr: `${uvod.sr}: ${tudja}`, en: `${uvod.en}: ${tudja}` } : isto(tudja);
}
