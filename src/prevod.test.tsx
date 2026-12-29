/** Crta sve ekrane na oba jezika. Reč koja je ista i na srpskom i na engleskom znači da nešto nije prevedeno. */
import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { izracunaj, pocetniIzbori, zaIstoriju } from './analiza.ts';
import { Igraci, Izmena } from './ekrani/Igraci.tsx';
import { Istorija } from './ekrani/Istorija.tsx';
import { Kopija } from './ekrani/Kopija.tsx';
import { Napredak } from './ekrani/Napredak.tsx';
import { Nova } from './ekrani/Nova.tsx';
import { Pocetna } from './ekrani/Pocetna.tsx';
import { Podesavanja } from './ekrani/Podesavanja.tsx';
import { SacuvanaAnaliza } from './ekrani/SacuvanaAnaliza.tsx';
import { Trening } from './ekrani/Trening.tsx';
import { Uporedi } from './ekrani/Uporedi.tsx';
import { Pad } from './HvatacGresaka.tsx';
import { Ikonica } from './Ikonica.tsx';
import { type Dvojezicno, type Jezik, promeniJezik } from './jezik.ts';
import { PrikazLibele } from './Libela.tsx';
import type { MerenjeObrade, Nalaz, OpisSnimka } from './obrada/poruke.ts';
import { suter } from './obrada/proba-suter.ts';
import { MERE_SUTA } from './obrada/sazetak.ts';
import type { Vrsta } from './obrada/skok.ts';
import { nadjiSuteve } from './obrada/sutevi.ts';
import { MERE, osobine, type Pogled } from './obrada/uglovi.ts';
import { type Analiza, dan, type Igrac, type Ishod, PRVI } from './podaci.ts';
import { analiza, sut } from './proba-zapisi.ts';
import { PRAVILA } from './saveti.ts';
import type { Obrada, Rad } from './useObrada.ts';
import type { Skladiste } from './usePodaci.ts';

const pregledac = vi.hoisted(() => ({ nudi: true }));
vi.mock('./bezMreze.ts', () => ({ useIkonica: () => (pregledac.nudi ? () => undefined : null) }));
/** Uređaj se čita tek dok se ekran crta, pa se podmeće neposredno pre toga. */
function otvoriNa(userAgent: string, nudi: boolean) {
  pregledac.nudi = nudi;
  vi.stubGlobal('navigator', { userAgent, maxTouchPoints: 5 });
}

const ISTE = [
  // Imena i izrazi koji se ne prevode.
  'basket', 'srb', 'eng', 'english', 'chrome', 'format', 'hevc', 'gpu', 'iphone', 'safari', 'slow', 'motion', 'video', 'server', 'internet', 'min',
  // Različite reči koje se isto pišu.
  'one', 'put', 'let', 'tablet', 'april',
];

const DAN = 86_400_000;
const POCETAK = new Date(2026, 8, 1, 17).getTime();

const nalaz = (pogled: Pogled): Nalaz => {
  const pokret = suter({ izbacaji: [1.5, 4], trajanje: 6, pogled });
  const o = { ...osobine(pokret.tacke, pokret.vremena.length)!, nagib: 3 };
  return { pokret, osobine: o, sutevi: nadjiSuteve(pokret, o) };
};
const opis: OpisSnimka = {
  kodek: 'hevc', kodekTacno: null, sirina: 1080, visina: 1920, rotacija: 90,
  frejmovi: { broj: 720, trajanje: 6, fps: 120, najveciRazmak: 1 },
  fpsKamere: 120, usporenje: 1, mozeTacno: true, snimljeno: POCETAK,
};
const merenje: MerenjeObrade = {
  procesor: 'GPU', pregledano: 90, pregledMs: 9000, slika: 240, saTelom: 238, provereno: 12, nejasnih: 3, pripremaMs: 900,
  poSliciMs: 40, ukupnoMs: 72_000, lopta: { sutevi: 2, nadjeno: 1, slika: 80, ukupnoMs: 900 },
};
const obradjena = (n: Nalaz, promene: Partial<Analiza> = {}): Analiza =>
  ({ ...zaIstoriju(n, opis, izracunaj(n, null, pocetniIzbori(n, PRVI, { vrsta: null, udaljenost: 3 })), 1), ...promene });

