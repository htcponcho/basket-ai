/** Kako se šut menja kroz treninge. Porede se samo treninzi snimljeni pod istim uslovima. */
import { type MeraSuta, mereZa } from './obrada/sazetak.ts';
import { type Analiza, dan, type SacuvanSut, ucinak, vrstaSuta } from './podaci.ts';
import { odstupanje, prosek, trendovi, trendUdela } from './statistika.ts';
import type { Grupa } from './trening.ts';

/** Sa manje treninga i savršeno pravilan niz može da bude slučajan. */
export const NAJMANJE_TRENINGA = 5;
/** Sa manje upisanih ishoda ni velika promena procenta ne znači ništa. */
export const NAJMANJE_ISHODA = 50;

export interface Dan {
  dan: number;
  sutevi: SacuvanSut[];
}

/** Od najstarijeg treninga. */
export function poTreninzima(g: Pick<Grupa, 'analize'>): Dan[] {
  const dani = new Map<number, SacuvanSut[]>();
  for (const a of g.analize) {
    const d = dan(a.snimljeno);
    dani.set(d, [...(dani.get(d) ?? []), ...a.sutevi.filter((s) => !s.nijeSut)]);
  }
  return [...dani].map(([d, sutevi]) => ({ dan: d, sutevi })).filter((t) => t.sutevi.length > 0).sort((a, b) => a.dan - b.dan);
}

export interface Promena {
  od: number;
  doo: number;
}

export interface KretanjeMere {
  mera: MeraSuta;
  /** Izmereno, po treningu, pa po šutu. */
  treninzi: number[][];
  /** Pouzdana promena proseka i rasipanja, ili null kad je nema. */
  prosek: Promena | null;
  rasipanje: Promena | null;
}

export function kretanja(dani: Dan[], { pogled, vrsta }: Pick<Grupa, 'pogled' | 'vrsta'>): KretanjeMere[] {
  const mere = mereZa(pogled, vrsta).map((mera) => ({ mera, treninzi: dani.map((d) => d.sutevi.flatMap((s) => s.mere[mera.id] ?? [])) }));
  // Prosek od jednog ili dva šuta previše skače, a rasipanje traži još više šuteva.
  const nizovi = mere.flatMap(({ treninzi }) => [
    treninzi.map((v) => (v.length < 3 ? null : prosek(v))),
    treninzi.map((v) => (v.length < 5 ? null : odstupanje(v))),
  ]);
  const t = trendovi(nizovi, NAJMANJE_TRENINGA);
  const promena = (k: number, najmanja: number): Promena | null => {
    const x = t[k]!;
    return x && x.slucajnost < 0.05 && Math.abs(x.doo - x.od) > najmanja ? { od: x.od, doo: x.doo } : null;
  };
  return mere.map(({ mera, treninzi }, i) => ({
    mera,
    treninzi,
    prosek: promena(2 * i, 2 * mera.sum),
    // Koliko dugo je ruka ostala gore posle dolaska lopte nije važno, pa ni to da li je svaki put isto.
    rasipanje: mera.id === 'ruka-gore' ? null : promena(2 * i + 1, mera.sum),
  }));
}

/** Da li je na kraju bliže orijentiru nego na početku. Null kad ga nema ili je sve vreme unutra. */
export function blize({ od, doo }: Promena, zona: [number, number] | undefined): boolean | null {
  if (!zona) return null;
  const van = (v: number) => Math.max(0, zona[0] - v, v - zona[1]);
  return van(od) === van(doo) ? null : van(doo) < van(od);
}

export interface Pogoci {
  dani: { dan: number; pogodaka: number; upisano: number }[];
  pogodaka: number;
  upisano: number;
  /** Udeo pogodaka na početku i na kraju, kad je promena pouzdana. */
  promena: Promena | null;
}

/** Za procenat su važne samo udaljenost i vrsta šuta, a ne i odakle je snimano. */
export function pogoci(analize: Analiza[], { udaljenost, vrsta }: Pick<Grupa, 'udaljenost' | 'vrsta'>): Pogoci {
  const dani = poTreninzima({ analize: analize.filter((a) => a.udaljenost === udaljenost && vrstaSuta(a) === vrsta) })
    .map((t) => ({ dan: t.dan, ...ucinak(t.sutevi) }))
    .filter((t) => t.upisano > 0);
  const zbir = (deo: 'pogodaka' | 'upisano') => dani.reduce((z, d) => z + d[deo], 0);
  const upisano = zbir('upisano');
  const t = dani.length >= NAJMANJE_TRENINGA && upisano >= NAJMANJE_ISHODA ? trendUdela(dani.map((d) => [d.pogodaka, d.upisano])) : null;
  return { dani, pogodaka: zbir('pogodaka'), upisano, promena: t && t.slucajnost < 0.05 ? { od: t.od, doo: t.doo } : null };
}
