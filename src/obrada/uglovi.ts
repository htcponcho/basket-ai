/**
 * Uglovi i odnosi koje prikazujemo za jednu sliku. Šta svaki od njih znači i odakle je: docs/struka.md.
 * Sve se računa u ravni slike, zato mesto kamere mora da bude kao u uputstvu za snimanje.
 */
import { broj } from '../izvestaj.ts';
import { type Dvojezicno, tr } from '../jezik.ts';
import {
  type Deo, druga, imaTelo, medijana, NOS, OKO, type Pokret, sekunda, slikeIzmedju, type Strana, STRANE, type T, tacka, uzmi,
} from './tacke.ts';

export type Pogled = 'strana' | 'spreda';

/** Ispod ovoga model sam kaže da tačku ne vidi dobro. */
export const NAJMANJA_VIDLJIVOST = 0.5;

/**
 * Trup se u kadru jedva skraćuje ili produžava (do 13% kad se ruke podignu). Veća promena znači da je
 * skelet pogrešan, najčešće zato što je model loptu ispred lica zamenio za glavu. Vidljivost to ne otkriva.
 */
const NAJVECA_PROMENA_TRUPA = 0.15;

/** Kad se gleda pravo ispred sebe, oko je iznad uha: linija od uha do oka ide ovoliko stepeni naviše. */
export const OKO_IZNAD_UHA = 15;

/**
 * Žižna daljina glavne kamere telefona bez zuma, u dužim stranicama slike. Kod raznih telefona je 0,67–0,95, pa ono
 * što se iz nje računa može da pogreši za petinu. Kod razmaka kolena to je oko 1% (docs/struka.md, odeljak 5).
 */
const ZIZNA = 0.78;

const STEPEN = 180 / Math.PI;

/** Ugao u temenu `b`, 0–180°. */
export function ugao(a: T, b: T, c: T): number {
  const g = Math.abs(Math.atan2(a.y - b.y, a.x - b.x) - Math.atan2(c.y - b.y, c.x - b.x)) * STEPEN;
  return g > 180 ? 360 - g : g;
}

/** Otklon duži od vertikale, od donje ka gornjoj tački. Pozitivno je udesno na slici. */
export function odVertikale(dole: T, gore: T): number {
  return Math.atan2(gore.x - dole.x, dole.y - gore.y) * STEPEN;
}

const sredina = (a: T, b: T): T => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, v: Math.min(a.v, b.v) });
const duzina = (a: T, b: T) => Math.hypot(a.x - b.x, a.y - b.y);

const duzinaTrupa = (tacke: Float32Array, i: number) =>
  duzina(
    sredina(uzmi(tacke, i, tacka('rame', 'leva')), uzmi(tacke, i, tacka('rame', 'desna'))),
    sredina(uzmi(tacke, i, tacka('kuk', 'leva')), uzmi(tacke, i, tacka('kuk', 'desna'))),
  );

/** Ono što služi kao mera za pojedinačne slike. Važi za ceo snimak ili za jedan šut. */
export interface Osobine {
  /** Uobičajena dužina trupa, u pikselima. */
  trup: number;
  /** Uobičajen razmak ramena dok su ruke spuštene, jer se sa podignutim rukama smanji za oko petinu. */
  ramena: number;
  /** Dužina potkolenice dok noga stoji pravo. */
  potkolenica: number;
  /** Spreda se ramena vide široko, sa strane se preklapaju. */
  pogled: Pogled;
  /** 1 ako igrač gleda udesno na slici, −1 ako gleda ulevo. Važi za snimak sa strane. */
  smer: 1 | -1;
  /**
   * Za koliko stepeni su na slici nagnute stvari koje stoje uspravno, jer telefon nije stajao pravo.
   * Pozitivno je vrhom udesno. Null kad se ne zna.
   */
  nagib: number | null;
}

