/**
 * Jedan broj po šutu za svaku meru, uzet u trenutku u kome nešto znači, i orijentir uz njega.
 * Odakle je svaki orijentir i zašto ga neke mere nemaju: docs/struka.md, odeljak 2.
 */
import { broj } from '../izvestaj.ts';
import type { Dokaz } from '../izvori.ts';
import { ugaoLeta } from './lopta.ts';
import type { Skok, Vrsta } from './skok.ts';
import { type Sut, type Trenuci, visinaSake } from './sutevi.ts';
import { druga, type Let, medijana, type Pokret, sekunda, type Strana, tacka, uzmi } from './tacke.ts';
import { izmeri, MERE, type Osobine, type Pogled, saSmerom } from './uglovi.ts';

export interface Orijentir {
  tekst: string;
  /** Od i do na skali, a bez granice je beskonačno. Nema je kad izvori ne daju broj. */
  zona?: [number, number];
  izvori: number[];
  dokaz: Dokaz;
}

export interface MeraSuta {
  id: string;
  naziv: string;
  objasnjenje: string;
  orijentir?: Orijentir;
  /** Najmanja i najveća vrednost na prikazu, i šta znače njegovi krajevi. */
  osa: [number, number];
  krajevi: [string, string];
  /** Za koliko prosek može da bude pogrešan, i koliko merenje samo šeta od šuta do šuta: docs/struka.md, odeljak 5. */
  greska: number;
  sum: number;
  /** Šta piše kad nije izmereno. */
  nema?: string;
  /** Prikazuje se samo za skok šut i šut iz kretanja. */
  uSkoku?: true;
  ispis: (v: number) => string;
  racunaj: (s: Slucaj) => number | null;
}

/** Jedan šut sa nađenim trenucima. */
interface Slucaj {
  p: Pokret;
  sut: Sut;
  dizanje: number | null;
  cucanj: number | null;
  izbacaj: number;
  skok: Skok | null;
  ruka: Strana;
  o: Osobine;
  pogled: Pogled;
}

const naSlici = (id: string, s: Slucaj, slika: number) =>
  izmeri(MERE[s.pogled].find((m) => m.id === id)!, s.p, slika, s.ruka, s.o);

/** Sve izmerene vrednosti između dva vremena, u sekundama od izbačaja. */
function uVremenu(s: Slucaj, od: number, doo: number, vrednost: (slika: number) => number | null): number[] {
  const t = sekunda(s.p, s.izbacaj);
  const v: number[] = [];
  for (let i = s.sut.od; i <= s.sut.doo; i++) {
    const r = sekunda(s.p, i) - t;
    if (r < od || r > doo) continue;
    const x = vrednost(i);
    if (x !== null) v.push(x);
  }
  return v;
}

const izmedju = (id: string, s: Slucaj, od: number, doo: number) => uVremenu(s, od, doo, (i) => naSlici(id, s, i));

const iliNista = (v: number) => (Number.isFinite(v) ? v : null);

/** Uobičajena okrenutost dlana pomoćne ruke. Kad je šaka nađena na manje od tri slike, ne zna se. */
function dlan(s: Slucaj, od: number, doo: number): number | null {
  const { saka } = s.p;
  // Šaka je merena pre nego što je korisnik promenio glavnu ruku.
  if (saka?.strana !== druga(s.ruka)) return null;
  const v = uVremenu(s, od, doo, (i) => iliNista(saka.dlan[i]!));
  return v.length < 3 ? null : medijana(v);
}

/** Uobičajena vrednost oko jednog trenutka, ±50 ms. */
function oko(id: string, s: Slucaj, slika: number | null): number | null {
  if (slika === null) return null;
  const t = sekunda(s.p, slika) - sekunda(s.p, s.izbacaj);
  return iliNista(medijana(izmedju(id, s, t - 0.05, t + 0.05)));
}

/** Koliko dugo posle izbačaja šaka ostaje visoko. Kad se snimak završi pre toga, ne zna se. */
function rukaGore({ p, sut, izbacaj, ruka, o }: Slucaj): number | null {
  const t = sekunda(p, izbacaj);
  let vrh = -Infinity;
  for (let i = izbacaj; i < p.vremena.length; i++) {
    const v = visinaSake(p, i, ruka, o);
    if (!Number.isFinite(v)) continue;
    if (i <= sut.doo) vrh = Math.max(vrh, v);
    if (v < vrh - 0.25) return sekunda(p, i) - t;
  }
  return null;
}

