/** Šta se čuva na telefonu i kako izgleda rezervna kopija. Snimci i slike se ne čuvaju nigde. */
import { type Dvojezicno, Greska, tr } from './jezik.ts';
import { izTeksta, type Kretnja, uTekst } from './obrada/kretnja.ts';
import type { Vrsta } from './obrada/skok.ts';
import type { Strana } from './obrada/tacke.ts';
import type { Pogled } from './obrada/uglovi.ts';

export interface Igrac {
  id: string;
  ime: string;
  /** Godina i mesec rođenja, na primer 2014-05. Od uzrasta zavise saveti. */
  rodjen: string | null;
  /** Ruka kojom šutira. Dok nije upisana, prepoznaje se iz snimka. */
  ruka: Strana | null;
  izmenjeno: number;
}

/** Levo i desno su gledano sa mesta igrača. */
export const ISHODI = {
  pogodak: { sr: 'Pogodak', en: 'Make' },
  kratak: { sr: 'Kratak', en: 'Short' },
  dugacak: { sr: 'Dugačak', en: 'Long' },
  levo: { sr: 'Levo', en: 'Left' },
  desno: { sr: 'Desno', en: 'Right' },
  promasaj: { sr: 'Drugi promašaj', en: 'Other miss' },
} satisfies Record<string, Dvojezicno>;
export type Ishod = keyof typeof ISHODI;

export const VRSTE: Record<Vrsta, Dvojezicno> = {
  mesto: { sr: 'Iz mesta', en: 'Set shot' },
  skok: { sr: 'Skok šut', en: 'Jump shot' },
  kretanje: { sr: 'Iz kretanja', en: 'On the move' },
};

export const jesteVrsta = (v: string | undefined): v is Vrsta => v !== undefined && Object.hasOwn(VRSTE, v);

export const POGLEDI: Record<Pogled, Dvojezicno> = {
  strana: { sr: 'Sa strane', en: 'Side view' },
  spreda: { sr: 'Spreda', en: 'Front view' },
};

export type IzvorNagiba = 'libela' | 'pozadina' | 'rucno';

export interface SacuvanSut {
  /** Izbačaj, u stvarnim sekundama od početka snimka. Null kad nije nađen. */
  vreme: number | null;
  /** Kad lopta krene gore i kad je telo u najnižem položaju, u sekundama od izbačaja. Negativno je pre njega. */
  dizanje: number | null;
  cucanj: number | null;
  /** Korisnik je sam pomerio izbačaj. */
  rucno: boolean;
  /** Korisnik je rekao da ovo nije šut. */
  nijeSut: boolean;
  ishod: Ishod | null;
  /** Samo ono što je izmereno, po oznaci mere iz obrada/sazetak.ts. */
  mere: Record<string, number>;
  kretnja: Kretnja | null;
}

export interface Analiza {
  /** Isti snimak uvek dobije istu oznaku, pa ponovna obrada ne pravi novi zapis. */
  id: string;
  igrac: string;
  /** Kada je snimljeno, u milisekundama od 1970. */
  snimljeno: number;
  izmenjeno: number;
  pogled: Pogled;
  /** Null na snimcima obrađenim pre nego što su razdvojene vrste. Čita se kroz `vrstaSuta`. */
  vrsta: Vrsta | null;
  ruka: Strana;
  /** Na koju stranu igrač gleda na snimku sa strane: 1 udesno, −1 ulevo. */
  smer: 1 | -1;
  /** Od tačke ispod obruča, u metrima. */
  udaljenost: number | null;
  nagib: number | null;
  izvorNagiba: IzvorNagiba | null;
  /** Verzija merenja. Kad se način merenja promeni, stari i novi brojevi više ne mogu da se porede. */
  metoda: number;
  /** Slika u stvarnoj sekundi. */
  fps: number;
  napomena: string;
  sutevi: SacuvanSut[];
}

export interface Podaci {
  igraci: Igrac[];
  analize: Analiza[];
}

export const oznakaSnimka = (snimljeno: number, brojSlika: number): string => `${snimljeno}-${brojSlika}`;

/** Linija za slobodna bacanja, od tačke ispod sredine obruča. Od table je na 4,6 m. */
export const SLOBODNA_BACANJA = 4.2;
/** Udaljenosti koje se nude, od iste tačke. Trojka je sa 6,75 m. */
export const UDALJENOSTI = [1, 1.5, 2, 2.5, 3, 3.5, 4, SLOBODNA_BACANJA, 4.5, 5, 5.5, 6, 6.75, 7.5];

export const pravi = (a: Analiza): SacuvanSut[] => a.sutevi.filter((s) => !s.nijeSut);

export const vrstaSuta = (a: Pick<Analiza, 'vrsta'>): Vrsta => a.vrsta ?? 'mesto';

