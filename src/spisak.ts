/**
 * Spisak za vežbanje: šta se vežba sada, šta čeka i šta je sređeno. Ništa se ne pamti posebno, nego se svaki put računa
 * iz sačuvanih treninga, pa važi i posle uvoza kopije. Pravila su objašnjena u docs/struka.md, odeljak 4.
 */
import { merenRanije } from './analiza.ts';
import { type Analiza, dan, poDanima } from './podaci.ts';
import { odlozeno, pogledaj, PRAVILA, savetZa } from './saveti.ts';
import { type Grupa, grupisi } from './trening.ts';

/** Na jednom treningu nešto može da bude dobro i slučajno, ili zato što merenje šeta. */
export const DOBRIH_ZA_SREDJENO = 2;
/** Jasno pogoršanje vraća stavku odmah. Kad je samo na granici, prvi put se to prijavi, a drugi put zaredom se vraća. */
export const NA_GRANICI_ZA_POVRATAK = 2;

export type Stanje =
  /** Viđeno na ovom treningu. */
  | 'vidjeno'
  /** Na ovom treningu nije viđeno kao problem, ali je još na granici. */
  | 'granica'
  /** Bilo je dobro, ali na premalo treninga. */
  | 'dobro'
  /** Od kad je viđeno nije moglo da se proveri. */
  | 'nije'
  | 'sredjeno';

export interface Stavka {
  pravilo: (typeof PRAVILA)[number];
  stanje: Stanje;
  /** Šta je izmereno kad je poslednji put viđeno, i kog dana. */
  vidjeno: string;
  kada: number;
  /** Dani na kojima je od tada bilo dobro. */
  dobro: number[];
  /** Dani zaredom na kojima je, pošto je već bilo sređeno, opet bilo na granici. */
  slabi: number[];
  /** Šutevi na kojima je viđeno. Samo snimljeni na isti način mogu da pokažu da je sređeno. */
  grupa: Grupa | null;
  /** Poslednji put je viđeno na snimcima koji ne mogu da se porede, na primer bez udaljenosti, a ne na `grupa`. */
  drugde: boolean;
  /** Već je bilo sređeno, pa se vratilo. */
  ponovo: boolean;
  /** Zašto se zbog uzrasta ne ispravlja. */
  odlozeno: string | null;
}

export interface Spisak {
  sada: Stavka | null;
  ceka: Stavka[];
  sredjeno: Stavka[];
}

interface Pracenje extends Omit<Stavka, 'odlozeno'> {
  /** Kad je poslednji put moglo da se proveri. */
  provereno: number;
  prati: string[];
}