/** Trening na kome svako pravilo iz saveta ima šta da kaže. */
const strana = (i: number, ishodi: (Ishod | null)[], a: Partial<Analiza>) => analiza(ishodi.map((ishod, k) => sut({
  'ugao-lopte': 35, 'glava-dizanje': -30, 'koleno-cucanj': 100 + 8 * k, 'lakat-posle': 130, 'trup-izbacaj': -20, ritam: 0.3, 'ruka-gore': 0.3,
  'izbacaj-skok': 0.12, doskok: -1.2, 'visina-skoka': 0.3,
}, ishod)), { igrac: PRVI.id, snimljeno: POCETAK + i * DAN, ...a });
const spreda = (i: number, stav: number, a: Partial<Analiza>) => analiza(Array.from({ length: 5 }, () => sut({
  'lakat-u-stranu': 0.3, 'podlaktica-pre': 10, 'podlaktica-izbacaj': -10, 'pomocna-na-lopti': -50, 'pomocna-pusta': 0.05, 'pomocna-dlan-posle': 60, 'pomocna-saka-posle': 10,
  'kolena-cucanj': 1.2, stav, 'trup-bocno-izbacaj': 5, 'glava-bocno-izbacaj': -5, 'doskok-u-stranu': 1, 'visina-skoka': 0.3, 'ruka-gore': 0.3,
}, null)), { igrac: PRVI.id, pogled: 'spreda', snimljeno: POCETAK + i * DAN, ...a });
const kratki: Ishod[] = ['kratak', 'kratak', 'kratak', 'kratak', 'dugacak', 'promasaj', 'pogodak', 'pogodak', 'pogodak', 'pogodak', 'pogodak'];
const uStranu: Ishod[] = ['levo', 'desno', 'desno', 'desno', 'levo'];

const treninzi = [
  strana(0, kratki, { vrsta: 'skok' }), spreda(0, 0.5, { vrsta: 'skok' }), spreda(0, 1.6, { udaljenost: null }),
  strana(1, uStranu, { vrsta: 'kretanje' }), strana(2, [null, null], { izvorNagiba: 'pozadina', nagib: 2 }),
];
/** Šest nedelja u kojima se jedna mera menja, druga postaje ujednačenija, a pogodaka je sve više. */
const nedelje = Array.from({ length: 6 }, (_, i) => analiza(Array.from({ length: 12 }, (_, k) => sut(
  { 'trup-izbacaj': -14 + 2 * i + (k % 5) / 2, 'koleno-cucanj': 110 + (k % 5) * (6 - i) },
  k < 2 * i + 1 ? 'pogodak' : 'kratak',
)), { igrac: PRVI.id, snimljeno: POCETAK + 7 * i * DAN }));

/** Treninzi posle kojih je na spisku za vežbanje po nešto u svakom stanju. */
const uzSpisak = [
  ...[0.6, 0.9, 1].map((stav, i) => spreda(i, stav, {})),
  ...[1.6, 1, 1, 1.6].map((stav, i) => spreda(i, stav, { udaljenost: 6 })),
  ...[[], [], uStranu, []].map((ishodi, i) => strana(i, ishodi, {})),
  ...[-20, -7, 0].map((trup, i) => analiza(Array.from({ length: 5 }, () => sut({ 'trup-izbacaj': trup, 'glava-dizanje': i ? 5 : -30 })), {
    igrac: PRVI.id, udaljenost: 5, snimljeno: POCETAK + i * DAN,
  })),
];

/** Sređeno, pa opet na granici jednom i dvaput, i sređeno pa viđeno na snimku bez udaljenosti. */
const uzPovratak = [
  ...[0.6, 1, 1, 0.77, 0.77].map((stav, i) => spreda(i, stav, {})),
  ...[-30, 5, 5, -30].map((glava, i) => analiza(Array.from({ length: 5 }, () => sut({ 'glava-dizanje': glava })), {
    igrac: PRVI.id, udaljenost: i === 3 ? null : 5, snimljeno: POCETAK + i * DAN,
  })),
];

const drugi: Igrac = { id: 'b', ime: 'Bb', rodjen: '2017-03', ruka: 'leva', izmenjeno: 1 };
const skladiste = (analize: Analiza[], aktivan: Igrac = PRVI) =>
  ({ podaci: { igraci: [PRVI, drugi], analize }, aktivan }) as unknown as Skladiste;
const obrada = (o: Partial<Obrada> = {}) => ({
  snimak: null, opis: null, obicanRadi: null, rad: null, obradjuje: false, rezultat: null, nemaSuteva: false, greska: null, zastita: true,
  blokirano: [], vrsta: null, ...o,
}) as unknown as Obrada;
const bezMreze = (stanje: 'nije' | 'preuzima' | 'spremno' | null) => ({ stanje, preuzmi: () => undefined, zameni: () => undefined });
const snimak = new File([], 'a');
const [saStrane, spredaNalaz] = [nalaz('strana'), nalaz('spreda')];
const sacuvane = [
  obradjena(saStrane, { napomena: 'aa' }), obradjena(spredaNalaz, { id: 'c', vrsta: 'skok', izvorNagiba: 'rucno' }),
  { ...obradjena(saStrane), id: 'd', izvorNagiba: 'libela' as const, sutevi: [{ ...sut(), vreme: null }] },
  { ...obradjena(saStrane), id: 'e', sutevi: [{ ...sut(), nijeSut: true }] },
];
const VRSTE: (Vrsta | null)[] = [null, 'mesto', 'skok', 'kretanje'];
const koraci: Rad[] = [
  { korak: 'citanje' }, { korak: 'priprema' },
  ...(['pregled', 'skelet', 'provera', 'saka', 'lopta'] as const).map((korak) => ({ korak, deo: 0.5, ostalo: 95 })),
];

