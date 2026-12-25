/** Šta se na kom ekranu vidi kad se izabere vrsta šuta, i da bez izbora nema obrade. */
import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { Istorija } from './ekrani/Istorija.tsx';
import { Napredak } from './ekrani/Napredak.tsx';
import { Nova } from './ekrani/Nova.tsx';
import { Pocetna } from './ekrani/Pocetna.tsx';
import { SacuvanaAnaliza } from './ekrani/SacuvanaAnaliza.tsx';
import { Trening } from './ekrani/Trening.tsx';
import type { OpisSnimka } from './obrada/poruke.ts';
import type { Vrsta } from './obrada/skok.ts';
import { type Analiza, dan, type Ishod, oznakaSnimka, PRVI } from './podaci.ts';
import { analiza, sut } from './proba-zapisi.ts';
import type { Obrada } from './useObrada.ts';
import type { Skladiste } from './usePodaci.ts';

vi.mock('./bezMreze.ts', () => ({ useIkonica: () => null }));

const DAN = 86_400_000;
const POCETAK = new Date(2026, 8, 1, 17).getTime();
/** Toliko šuteva, a prvih nekoliko su pogoci. */
const sutevi = (n: number, pogodaka: number, mere = {}) =>
  Array.from({ length: n }, (_, k) => sut({ 'trup-izbacaj': 0, ...mere }, (k < pogodaka ? 'pogodak' : 'kratak') satisfies Ishod));
const zapis = (i: number, s: Analiza['sutevi'], a: Partial<Analiza>) =>
  analiza(s, { id: `z${i}`, igrac: PRVI.id, snimljeno: POCETAK + i * DAN, ...a });

const slobodna = zapis(0, sutevi(5, 3), { udaljenost: 4.2 });
// Iz vremena kad se vrsta nije razlikovala.
const stari = zapis(1, sutevi(6, 1), { vrsta: null });
const skokovi = zapis(2, sutevi(7, 2), { vrsta: 'skok' });
const sveVrste = [slobodna, stari, skokovi];

