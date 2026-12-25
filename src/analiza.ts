/** Od onoga što je nađeno na snimku i onoga što je korisnik upisao pravi brojeve i zapis za istoriju. */
import { type Ocitavanje, procitajOcitavanja, zaSnimak } from './libela.ts';
import { sazmiKretnju, vremeIzbacaja } from './obrada/kretnja.ts';
import type { Nalaz, OpisSnimka } from './obrada/poruke.ts';
import { izmeriSut, MERE_SUTA, mereZa } from './obrada/sazetak.ts';
import { prepoznajVrstu, type Vrsta } from './obrada/skok.ts';
import { nadjiTrenutke, pogodiRuku, type Trenuci } from './obrada/sutevi.ts';
import { najblizaSlika, sekunda, type Strana } from './obrada/tacke.ts';
import { type Osobine, osobineSuta, type Pogled } from './obrada/uglovi.ts';
import { type Analiza, type Igrac, type Ishod, type IzvorNagiba, oznakaSnimka, vrstaSuta } from './podaci.ts';

/** Povećati kad se promeni način merenja, jer se stari i novi brojevi tada ne smeju porediti. */
const METODA: Record<Pogled, number> = { strana: 1, spreda: 2 };

/** Snimak spreda je ranije pokazivao savijena kolena razmaknutija nego što jesu. */
export const merenRanije = (a: Pick<Analiza, 'pogled' | 'metoda'>): boolean => a.metoda < METODA[a.pogled];

/** Ono što korisnik kaže o jednom šutu. */
export interface OSutu {
  /** Slika na koju je ručno pomeren izbačaj. */
  izbacaj: number | null;
  nijeSut: boolean;
  ishod: Ishod | null;
}

/** Sve što korisnik može da promeni. Ostalo je izmereno. */
export interface Izbori {
  igrac: string;
  pogled: Pogled;
  vrsta: Vrsta;
  ruka: Strana;
  /** Ručno podešen nagib. Bez njega važi izmereni. */
  nagib: number | null;
  udaljenost: number | null;
  napomena: string;
  sutevi: OSutu[];
}

/** Ono što korisnik upiše pre obrade. */
export interface Uneto {
  /** Null kad nije izabrana. Tada važi ranije sačuvana, pa ona koja se vidi na snimku. */
  vrsta: Vrsta | null;
  udaljenost: number | null;
}

export interface Izracunato {
  izbori: Izbori;
  /** Vrsta šuta koja se vidi na snimku. Služi samo da se primeti pogrešan izbor. Null kad nema nijednog izbačaja. */
  vidjena: Vrsta | null;
  /** Za ceo snimak, i za svaki šut posebno. */
  o: Osobine;
  uSutu: Osobine[];
  izvorNagiba: IzvorNagiba | null;
  /** Trenuci kako su nađeni, i kakvi su posle ručnih ispravki. */
  nadjeni: Trenuci[];
  trenuci: Trenuci[];
  /** Po meri iz `MERE_SUTA`, pa po šutu, i za ono za šta je rečeno da nije šut. */
  vrednosti: (number | null)[][];
}

/** Kad je isti snimak već obrađen, zadržava se sve što je ranije upisano. */
export function pocetniIzbori(
  { pokret, osobine, sutevi }: Nalaz, igrac: Igrac, { vrsta, udaljenost }: Uneto, stara?: Analiza,
): Izbori {
  const stari = (k: number) => {
    if (!stara) return undefined;
    if (stara.sutevi.length === sutevi.length) return stara.sutevi[k];
    // Posle promene u nalaženju šuteva redni brojevi više ne moraju da se slažu, pa se gleda vreme.
    const { od, doo } = sutevi[k]!;
    return stara.sutevi.find((s) => {
      const t = s.vreme === null ? NaN : s.vreme + sekunda(pokret, 0);
      return t >= sekunda(pokret, od) && t <= sekunda(pokret, doo);
    });
  };
  const pogled = stara?.pogled ?? osobine.pogled;
  const ruka = stara?.ruka ?? igrac.ruka ?? pogodiRuku(pokret, sutevi, osobine);
  return {
    igrac: stara?.igrac ?? igrac.id,
    pogled,
    vrsta: vrsta ?? stara?.vrsta
      ?? prepoznajVrstu(pokret, sutevi.map((s) => nadjiTrenutke(pokret, s, ruka, pogled, osobineSuta(pokret, s, osobine))), osobine)
      ?? 'mesto',
    ruka,
    nagib: stara?.izvorNagiba === 'rucno' ? stara.nagib : null,
    udaljenost,
    napomena: stara?.napomena ?? '',
    sutevi: sutevi.map((_, k) => {
      const s = stari(k);
      const rucno = s?.rucno && s.vreme !== null;
      return {
        izbacaj: rucno ? najblizaSlika(pokret.vremena, pokret.vremena[0]! + s.vreme! * pokret.usporenje) : null,
        nijeSut: s?.nijeSut ?? false,
        ishod: s?.ishod ?? null,
      };
    }),
  };
}

