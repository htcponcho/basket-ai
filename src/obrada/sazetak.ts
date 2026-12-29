/**
 * Jedan broj po šutu za svaku meru, uzet u trenutku u kome nešto znači, i orijentir uz njega.
 * Odakle je svaki orijentir i zašto ga neke mere nemaju: docs/struka.md, odeljak 2.
 */
import { broj, odIzbacaja } from '../izvestaj.ts';
import type { Dokaz } from '../izvori.ts';
import { type Dvojezicno, isto, tr } from '../jezik.ts';
import { ugaoLeta } from './lopta.ts';
import type { Skok, Vrsta } from './skok.ts';
import { type Sut, type Trenuci, visinaSake } from './sutevi.ts';
import { druga, type Let, medijana, type Pokret, sekunda, type Strana, tacka, uzmi } from './tacke.ts';
import {
  izmeri, KA_KOSU, KA_POMOCNOJ, KA_SUTERSKOJ, MERE, NAPRED, NAZAD, type Osobine, type Pogled, saSmerom,
} from './uglovi.ts';

export interface Orijentir {
  tekst: Dvojezicno;
  /** Od i do na skali, a bez granice je beskonačno. Nema je kad izvori ne daju broj. */
  zona?: [number, number];
  izvori: number[];
  dokaz: Dokaz;
}

