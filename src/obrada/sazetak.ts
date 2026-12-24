/**
 * Jedan broj po šutu za svaku meru, uzet u trenutku u kome nešto znači, i orijentir uz njega.
 * Odakle je svaki orijentir i zašto ga neke mere nemaju: docs/struka.md, odeljak 2.
 */
import { broj } from '../izvestaj.ts';
import { sekunda, type Sut, type Trenuci, visinaSake } from './sutevi.ts';
import { druga, medijana, type Pokret, type Strana, tacka, uzmi } from './tacke.ts';
import { izmeri, MERE, type Osobine, type Pogled } from './uglovi.ts';

export interface Orijentir {
  tekst: string;
  /** Od i do na skali, a bez granice je beskonačno. Nema je kad izvori ne daju broj. */
  zona?: [number, number];
}

export interface MeraSuta {
  id: string;
  naziv: string;
  objasnjenje: string;
  orijentir?: Orijentir;
  /** Najmanja i najveća vrednost na prikazu, i šta znače njegovi krajevi. */
  osa: [number, number];
  krajevi: [string, string];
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
  ruka: Strana;
  o: Osobine;
  pogled: Pogled;
}

const naSlici = (id: string, s: Slucaj, slika: number) =>
  izmeri(MERE[s.pogled].find((m) => m.id === id)!, s.p, slika, s.ruka, s.o);

/** Sve izmerene vrednosti između dva vremena, u sekundama od izbačaja. */
function izmedju(id: string, s: Slucaj, od: number, doo: number): number[] {
  const t = sekunda(s.p, s.izbacaj);
  const v: number[] = [];
  for (let i = s.sut.od; i <= s.sut.doo; i++) {
    const r = sekunda(s.p, i) - t;
    if (r < od || r > doo) continue;
    const x = naSlici(id, s, i);
    if (x !== null) v.push(x);
  }
  return v;
}

const iliNista = (v: number) => (Number.isFinite(v) ? v : null);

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

const ispis = (pogled: Pogled, id: string) => MERE[pogled].find((m) => m.id === id)!.ispis;
const sekundi = (v: number) => `${broj(v, 2)} s`;

const RUKA_GORE: MeraSuta = {
  id: 'ruka-gore',
  naziv: 'Ruka ostaje gore',
  objasnjenje:
    'Koliko dugo posle izbačaja šaka ostane visoko. Treneri savetuju da ostane gore dok lopta ne stigne do koša, a to je sa slobodnih bacanja oko 0,9 s. Ako se snimak završi pre nego što se ruka spusti, ovo ne može da se izmeri.',
  orijentir: { tekst: 'dok lopta ne stigne do koša, oko 0,9 s', zona: [0.9, Infinity] },
  osa: [0, 2],
  krajevi: ['kraće', 'duže'],
  // Posle šuta se gleda samo svaka desetinka sekunde, pa više decimala ne bi bilo istina.
  ispis: (v) => `${broj(v, 1)} s`,
  racunaj: rukaGore,
};