/** Pamti se samo poslednjih nekoliko očitavanja, pa se za stariji snimak uzima ono što je uz njega sačuvano. */
export function libelaZa({ snimljeno, sirina, visina }: OpisSnimka, stara?: Analiza): Ocitavanje | null {
  const vodoravno = sirina > visina;
  const iz = zaSnimak(procitajOcitavanja(), snimljeno, vodoravno);
  if (iz || stara?.izvorNagiba !== 'libela' || stara.nagib === null) return iz;
  return { od: snimljeno, doo: snimljeno, nagib: stara.nagib, vodoravno };
}

/** Libela pre snimanja je pouzdanija od onoga što se vidi u pozadini, a ručno podešavanje je iznad oba. */
export function izracunaj({ pokret, osobine, sutevi }: Nalaz, libela: Ocitavanje | null, izbori: Izbori): Izracunato {
  const { ruka, pogled } = izbori;
  const izmeren = libela?.nagib ?? osobine.nagib;
  const o = { ...osobine, nagib: izbori.nagib ?? izmeren };
  const uSutu = sutevi.map((s) => osobineSuta(pokret, s, o));
  const nadjeni = sutevi.map((s, k) => nadjiTrenutke(pokret, s, ruka, pogled, uSutu[k]!));
  const trenuci = nadjeni.map((t, k) => {
    const { izbacaj } = izbori.sutevi[k]!;
    return izbacaj === null ? t : nadjiTrenutke(pokret, sutevi[k]!, ruka, pogled, uSutu[k]!, izbacaj);
  });
  return {
    izbori,
    vidjena: prepoznajVrstu(pokret, trenuci.filter((_, k) => !izbori.sutevi[k]!.nijeSut), osobine),
    o,
    izvorNagiba: izbori.nagib !== null ? 'rucno' : libela ? 'libela' : izmeren === null ? null : 'pozadina',
    nadjeni,
    trenuci,
    uSutu,
    vrednosti: MERE_SUTA[pogled].map((m) => sutevi.map((s, k) => izmeriSut(m, pokret, s, trenuci[k]!, ruka, pogled, uSutu[k]!))),
  };
}

export function zaIstoriju({ pokret, sutevi }: Nalaz, opis: OpisSnimka, r: Izracunato, sada: number): Analiza {
  const { izbori, o } = r;
  return {
    id: oznakaSnimka(opis.snimljeno, opis.frejmovi.broj),
    igrac: izbori.igrac,
    snimljeno: opis.snimljeno,
    izmenjeno: sada,
    pogled: izbori.pogled,
    vrsta: izbori.vrsta,
    ruka: izbori.ruka,
    smer: o.smer,
    udaljenost: izbori.udaljenost,
    nagib: o.nagib,
    izvorNagiba: r.izvorNagiba,
    metoda: METODA[izbori.pogled],
    fps: Math.round(opis.frejmovi.fps * opis.usporenje),
    napomena: izbori.napomena,
    sutevi: sutevi.map((s, k) => {
      const { izbacaj, dizanje, cucanj } = r.trenuci[k]!;
      const { nijeSut, ishod, izbacaj: rucno } = izbori.sutevi[k]!;
      const odIzbacaja = (slika: number | null) =>
        slika === null || izbacaj === null ? null : sekunda(pokret, slika) - sekunda(pokret, izbacaj);
      return {
        vreme: izbacaj === null ? null : vremeIzbacaja(pokret, izbacaj),
        dizanje: odIzbacaja(dizanje),
        cucanj: odIzbacaja(cucanj),
        rucno: rucno !== null,
        nijeSut,
        ishod,
        mere: Object.fromEntries(
          MERE_SUTA[izbori.pogled].flatMap(({ id }, i) => {
            const v = r.vrednosti[i]![k]!;
            return v === null ? [] : [[id, v]];
          }),
        ),
        kretnja: izbacaj === null ? null : sazmiKretnju(pokret, s, izbacaj, r.uSutu[k]!),
      };
    }),
  };
}

/** Po meri iz `mereZa`, pa po šutu. Ono što nije šut se ne računa. */
export const vrednostiIz = (a: Pick<Analiza, 'pogled' | 'vrsta' | 'sutevi'>): (number | null)[][] =>
  mereZa(a.pogled, vrstaSuta(a)).map((m) => a.sutevi.map((s) => (s.nijeSut ? null : (s.mere[m.id] ?? null))));