/**
 * Pomoćna ruka stane dok lopta i glavna ruka idu dalje naviše. Trenutak kad je glavna pretekne se na deset
 * ručno obeleženih šuteva razlikuje najviše 0,015 s od trenutka kad pomoćna ruka pusti loptu.
 */
function pomocnaPusta({ p, sut, izbacaj, ruka, o }: Slucaj): number | null {
  const razlika = (i: number) =>
    (uzmi(p.tacke, i, tacka('saka', druga(ruka))).y - uzmi(p.tacke, i, tacka('saka', ruka)).y) / o.trup;
  const t = sekunda(p, izbacaj);
  let posle: { t: number; v: number } | null = null;
  for (let i = izbacaj; i >= sut.od && t - sekunda(p, i) < 0.3; i--) {
    const v = razlika(i);
    if (!Number.isFinite(v)) continue;
    const ovde = { t: sekunda(p, i), v };
    if (v < 0.02) return posle ? t - (ovde.t + ((posle.t - ovde.t) * (0.02 - v)) / (posle.v - v)) : 0;
    posle = ovde;
  }
  return null;
}

/** Let lopte nađen za ovaj šut. */
export const letSuta = (p: Pokret, sut: Sut): Let | undefined =>
  p.lopta?.find((l) => l.t >= sekunda(p, sut.od) - 1e-6 && l.t <= sekunda(p, sut.doo) + 1e-6);

/**
 * Pod kojim uglom lopta napušta šaku. Nagib telefona samo zakrene celu putanju, pa se na kraju doda.
 * Kad je izbačaj ručno pomeren daleko od nađenog, putanja više ne kaže ništa o tom trenutku.
 */
function ugaoIzbacaja({ p, sut, izbacaj, o }: Slucaj): number | null {
  const l = letSuta(p, sut);
  const t = sekunda(p, izbacaj);
  if (!l || Math.abs(t - l.t) > 0.1) return null;
  return ugaoLeta(l, t, o.smer) + (o.nagib ?? 0) * o.smer;
}

const ispis = (pogled: Pogled, id: string) => MERE[pogled].find((m) => m.id === id)!.ispis;
const sekundi = (v: number) => `${broj(v, 2)} s`;

const RUKA_GORE: MeraSuta = {
  id: 'ruka-gore',
  naziv: 'Ruka ostaje gore',
  objasnjenje:
    'Koliko dugo posle izbačaja šaka ostane visoko. Treneri savetuju da ostane gore dok lopta ne stigne do koša, a to je sa slobodnih bacanja oko 0,9 s. Ako se snimak završi pre nego što se ruka spusti, ovo ne može da se izmeri.',
  orijentir: { tekst: 'dok lopta ne stigne do koša, oko 0,9 s', zona: [0.9, Infinity], izvori: [10, 17], dokaz: 'treneri' },
  osa: [0, 2],
  krajevi: ['kraće', 'duže'],
  greska: 0.1,
  sum: 0.1,
  // Posle šuta se gleda samo svaka desetinka sekunde, pa više decimala ne bi bilo istina.
  ispis: (v) => `${broj(v, 1)} s`,
  racunaj: rukaGore,
};

const UGAO_LOPTE: MeraSuta = {
  id: 'ugao-lopte',
  naziv: 'Ugao izbačaja lopte',
  objasnjenje:
    'Pod kojim uglom lopta napušta šaku: 0° je vodoravno, 90° pravo naviše. Ravna lopta ima manji otvor obruča kroz koji može da prođe, a izbliza se šutira strmije. Izvori se ne slažu: treneri savetuju 45–60°, simulacija slobodnih bacanja daje 52°, a iskusni odrasli su u jednom istraživanju izbacivali pod 66–79°. Ako broja nema, lopta je najčešće prebrzo izašla iz kadra. Kad snimaš sa strane, ostavi bar 1 m praznog iznad ispružene ruke.',
  orijentir: { tekst: '45–60°, a sa slobodnih bacanja oko 52°', zona: [45, 60], izvori: [20, 9, 28], dokaz: 'slabo' },
  osa: [30, 90],
  krajevi: ['ravno', 'strmo'],
  greska: 3,
  sum: 1.5,
  nema: 'lopta se nije dovoljno videla',
  ispis: (v) => `${broj(v)}°`,
  racunaj: ugaoIzbacaja,
};