/** Snimci jedne vrste šuta, ili svi kad vrsta nije izabrana. */
export const odVrste = (analize: Analiza[], vrsta: Vrsta | null): Analiza[] =>
  vrsta === null ? analize : analize.filter((a) => vrstaSuta(a) === vrsta);

/** Koje vrste šuta postoje na ovim snimcima, uvek istim redom. */
export const vrsteNa = (analize: Analiza[]): Vrsta[] =>
  (Object.keys(VRSTE) as Vrsta[]).filter((v) => odVrste(analize, v).length > 0);

/** Pogoci i svi šutevi za koje je upisano kako su se završili. */
export function ucinak(sutevi: SacuvanSut[]): { pogodaka: number; upisano: number } {
  const upisani = sutevi.filter((s) => !s.nijeSut && s.ishod !== null);
  return { pogodaka: upisani.filter((s) => s.ishod === 'pogodak').length, upisano: upisani.length };
}

const BEZ_IMENA: Dvojezicno = { sr: 'Moj igrač', en: 'My player' };

/** Igrač koji postoji od prvog otvaranja. Nikad nije menjan, pa kopija uvek ima prednost nad njim. */
export const PRVI: Igrac = { id: 'prvi', ime: BEZ_IMENA.sr, rodjen: null, ruka: null, izmenjeno: 0 };

/** Ime za prikaz. Prvi igrač se zove na izabranom jeziku dok mu korisnik ne upiše ime. */
export const imeIgraca = ({ id, ime }: Igrac): string =>
  id === PRVI.id && Object.values(BEZ_IMENA).includes(ime) ? tr(BEZ_IMENA) : ime;

/** Dok niko nije izabran, to je prvi igrač, a ne onaj koji je stigao iz kopije. */
export const aktivanIgrac = (igraci: Igrac[], izabran: string | null): Igrac =>
  igraci.find((i) => i.id === izabran) ?? igraci.find((i) => i.id === PRVI.id) ?? igraci[0] ?? PRVI;

/** Navršene godine kad je snimljeno. Dan rođenja se ne pita, pa se ceo mesec rođendana računa kao da je već bio. */
export function uzrast({ rodjen }: Igrac, kada: number): number | null {
  if (rodjen === null) return null;
  const [godina, mesec] = rodjen.split('-').map(Number) as [number, number];
  const d = new Date(kada);
  return d.getFullYear() - godina - (d.getMonth() + 1 < mesec ? 1 : 0);
}

/** Ranije se upisivala samo godina, kao broj. Bez meseca se ne čuva, pa se pita ponovo. */
export const bezSameGodine = (i: Igrac): Igrac => (typeof i.rodjen === 'number' ? { ...i, rodjen: null } : i);

/** Početak dana kad je snimljeno, po satu na telefonu. Služi da se snimci istog treninga prikažu zajedno. */
export const dan = (vreme: number): number => new Date(vreme).setHours(0, 0, 0, 0);

export function poDanima(analize: Analiza[]): { dan: number; analize: Analiza[] }[] {
  const dani = new Map<number, Analiza[]>();
  for (const a of [...analize].sort((x, y) => y.snimljeno - x.snimljeno)) {
    const d = dan(a.snimljeno);
    dani.set(d, [...(dani.get(d) ?? []), a]);
  }
  return [...dani].map(([d, l]) => ({ dan: d, analize: l }));
}

const VRSTA = 'basket-ai';
/** U verziji 1 je umesto meseca i godine rođenja bila samo godina. */
const VERZIJA = 2;

export function napraviKopiju(p: Podaci, sada: number): string {
  return JSON.stringify({
    vrsta: VRSTA,
    verzija: VERZIJA,
    napravljena: sada,
    igraci: p.igraci,
    analize: p.analize.map((a) => ({ ...a, sutevi: a.sutevi.map((s) => ({ ...s, kretnja: s.kretnja && uTekst(s.kretnja) })) })),
  });
}

/** Čitanje nepoznatih podataka: svako polje mora da bude onakvo kakvo ga aplikacija pravi. */
type Zapis = Record<string, unknown>;
function greska(): never {
  throw new Greska('Kopija je oštećena, pa ništa nije vraćeno.', 'The backup is damaged, so nothing was restored.');
}
const zapis = (v: unknown): Zapis => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Zapis) : greska());
const niz = (v: unknown): unknown[] => (Array.isArray(v) ? v : greska());
const tekst = (v: unknown, najduze = 2000): string => (typeof v === 'string' && v.length <= najduze ? v : greska());
const broj = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : greska());
const daNe = (v: unknown): boolean => (typeof v === 'boolean' ? v : greska());
const iliNull = <T>(v: unknown, f: (v: unknown) => T): T | null => (v === null ? null : f(v));
const jedno = <T extends string | number>(ponuda: readonly T[]) => (v: unknown): T => (ponuda.includes(v as T) ? (v as T) : greska());

const STRANE = ['desna', 'leva'] as const;
const oznaka = (v: unknown) => tekst(v, 100) || greska();

