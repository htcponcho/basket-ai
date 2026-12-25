/** Šta se čuva na telefonu i kako izgleda rezervna kopija. Snimci i slike se ne čuvaju nigde. */
import { type Dvojezicno, Greska, tr } from './jezik.ts';
import { izTeksta, type Kretnja, uTekst } from './obrada/kretnja.ts';
import type { Vrsta } from './obrada/skok.ts';
import type { Strana } from './obrada/tacke.ts';
import type { Pogled } from './obrada/uglovi.ts';
import { NAJKASNIJE } from './obrada/vreme.ts';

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

/**
 * Čitanje nepoznatih podataka: svako polje mora da bude onakvo kakvo ga aplikacija pravi. Granice su mnogo šire od
 * svega što može da se izmeri, pa se odbija samo nemoguće. Nemoguć datum bi, na primer, oborio svaki ekran na kome piše.
 */
type Zapis = Record<string, unknown>;
function greska(): never {
  throw new Greska('Kopija je oštećena, pa ništa nije vraćeno.', 'The backup is damaged, so nothing was restored.');
}
const zapis = (v: unknown): Zapis => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Zapis) : greska());
const niz = (v: unknown, najmanje: number, najvise: number): unknown[] =>
  (Array.isArray(v) && v.length >= najmanje && v.length <= najvise ? v : greska());
const tekst = (v: unknown, najduze = 2000): string => (typeof v === 'string' && v.length <= najduze ? v : greska());
const broj = (od: number, doo: number) => (v: unknown): number => (typeof v === 'number' && v >= od && v <= doo ? v : greska());
const daNe = (v: unknown): boolean => (typeof v === 'boolean' ? v : greska());
const iliNull = <T>(v: unknown, f: (v: unknown) => T): T | null => (v === null ? null : f(v));
const jedno = <T extends string | number>(ponuda: readonly T[]) => (v: unknown): T => (ponuda.includes(v as T) ? (v as T) : greska());
/** Null umesto greške, za ono bez čega ostatak kopije i dalje vredi. */
const akoMoze = <T>(f: (v: unknown) => T) => (v: unknown): T | null => {
  try {
    return f(v);
  } catch {
    return null;
  }
};

const STRANE = ['desna', 'leva'] as const;
const oblik = (o: RegExp) => (v: unknown): string => (o.test(tekst(v)) ? (v as string) : greska());
/** Oznaka je i deo adrese ekrana, pa u njoj ne sme da bude znakova koji bi je presekli. */
const oznaka = oblik(/^[\w.-]{1,100}$/);
const vreme = broj(0, NAJKASNIJE);
/** U sekundama, najviše dan pre ili posle. */
const trenutak = broj(-86_400, 86_400);

const mesecRodjenja = oblik(/^(19|20)\d{2}-(0[1-9]|1[0-2])$/);

/** Što ne može da se pročita ostaje neupisano, jer bi bez igrača propali i svi njegovi snimci. */
const procitajIgraca = (v: unknown): Igrac => {
  const z = zapis(v);
  return {
    id: oznaka(z.id),
    ime: akoMoze((ime) => tekst(ime, 100))(z.ime) || '?',
    rodjen: akoMoze(mesecRodjenja)(z.rodjen),
    ruka: akoMoze(jedno(STRANE))(z.ruka),
    izmenjeno: akoMoze(vreme)(z.izmenjeno) ?? 0,
  };
};

const procitajSut = (v: unknown): SacuvanSut => {
  const z = zapis(v);
  return {
    vreme: iliNull(z.vreme, trenutak),
    dizanje: iliNull(z.dizanje, trenutak),
    cucanj: iliNull(z.cucanj, trenutak),
    rucno: daNe(z.rucno),
    nijeSut: daNe(z.nijeSut),
    ishod: iliNull(z.ishod, jedno(Object.keys(ISHODI) as Ishod[])),
    mere: Object.fromEntries(Object.entries(zapis(z.mere)).map(([k, x]) => [tekst(k, 100), broj(-1e9, 1e9)(x)])),
    kretnja: iliNull(z.kretnja, (k) => izTeksta(tekst(k, 50_000)) ?? greska()),
  };
};

const procitajAnalizu = (v: unknown): Analiza => {
  const z = zapis(v);
  return {
    id: oznaka(z.id),
    igrac: oznaka(z.igrac),
    snimljeno: vreme(z.snimljeno),
    izmenjeno: vreme(z.izmenjeno),
    pogled: jedno(['strana', 'spreda'] as const)(z.pogled),
    vrsta: iliNull(z.vrsta ?? null, jedno(Object.keys(VRSTE) as Vrsta[])),
    ruka: jedno(STRANE)(z.ruka),
    smer: jedno([1, -1] as const)(z.smer),
    udaljenost: iliNull(z.udaljenost, broj(0, 100)),
    nagib: iliNull(z.nagib, broj(-180, 180)),
    izvorNagiba: iliNull(z.izvorNagiba, jedno(['libela', 'pozadina', 'rucno'] as const)),
    metoda: broj(1, 1000)(z.metoda),
    fps: broj(0, 1e6)(z.fps),
    napomena: tekst(z.napomena, 5000),
    sutevi: niz(z.sutevi, 1, 2000).map(procitajSut),
  };
};

const tudja = () => new Greska('Ovaj fajl nije rezervna kopija iz ove aplikacije.', 'This file is not a backup from this app.');

export interface Kopija extends Podaci {
  napravljena: number;
  /** Koliko snimaka u kopiji ne može da se pročita. */
  ostecenih: number;
}

/** Kopija uvek počinje svojom oznakom, pa se tuđ fajl od nekoliko gigabajta odbija a da se i ne učita. */
export async function otvoriKopiju(f: Blob): Promise<Kopija> {
  if (!(await f.slice(0, 100).text()).includes(VRSTA)) throw tudja();
  return procitajKopiju(await f.text());
}

/**
 * Čita kopiju napravljenu u ovoj aplikaciji. Jedan pokvaren snimak se preskače, jer je kopija nekad jedino što je
 * ostalo. Kad ne valja ništa, baca grešku.
 */
export function procitajKopiju(sadrzaj: string): Kopija {
  let v: unknown = null;
  try {
    v = JSON.parse(sadrzaj);
  } catch {
    // Nije ni JSON, pa se dole odbija kao i svaki drugi tuđ fajl.
  }
  if (typeof v !== 'object' || v === null || (v as Zapis).vrsta !== VRSTA) throw tudja();
  const z = v as Zapis;
  if (broj(1, Infinity)(z.verzija) > VERZIJA) {
    throw new Greska(
      'Kopija je iz novije verzije aplikacije. Osveži stranu, pa probaj ponovo.',
      'The backup is from a newer version of the app. Refresh the page and try again.',
    );
  }
  const igraci = niz(z.igraci, 0, 1000).flatMap((i) => akoMoze(procitajIgraca)(i) ?? []);
  const snimci = niz(z.analize, 0, 50_000);
  const analize = snimci.flatMap((a) => akoMoze(procitajAnalizu)(a) ?? []).filter((a) => igraci.some((i) => i.id === a.igrac));
  if (snimci.length && !analize.length) greska();
  return { igraci, analize, napravljena: vreme(z.napravljena), ostecenih: snimci.length - analize.length };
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