/** Od ove udaljenosti bliže se šutira primetno strmije. */
const BLIZU = 4;

const NEPROVERENO = 'Skok za sada nije proveren na pravim snimcima, pa prvih nekoliko puta uporedi broj sa onim što vidiš.';
const BEZ_SKOKA = 'skok nije nađen';

const VISINA_SKOKA: MeraSuta = {
  id: 'visina-skoka',
  naziv: 'Visina skoka',
  objasnjenje: `Računa se iz vremena koje stopala provedu u vazduhu. Nije ocena: u radu sa profesionalcima bolji i slabiji šuteri su pri izbačaju bili jednako visoko od poda. Važno je da je svaki put slično. ${NEPROVERENO}`,
  osa: [0, 0.6],
  krajevi: ['niže', 'više'],
  greska: 0.03,
  sum: 0.02,
  nema: BEZ_SKOKA,
  uSkoku: true,
  ispis: (v) => `${broj(100 * v)} cm`,
  racunaj: ({ skok }) => skok && skok.visina,
};

/** Mesto doskoka u odnosu na mesto odraza. */
const uStopalima = (plus: string, minus: string) => (v: number) =>
  Math.abs(v) < 0.15 ? 'na istom mestu' : `${broj(Math.abs(v), 1)} stopala ${v > 0 ? plus : minus}`;