/** `uzima` bira slike koje se računaju. */
export function osobine(tacke: Float32Array, brojSlika: number, uzima = (_: number) => true): Osobine | null {
  const trup: number[] = [];
  const ramena: number[] = [];
  const spustene: number[] = [];
  const potkolenica: number[] = [];
  const smer: number[] = [];
  for (let i = 0; i < brojSlika; i++) {
    if (!imaTelo(tacke, i) || !uzima(i)) continue;
    const t = (d: Deo, s: Strana) => uzmi(tacke, i, tacka(d, s));
    trup.push(duzinaTrupa(tacke, i));
    ramena.push(Math.abs(t('rame', 'leva').x - t('rame', 'desna').x));
    if (rukeDole(tacke, i)) spustene.push(ramena.at(-1)!);
    potkolenica.push(sredina(t('clanak', 'leva'), t('clanak', 'desna')).y - sredina(t('koleno', 'leva'), t('koleno', 'desna')).y);
    smer.push(uzmi(tacke, i, NOS).x - (t('uho', 'leva').x + t('uho', 'desna').x) / 2);
  }
  if (!trup.length) return null;
  const o = { trup: medijana(trup), ramena: medijana(spustene.length ? spustene : ramena) };
  // Kad igrač priđe kameri, na slici je veći, pa se te slike ne računaju.
  const uspravne = potkolenica.filter((_, k) => Math.abs(trup[k]! / o.trup - 1) <= ISTA_VELICINA).sort((a, b) => a - b);
  return {
    ...o,
    // U čučnju je kraća, a slučajna greška je na nekoj slici produži, pa se ne uzima ni srednja ni najveća.
    potkolenica: uspravne[Math.floor(0.9 * (uspravne.length - 1))]!,
    // Na probnim snimcima je odnos sa strane oko 0,07, a spreda oko 0,55.
    pogled: o.ramena / o.trup > 0.3 ? 'spreda' : 'strana',
    smer: medijana(smer) < 0 ? -1 : 1,
    nagib: null,
  };
}

const rukeDole = (tacke: Float32Array, i: number) =>
  STRANE.every((s) => uzmi(tacke, i, tacka('saka', s)).y > uzmi(tacke, i, tacka('rame', s)).y);

/** Uobičajena vrednost između dva vremena, na slikama na kojima ima tela. NaN kad takvih nema. */
function uobicajeno(p: Pokret, od: number, doo: number, vrednost: (slika: number) => number | null): number {
  return medijana(slikeIzmedju(p, od, doo).filter((i) => imaTelo(p.tacke, i)).flatMap((i) => vrednost(i) ?? []));
}

/**
 * Osobine za sekundu pre i posle datog vremena. Kad igrač priđe kameri, na slici je veći.
 * Trup se i dok igrač stoji na mestu skrati ili produži do 12%, od čučnja i podignutih ruku, pa se to ne računa.
 */
export function osobineOko(p: Pokret, vreme: number, o: Osobine): Osobine {
  const odnos = uobicajeno(p, vreme - 1, vreme + 1, (i) => duzinaTrupa(p.tacke, i)) / o.trup;
  return Math.abs(odnos - 1) > 0.13 ? { ...o, trup: o.trup * odnos, ramena: o.ramena * odnos } : o;
}

/** Podignute ruke podignu i ramena, pa je trup dok se šutira spreda na slici ovoliko puta duži nego inače. */
const TRUP_U_SUTU: Record<Pogled, number> = { strana: 1, spreda: 1.07 };
/** Od šuta do šuta sa istog mesta trup se na slici razlikuje do 4%, a ramena do 5%. Više od ovoga je druga udaljenost. */
const ISTA_VELICINA = 0.08;

/** Osobine za jedan šut, jer igrač ne šutira uvek sa iste udaljenosti od kamere. Gleda se od 0,8 s pre do 0,6 s posle izbačaja. */
export function osobineSuta(p: Pokret, { doo }: { doo: number }, o: Osobine): Osobine {
  const kraj = sekunda(p, doo);
  const trup = uobicajeno(p, kraj - 1.4, kraj, (i) => duzinaTrupa(p.tacke, i)) / TRUP_U_SUTU[o.pogled];
  const ramena = uobicajeno(p, kraj - 1.4, kraj, (i) =>
    rukeDole(p.tacke, i) ? Math.abs(uzmi(p.tacke, i, tacka('rame', 'leva')).x - uzmi(p.tacke, i, tacka('rame', 'desna')).x) : null);
  const drugo = (a: number, b: number) => Math.abs(a / b - 1) > ISTA_VELICINA;
  const nov = { ...o };
  if (drugo(trup, o.trup)) {
    nov.trup = trup;
    nov.ramena *= trup / o.trup;
    nov.potkolenica *= trup / o.trup;
  }
  if (o.pogled === 'spreda' && drugo(ramena, nov.ramena)) nov.ramena = ramena;
  return nov;
}

/**
 * Da li je gornji deo skeleta na ovoj slici uopšte moguć. Noge su tačne i kad nije: na probnim
 * snimcima se tada pomere 5 piksela, isto koliko i na dobrim slikama.
 */