const mesecRodjenja = (v: unknown): string => (/^\d{4}-(0[1-9]|1[0-2])$/.test(tekst(v)) ? (v as string) : greska());

const procitajIgraca = (v: unknown): Igrac => {
  const z = bezSameGodine(zapis(v) as unknown as Igrac);
  return {
    id: oznaka(z.id),
    ime: tekst(z.ime, 100),
    rodjen: iliNull(z.rodjen, mesecRodjenja),
    ruka: iliNull(z.ruka, jedno(STRANE)),
    izmenjeno: broj(z.izmenjeno),
  };
};

const procitajSut = (v: unknown): SacuvanSut => {
  const z = zapis(v);
  return {
    vreme: iliNull(z.vreme, broj),
    dizanje: iliNull(z.dizanje, broj),
    cucanj: iliNull(z.cucanj, broj),
    rucno: daNe(z.rucno),
    nijeSut: daNe(z.nijeSut),
    ishod: iliNull(z.ishod, jedno(Object.keys(ISHODI) as Ishod[])),
    mere: Object.fromEntries(Object.entries(zapis(z.mere)).map(([k, x]) => [tekst(k, 100), broj(x)])),
    kretnja: iliNull(z.kretnja, (k) => izTeksta(tekst(k, 50_000)) ?? greska()),
  };
};

const procitajAnalizu = (v: unknown): Analiza => {
  const z = zapis(v);
  return {
    id: oznaka(z.id),
    igrac: oznaka(z.igrac),
    snimljeno: broj(z.snimljeno),
    izmenjeno: broj(z.izmenjeno),
    pogled: jedno(['strana', 'spreda'] as const)(z.pogled),
    vrsta: iliNull(z.vrsta ?? null, jedno(Object.keys(VRSTE) as Vrsta[])),
    ruka: jedno(STRANE)(z.ruka),
    smer: jedno([1, -1] as const)(z.smer),
    udaljenost: iliNull(z.udaljenost, broj),
    nagib: iliNull(z.nagib, broj),
    izvorNagiba: iliNull(z.izvorNagiba, jedno(['libela', 'pozadina', 'rucno'] as const)),
    metoda: broj(z.metoda),
    fps: broj(z.fps),
    napomena: tekst(z.napomena, 5000),
    sutevi: niz(z.sutevi).map(procitajSut),
  };
};

/** Čita kopiju napravljenu u ovoj aplikaciji. Ako bilo šta ne valja, baca grešku i ništa se ne vraća. */
export function procitajKopiju(sadrzaj: string): Podaci & { napravljena: number } {
  let v: unknown = null;
  try {
    v = JSON.parse(sadrzaj);
  } catch {
    // Nije ni JSON, pa se dole odbija kao i svaki drugi tuđ fajl.
  }
  if (typeof v !== 'object' || v === null || (v as Zapis).vrsta !== VRSTA) {
    throw new Greska('Ovaj fajl nije rezervna kopija iz ove aplikacije.', 'This file is not a backup from this app.');
  }
  const z = v as Zapis;
  if (broj(z.verzija) > VERZIJA) {
    throw new Greska(
      'Kopija je iz novije verzije aplikacije. Osveži stranu, pa probaj ponovo.',
      'The backup is from a newer version of the app. Refresh the page and try again.',
    );
  }
  const igraci = niz(z.igraci).map(procitajIgraca);
  const analize = niz(z.analize).map(procitajAnalizu);
  if (analize.some((a) => !igraci.some((i) => i.id === a.igrac))) greska();
  return { igraci, analize, napravljena: broj(z.napravljena) };
}

export interface Spajanje {
  /** Ono što treba upisati: novo, i ono što je u kopiji novije nego na telefonu. */
  upisi: Podaci;
  novih: number;
  zamenjenih: number;
  istih: number;
}

/** Kopija ništa ne briše: dodaje ono čega nema, a od dva ista zapisa ostavlja noviji. */
export function spoji(ovde: Podaci, kopija: Podaci): Spajanje {
  const izaberi = <T extends { id: string; izmenjeno: number }>(postojeci: T[], novi: T[]) => {
    const po = new Map(postojeci.map((x) => [x.id, x]));
    return {
      dodaj: novi.filter((x) => !po.has(x.id)),
      zameni: novi.filter((x) => x.izmenjeno > (po.get(x.id)?.izmenjeno ?? Infinity)),
    };
  };
  const i = izaberi(ovde.igraci, kopija.igraci);
  const a = izaberi(ovde.analize, kopija.analize);
  return {
    upisi: { igraci: [...i.dodaj, ...i.zameni], analize: [...a.dodaj, ...a.zameni] },
    novih: a.dodaj.length,
    zamenjenih: a.zameni.length,
    istih: kopija.analize.length - a.dodaj.length - a.zameni.length,
  };
}