const SA_STRANE: MeraSuta[] = [
  UGAO_LOPTE,
  {
    id: 'glava-dizanje',
    naziv: 'Glava kad lopta krene gore',
    objasnjenje:
      'Glava treba da je okrenuta ka košu, a ne ka lopti. U istraživanju su vrhunski igrači više pogađali kad su ranije i duže gledali u obruč. Obruč je iznad očiju: oko 20° sa slobodnih bacanja, a do 30° sa 3 m. Kamera vidi glavu, ali ne i kuda gledaju oči. Broj može da bude i do 10° manji od pravog.',
    orijentir: { tekst: 'ka košu, pravo ili do 30° nagore', zona: [0, 30], izvori: [16, 9], dokaz: 'slabo' },
    osa: [-60, 60],
    krajevi: ['nadole', 'nagore'],
    greska: 8,
    sum: 1.5,
    ispis: ispis('strana', 'glava'),
    racunaj: (s) => oko('glava', s, s.dizanje),
  },
  {
    id: 'koleno-cucanj',
    naziv: 'Koleno u najdubljem čučnju',
    objasnjenje: '180° je ispružena noga, a manji broj je dublji čučanj. U orijentiru je bilo oko dve trećine odraslih iz navedenih radova.',
    orijentir: { tekst: '100–125°', zona: [100, 125], izvori: [3, 4], dokaz: 'slabo' },
    osa: [60, 180],
    krajevi: ['dublje', 'pliće'],
    greska: 3,
    sum: 2,
    ispis: ispis('strana', 'koleno'),
    racunaj: (s) => (s.cucanj === null ? null : naSlici('koleno', s, s.cucanj)),
  },
  {
    id: 'lakat-posle',
    naziv: 'Lakat posle izbačaja',
    objasnjenje:
      'Najviše što se ruka ispruži, 180° je potpuno prava. Odrasli u radu su pri samom izbačaju imali oko 160°, a posle toga se ruka još malo ispruži.',
    orijentir: { tekst: '160° ili više', zona: [160, 180], izvori: [4], dokaz: 'slabo' },
    osa: [100, 180],
    krajevi: ['savijen', 'ispružen'],
    greska: 3,
    sum: 2,
    ispis: ispis('strana', 'lakat'),
    racunaj: (s) => iliNista(Math.max(...izmedju('lakat', s, 0, 0.25))),
  },
  {
    id: 'trup-izbacaj',
    naziv: 'Trup pri izbačaju',
    objasnjenje:
      'Otklon od uspravnog položaja. Odrasli u radu su pri izbačaju bili skoro uspravni. Nagib telefona menja ovaj broj, pa ga aplikacija oduzme kad može da ga vidi: pogledaj „Nagib telefona“.',
    orijentir: { tekst: 'skoro uspravno, do 5°', zona: [-5, 5], izvori: [4], dokaz: 'srednje' },
    osa: [-30, 30],
    krajevi: ['nazad', 'napred'],
    greska: 3,
    sum: 1.5,
    ispis: ispis('strana', 'trup'),
    racunaj: (s) => naSlici('trup', s, s.izbacaj),
  },
  {
    id: 'ritam',
    naziv: 'Od čučnja do izbačaja',
    objasnjenje: 'Vreme od najdubljeg čučnja do izbačaja. Važno je da je svaki put slično.',
    osa: [0, 0.6],
    krajevi: ['brže', 'sporije'],
    greska: 0.03,
    sum: 0.02,
    ispis: sekundi,
    racunaj: ({ p, izbacaj, cucanj }) => (cucanj === null ? null : sekunda(p, izbacaj) - sekunda(p, cucanj)),
  },
  {
    id: 'izbacaj-skok',
    naziv: 'Izbačaj i vrh skoka',
    objasnjenje: `Koliko pre ili posle najviše tačke skoka lopta napusti šaku. Treneri traže da to bude na vrhu ili malo pre njega, pogotovo izdaleka. Iskusni odrasli su u jednom istraživanju sa 6,4 m izbacivali oko 0,1 s pre vrha, a sa 2,8 m malo posle njega. ${NEPROVERENO}`,
    orijentir: { tekst: 'na vrhu skoka ili malo pre njega', zona: [-0.15, 0.05], izvori: [33, 29], dokaz: 'slabo' },
    osa: [-0.3, 0.3],
    krajevi: ['pre vrha', 'posle'],
    greska: 0.03,
    sum: 0.02,
    nema: BEZ_SKOKA,
    uSkoku: true,
    ispis: (v) => (Math.abs(v) < 0.015 ? 'na vrhu skoka' : `${sekundi(Math.abs(v))} ${v < 0 ? 'pre vrha' : 'posle vrha'}`),
    racunaj: ({ p, izbacaj, skok }) => skok && sekunda(p, izbacaj) - skok.vrh,
  },
  {
    id: 'doskok',
    naziv: 'Mesto doskoka',
    objasnjenje: `Gde stopala dodirnu pod posle šuta, u odnosu na mesto odraza, mereno dužinom stopala. Treneri traže skok pravo naviše i doskok na isto mesto, a izdaleka može i malo napred. Iskusni odrasli se u jednom istraživanju pomere napred oko jednog stopala. Kad je doskok svaki put na drugom mestu, treneri u tome vide slabu ravnotežu. ${NEPROVERENO}`,
    orijentir: { tekst: 'na istom mestu ili malo napred, do jednog i po stopala', zona: [-0.3, 1.5], izvori: [8, 33, 34, 29], dokaz: 'treneri' },
    osa: [-2, 2],
    krajevi: ['nazad', 'napred'],
    greska: 0.2,
    sum: 0.1,
    nema: BEZ_SKOKA,
    uSkoku: true,
    ispis: uStopalima('napred', 'nazad'),
    racunaj: ({ skok, o }) => (skok?.pomak == null ? null : skok.pomak * o.smer),
  },
  VISINA_SKOKA,
  RUKA_GORE,
];