export function skeletMoguc(tacke: Float32Array, slika: number, o: Osobine): boolean {
  return imaTelo(tacke, slika) && Math.abs(duzinaTrupa(tacke, slika) / o.trup - 1) <= NAJVECA_PROMENA_TRUPA;
}

interface Slika {
  glavna: (d: Deo) => T;
  pomocna: (d: Deo) => T;
  /** Oko sa strane šuterske ruke. */
  oko: T;
  /** Sredina slike, tačka u koju kamera gleda, i žižna daljina u pikselima. */
  sredinaSlike: T;
  zizna: number;
  o: Osobine;
  /** 1 ako je šuterska ruka na desnoj strani slike. Spreda je desna ruka na levoj strani slike. */
  stranaGlavne: 1 | -1;
}

export interface Mera {
  id: string;
  naziv: Dvojezicno;
  objasnjenje: Dvojezicno;
  racunaj: (s: Slika) => { v: number; koristi: T[] };
  ispis: (v: number) => string;
}

/** Gde bi tačka bila da je telefon stajao pravo. Okreće se cela slika, pa je svejedno oko koje tačke. */
function ispravi(t: T, nagib: number): T {
  const s = Math.sin(nagib / STEPEN);
  const c = Math.cos(nagib / STEPEN);
  return { x: t.x * c + t.y * s, y: t.y * c - t.x * s, v: t.v };
}

/**
 * Za koliki deo udaljenosti od telefona su savijena kolena bliža od članaka. Toliko na slici izgledaju razmaknutija
 * nego što jesu. Vidi se po tome što je potkolenica kraća nego kad noga stoji pravo. Računa se kao da telefon gleda
 * vodoravno, a sve je u žižnim daljinama: `koleno` od sredine slike naniže, `duzina` od kolena do članka.
 */
export function kolenaBliza(koleno: number, duzina: number, potkolenica: number): number {
  const k = 1 + koleno * koleno;
  return Math.max(0, (Math.sqrt(Math.max(0, potkolenica * potkolenica * k - duzina * duzina)) - duzina * koleno) / k);
}

const stepeni = (v: number) => `${broj(Math.abs(v))}°`;
/** Dok ruka visi, otklon podlaktice ne govori ništa o šutu. */
const podlaktica = (ispis: Mera['ispis']): Mera['ispis'] => (v) =>
  Math.abs(v) > 90 ? tr('šaka je ispod lakta', 'the hand is below the elbow') : ispis(v);
/** Ugao sa smerom, a „pravo“ kad je razlika manja od onoga što merenje može da vidi. */
export const saSmerom = (plus: Dvojezicno, minus: Dvojezicno) => (v: number) =>
  Math.abs(v) < 1 ? tr('pravo', 'straight') : `${stepeni(v)} ${tr(v > 0 ? plus : minus)}`;

const KA_GLAVI: Dvojezicno = { sr: 'ka glavi', en: 'toward the head' };
export const KA_KOSU: Dvojezicno = { sr: 'ka košu', en: 'toward the basket' };
export const KA_SUTERSKOJ: Dvojezicno = { sr: 'ka šuterskoj ruci', en: 'toward the shooting hand' };
export const KA_POMOCNOJ: Dvojezicno = { sr: 'ka pomoćnoj ruci', en: 'toward the guide hand' };
export const NAPRED: Dvojezicno = { sr: 'napred', en: 'forward' };
export const NAZAD: Dvojezicno = { sr: 'nazad', en: 'backward' };

/** Položaj u širinama ramena. Manje od 0,05 je kod odrasle osobe oko 1,5 cm, a toliko merenje ne vidi. */
const uSirinamaRamena = (plus: Dvojezicno, minus: Dvojezicno) => (v: number) =>
  Math.abs(v) < 0.05
    ? tr('pravo', 'straight')
    : `${broj(Math.abs(v), 2)} ${tr('širine ramena', 'shoulder widths')} ${tr(v > 0 ? plus : minus)}`;

const NAGIB_U_STRANU = saSmerom(KA_SUTERSKOJ, KA_POMOCNOJ);
const OD_LOPTE = saSmerom({ sr: 'od lopte', en: 'away from the ball' }, { sr: 'ka lopti', en: 'toward the ball' });
const OD_USPRAVNOG: Dvojezicno = { sr: 'Otklon od uspravnog položaja.', en: 'Lean away from vertical.' };