const skladiste = (analize: Analiza[]) => ({ podaci: { igraci: [PRVI], analize }, aktivan: PRVI }) as unknown as Skladiste;
const ekran = (e: ReactElement) => {
  const html = renderToStaticMarkup(e);
  return {
    html,
    tekst: html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').replaceAll(' .', '.').replaceAll(' ,', ','),
    snimaka: html.match(/href="#\/analiza\//g)?.length ?? 0,
    izabrano: /<input[^>]* checked=""[^>]*><span>([^<]+)/.exec(html)?.[1],
  };
};

describe('kategorije', () => {
  beforeAll(() => {
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined });
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
  });
  afterAll(() => vi.unstubAllGlobals());

  const istorija = (vrsta: Vrsta | null, analize = sveVrste) => ekran(<Istorija vrsta={vrsta} skladiste={skladiste(analize)} />);

  it('istorija uvek nudi sve tri i uz svaku piše koliko šuteva ima', () => {
    for (const vrsta of [null, 'kretanje'] as const) {
      expect(istorija(vrsta).tekst).toContain('Sve 18 šuteva Iz mesta 11 šuteva Skok šut 7 šuteva Iz kretanja 0 šuteva');
    }
    expect(istorija(null, []).tekst).not.toContain('Vrsta šuta');
  });

  it('istorija jedne vrste ima samo njene snimke i ukupno za nju', () => {
    expect(istorija(null)).toMatchObject({ snimaka: 3, tekst: expect.not.stringContaining('Ukupno') });
    const skok = istorija('skok');
    expect(skok.snimaka).toBe(1);
    expect(skok.tekst).toContain('Ukupno 1 snimak, 7 šuteva, pogođeno 2 od 7.');
    expect(skok.html).toContain('href="#/napredak/skok"');
    expect(skok.html).toContain(`href="#/trening/${dan(skokovi.snimljeno)}/skok"`);
    expect(istorija('kretanje')).toMatchObject({ snimaka: 0, tekst: expect.stringContaining('nijednog snimka ove vrste') });
  });

  it('stari snimak bez vrste je među šutevima iz mesta, a slobodna bacanja se u njima broje i posebno', () => {
    const mesto = istorija('mesto');
    expect(mesto.snimaka).toBe(2);
    expect(mesto.tekst).toContain('Ukupno 2 snimka, 11 šuteva, pogođeno 4 od 11.');
    expect(mesto.tekst).toContain('Od toga slobodna bacanja: 5 šuteva, pogođeno 3 od 5.');
    expect(mesto.tekst).toContain('sa 4,2 m (slobodna bacanja)');
    // Skok šut sa iste linije nije slobodno bacanje.
    const skok = istorija('skok', [zapis(0, sutevi(5, 3), { vrsta: 'skok', udaljenost: 4.2 })]);
    expect(skok.tekst).toContain('sa 4,2 m');
    expect(skok.tekst).not.toContain('slobodna bacanja');
  });

  it('napredak se otvara na vrsti sa najviše treninga, i nikad ne meša vrste', () => {
    const nedelje = Array.from({ length: 6 }, (_, i) => zapis(10 + 7 * i, sutevi(5, 2), { vrsta: 'kretanje' }));
    const napredak = (vrsta: Vrsta | null) => ekran(<Napredak vrsta={vrsta} skladiste={skladiste([...sveVrste, ...nedelje])} />);
    expect(napredak(null).izabrano).toBe('Iz kretanja');
    expect(napredak(null).tekst).toContain('30 šuteva');
    expect(napredak('skok').izabrano).toBe('Skok šut');
    expect(napredak('skok').html).not.toBe(napredak('kretanje').html);
    const bez = ekran(<Napredak vrsta="skok" skladiste={skladiste(nedelje)} />);
    expect(bez.tekst).toContain('Za ovu vrstu šuta još nema snimka');
  });

  it('trening sa više vrsta može da se gleda po vrsti, i tada je i savet samo za nju', () => {
    const nagnut = zapis(0, sutevi(5, 5, { 'trup-izbacaj': -20 }), { vrsta: 'skok' });
    const trening = (vrsta: Vrsta | null, analize = [slobodna, nagnut]) =>
      ekran(<Trening pocetak={dan(POCETAK)} vrsta={vrsta} skladiste={skladiste(analize)} />);
    expect(trening(null).tekst).toContain('Sve 10 šuteva Iz mesta 5 šuteva Skok šut 5 šuteva');
    expect(trening(null).tekst).not.toContain('Iz kretanja');
    expect(trening(null).snimaka).toBe(2);
    expect(trening('skok').snimaka).toBe(1);
    const nagib = 'na 5 od 5 šuteva';
    expect([null, 'skok', 'mesto'].map((v) => trening(v as Vrsta | null).tekst.includes(nagib))).toEqual([true, true, false]);
    // Vrsta koje tog dana nije bilo ne sme da ostavi prazan ekran.
    expect(trening('kretanje').snimaka).toBe(2);
    // Kad je samo jedna vrsta, nema šta da se bira.
    expect(trening(null, [slobodna]).tekst).not.toContain('Vrsta šuta');
  });

  it('snimci spreda mereni na stariji način stoje odvojeno, i piše zašto', () => {
    const [ranije, novo] = [1, 2].map((metoda) => zapis(metoda, sutevi(5, 2), { pogled: 'spreda', metoda }));
    const napredak = ekran(<Napredak vrsta="mesto" skladiste={skladiste([ranije!, novo!])} />);
    expect(napredak.html).toContain('>Spreda, sa 3 m, mereno na stariji način (1)</option>');
    expect(napredak.html).toContain('>Spreda, sa 3 m (1)</option>');
    const pise = (a: Analiza) => ekran(<SacuvanaAnaliza analiza={a} skladiste={skladiste([a])} />).tekst.includes('Obradi snimak ponovo');
    expect([ranije!, novo!, slobodna].map(pise)).toEqual([true, false, false]);
  });

  it('na početnoj je poslednji trening po vrstama, a u naslovu rezultata je vrsta', () => {
    const jos = zapis(2, sutevi(4, 1), {});
    const pocetna = ekran(
      <Pocetna
        skladiste={skladiste([...sveVrste, { ...jos, id: 'x' }])}
        obrada={{ rad: null, rezultat: null } as unknown as Obrada}
        bezMreze={{ stanje: null, preuzmi: () => undefined, zameni: () => undefined }}
      />,
    );
    expect(pocetna.tekst).toContain('Iz mesta: 4 šuta, pogođeno 1 od 4 (25%)');
    expect(pocetna.tekst).toContain('Skok šut: 7 šuteva, pogođeno 2 od 7 (29%)');
    expect(ekran(<SacuvanaAnaliza analiza={skokovi} skladiste={skladiste(sveVrste)} />).html).toContain('<h1>Skok šut</h1>');
  });

  it('snimak može da se obradi tek kad je vrsta izabrana', () => {
    const opis = {
      kodek: 'hevc', sirina: 1080, visina: 1920, frejmovi: { broj: 720, trajanje: 6, fps: 120, najveciRazmak: 1 }, usporenje: 1,
      mozeTacno: true, snimljeno: POCETAK,
    } as OpisSnimka;
    const nova = (vrsta: Vrsta | null, analize: Analiza[] = []) => {
      const e = ekran(
        <Nova obrada={{ snimak: new File([], 'a'), opis, vrsta, zastita: true, rad: null, blokirano: [] } as unknown as Obrada} skladiste={skladiste(analize)} />,
      );
      return { izabrano: e.izabrano, moze: !/<button type="button" disabled="">Obradi snimak/.test(e.html), pise: e.tekst.includes('Prvo izaberi vrstu') };
    };
    expect(nova(null)).toEqual({ izabrano: undefined, moze: false, pise: true });
    expect(nova('kretanje')).toEqual({ izabrano: 'Iz kretanja', moze: true, pise: false });
    const isti = { ...skokovi, id: oznakaSnimka(opis.snimljeno, opis.frejmovi.broj) };
    expect(nova(null, [isti])).toEqual({ izabrano: 'Skok šut', moze: true, pise: false });
    expect(nova('mesto', [isti]).izabrano).toBe('Iz mesta');
    // Stari snimak nema vrstu, pa mora da se izabere.
    expect(nova(null, [{ ...isti, vrsta: null }]).moze).toBe(false);
  });
});