const SPREDA: MeraSuta[] = [
  {
    id: 'podlaktica-pre',
    naziv: 'Podlaktica dok se lopta diže',
    objasnjenje:
      'Koliko podlaktica ide u stranu, od lakta do šake, oko četvrt sekunde pre izbačaja. Radovi daju proseke od 8° do 35°, pa nema orijentira.',
    osa: [-60, 60],
    krajevi: ['ka glavi', 'od glave'],
    greska: 4,
    sum: 2,
    ispis: ispis('spreda', 'podlaktica-bocno'),
    racunaj: (s) => iliNista(medijana(izmedju('podlaktica-bocno', s, -0.35, -0.12).filter((v) => Math.abs(v) < 90))),
  },
  {
    id: 'podlaktica-izbacaj',
    naziv: 'Podlaktica pri izbačaju',
    objasnjenje: 'Koliko podlaktica ide u stranu, od lakta do šake, kad lopta napušta šaku.',
    osa: [-60, 60],
    krajevi: ['ka glavi', 'od glave'],
    greska: 4,
    sum: 1.5,
    ispis: ispis('spreda', 'podlaktica-bocno'),
    racunaj: (s) => iliNista(medijana(izmedju('podlaktica-bocno', s, -0.02, 0.02))),
  },
  {
    id: 'pomocna-na-lopti',
    naziv: 'Pomoćna šaka na lopti',
    objasnjenje:
      'Kako je okrenut dlan neposredno pre nego što pomoćna ruka pusti loptu. „Pravo“ je tačno sa strane lopte, kako treneri savetuju. „Ispred lopte“ znači da je šaka prešla na stranu ka košu. Lopta zaklanja deo šake, pa broj može da pogreši i do 20°. Telefon mora da stoji tačno ispred igrača: ako stoji ukoso, broj se pomeri za toliko stepeni.',
    orijentir: { tekst: 'sa strane lopte, do 30°', zona: [-30, 30], izvori: [18, 26], dokaz: 'treneri' },
    osa: [-90, 90],
    krajevi: ['ispred', 'iza'],
    greska: 8,
    sum: 5,
    ispis: saSmerom('iza lopte', 'ispred lopte'),
    racunaj: (s) => dlan(s, -0.25, -0.1),
  },
  {
    id: 'pomocna-pusta',
    naziv: 'Pomoćna ruka pušta loptu',
    objasnjenje:
      'Pomoćna ruka samo pridržava loptu sa strane i ostaje na njoj do samog izbačaja, a ne gura je. Treneri za to ne daju broj. Kad obe ruke idu gore do kraja, piše „tek pri izbačaju“, i tada pogledaj da li pomoćna gura. Računa se iz pokreta ruku, jer se lopta prati samo na snimku sa strane.',
    orijentir: { tekst: 'tik pre izbačaja', izvori: [18, 20], dokaz: 'treneri' },
    osa: [0, 0.2],
    krajevi: ['kasnije', 'ranije'],
    greska: 0.015,
    sum: 0.01,
    ispis: (v) => (v < 0.005 ? 'tek pri izbačaju' : `${sekundi(v)} pre izbačaja`),
    racunaj: pomocnaPusta,
  },
  {
    id: 'pomocna-dlan-posle',
    naziv: 'Dlan pomoćne ruke posle izbačaja',
    objasnjenje:
      'Kuda je okrenut dlan u prve dve desetinke sekunde posle izbačaja. Treba da ostane okrenut u stranu, ka mestu gde je bila lopta. Kad se okrene ka košu, treneri kažu da je palac verovatno gurnuo loptu. Broj obično pogreši oko 10°, a ponekad i 20°.',
    orijentir: { tekst: 'u stranu, do 30°', zona: [-30, 30], izvori: [22, 23], dokaz: 'treneri' },
    osa: [-90, 90],
    krajevi: ['od koša', 'ka košu'],
    greska: 10,
    sum: 7,
    ispis: saSmerom('ka košu', 'od koša'),
    racunaj: (s) => dlan(s, 0, 0.2),
  },
  {
    id: 'pomocna-saka-posle',
    naziv: 'Prsti pomoćne ruke posle izbačaja',
    objasnjenje:
      'Kuda su okrenuti prsti u prvoj desetinki sekunde posle izbačaja. Treneri kažu da šaka ostaje ravna, sa prstima naviše. Prsti ne moraju da budu skupljeni. Da li su ispruženi i da li palac gura loptu ne merimo dovoljno pouzdano, pa za to nema broja. Pogledaj dugmetom „Uvećaj pomoćnu šaku“.',
    orijentir: { tekst: 'prsti naviše, do 30° u stranu', zona: [-30, 30], izvori: [18, 19, 25], dokaz: 'treneri' },
    osa: [-90, 90],
    krajevi: ['ka lopti', 'od lopte'],
    greska: 11,
    sum: 3,
    ispis: ispis('spreda', 'pomocna-saka'),
    racunaj: (s) => iliNista(medijana(izmedju('pomocna-saka', s, 0, 0.12))),
  },
  {
    id: 'kolena-cucanj',
    naziv: 'Kolena u čučnju',
    objasnjenje: 'Razmak kolena podeljen razmakom članaka. 1 znači koleno iznad članka, a manje od 1 da idu ka unutra.',
    orijentir: { tekst: '1 ili više, kolena ne idu ka unutra', zona: [1, Infinity], izvori: [12], dokaz: 'nema' },
    osa: [0.5, 2],
    krajevi: ['unutra', 'spolja'],
    greska: 0.05,
    sum: 0.05,
    ispis: ispis('spreda', 'kolena'),
    racunaj: (s) => oko('kolena', s, s.cucanj),
  },
  {
    id: 'stav',
    naziv: 'Širina stava',
    objasnjenje: 'Razmak članaka podeljen razmakom ramena. Treneri savetuju stopala u širini ramena, a to je 1.',
    orijentir: { tekst: 'oko 1, širina ramena', zona: [0.8, 1.2], izvori: [8, 10, 18], dokaz: 'treneri' },
    osa: [0, 2],
    krajevi: ['uže', 'šire'],
    greska: 0.05,
    sum: 0.03,
    ispis: ispis('spreda', 'stav'),
    racunaj: (s) => oko('stav', s, s.cucanj),
  },
  {
    id: 'trup-bocno-izbacaj',
    naziv: 'Trup pri izbačaju',
    objasnjenje: 'Nagib u stranu kad lopta napušta šaku.',
    osa: [-30, 30],
    krajevi: ['pomoćna', 'glavna'],
    greska: 3,
    sum: 1,
    ispis: ispis('spreda', 'trup-bocno'),
    racunaj: (s) => iliNista(medijana(izmedju('trup-bocno', s, -0.02, 0.02))),
  },
  {
    id: 'glava-bocno-izbacaj',
    naziv: 'Glava pri izbačaju',
    objasnjenje: 'Nagib u stranu kad lopta napušta šaku.',
    osa: [-30, 30],
    krajevi: ['pomoćna', 'glavna'],
    greska: 3,
    sum: 1,
    ispis: ispis('spreda', 'glava-bocno'),
    racunaj: (s) => iliNista(medijana(izmedju('glava-bocno', s, -0.02, 0.02))),
  },
  {
    id: 'doskok-u-stranu',
    naziv: 'Doskok u stranu',
    objasnjenje: `Gde stopala dodirnu pod posle šuta, u odnosu na mesto odraza, mereno dužinom stopala. Treneri traže skok pravo naviše, bez bežanja u stranu. ${NEPROVERENO}`,
    orijentir: { tekst: 'na istom mestu, do pola stopala u stranu', zona: [-0.5, 0.5], izvori: [8, 33, 34], dokaz: 'treneri' },
    osa: [-2, 2],
    krajevi: ['pomoćna', 'glavna'],
    greska: 0.2,
    sum: 0.1,
    nema: BEZ_SKOKA,
    uSkoku: true,
    ispis: uStopalima('ka glavnoj ruci', 'ka pomoćnoj ruci'),
    racunaj: ({ skok, ruka }) => (skok?.pomak == null ? null : skok.pomak * (ruka === 'desna' ? -1 : 1)),
  },
  VISINA_SKOKA,
  RUKA_GORE,
];