const SA_STRANE: Mera[] = [
  {
    id: 'koleno',
    naziv: { sr: 'Koleno', en: 'Knee' },
    objasnjenje: {
      sr: '180° je ispružena noga. Što je broj manji, koleno je više savijeno.',
      en: '180° is a straight leg. The smaller the number, the more the knee is bent.',
    },
    racunaj: ({ glavna: g }) => {
      const k = [g('kuk'), g('koleno'), g('clanak')] as const;
      return { v: ugao(...k), koristi: [...k] };
    },
    ispis: stepeni,
  },
  {
    id: 'lakat',
    naziv: { sr: 'Lakat', en: 'Elbow' },
    objasnjenje: {
      sr: '180° je ispružena ruka. Kad je ruka jako savijena, prava vrednost je manja, na probnim snimcima za oko 13°.',
      en: '180° is a straight arm. When the arm is bent a lot, the true value is smaller, by about 13° on our test clips.',
    },
    racunaj: ({ glavna: g }) => {
      const k = [g('rame'), g('lakat'), g('saka')] as const;
      return { v: ugao(...k), koristi: [...k] };
    },
    ispis: stepeni,
  },
  {
    id: 'podlaktica',
    naziv: { sr: 'Podlaktica', en: 'Forearm' },
    objasnjenje: OD_USPRAVNOG,
    racunaj: ({ glavna: g, o }) => ({
      v: odVertikale(g('lakat'), g('saka')) * o.smer,
      koristi: [g('lakat'), g('saka')],
    }),
    ispis: podlaktica(saSmerom(KA_KOSU, KA_GLAVI)),
  },
  {
    id: 'trup',
    naziv: { sr: 'Trup', en: 'Trunk' },
    objasnjenje: OD_USPRAVNOG,
    racunaj: ({ glavna: g, o }) => ({
      v: odVertikale(g('kuk'), g('rame')) * o.smer,
      koristi: [g('kuk'), g('rame')],
    }),
    ispis: saSmerom(NAPRED, NAZAD),
  },
  {
    id: 'glava',
    naziv: { sr: 'Glava', en: 'Head' },
    objasnjenje: {
      sr: 'Nagib glave. „Pravo“ je kad se gleda pravo ispred sebe. Računa se po liniji od uha do oka.',
      en: 'Tilt of the head. “Straight” is looking straight ahead. It is worked out from the line between the ear and the eye.',
    },
    racunaj: ({ glavna: g, oko, o }) => {
      const uho = g('uho');
      return { v: Math.atan2(uho.y - oko.y, (oko.x - uho.x) * o.smer) * STEPEN - OKO_IZNAD_UHA, koristi: [uho, oko] };
    },
    ispis: saSmerom({ sr: 'nagore', en: 'up' }, { sr: 'nadole', en: 'down' }),
  },
];