const SA_STRANE: MeraSuta[] = [
  {
    id: 'glava-dizanje',
    naziv: 'Glava kad lopta krene gore',
    objasnjenje:
      'Glava treba da je okrenuta ka košu, a ne ka lopti. U istraživanju su vrhunski igrači više pogađali kad su ranije i duže gledali u obruč. Obruč je iznad očiju: oko 20° sa slobodnih bacanja, a do 30° sa 3 m. Kamera vidi glavu, ali ne i kuda gledaju oči. Broj može da bude i do 10° manji od pravog.',
    orijentir: { tekst: 'ka košu, pravo ili do 30° nagore', zona: [0, 30] },
    osa: [-60, 60],
    krajevi: ['nadole', 'nagore'],
    ispis: ispis('strana', 'glava'),
    racunaj: (s) => oko('glava', s, s.dizanje),
  },
  {
    id: 'koleno-cucanj',
    naziv: 'Koleno u najdubljem čučnju',
    objasnjenje:
      '180° je ispružena noga, a manji broj je dublji čučanj. U dva rada o slobodnim bacanjima oko dve trećine odraslih je bilo u ovom rasponu.',
    orijentir: { tekst: '100–125°', zona: [100, 125] },
    osa: [60, 180],
    krajevi: ['dublje', 'pliće'],
    ispis: ispis('strana', 'koleno'),
    racunaj: (s) => (s.cucanj === null ? null : naSlici('koleno', s, s.cucanj)),
  },
  {
    id: 'lakat-posle',
    naziv: 'Lakat posle izbačaja',
    objasnjenje:
      'Najviše što se ruka ispruži, 180° je potpuno prava. Odrasli u radu su pri samom izbačaju imali oko 160°, a posle toga se ruka još malo ispruži.',
    orijentir: { tekst: '160° ili više', zona: [160, 180] },
    osa: [100, 180],
    krajevi: ['savijen', 'ispružen'],
    ispis: ispis('strana', 'lakat'),
    racunaj: (s) => iliNista(Math.max(...izmedju('lakat', s, 0, 0.25))),
  },
  {
    id: 'trup-izbacaj',
    naziv: 'Trup pri izbačaju',
    objasnjenje:
      'Otklon od uspravnog položaja. Odrasli u radu su pri izbačaju bili skoro uspravni. Telefon mora da stoji ravno, jer se njegov nagib dodaje na ovaj broj.',
    orijentir: { tekst: 'skoro uspravno, do 5°', zona: [-5, 5] },
    osa: [-30, 30],
    krajevi: ['nazad', 'napred'],
    ispis: ispis('strana', 'trup'),
    racunaj: (s) => naSlici('trup', s, s.izbacaj),
  },
  {
    id: 'ritam',
    naziv: 'Od čučnja do izbačaja',
    objasnjenje: 'Vreme od najdubljeg čučnja do izbačaja. Važno je da je svaki put slično.',
    osa: [0, 0.6],
    krajevi: ['brže', 'sporije'],
    ispis: sekundi,
    racunaj: ({ p, izbacaj, cucanj }) => (cucanj === null ? null : sekunda(p, izbacaj) - sekunda(p, cucanj)),
  },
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
    ispis: ispis('spreda', 'podlaktica-bocno'),
    racunaj: (s) => iliNista(medijana(izmedju('podlaktica-bocno', s, -0.35, -0.12).filter((v) => Math.abs(v) < 90))),
  },
  {
    id: 'podlaktica-izbacaj',
    naziv: 'Podlaktica pri izbačaju',
    objasnjenje: 'Koliko podlaktica ide u stranu, od lakta do šake, kad lopta napušta šaku.',
    osa: [-60, 60],
    krajevi: ['ka glavi', 'od glave'],
    ispis: ispis('spreda', 'podlaktica-bocno'),
    racunaj: (s) => iliNista(medijana(izmedju('podlaktica-bocno', s, -0.02, 0.02))),
  },
  {
    id: 'pomocna-pusta',
    naziv: 'Pomoćna ruka pušta loptu',
    objasnjenje:
      'Pomoćna ruka samo pridržava loptu sa strane i ostaje na njoj do samog izbačaja, a ne gura je. Treneri za to ne daju broj. Kad obe ruke idu gore do kraja, piše „tek pri izbačaju“, i tada pogledaj da li pomoćna gura. Računa se iz pokreta ruku, lopta se još ne prati.',
    orijentir: { tekst: 'tik pre izbačaja' },
    osa: [0, 0.2],
    krajevi: ['kasnije', 'ranije'],
    ispis: (v) => (v < 0.005 ? 'tek pri izbačaju' : `${sekundi(v)} pre izbačaja`),
    racunaj: pomocnaPusta,
  },
  {
    id: 'pomocna-saka-posle',
    naziv: 'Pomoćna šaka posle izbačaja',
    objasnjenje:
      'Kuda su okrenuti prsti u prvoj desetinki sekunde posle izbačaja. Treneri kažu da šaka ostaje ravna, sa prstima naviše. Da li su prsti ispruženi i da li palac gura loptu ovde se ne meri. To pogledaj na slici, dugmetom „Izbačaj“.',
    orijentir: { tekst: 'prsti naviše, do 30° u stranu', zona: [-30, 30] },
    osa: [-90, 90],
    krajevi: ['ka lopti', 'od lopte'],
    ispis: ispis('spreda', 'pomocna-saka'),
    racunaj: (s) => iliNista(medijana(izmedju('pomocna-saka', s, 0, 0.12))),
  },
  {
    id: 'kolena-cucanj',
    naziv: 'Kolena u čučnju',
    objasnjenje: 'Razmak kolena podeljen razmakom članaka. 1 znači koleno iznad članka, a manje od 1 da idu ka unutra.',
    orijentir: { tekst: '1 ili više, kolena ne idu ka unutra', zona: [1, Infinity] },
    osa: [0.5, 2],
    krajevi: ['unutra', 'spolja'],
    ispis: ispis('spreda', 'kolena'),
    racunaj: (s) => oko('kolena', s, s.cucanj),
  },
  {
    id: 'stav',
    naziv: 'Širina stava',
    objasnjenje: 'Razmak članaka podeljen razmakom ramena. Treneri savetuju stopala u širini ramena, a to je 1.',
    orijentir: { tekst: 'oko 1, širina ramena', zona: [0.8, 1.2] },
    osa: [0, 2],
    krajevi: ['uže', 'šire'],
    ispis: ispis('spreda', 'stav'),
    racunaj: (s) => oko('stav', s, s.cucanj),
  },
  {
    id: 'trup-bocno-izbacaj',
    naziv: 'Trup pri izbačaju',
    objasnjenje: 'Nagib u stranu kad lopta napušta šaku.',
    osa: [-30, 30],
    krajevi: ['pomoćna', 'glavna'],
    ispis: ispis('spreda', 'trup-bocno'),
    racunaj: (s) => iliNista(medijana(izmedju('trup-bocno', s, -0.02, 0.02))),
  },
  {
    id: 'glava-bocno-izbacaj',
    naziv: 'Glava pri izbačaju',
    objasnjenje: 'Nagib u stranu kad lopta napušta šaku.',
    osa: [-30, 30],
    krajevi: ['pomoćna', 'glavna'],
    ispis: ispis('spreda', 'glava-bocno'),
    racunaj: (s) => iliNista(medijana(izmedju('glava-bocno', s, -0.02, 0.02))),
  },
  RUKA_GORE,
];

export const MERE_SUTA: Record<Pogled, MeraSuta[]> = { strana: SA_STRANE, spreda: SPREDA };

/** Vrednost mere za jedan šut, ili null kad ne može pouzdano da se izmeri. */
export function izmeriSut(
  mera: MeraSuta, p: Pokret, sut: Sut, t: Trenuci, ruka: Strana, pogled: Pogled, o: Osobine,
): number | null {
  return t.izbacaj === null ? null : mera.racunaj({ ...t, izbacaj: t.izbacaj, p, sut, ruka, pogled, o });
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
