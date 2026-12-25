/** Šutevi koji smeju da se porede i šta o njima može pouzdano da se kaže. */
import { type MeraSuta, mereZa, type Orijentir, orijentirZa } from './obrada/sazetak.ts';
import type { Vrsta } from './obrada/skok.ts';
import type { Pogled } from './obrada/uglovi.ts';
import { type Analiza, pravi, type SacuvanSut, vrstaSuta } from './podaci.ts';
import { odstupanje, odstupanjeOdMerenja, prosek, slucajnost } from './statistika.ts';

/** Sa manje šuteva se ne donosi zaključak ni o doslednosti ni o tehnici. */
export const NAJMANJE_SUTEVA = 5;

/** Snimci istog igrača i iste vrste šuta, sa istog mesta kamere i igrača i sa istim brojem slika u sekundi. */
export interface Grupa {
  uslovi: string;
  pogled: Pogled;
  vrsta: Vrsta;
  udaljenost: number | null;
  analize: Analiza[];
  sutevi: SacuvanSut[];
}

/** Telefon ume da snimi i 119 ili 121 sliku u sekundi, a to je i dalje 120. */
export const slikaUSekundi = (a: Analiza): number => 30 * Math.round(a.fps / 30);

/** Dva snimka smeju da se porede samo kad im je ovo isto. */
export const uslovi = (a: Analiza): string =>
  [
    a.igrac, a.pogled, vrstaSuta(a), a.ruka, a.pogled === 'strana' ? a.smer : '', a.metoda, slikaUSekundi(a),
    // Kad udaljenost nije upisana, snimak sme da se poredi samo sam sa sobom.
    a.udaljenost ?? a.id,
  ].join('|');

export function grupisi(analize: Analiza[]): Grupa[] {
  const grupe = new Map<string, Analiza[]>();
  for (const a of [...analize].sort((x, y) => x.snimljeno - y.snimljeno)) grupe.set(uslovi(a), [...(grupe.get(uslovi(a)) ?? []), a]);
  return [...grupe].map(([u, l]) => ({
    uslovi: u, pogled: l[0]!.pogled, vrsta: vrstaSuta(l[0]!), udaljenost: l[0]!.udaljenost, analize: l, sutevi: l.flatMap(pravi),
  }));
}

export interface Ocena {
  mera: MeraSuta;
  orijentir: Orijentir | undefined;
  /** Izmereno, redom po šutevima. */
  vrednosti: number[];
  /** Null kad je izmereno manje od `NAJMANJE_SUTEVA`. */
  nalaz: {
    prosek: number;
    /** Gde je prosek prema orijentiru. „Granica“ je kad je razlika manja od greške merenja. */
    polozaj: 'u' | 'granica' | 'ispod' | 'iznad' | null;
    /** Koliko puta se šutevi razlikuju više nego što bi samo merenje šetalo, ili 0 kad ne može da se tvrdi. */
    nejednako: number;
  } | null;
}

export function oceni(mera: MeraSuta, grupa: Pick<Grupa, 'sutevi' | 'udaljenost' | 'vrsta'>): Ocena {
  const orijentir = orijentirZa(mera, grupa.udaljenost, grupa.vrsta);
  const vrednosti = grupa.sutevi.flatMap((s) => s.mere[mera.id] ?? []);
  if (vrednosti.length < NAJMANJE_SUTEVA) return { mera, orijentir, vrednosti, nalaz: null };
  const p = prosek(vrednosti);
  const zona = orijentir?.zona;
  const odstupa = odstupanje(vrednosti);
  return {
    mera,
    orijentir,
    vrednosti,
    nalaz: {
      prosek: p,
      polozaj: !zona ? null
        : p < zona[0] ? (p < zona[0] - mera.greska ? 'ispod' : 'granica')
        : p > zona[1] ? (p > zona[1] + mera.greska ? 'iznad' : 'granica')
        : 'u',
      // Koliko dugo je ruka ostala gore posle dolaska lopte nije važno, pa se tu ne traži da bude isto.
      nejednako: mera.id !== 'ruka-gore' && odstupa > odstupanjeOdMerenja(mera.sum, vrednosti.length) ? odstupa / mera.sum : 0,
    },
  };
}

export const oceniSve = (g: Grupa): Ocena[] => mereZa(g.pogled, g.vrsta).map((m) => oceni(m, g));

/** Manje od ovoga pokazalo bi samo razliku veću od 9° (docs/struka.md, odeljak 5). */
export const ZA_POREDJENJE = 12;

export interface PoIshodu {
  pogodaka: number;
  promasaja: number;
  /** Mere kojima se pogoci i promašaji pouzdano razlikuju. Null dok nema dovoljno šuteva. */
  razlike: { mera: MeraSuta; pogodak: number; promasaj: number }[] | null;
}

export function poIshodu(g: Grupa): PoIshodu {
  const upisani = g.sutevi.filter((s) => s.ishod !== null);
  const pogodak = upisani.map((s) => s.ishod === 'pogodak');
  const pogodaka = pogodak.filter(Boolean).length;
  const promasaja = upisani.length - pogodaka;
  if (Math.min(pogodaka, promasaja) < ZA_POREDJENJE) return { pogodaka, promasaja, razlike: null };
  const mere = mereZa(g.pogled, g.vrsta).filter((m) => m.id !== 'ruka-gore');
  const vrednosti = mere.map((m) => upisani.map((s) => s.mere[m.id] ?? null));
  const p = slucajnost(vrednosti, pogodak);
  const sredina = (m: number, koji: boolean) => prosek(vrednosti[m]!.filter((v, i): v is number => v !== null && pogodak[i] === koji));
  return {
    pogodaka,
    promasaja,
    razlike: mere.flatMap((mera, m) => (p[m]! < 0.05 ? [{ mera, pogodak: sredina(m, true), promasaj: sredina(m, false) }] : [])),
  };
}