export interface MeraSuta {
  id: string;
  naziv: Dvojezicno;
  objasnjenje: Dvojezicno;
  orijentir?: Orijentir;
  /** Najmanja i najveća vrednost na prikazu, i šta znače njegovi krajevi. */
  osa: [number, number];
  krajevi: [Dvojezicno, Dvojezicno];
  /** Za koliko prosek može da bude pogrešan, i koliko merenje samo šeta od šuta do šuta: docs/struka.md, odeljak 5. */
  greska: number;
  sum: number;
  /** Šta piše kad nije izmereno. */
  nema?: Dvojezicno;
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
  // Šaka je merena pre nego što je korisnik promenio šutersku ruku.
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

/**
 * Koliko najviše lakat ode u stranu od linije ramena, od kad šaka pređe visinu ramena do izbačaja. Pre toga je lopta kod
 * struka i oba lakta stoje malo sa strane. Desetina najvećih vrednosti se preskače, da jedna loša slika ne odluči.
 */
function lakatUStranu(s: Slucaj): number | null {
  const v: number[] = [];
  for (let i = s.izbacaj; i >= s.sut.od && !(visinaSake(s.p, i, s.ruka, s.o) < 0); i--) {
    const x = naSlici('lakat-bocno', s, i);
    if (x !== null) v.push(x);
  }
  return v.length < 5 ? null : v.sort((a, b) => a - b)[Math.round(0.9 * (v.length - 1))]!;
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
 * Pomoćna ruka stane dok lopta i šuterska ruka idu dalje naviše. Trenutak kad je šuterska pretekne se na deset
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
  naziv: { sr: 'Ruka ostaje gore', en: 'Follow-through' },
  objasnjenje: {
    sr: 'Završni pokret: koliko dugo posle izbačaja šaka ostane visoko. Treneri savetuju da ostane gore dok lopta ne stigne do koša, a to je sa slobodnih bacanja oko 0,9 s. Ako se snimak završi pre nego što se ruka spusti, ovo ne može da se izmeri.',
    en: 'How long the hand stays up after release. Coaches say to keep it up until the ball reaches the basket, which takes about 0.9 s from the free-throw line. If the clip ends before the hand comes down, this cannot be measured.',
  },
  orijentir: {
    tekst: { sr: 'dok lopta ne stigne do koša, oko 0,9 s', en: 'until the ball reaches the basket, about 0.9 s' },
    zona: [0.9, Infinity], izvori: [10, 17], dokaz: 'treneri',
  },
  osa: [0, 2],
  krajevi: [{ sr: 'kraće', en: 'shorter' }, { sr: 'duže', en: 'longer' }],
  greska: 0.1,
  sum: 0.1,
  // Posle šuta se gleda samo svaka desetinka sekunde, pa više decimala ne bi bilo istina.
  ispis: (v) => `${broj(v, 1)} s`,
  racunaj: rukaGore,
};

const UGAO_LOPTE: MeraSuta = {
  id: 'ugao-lopte',
  naziv: { sr: 'Ugao izbačaja lopte', en: 'Release angle' },
  objasnjenje: {
    sr: 'Pod kojim uglom lopta napušta šaku: 0° je vodoravno, 90° pravo naviše. Ravna lopta ima manji otvor obruča kroz koji može da prođe, a izbliza se šutira strmije. Izvori se ne slažu: treneri savetuju 45–60°, simulacija slobodnih bacanja daje 52°, a iskusni odrasli su u jednom istraživanju izbacivali pod 66–79°. Ako broja nema, lopta je najčešće prebrzo izašla iz kadra. Kad snimaš sa strane, ostavi bar 1 m praznog iznad ispružene ruke.',
    en: 'The angle at which the ball leaves the hand: 0° is horizontal, 90° is straight up. A flat shot sees a smaller opening of the rim, and close shots are steeper. The sources disagree: coaches recommend 45–60°, a simulation of free throws gives 52°, and in one study experienced adults released the ball at 66–79°. If there is no number, the ball most often left the picture too soon. When you film from the side, leave at least 1 m of empty space above the raised arm.',
  },
  orijentir: {
    tekst: { sr: '45–60°, a sa slobodnih bacanja oko 52°', en: '45–60°, and about 52° for free throws' },
    zona: [45, 60], izvori: [20, 9, 28], dokaz: 'slabo',
  },
  osa: [30, 90],
  krajevi: [{ sr: 'ravno', en: 'flat' }, { sr: 'strmo', en: 'steep' }],
  greska: 3,
  sum: 1.5,
  nema: { sr: 'lopta se nije dovoljno videla', en: 'the ball was not visible enough' },
  ispis: (v) => `${broj(v)}°`,
  racunaj: ugaoIzbacaja,
};

/** Od ove udaljenosti bliže se šutira primetno strmije. */
const BLIZU = 4;

const BEZ_SKOKA: Dvojezicno = { sr: 'skok nije nađen', en: 'no jump was found' };
/** Dok skok ne bude proveren na pravim snimcima, to piše uz svaku njegovu meru. */
const neprovereno = (sr: string, en: string): Dvojezicno => ({
  sr: `${sr} Skok za sada nije proveren na pravim snimcima, pa prvih nekoliko puta uporedi broj sa onim što vidiš.`,
  en: `${en} The jump has not been checked on real clips yet, so for the first few times compare the number with what you see.`,
});

const VISINA_SKOKA: MeraSuta = {
  id: 'visina-skoka',
  naziv: { sr: 'Visina skoka', en: 'Jump height' },
  objasnjenje: neprovereno(
    'Računa se iz vremena koje stopala provedu u vazduhu. Nije ocena: u radu sa profesionalcima bolji i slabiji šuteri su pri izbačaju bili jednako visoko od poda. Važno je da je svaki put slično.',
    'Worked out from the time the feet spend in the air. It is not a grade: in a study of professionals, better and weaker shooters were equally high off the floor at release. What matters is that it is similar every time.',
  ),
  osa: [0, 0.6],
  krajevi: [{ sr: 'niže', en: 'lower' }, { sr: 'više', en: 'higher' }],
  greska: 0.03,
  sum: 0.02,
  nema: BEZ_SKOKA,
  uSkoku: true,
  ispis: (v) => `${broj(100 * v)} cm`,
  racunaj: ({ skok }) => skok && skok.visina,
};

/** Mesto doskoka u odnosu na mesto odraza. */
const uStopalima = (plus: Dvojezicno, minus: Dvojezicno) => (v: number) => {
  if (Math.abs(v) < 0.15) return tr('na istom mestu', 'in the same spot');
  const koliko = broj(Math.abs(v), 1);
  return `${tr(`${koliko} stopala`, `${koliko} foot lengths`)} ${tr(v > 0 ? plus : minus)}`;
};

const SA_STRANE: MeraSuta[] = [
  UGAO_LOPTE,
  {
    id: 'glava-dizanje',
    naziv: { sr: 'Glava kad lopta krene gore', en: 'Head as the ball starts up' },
    objasnjenje: {
      sr: 'Glava treba da je okrenuta ka košu, a ne ka lopti. U istraživanju su vrhunski igrači više pogađali kad su ranije i duže gledali u obruč. Obruč je iznad očiju: oko 20° sa slobodnih bacanja, a do 30° sa 3 m. Kamera vidi glavu, ali ne i kuda gledaju oči. Broj može da bude i do 10° manji od pravog.',
      en: 'The head should face the basket, not the ball. In one study elite players made more shots when they looked at the rim earlier and longer. The rim is above eye level: by about 20° from the free-throw line, and by up to 30° from 3 m. The camera sees the head, but not where the eyes are looking. The number can be up to 10° lower than the true one.',
    },
    orijentir: {
      tekst: { sr: 'ka košu, pravo ili do 30° nagore', en: 'toward the basket, straight or up to 30° up' },
      zona: [0, 30], izvori: [16, 9], dokaz: 'slabo',
    },
    osa: [-60, 60],
    krajevi: [{ sr: 'nadole', en: 'down' }, { sr: 'nagore', en: 'up' }],
    greska: 8,
    sum: 1.5,
    ispis: ispis('strana', 'glava'),
    racunaj: (s) => oko('glava', s, s.dizanje),
  },
  {
    id: 'koleno-cucanj',
    naziv: { sr: 'Savijanje kolena', en: 'Knee bend' },
    objasnjenje: {
      sr: 'Ugao u kolenu kad je telo u najnižem položaju, pre nego što krene naviše. 180° je ispružena noga, a što je broj manji, koleno je više savijeno. U orijentiru je bilo oko dve trećine odraslih iz navedenih radova.',
      en: 'The knee angle when the body is at its lowest point, before it starts up. 180° is a straight leg, and the smaller the number, the more the knee is bent. About two thirds of the adults in the listed studies were within the reference.',
    },
    orijentir: { tekst: isto('100–125°'), zona: [100, 125], izvori: [3, 4], dokaz: 'slabo' },
    osa: [60, 180],
    krajevi: [{ sr: 'dublje', en: 'deeper' }, { sr: 'pliće', en: 'shallower' }],
    greska: 3,
    sum: 2,
    ispis: ispis('strana', 'koleno'),
    racunaj: (s) => (s.cucanj === null ? null : naSlici('koleno', s, s.cucanj)),
  },
  {
    id: 'lakat-posle',
    naziv: { sr: 'Lakat posle izbačaja', en: 'Elbow after release' },
    objasnjenje: {
      sr: 'Najviše što se ruka ispruži, 180° je potpuno prava. Odrasli u radu su pri samom izbačaju imali oko 160°, a posle toga se ruka još malo ispruži.',
      en: 'The most the arm straightens; 180° is completely straight. Adults in the study had about 160° at release itself, and after that the arm straightens a little more.',
    },
    orijentir: { tekst: { sr: '160° ili više', en: '160° or more' }, zona: [160, 180], izvori: [4], dokaz: 'slabo' },
    osa: [100, 180],
    krajevi: [{ sr: 'savijen', en: 'bent' }, { sr: 'ispružen', en: 'straight' }],
    greska: 3,
    sum: 2,
    ispis: ispis('strana', 'lakat'),
    racunaj: (s) => iliNista(Math.max(...izmedju('lakat', s, 0, 0.25))),
  },
  {
    id: 'trup-izbacaj',
    naziv: { sr: 'Trup pri izbačaju', en: 'Trunk at release' },
    objasnjenje: {
      sr: 'Otklon od uspravnog položaja. Odrasli u radu su pri izbačaju bili skoro uspravni. Nagib telefona menja ovaj broj, pa ga aplikacija oduzme kad može da ga vidi: pogledaj „Nagib telefona“.',
      en: 'Lean away from vertical. Adults in the study were almost upright at release. The tilt of the phone changes this number, so the app subtracts it when it can see it: look at “Phone tilt”.',
    },
    orijentir: { tekst: { sr: 'skoro uspravno, do 5°', en: 'almost upright, within 5°' }, zona: [-5, 5], izvori: [4], dokaz: 'srednje' },
    osa: [-30, 30],
    krajevi: [NAZAD, NAPRED],
    greska: 3,
    sum: 1.5,
    ispis: ispis('strana', 'trup'),
    racunaj: (s) => naSlici('trup', s, s.izbacaj),
  },
  {
    id: 'ritam',
    naziv: { sr: 'Vreme od najnižeg položaja do izbačaja', en: 'Time from lowest point to release' },
    objasnjenje: {
      sr: 'Koliko prođe od trenutka kad je telo najniže, sa savijenim kolenima, do izbačaja. Važno je da je svaki put slično.',
      en: 'How long it takes from the moment the body is lowest, with the knees bent, to release. What matters is that it is similar every time.',
    },
    osa: [0, 0.6],
    krajevi: [{ sr: 'brže', en: 'faster' }, { sr: 'sporije', en: 'slower' }],
    greska: 0.03,
    sum: 0.02,
    ispis: sekundi,
    racunaj: ({ p, izbacaj, cucanj }) => (cucanj === null ? null : sekunda(p, izbacaj) - sekunda(p, cucanj)),
  },
  {
    id: 'izbacaj-skok',
    naziv: { sr: 'Izbačaj i vrh skoka', en: 'Release and top of the jump' },
    objasnjenje: neprovereno(
      'Koliko pre ili posle najviše tačke skoka lopta napusti šaku. Treneri traže da to bude na vrhu ili malo pre njega, pogotovo izdaleka. Iskusni odrasli su u jednom istraživanju sa 6,4 m izbacivali oko 0,1 s pre vrha, a sa 2,8 m malo posle njega.',
      'How long before or after the highest point of the jump the ball leaves the hand. Coaches want it at the top or just before it, especially from long range. In one study experienced adults released the ball about 0.1 s before the top from 6.4 m, and just after it from 2.8 m.',
    ),
    orijentir: {
      tekst: { sr: 'na vrhu skoka ili malo pre njega', en: 'at the top of the jump or just before it' },
      zona: [-0.15, 0.05], izvori: [33, 29], dokaz: 'slabo',
    },
    osa: [-0.3, 0.3],
    krajevi: [{ sr: 'pre vrha', en: 'before top' }, { sr: 'posle', en: 'after' }],
    greska: 0.03,
    sum: 0.02,
    nema: BEZ_SKOKA,
    uSkoku: true,
    ispis: (v) => {
      if (Math.abs(v) < 0.015) return tr('na vrhu skoka', 'at the top of the jump');
      return `${sekundi(Math.abs(v))} ${v < 0 ? tr('pre vrha', 'before the top') : tr('posle vrha', 'after the top')}`;
    },
    racunaj: ({ p, izbacaj, skok }) => skok && sekunda(p, izbacaj) - skok.vrh,
  },
  {
    id: 'doskok',
    naziv: { sr: 'Mesto doskoka', en: 'Landing spot' },
    objasnjenje: neprovereno(
      'Gde stopala dodirnu pod posle šuta, u odnosu na mesto odraza, mereno dužinom stopala. Treneri traže skok pravo naviše i doskok na isto mesto, a izdaleka može i malo napred. Iskusni odrasli se u jednom istraživanju pomere napred oko jednog stopala. Kad je doskok svaki put na drugom mestu, treneri u tome vide slabu ravnotežu.',
      'Where the feet touch the floor after the shot, compared with where they took off, measured in foot lengths. Coaches want a jump straight up and a landing in the same spot, and from long range a little forward is fine. In one study experienced adults moved forward by about one foot length. When the landing spot is different every time, coaches see poor balance in it.',
    ),
    orijentir: {
      tekst: { sr: 'na istom mestu ili malo napred, do jednog i po stopala', en: 'in the same spot or a little forward, up to one and a half foot lengths' },
      zona: [-0.3, 1.5], izvori: [8, 33, 34, 29], dokaz: 'treneri',
    },
    osa: [-2, 2],
    krajevi: [NAZAD, NAPRED],
    greska: 0.2,
    sum: 0.1,
    nema: BEZ_SKOKA,
    uSkoku: true,
    ispis: uStopalima(NAPRED, NAZAD),
    racunaj: ({ skok, o }) => (skok?.pomak == null ? null : skok.pomak * o.smer),
  },
  VISINA_SKOKA,
  RUKA_GORE,
];

/** Krajevi skale za podlakticu i za nagib u stranu. */
const PO_GLAVI: MeraSuta['krajevi'] = [{ sr: 'ka glavi', en: 'to head' }, { sr: 'od glave', en: 'away' }];
const PO_RUCI: MeraSuta['krajevi'] = [{ sr: 'pomoćna', en: 'guide' }, { sr: 'šuterska', en: 'shooting' }];

const SPREDA: MeraSuta[] = [
  {
    id: 'lakat-u-stranu',
    naziv: { sr: 'Lakat u stranu', en: 'Elbow flare' },
    objasnjenje: {
      sr: 'Koliko najviše lakat pobegne u stranu od linije ramena, od kad šaka sa loptom pređe visinu ramena do izbačaja. „Pravo“ znači da ostaje u liniji ramena. Kod odrasle osobe je 0,10 širine ramena oko 3 cm. Treneri traže loptu iznad ramena i lakat ispod lopte. Koliko sme da odstupi ne kaže nijedan izvor, a jedan trener smatra da je lakat prirodno malo u stranu. Kad je ovde „pravo“, a podlaktica nagnuta ka glavi, lakat je na mestu, a ka glavi je otišla šaka. Telefon mora da stoji tačno ispred igrača: ako stoji 10° ukoso, broj se promeni za oko 0,15, a na 15° za oko 0,25. Mera još nije proverena na snimku na kome je lakat namerno izbačen u stranu, pa broj uporedi sa onim što vidiš.',
      en: 'The farthest the elbow drifts out from the shoulder line, from the moment the hand with the ball passes shoulder height until release. “Straight” means it stays in line with the shoulder. In an adult, 0.10 shoulder widths is about 3 cm. Coaches want the ball above the shoulder and the elbow under the ball. None of the sources says how far off it may be, and one coach thinks the elbow is naturally a little out. When this says “straight” but the forearm leans toward the head, the elbow is in place and it is the hand that has moved toward the head. The phone must stand directly in front of the player: if it stands at an angle of 10°, the number changes by about 0.15, and at 15° by about 0.25. This has not been checked yet on a clip where the elbow is flared on purpose, so compare the number with what you see.',
    },
    orijentir: {
      tekst: { sr: 'u liniji ramena, a dozvoljeno odstupanje izvori ne navode', en: 'in line with the shoulder; the sources give no allowed distance' },
      izvori: [9, 18, 20, 46], dokaz: 'treneri',
    },
    osa: [-0.5, 1],
    krajevi: PO_GLAVI,
    greska: 0.1,
    sum: 0.02,
    nema: { sr: 'lakat se ne vidi dovoljno, ili je snimak obrađen ranije', en: 'the elbow is not visible enough, or the clip was processed earlier' },
    ispis: ispis('spreda', 'lakat-bocno'),
    racunaj: lakatUStranu,
  },
  {
    id: 'podlaktica-pre',
    naziv: { sr: 'Podlaktica dok se lopta diže', en: 'Forearm as the ball goes up' },
    objasnjenje: {
      sr: 'Koliko podlaktica ide u stranu, od lakta do šake, oko četvrt sekunde pre izbačaja. Radovi daju proseke od 8° do 35°, pa nema orijentira.',
      en: 'How far the forearm leans to the side, from the elbow to the hand, about a quarter of a second before release. Studies give averages from 8° to 35°, so there is no reference.',
    },
    osa: [-60, 60],
    krajevi: PO_GLAVI,
    greska: 4,
    sum: 2,
    ispis: ispis('spreda', 'podlaktica-bocno'),
    racunaj: (s) => iliNista(medijana(izmedju('podlaktica-bocno', s, -0.35, -0.12).filter((v) => Math.abs(v) < 90))),
  },
  {
    id: 'podlaktica-izbacaj',
    naziv: { sr: 'Podlaktica pri izbačaju', en: 'Forearm at release' },
    objasnjenje: {
      sr: 'Koliko podlaktica ide u stranu, od lakta do šake, kad lopta napušta šaku.',
      en: 'How far the forearm leans to the side, from the elbow to the hand, when the ball leaves the hand.',
    },
    osa: [-60, 60],
    krajevi: PO_GLAVI,
    greska: 4,
    sum: 1.5,
    ispis: ispis('spreda', 'podlaktica-bocno'),
    racunaj: (s) => iliNista(medijana(izmedju('podlaktica-bocno', s, -0.02, 0.02))),
  },
  {
    id: 'pomocna-na-lopti',
    naziv: { sr: 'Pomoćna šaka na lopti', en: 'Guide hand on the ball' },
    objasnjenje: {
      sr: 'Kako je okrenut dlan neposredno pre nego što pomoćna ruka pusti loptu. „Pravo“ je tačno sa strane lopte, kako treneri savetuju. „Ispred lopte“ znači da je šaka prešla na stranu ka košu. Lopta zaklanja deo šake, pa broj može da pogreši i do 20°. Telefon mora da stoji tačno ispred igrača: ako stoji ukoso, broj se pomeri za toliko stepeni.',
      en: 'Which way the palm faces just before the guide hand leaves the ball. “Straight” is exactly on the side of the ball, as coaches recommend. “In front of the ball” means that the hand has moved to the side nearer the basket. The ball hides part of the hand, so the number can be off by up to 20°. The phone must stand directly in front of the player: if it stands at an angle, the number shifts by that many degrees.',
    },
    orijentir: { tekst: { sr: 'sa strane lopte, do 30°', en: 'on the side of the ball, within 30°' }, zona: [-30, 30], izvori: [18, 26], dokaz: 'treneri' },
    osa: [-90, 90],
    krajevi: [{ sr: 'ispred', en: 'in front' }, { sr: 'iza', en: 'behind' }],
    greska: 8,
    sum: 5,
    ispis: saSmerom({ sr: 'iza lopte', en: 'behind the ball' }, { sr: 'ispred lopte', en: 'in front of the ball' }),
    racunaj: (s) => dlan(s, -0.25, -0.1),
  },
  {
    id: 'pomocna-pusta',
    naziv: { sr: 'Pomoćna ruka pušta loptu', en: 'Guide hand leaves the ball' },
    objasnjenje: {
      sr: 'Pomoćna ruka samo pridržava loptu sa strane i ostaje na njoj do samog izbačaja, a ne gura je. Treneri za to ne daju broj. Kad obe ruke idu gore do kraja, piše „tek pri izbačaju“, i tada pogledaj da li pomoćna gura. Računa se iz pokreta ruku, jer se lopta prati samo na snimku sa strane.',
      en: 'The guide hand only steadies the ball from the side and stays on it right up to release, without pushing it. Coaches do not give a number for this. When both hands go all the way up, it says “only at release”, and then check whether the guide hand is pushing. It is worked out from the movement of the hands, because the ball is tracked only in side-view clips.',
    },
    orijentir: { tekst: { sr: 'tik pre izbačaja', en: 'just before release' }, izvori: [18, 20], dokaz: 'treneri' },
    osa: [0, 0.2],
    krajevi: [{ sr: 'kasnije', en: 'later' }, { sr: 'ranije', en: 'earlier' }],
    greska: 0.015,
    sum: 0.01,
    ispis: (v) => (v < 0.005 ? tr('tek pri izbačaju', 'only at release') : odIzbacaja(-v)),
    racunaj: pomocnaPusta,
  },
  {
    id: 'pomocna-dlan-posle',
    naziv: { sr: 'Dlan pomoćne ruke posle izbačaja', en: 'Guide-hand palm after release' },
    objasnjenje: {
      sr: 'Kuda je okrenut dlan u prve dve desetinke sekunde posle izbačaja. Treba da ostane okrenut u stranu, ka mestu gde je bila lopta. Kad se okrene ka košu, treneri kažu da je palac verovatno gurnuo loptu. Broj obično pogreši oko 10°, a ponekad i 20°.',
      en: 'Which way the palm faces in the first two tenths of a second after release. It should keep facing sideways, toward the place where the ball was. When it turns toward the basket, coaches say the thumb has probably pushed the ball. The number is usually off by about 10°, and sometimes by 20°.',
    },
    orijentir: { tekst: { sr: 'u stranu, do 30°', en: 'sideways, within 30°' }, zona: [-30, 30], izvori: [22, 23], dokaz: 'treneri' },
    osa: [-90, 90],
    krajevi: [{ sr: 'od koša', en: 'away' }, { sr: 'ka košu', en: 'to basket' }],
    greska: 10,
    sum: 7,
    ispis: saSmerom(KA_KOSU, { sr: 'od koša', en: 'away from the basket' }),
    racunaj: (s) => dlan(s, 0, 0.2),
  },
  {
    id: 'pomocna-saka-posle',
    naziv: { sr: 'Prsti pomoćne ruke posle izbačaja', en: 'Guide-hand fingers after release' },
    objasnjenje: {
      sr: 'Kuda su okrenuti prsti u prvoj desetinki sekunde posle izbačaja. Treneri kažu da šaka ostaje ravna, sa prstima naviše. Prsti ne moraju da budu skupljeni. Da li su ispruženi i da li palac gura loptu ne merimo dovoljno pouzdano, pa za to nema broja. Pogledaj dugmetom „Uvećaj pomoćnu šaku“.',
      en: 'Where the fingers point in the first tenth of a second after release. Coaches say the hand stays flat, with the fingers up. The fingers do not have to be together. We cannot measure reliably enough whether they are straight or whether the thumb pushes the ball, so there is no number for that. Have a look with the “Zoom in on guide hand” button.',
    },
    orijentir: { tekst: { sr: 'prsti naviše, do 30° u stranu', en: 'fingers up, within 30° to the side' }, zona: [-30, 30], izvori: [18, 19, 25], dokaz: 'treneri' },
    osa: [-90, 90],
    krajevi: [{ sr: 'ka lopti', en: 'to ball' }, { sr: 'od lopte', en: 'away' }],
    greska: 11,
    sum: 3,
    ispis: ispis('spreda', 'pomocna-saka'),
    racunaj: (s) => iliNista(medijana(izmedju('pomocna-saka', s, 0, 0.12))),
  },
  {
    id: 'kolena-cucanj',
    naziv: { sr: 'Kolena u najnižem položaju', en: 'Knees at the lowest point' },
    objasnjenje: {
      sr: 'Razmak kolena podeljen razmakom članaka, kad je telo najniže. 1 znači koleno iznad članka, a manje od 1 da idu ka unutra. Savijena kolena su bliža telefonu, pa na slici izgledaju razmaknutija nego što jesu. To je ovde već ispravljeno.',
      en: 'Distance between the knees divided by the distance between the ankles, when the body is lowest. 1 means each knee is above its ankle, and less than 1 means the knees go inward. Bent knees are closer to the phone, so in the picture they look wider apart than they are. This is already corrected here.',
    },
    orijentir: { tekst: { sr: '1 ili više, kolena ne idu ka unutra', en: '1 or more, the knees do not go inward' }, zona: [1, Infinity], izvori: [12], dokaz: 'nema' },
    osa: [0.5, 2],
    krajevi: [{ sr: 'unutra', en: 'in' }, { sr: 'spolja', en: 'out' }],
    greska: 0.05,
    sum: 0.05,
    ispis: ispis('spreda', 'kolena'),
    racunaj: (s) => oko('kolena', s, s.cucanj),
  },
  {
    id: 'stav',
    naziv: { sr: 'Širina stava', en: 'Stance width' },
    objasnjenje: {
      sr: 'Razmak članaka podeljen razmakom ramena. Treneri savetuju stopala u širini ramena, a to je 1.',
      en: 'Distance between the ankles divided by the distance between the shoulders. Coaches recommend feet shoulder-width apart, and that is 1.',
    },
    orijentir: { tekst: { sr: 'oko 1, širina ramena', en: 'about 1, shoulder width' }, zona: [0.8, 1.2], izvori: [8, 10, 18], dokaz: 'treneri' },
    osa: [0, 2],
    krajevi: [{ sr: 'uže', en: 'narrower' }, { sr: 'šire', en: 'wider' }],
    greska: 0.05,
    sum: 0.03,
    ispis: ispis('spreda', 'stav'),
    racunaj: (s) => oko('stav', s, s.cucanj),
  },
  {
    id: 'trup-bocno-izbacaj',
    naziv: { sr: 'Trup pri izbačaju', en: 'Trunk at release' },
    objasnjenje: { sr: 'Nagib u stranu kad lopta napušta šaku.', en: 'Lean to the side when the ball leaves the hand.' },
    osa: [-30, 30],
    krajevi: PO_RUCI,
    greska: 3,
    sum: 1,
    ispis: ispis('spreda', 'trup-bocno'),
    racunaj: (s) => iliNista(medijana(izmedju('trup-bocno', s, -0.02, 0.02))),
  },
  {
    id: 'glava-bocno-izbacaj',
    naziv: { sr: 'Glava pri izbačaju', en: 'Head at release' },
    objasnjenje: { sr: 'Nagib u stranu kad lopta napušta šaku.', en: 'Tilt to the side when the ball leaves the hand.' },
    osa: [-30, 30],
    krajevi: PO_RUCI,
    greska: 3,
    sum: 1,
    ispis: ispis('spreda', 'glava-bocno'),
    racunaj: (s) => iliNista(medijana(izmedju('glava-bocno', s, -0.02, 0.02))),
  },
  {
    id: 'doskok-u-stranu',
    naziv: { sr: 'Doskok u stranu', en: 'Sideways landing' },
    objasnjenje: neprovereno(
      'Gde stopala dodirnu pod posle šuta, u odnosu na mesto odraza, mereno dužinom stopala. Treneri traže skok pravo naviše, bez bežanja u stranu.',
      'Where the feet touch the floor after the shot, compared with where they took off, measured in foot lengths. Coaches want a jump straight up, without drifting to the side.',
    ),
    orijentir: {
      tekst: { sr: 'na istom mestu, do pola stopala u stranu', en: 'in the same spot, within half a foot length to the side' },
      zona: [-0.5, 0.5], izvori: [8, 33, 34], dokaz: 'treneri',
    },
    osa: [-2, 2],
    krajevi: PO_RUCI,
    greska: 0.2,
    sum: 0.1,
    nema: BEZ_SKOKA,
    uSkoku: true,
    ispis: uStopalima(KA_SUTERSKOJ, KA_POMOCNOJ),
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
  'koleno-cucanj': { tekst: isto('100–120°'), zona: [100, 120], izvori: [29, 30, 31] },
  'lakat-posle': { izvori: [29] },
  'trup-izbacaj': { izvori: [4, 33], dokaz: 'slabo' },
};

/** Koliko ruka treba da ostane gore i pod kojim uglom se šutira zavisi od udaljenosti, a koleno, lakat i trup od vrste šuta. */
export function orijentirZa(m: MeraSuta, udaljenost: number | null, vrsta: Vrsta): Orijentir | undefined {
  if (vrsta !== 'mesto' && m.orijentir && U_SKOKU[m.id]) return { ...m.orijentir, ...U_SKOKU[m.id] };
  if (udaljenost === null || !m.orijentir) return m.orijentir;
  if (m.id === 'ruka-gore') {
    const t = Math.round(10 * letLopte(udaljenost)) / 10;
    const tekst = {
      sr: `dok lopta ne stigne do koša, odavde oko ${broj(t, 1)} s`,
      en: `until the ball reaches the basket, about ${broj(t, 1)} s from here`,
    };
    return { ...m.orijentir, tekst, zona: [t, Infinity] };
  }
  // Donja granica je naš račun: sa 3 m pod 50° lopta u obruč ulazi isto tako ravno kao sa slobodnih bacanja pod 45°.
  // Gornja je iz istraživanja, gde su sa 2,8 m dečaci u proseku izbacivali pod 69°, a iskusni odrasli pod 79°.
  if (m.id === 'ugao-lopte' && udaljenost < BLIZU) {
    const tekst = { sr: 'izbliza strmije, oko 50–80°', en: 'steeper from close range, about 50–80°' };
    return { tekst, zona: [50, 80], izvori: [1, 29], dokaz: 'slabo' };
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
export const velicina = (m: MeraSuta, v: number): string =>
  m.ispis(v).match(/^[\d.,]+(°| stopala| foot lengths| širine ramena| shoulder widths| cm| s)?/)?.[0] ?? '';

/** Promena u smeru u kom se desila, bez ponavljanja smera: „sa 47° na 11° ka košu“. */
export function odDo(m: MeraSuta, od: number, doo: number): string {
  const [a, b] = [m.ispis(od), m.ispis(doo)] as const;
  const kratko = velicina(m, od);
  const istiSmer = a.slice(kratko.length) === b.slice(velicina(m, doo).length);
  const pre = istiSmer ? kratko : a;
  return tr(`sa ${pre} na ${b}`, `from ${pre} to ${b}`);
}

/** Raspon svih šuteva, bez ponavljanja jedinice i smera: „24° do 36° ka glavi“. */
export function raspon(mera: MeraSuta, vrednosti: number[]): string {
  const [a, b] = [Math.min(...vrednosti), Math.max(...vrednosti)]
    .map(mera.ispis)
    .map((t) => [t.split(' ')[0]!, t.slice(t.split(' ')[0]!.length)] as const);
  if (a![0] === b![0] && a![1] === b![1]) return a!.join('');
  // „Pravo“ nema smer, pa ide prvo: „pravo do 4° nadole“.
  if (a![1] !== b![1]) {
    const [prvi, drugi] = (b![1] ? [a!, b!] : [b!, a!]).map((x) => x.join(''));
    return tr(`${prvi} do ${drugi}`, `from ${prvi} to ${drugi}`);
  }
  // Kad je smer isti, a broj bez znaka, manji broj ide prvi.
  const [prvi, drugi] = Number.parseFloat(a![0].replace(',', '.')) <= Number.parseFloat(b![0].replace(',', '.')) ? [a!, b!] : [b!, a!];
  return tr(`${prvi[0]} do ${drugi[0]}${prvi[1]}`, `${prvi[0]} to ${drugi[0]}${prvi[1]}`);
}