const SPREDA: Mera[] = [
  {
    id: 'podlaktica-bocno',
    naziv: { sr: 'Podlaktica šuterske ruke', en: 'Shooting forearm' },
    objasnjenje: {
      sr: 'Koliko podlaktica ide u stranu, od lakta do šake.',
      en: 'How far the forearm leans to the side, from the elbow to the hand.',
    },
    racunaj: ({ glavna: g, stranaGlavne }) => ({
      v: odVertikale(g('lakat'), g('saka')) * stranaGlavne,
      koristi: [g('lakat'), g('saka')],
    }),
    ispis: podlaktica(saSmerom({ sr: 'od glave', en: 'away from the head' }, KA_GLAVI)),
  },
  {
    id: 'lakat-bocno',
    naziv: { sr: 'Lakat šuterske ruke', en: 'Shooting elbow' },
    objasnjenje: {
      sr: 'Koliko je lakat u stranu od linije ramena. „Pravo“ znači da je u liniji ramena.',
      en: 'How far the elbow is to the side of the shoulder line. “Straight” means it is in line with the shoulder.',
    },
    racunaj: ({ glavna: g, stranaGlavne, o }) => ({
      v: ((g('lakat').x - g('rame').x) * stranaGlavne) / o.ramena,
      koristi: [g('lakat'), g('rame')],
    }),
    ispis: uSirinamaRamena({ sr: 'u stranu', en: 'out to the side' }, KA_GLAVI),
  },
  {
    id: 'pomocna-saka',
    naziv: { sr: 'Pomoćna šaka', en: 'Guide hand' },
    objasnjenje: {
      sr: 'Kuda su okrenuti prsti pomoćne ruke. „Pravo“ je pravo naviše.',
      en: 'Where the fingers of the guide hand point. “Straight” is straight up.',
    },
    racunaj: ({ pomocna: p, stranaGlavne }) => {
      const prsti = sredina(p('prsti'), p('mali'));
      return { v: -odVertikale(p('saka'), prsti) * stranaGlavne, koristi: [p('saka'), prsti] };
    },
    ispis: (v) => (Math.abs(v) > 90 ? tr('prsti su nadole', 'the fingers point down') : OD_LOPTE(v)),
  },
  {
    id: 'kolena',
    naziv: { sr: 'Kolena', en: 'Knees' },
    objasnjenje: {
      sr: 'Razmak kolena podeljen razmakom članaka. 1 znači koleno iznad članka, manje od 1 da idu ka unutra.',
      en: 'Distance between the knees divided by the distance between the ankles. 1 means each knee is above its ankle, less than 1 means the knees go inward.',
    },
    racunaj: ({ glavna: g, pomocna: p, sredinaSlike, zizna, o }) => {
      const k = [g('koleno'), p('koleno'), g('clanak'), p('clanak')] as const;
      const clanci = k[2].x - k[3].x;
      const koleno = sredina(k[0], k[1]).y;
      const bliza = kolenaBliza((koleno - sredinaSlike.y) / zizna, (sredina(k[2], k[3]).y - koleno) / zizna, o.potkolenica / zizna);
      // Kad su stopala skoro spojena, količnik ne govori ništa.
      return { v: Math.abs(clanci) < o.trup * 0.15 ? NaN : ((1 - bliza) * (k[0].x - k[1].x)) / clanci, koristi: [...k] };
    },
    ispis: (v) => broj(v, 2),
  },
  {
    id: 'stav',
    naziv: { sr: 'Širina stava', en: 'Stance width' },
    objasnjenje: {
      sr: 'Razmak članaka podeljen razmakom ramena. 1 znači stopala u širini ramena.',
      en: 'Distance between the ankles divided by the distance between the shoulders. 1 means the feet are shoulder-width apart.',
    },
    racunaj: ({ glavna: g, pomocna: p, o }) => {
      const k = [g('clanak'), p('clanak')] as const;
      return { v: Math.abs(k[0].x - k[1].x) / o.ramena, koristi: [...k] };
    },
    ispis: (v) => broj(v, 2),
  },
  {
    id: 'trup-bocno',
    naziv: { sr: 'Trup', en: 'Trunk' },
    objasnjenje: { sr: 'Nagib u stranu.', en: 'Lean to the side.' },
    racunaj: ({ glavna: g, pomocna: p, stranaGlavne }) => {
      const kuk = sredina(g('kuk'), p('kuk'));
      const rame = sredina(g('rame'), p('rame'));
      return { v: odVertikale(kuk, rame) * stranaGlavne, koristi: [kuk, rame] };
    },
    ispis: NAGIB_U_STRANU,
  },
  {
    id: 'glava-bocno',
    naziv: { sr: 'Glava', en: 'Head' },
    objasnjenje: { sr: 'Nagib u stranu.', en: 'Tilt to the side.' },
    racunaj: ({ glavna: g, pomocna: p, stranaGlavne }) => {
      const uhoG = g('uho');
      const uhoP = p('uho');
      return {
        v: Math.atan2(uhoG.y - uhoP.y, (uhoG.x - uhoP.x) * stranaGlavne) * STEPEN,
        koristi: [uhoG, uhoP],
      };
    },
    ispis: NAGIB_U_STRANU,
  },
];

export const MERE: Record<Pogled, Mera[]> = { strana: SA_STRANE, spreda: SPREDA };

/** Vrednost mere na jednoj slici, sa uračunatim nagibom telefona, ili null kad ne može pouzdano da se izmeri. */
export function izmeri(
  mera: Mera, p: Pick<Pokret, 'tacke' | 'sirina' | 'visina'>, slika: number, ruka: Strana, o: Osobine,
): number | null {
  const uspravno = (redniBroj: number) => ispravi(uzmi(p.tacke, slika, redniBroj), o.nagib ?? 0);
  const { v, koristi } = mera.racunaj({
    glavna: (d) => uspravno(tacka(d, ruka)),
    pomocna: (d) => uspravno(tacka(d, druga(ruka))),
    oko: uspravno(OKO[ruka]),
    sredinaSlike: ispravi({ x: p.sirina / 2, y: p.visina / 2, v: 1 }, o.nagib ?? 0),
    zizna: ZIZNA * Math.max(p.sirina, p.visina),
    o,
    stranaGlavne: ruka === 'desna' ? -1 : 1,
  });
  return koristi.every((t) => t.v >= NAJMANJA_VIDLJIVOST) && Number.isFinite(v) ? v : null;
}