/** Sve što se izračuna i sačuva, bez obzira na vrstu šuta, jer korisnik vrstu može da promeni i kasnije. */
export const MERE_SUTA: Record<Pogled, MeraSuta[]> = { strana: SA_STRANE, spreda: SPREDA };

/** Ono što se za tu vrstu šuta prikazuje i poredi. */
export const mereZa = (pogled: Pogled, vrsta: Vrsta): MeraSuta[] =>
  MERE_SUTA[pogled].filter((m) => vrsta !== 'mesto' || !m.uSkoku);

/**
 * Koliko lopta leti do koša, u sekundama. Naš račun za izbačaj pod 52° sa 2,1 m visine i obruč na 3,05 m.
 * Za manje od 2 m se računa kao za 2 m, jer se tako blizu šutira pod većim uglom.
 */
export function letLopte(udaljenost: number): number {
  const d = Math.max(2, udaljenost);
  const ugao = (52 * Math.PI) / 180;
  const vodoravno = Math.sqrt((9.81 * d * d) / (2 * (d * Math.tan(ugao) - 0.95)));
  return d / vodoravno;
}

/** Orijentiri za koleno, lakat i trup iz radova o skok šutu. Za slobodna bacanja su iz drugih radova. */
const U_SKOKU: Record<string, Partial<Orijentir>> = {
  'koleno-cucanj': { tekst: '100–120°', zona: [100, 120], izvori: [29, 30, 31] },
  'lakat-posle': { izvori: [29] },
  'trup-izbacaj': { izvori: [4, 33], dokaz: 'slabo' },
};