/** Šta je kroz treninge viđeno pod istim uslovima, zaključno sa danom `doDana`. */
function prati(analize: Analiza[], doDana: number): Pracenje[] {
  const sve = new Map<string, Pracenje>();
  const dani = poDanima(analize).filter((d) => d.dan <= doDana).sort((a, b) => a.dan - b.dan);
  for (const d of dani) {
    const sredjeni = new Set([...sve].filter(([, s]) => s.stanje === 'sredjeno').map(([k]) => k));
    // Snimak bez udaljenosti ne sme da se poredi ni sa jednim drugim.
    const grupe = grupisi(d.analize).filter((g) => g.udaljenost !== null);
    const saMesta = new Map<string, Grupa[]>();
    for (const g of grupe) {
      const mesto = `${g.vrsta}|${g.udaljenost}`;
      saMesta.set(mesto, [...(saMesta.get(mesto) ?? []), g]);
    }
    const isti = [
      ...grupe.map((g) => ({ kljuc: g.uslovi, grupe: [g], poPromasajima: false })),
      ...[...saMesta].map(([kljuc, g]) => ({ kljuc, grupe: g, poPromasajima: true })),
    ];
    for (const { kljuc, grupe: g, poPromasajima } of isti) {
      const v = pogledaj(g);
      for (const pravilo of PRAVILA) {
        if (Boolean(pravilo.poPromasajima) !== poPromasajima) continue;
        const k = `${pravilo.id}|${kljuc}`;
        const ranije = sve.get(k);
        const vidjeno = pravilo.nadji(v);
        if (vidjeno) {
          sve.set(k, {
            pravilo, stanje: 'vidjeno', vidjeno, kada: d.dan, provereno: d.dan, dobro: [], slabi: [], grupa: g[0]!, drugde: false,
            ponovo: Boolean(ranije?.ponovo) || sredjeni.has(k), prati: pravilo.prati?.(v) ?? [],
          });
          continue;
        }
        const dobro = ranije ? pravilo.dobro(v, ranije.prati) : null;
        if (!ranije || dobro === null) continue;
        ranije.provereno = d.dan;
        if (ranije.stanje === 'sredjeno') {
          ranije.slabi = dobro ? [] : [...ranije.slabi, d.dan];
          if (ranije.slabi.length >= NA_GRANICI_ZA_POVRATAK) Object.assign(ranije, { stanje: 'granica', ponovo: true, dobro: [] });
          continue;
        }
        if (dobro) ranije.slabi = [];
        ranije.dobro = dobro ? [...ranije.dobro, d.dan] : [];
        ranije.stanje = !dobro ? 'granica' : ranije.dobro.length >= DOBRIH_ZA_SREDJENO ? 'sredjeno' : 'dobro';
      }
    }
    // Viđeno je, ali samo na snimcima koji ne mogu da se porede. Ni tada ne sme da ostane da je sređeno, niti da se niz dobrih nastavi.
    const ceoDan = pogledaj(grupisi(d.analize));
    for (const pravilo of PRAVILA) {
      const njegova = [...sve].filter(([, s]) => s.pravilo === pravilo);
      if (!njegova.length || njegova.some(([, s]) => s.kada === d.dan)) continue;
      const vidjeno = pravilo.nadji(ceoDan);
      if (!vidjeno) continue;
      for (const [k, s] of njegova) {
        Object.assign(s, {
          stanje: 'vidjeno', vidjeno, kada: d.dan, provereno: d.dan, dobro: [], slabi: [], drugde: true, ponovo: s.ponovo || sredjeni.has(k),
        });
      }
    }
  }
  for (const s of sve.values()) if (s.stanje === 'vidjeno' && s.provereno < doDana) s.stanje = 'nije';
  // Kad se način merenja promeni, stari brojevi više ne mogu da se provere novim snimkom.
  return [...sve.values()].filter((s) => s.stanje === 'sredjeno' || s.provereno === doDana || !merenRanije(s.grupa!.analize[0]!));
}

/** Spisak posle treninga koji počinje danom `doDana`. `analize` su od jednog igrača, a kasniji treninzi se ne gledaju. */
export function spisakZa(analize: Analiza[], doDana: number, uzrast: number | null): Spisak {
  const pracenja = prati(analize, doDana);
  const { savet, kasnije } = savetZa(grupisi(analize.filter((a) => dan(a.snimljeno) === doDana)), uzrast);
  const danas = new Map([savet, ...kasnije].flatMap((s) => (s ? [[s.id, s.vidjeno] as const] : [])));

  const stavke = PRAVILA.flatMap((pravilo): Stavka[] => {
    const zasto = odlozeno(pravilo.odGodina, uzrast);
    const njegova = pracenja.filter((p) => p.pravilo === pravilo).sort((a, b) => b.provereno - a.provereno);
    const vidjeno = danas.get(pravilo.id);
    if (vidjeno !== undefined) {
      return [{
        pravilo, stanje: 'vidjeno', vidjeno, kada: doDana, dobro: [], slabi: [], grupa: null, drugde: false, odlozeno: zasto,
        ponovo: njegova.some((p) => p.stanje === 'vidjeno' && p.ponovo),
      }];
    }
    // Dok bar na jednom mestu nije sređeno, nije sređeno.
    const s = njegova.find((p) => p.stanje !== 'sredjeno') ?? njegova.find((p) => p.slabi.length) ?? njegova[0];
    return s ? [{ ...s, odlozeno: zasto }] : [];
  });

  const otvorene = stavke.filter((s) => s.stanje !== 'sredjeno');
  // Prvo ono sa ovog treninga, redom kojim rade treneri, pa ono što se vuče od ranije, a na kraju što se zbog uzrasta ne ispravlja.
  const red = (s: Stavka) => (s.odlozeno ? 2 : s.stanje === 'vidjeno' ? 0 : 1);
  const [prva, ...ostale] = [...otvorene].sort((a, b) => red(a) - red(b));
  const sada = prva && !prva.odlozeno ? prva : null;
  return { sada, ceka: sada || !prva ? ostale : [prva, ...ostale], sredjeno: stavke.filter((s) => s.stanje === 'sredjeno') };
}
