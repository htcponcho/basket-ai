import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  broj, danMesec, datum, kratakDatum, odIzbacaja, opisNagiba, preostalo, redoviObrade, redoviOpisa, SUT, tekstIzvestaja, trajanje,
  ukratko, uzBroj,
} from './izvestaj.ts';
import { promeniJezik } from './jezik.ts';
import type { MerenjeObrade, OpisSnimka } from './obrada/poruke.ts';

const opis: OpisSnimka = {
  kodek: 'hevc', kodekTacno: 'hvc1.1.6.L123.b0', sirina: 1080, visina: 1920, rotacija: 90,
  frejmovi: { broj: 240, trajanje: 8, fps: 30, najveciRazmak: 1 },
  fpsKamere: 120, usporenje: 4, mozeTacno: true,
  snimljeno: Date.UTC(2026, 11, 24),
};
const merenje = {
  procesor: 'GPU', pregledano: 245, pregledMs: 9_800, slika: 240, saTelom: 238, provereno: 12, nejasnih: 3, pripremaMs: 900,
  poSliciMs: 40, ukupnoMs: 72_000,
} as const;
const badnjeVece = new Date(2026, 11, 24, 9, 5).getTime();

describe('izveštaj', () => {
  it('slaže reč sa brojem', () => {
    expect([0, 1, 2, 5, 11, 12, 21, 22, 112].map((n) => uzBroj(n, SUT))).toEqual([
      '0 šuteva', '1 šut', '2 šuta', '5 šuteva', '11 šuteva', '12 šuteva', '21 šut', '22 šuta', '112 šuteva',
    ]);
  });

  it('piše brojeve i trajanje po naški', () => {
    expect(broj(3.14159, 2)).toBe('3,14');
    expect(trajanje(2.5)).toBe('2,5 s');
    expect(trajanje(59.6)).toBe('1 min 0 s');
    expect(trajanje(119.7)).toBe('2 min 0 s');
  });

  it('preostalo vreme zaokružuje na pola minuta', () => {
    expect(preostalo(4)).toBe('Još malo');
    expect(preostalo(31)).toBe('Još oko 40 s');
    expect(preostalo(58)).toBe('Još oko 1 min');
    expect(preostalo(95)).toBe('Još oko 1,5 min');
    expect(preostalo(215)).toBe('Još oko 3,5 min');
  });

  it('kaže da je snimak usporen i kojom brzinom je sniman', () => {
    const r = new Map(redoviOpisa(opis, 1024 * 1024, null));
    expect(r.get('Usporen snimak')).toBe('4,0 puta');
    expect(r.get('Kamera je snimala na')).toBe('120 slika u sekundi');
    expect(r.has('Obično puštanje')).toBe(false);
  });

  it('u kratkom opisu usporenog snimka piše stvarna brzina i stvarno trajanje', () => {
    expect(ukratko(opis)).toBe('1080 × 1920, 120 slika u sekundi, 2,0 s');
  });

  it('nagib telefona piše rečima', () => {
    // Kad su uspravne stvari na slici nagnute ulevo, telefon je bio nagnut udesno.
    expect(opisNagiba(-1.72)).toBe('1,7° udesno');
    expect(opisNagiba(0.5)).toBe('0,5° ulevo');
    expect(opisNagiba(0.02)).toBe('telefon je stajao pravo');
    expect(opisNagiba(null)).toBe('nije poznat');
  });

  it('prikazuje šta je obrada uradila', () => {
    const r = new Map(redoviObrade(merenje));
    const saka = (s: MerenjeObrade['saka']) => new Map(redoviObrade({ ...merenje, saka: s })).get('Pomoćna šaka');
    expect(r.has('Pomoćna šaka')).toBe(false);
    expect(saka({ slika: 140, nadjeno: 93, ukupnoMs: 2_300 })).toBe('nađena na 93 od 140 slika za 2,3 s');
    expect(saka({ greska: { sr: 'nema memorije', en: 'out of memory' } })).toBe('nije merena: nema memorije');
    expect(r.get('Traženje šuteva')).toBe('245 slika za 9,8 s');
    expect(r.get('Telo pronađeno')).toBe('238 od 240 slika');
    expect(r.get('Cela obrada')).toBe('1 min 12 s');
    expect(r.get('Ponovo provereno')).toBe('12 slika, nejasnih ostalo 3');
  });

  it('datum piše po naški', () => {
    expect([datum(badnjeVece), kratakDatum(badnjeVece), danMesec(badnjeVece)])
      .toEqual(['četvrtak, 24. decembar 2026.', '24. 12. 2026.', '24. 12.']);
  });

  it('nemoguć datum ne obara ekran', () => {
    for (const v of [NaN, 1e300, -9e15]) expect([datum(v), kratakDatum(v), danMesec(v)]).toEqual(Array(3).fill('nepoznat datum'));
  });

  it('pravi tekst za kopiranje', () => {
    expect(tekstIzvestaja([['A', [['x', '1']]], ['B', [['y', '2']]]])).toBe('A\n- x: 1\n\nB\n- y: 2');
  });
});

describe('izveštaj na engleskom', () => {
  beforeEach(() => promeniJezik('en'));
  afterEach(() => promeniJezik('sr'));

  it('piše decimalnu tačku, a jednina je samo uz 1', () => {
    expect([broj(3.14159, 2), trajanje(2.5), preostalo(95)]).toEqual(['3.14', '2.5 s', 'About 1.5 min left']);
    expect([0, 1, 2, 21].map((n) => uzBroj(n, SUT))).toEqual(['0 shots', '1 shot', '2 shots', '21 shots']);
  });

  it('mesec piše rečju, jer se dan i mesec negde pišu obrnuto', () => {
    expect([datum(badnjeVece), kratakDatum(badnjeVece), danMesec(badnjeVece)])
      .toEqual(['Thursday, 24 December 2026', '24 Dec 2026', '24 Dec']);
  });

  it('opisuje snimak, nagib i obradu', () => {
    expect(ukratko(opis)).toBe('1080 × 1920, 120 frames per second, 2.0 s');
    expect([opisNagiba(-1.72), opisNagiba(0.5), opisNagiba(0)]).toEqual(['1.7° to the right', '0.5° to the left', 'the phone was level']);
    expect([-0.05, 0, 0.1].map(odIzbacaja)).toEqual(['0.05 s before release', 'release', '0.10 s after release']);
    const r = new Map(redoviObrade({
      ...merenje, saka: { greska: { sr: 'nema memorije', en: 'out of memory' } }, lopta: { slika: 200, nadjeno: 1, sutevi: 5, ukupnoMs: 1_500 },
    }));
    expect(r.get('Guide hand')).toBe('not measured: out of memory');
    expect(r.get('Ball')).toBe('tracked in 1 of 5 shots, 200 frames in 1.5 s');
  });
});