const EKRANI: Record<string, () => ReactElement> = {
  pocetna: () => <Pocetna skladiste={skladiste(treninzi)} obrada={obrada()} bezMreze={bezMreze('spremno')} />,
  pocetnaRadi: () => <Pocetna skladiste={skladiste([])} obrada={obrada({ rad: koraci[2]! })} bezMreze={bezMreze(null)} />,
  pocetnaGotovo: () => (
    <Pocetna skladiste={skladiste([])} obrada={obrada({ rezultat: { nalaz: saStrane, merenje } })} bezMreze={bezMreze(null)} />
  ),
  ...Object.fromEntries(([null, 'nije', 'preuzima', 'spremno'] as const).map((s, i) => [
    `podesavanja ${s}`, () => <Podesavanja zastita={[null, true, false][i] ?? null} bezMreze={bezMreze(s)} />,
  ])),
  ...Object.fromEntries(['Windows', 'Android', 'Android Mobile', 'iPhone'].flatMap((u) => [true, false].map((nudi) => [
    `ikonica ${u} ${nudi}`, () => {
      otvoriNa(u, nudi);
      return <Ikonica uputstvo />;
    },
  ]))),
  kopija: () => <Kopija skladiste={skladiste(treninzi)} />,
  ...Object.fromEntries(['istorija', 'kopija'].map((adresa) => [`pad ${adresa}`, () => <Pad greska={{ sr: 'a', en: 'b' }} adresa={adresa} />])),
  ...Object.fromEntries(['iPhone', 'Android Mobile'].flatMap((u) => ([null, 'treba', 'odbijena', 'ima'] as const).map((dozvola) => [
    `libela ${u} ${dozvola}`, () => {
      otvoriNa(u, true);
      return <PrikazLibele dozvola={dozvola} stanje="cekam" zapamceno={null} ukljuci={() => undefined} />;
    },
  ]))),
  ...Object.fromEntries(VRSTE.map((v) => [`istorija ${v}`, () => <Istorija vrsta={v} skladiste={skladiste(treninzi)} />])),
  istorijaPrazna: () => <Istorija vrsta={null} skladiste={skladiste([])} />,
  istorijaBezVrste: () => <Istorija vrsta="skok" skladiste={skladiste(nedelje)} />,
  istorijaSlobodnih: () => <Istorija vrsta="mesto" skladiste={skladiste([strana(0, kratki, { udaljenost: 4.2 })])} />,
  igraci: () => <Igraci skladiste={skladiste(treninzi, drugi)} />,
  igracIzmena: () => <Izmena igrac={drugi} sacuvaj={() => undefined} odustani={() => undefined} />,
  ...Object.fromEntries([0, 1, 2, 3].map((i) => [
    `trening ${i}`, () => <Trening pocetak={dan(POCETAK + i * DAN)} vrsta={null} skladiste={skladiste(treninzi)} />,
  ])),
  ...Object.fromEntries([0, 1, 2, 3, 4].map((i) => [
    `spisak ${i}`, () => <Trening pocetak={dan(POCETAK + i * DAN)} vrsta={null} skladiste={skladiste([...uzSpisak, strana(4, [null], {})])} />,
  ])),
  ...Object.fromEntries([3, 4].map((i) => [
    `povratak ${i}`, () => <Trening pocetak={dan(POCETAK + i * DAN)} vrsta={null} skladiste={skladiste(uzPovratak)} />,
  ])),
  treningVrste: () => <Trening pocetak={dan(POCETAK)} vrsta="mesto" skladiste={skladiste(treninzi)} />,
  treningDeteta: () => (
    <Trening
      pocetak={dan(POCETAK)}
      vrsta={null}
      skladiste={skladiste([spreda(0, 1, { igrac: drugi.id, vrsta: 'skok' })], drugi)}
    />
  ),
  ...Object.fromEntries(VRSTE.map((v) => [`napredak ${v}`, () => <Napredak vrsta={v} skladiste={skladiste([...nedelje, ...treninzi])} />])),
  napredakMalo: () => <Napredak vrsta={null} skladiste={skladiste([nedelje[0]!, treninzi[2]!])} />,
  napredakPrazan: () => <Napredak vrsta={null} skladiste={skladiste([])} />,
  napredakBezVrste: () => <Napredak vrsta="skok" skladiste={skladiste(nedelje)} />,
  ...Object.fromEntries(sacuvane.map((a) => [
    `analiza ${a.id}`, () => <SacuvanaAnaliza analiza={a} skladiste={skladiste(sacuvane)} />,
  ])),
  uporedi: () => <Uporedi id={sacuvane[0]!.id} redni="1" skladiste={skladiste(sacuvane)} />,
  uporediNema: () => <Uporedi id="x" redni={undefined} skladiste={skladiste([])} />,
  ...Object.fromEntries([null, true, false].map((zastita) => [
    `nova ${zastita}`, () => <Nova obrada={obrada({ zastita })} skladiste={skladiste([])} />,
  ])),
  novaIzabran: () => <Nova obrada={obrada({ snimak, opis, obicanRadi: false, nemaSuteva: true })} skladiste={skladiste([])} />,
  novaSaVrstom: () => <Nova obrada={obrada({ snimak, opis, vrsta: 'skok' })} skladiste={skladiste([])} />,
  pregledDrugeVrste: () => (
    <Nova
      obrada={obrada({ snimak, opis, rezultat: { nalaz: saStrane, merenje } })}
      skladiste={skladiste([obradjena(saStrane, { vrsta: 'skok' })])}
    />
  ),
  novaStara: () => <Nova obrada={obrada({ snimak, opis: { ...opis, mozeTacno: false } })} skladiste={skladiste(sacuvane)} />,
  ...Object.fromEntries(koraci.map((rad) => [
    `nova ${rad.korak}`, () => <Nova obrada={obrada({ snimak, opis, rad, obradjuje: rad.korak !== 'citanje' })} skladiste={skladiste([])} />,
  ])),
  ...Object.fromEntries([saStrane, spredaNalaz].flatMap((n, i) => [[], sacuvane].map((analize, k) => [
    `pregled ${i} ${k}`, () => <Nova obrada={obrada({ snimak, opis, rezultat: { nalaz: n, merenje } })} skladiste={skladiste(analize)} />,
  ]))),
};

