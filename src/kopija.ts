/** Rezervna kopija kao fajl, i šta od podataka još nije u njoj. Kako kopija izgleda iznutra piše u podaci.ts. */
import { megabajta, SNIMAK, uzBroj } from './izvestaj.ts';
import { tr } from './jezik.ts';
import { zapamceno, zapamti } from './pamcenje.ts';
import { type Analiza, napraviKopiju, type Podaci } from './podaci.ts';

const KLJUC = 'poslednja-kopija';

/** Kada je na ovom uređaju poslednji put napravljena. Null i kad je zapamćeno vreme besmisleno. */
export function poslednjaKopija(): number | null {
  const vreme = Number(zapamceno(KLJUC));
  return vreme > 0 && vreme <= Date.now() ? vreme : null;
}

/** Koliko snimaka je novo ili izmenjeno posle poslednje kopije. */
export const vanKopije = (analize: Analiza[], poslednja: number | null): number =>
  analize.filter((a) => a.izmenjeno > (poslednja ?? 0)).length;

/** Podsetnik na početnoj strani, jer podaci postoje samo na ovom uređaju. */
export function stanjeKopije(analize: Analiza[]): string {
  const poslednja = poslednjaKopija();
  const van = vanKopije(analize, poslednja);
  if (!van) return tr('Izvoz i uvoz podataka', 'Export and import data');
  return poslednja === null ? tr('Još nije napravljena', 'Not made yet') : `${tr('Nije u kopiji', 'Not in the backup')}: ${uzBroj(van, SNIMAK)}`;
}

/** Pravi fajl među preuzetim. Vraća poruku koja se piše pri crtanju, da promeni jezik zajedno sa ostalim. */
export function izvezi(podaci: Podaci): () => string {
  const sada = Date.now();
  const sadrzaj = napraviKopiju(podaci, sada);
  const ime = `${tr('rezervna-kopija-basket-ai', 'basket-ai-backup')}-${new Date(sada).toLocaleDateString('sv')}.json`;
  const adresa = URL.createObjectURL(new Blob([sadrzaj], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = adresa;
  a.download = ime;
  a.click();
  setTimeout(() => URL.revokeObjectURL(adresa), 60_000);
  zapamti(KLJUC, String(sada));
  return () => `${tr('Kopija je među preuzetim fajlovima', 'The backup is in your downloads')}: ${ime} (${megabajta(sadrzaj.length)}).`;
}