/** Koliko ruka treba da ostane gore i pod kojim uglom se šutira zavisi od udaljenosti, a koleno, lakat i trup od vrste šuta. */
export function orijentirZa(m: MeraSuta, udaljenost: number | null, vrsta: Vrsta): Orijentir | undefined {
  if (vrsta !== 'mesto' && m.orijentir && U_SKOKU[m.id]) return { ...m.orijentir, ...U_SKOKU[m.id] };
  if (udaljenost === null || !m.orijentir) return m.orijentir;
  if (m.id === 'ruka-gore') {
    const t = Math.round(10 * letLopte(udaljenost)) / 10;
    return { ...m.orijentir, tekst: `dok lopta ne stigne do koša, odavde oko ${broj(t, 1)} s`, zona: [t, Infinity] };
  }
  // Donja granica je naš račun: sa 3 m pod 50° lopta u obruč ulazi isto tako ravno kao sa slobodnih bacanja pod 45°.
  // Gornja je iz istraživanja, gde su sa 2,8 m dečaci u proseku izbacivali pod 69°, a iskusni odrasli pod 79°.
  if (m.id === 'ugao-lopte' && udaljenost < BLIZU) {
    return { tekst: 'izbliza strmije, oko 50–80°', zona: [50, 80], izvori: [1, 29], dokaz: 'slabo' };
  }
  return m.orijentir;
}

/** Vrednost mere za jedan šut, ili null kad ne može pouzdano da se izmeri. */
export function izmeriSut(
  mera: MeraSuta, p: Pokret, sut: Sut, t: Trenuci, ruka: Strana, pogled: Pogled, o: Osobine,
): number | null {
  return t.izbacaj === null ? null : mera.racunaj({ ...t, izbacaj: t.izbacaj, p, sut, ruka, pogled, o });
}

/** Samo broj i jedinica, bez smera: „3°“ ili „0,1 s“. */
export const velicina = (m: MeraSuta, v: number): string => m.ispis(v).match(/^[\d,]+(°| stopala| cm| s)?/)?.[0] ?? '';

/** Promena u smeru u kom se desila, bez ponavljanja smera: „sa 47° na 11° ka košu“. */
export function odDo(m: MeraSuta, od: number, doo: number): string {
  const [a, b] = [m.ispis(od), m.ispis(doo)] as const;
  const kratko = velicina(m, od);
  const istiSmer = a.slice(kratko.length) === b.slice(velicina(m, doo).length);
  return `sa ${istiSmer ? kratko : a} na ${b}`;
}

/** Raspon svih šuteva, bez ponavljanja jedinice i smera: „24° do 36° ka glavi“. */
export function raspon(mera: MeraSuta, vrednosti: number[]): string {
  const [a, b] = [Math.min(...vrednosti), Math.max(...vrednosti)]
    .map(mera.ispis)
    .map((t) => [t.split(' ')[0]!, t.slice(t.split(' ')[0]!.length)] as const);
  if (a![0] === b![0] && a![1] === b![1]) return a!.join('');
  // „Pravo“ nema smer, pa ide prvo: „pravo do 4° nadole“.
  if (a![1] !== b![1]) return (b![1] ? [a!, b!] : [b!, a!]).map((x) => x.join('')).join(' do ');
  // Kad je smer isti, a broj bez znaka, manji broj ide prvi.
  const [prvi, drugi] = Number.parseFloat(a![0].replace(',', '.')) <= Number.parseFloat(b![0].replace(',', '.')) ? [a!, b!] : [b!, a!];
  return `${prvi[0]} do ${drugi[0]}${prvi[1]}`;
}