const PAROVI: (Dvojezicno | undefined)[] = [
  ...PRAVILA.flatMap((p) => [p.naslov, p.zasto, ...p.vezba]),
  ...Object.values(MERE_SUTA).flat().flatMap((m) => [m.naziv, m.objasnjenje, m.orijentir?.tekst, m.nema, ...m.krajevi]),
  ...Object.values(MERE).flat().flatMap((m) => [m.naziv, m.objasnjenje]),
];

/** Sve reči od bar tri slova koje korisnik vidi ili čuje. Imena izvora se preskaču, jer su u njima imena ljudi. */
function reci(html: string): string[] {
  return html
    .replaceAll(VERZIJA, ' ')
    .replace(/<div class="izvori tiho">.*?<\/div>/gs, ' ')
    // Natpisi na samom telefonu su na oba jezika isti.
    .replace(/<b lang="en">.*?<\/b>/g, ' ')
    .replace(/<(?:[^>"]|"[^"]*")*>/g, (oznaka) =>
      ` ${[...oznaka.matchAll(/(?:label|valuetext|placeholder|alt)="([^"]*)"/g)].map((m) => m[1]).join(' ')} `)
    .replace(/&[#\w]+;/g, ' ')
    .toLowerCase()
    .match(/\p{L}{3,}/gu) ?? [];
}

describe('prevod', () => {
  beforeAll(() => {
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined });
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
  });
  afterAll(() => {
    promeniJezik('sr');
    vi.unstubAllGlobals();
  });

  it('svaka reč na ekranima je samo na izabranom jeziku', () => {
    const gde = (j: Jezik) => {
      promeniJezik(j);
      const mesta = new Map(PAROVI.flatMap((p) => reci(p?.[j] ?? '').map((r) => [r, p!.sr] as const)));
      for (const [ime, ekran] of Object.entries(EKRANI)) {
        otvoriNa('Android Mobile', true);
        const html = renderToStaticMarkup(ekran());
        expect(html, ime).not.toMatch(/\[object|undefined|NaN/);
        // Srpski datum se već završava tačkom, a udaljenost ume da ima svoju zagradu.
        expect(html.replace(/<[^>]*>/g, ''), ime).not.toMatch(/[^.]\.\.(?!\.)|\)\)/);
        for (const r of reci(html)) mesta.set(r, ime);
      }
      return mesta;
    };
    const [srpski, engleski] = [gde('sr'), gde('en')];
    expect(srpski.size).toBeGreaterThan(800);
    expect(engleski.size).toBeGreaterThan(600);
    const iste = [...engleski].filter(([r]) => srpski.has(r) && !ISTE.includes(r));
    expect(iste).toEqual([]);
    expect([...engleski].filter(([r]) => /[čćžšđ]/.test(r))).toEqual([]);
  });
});
