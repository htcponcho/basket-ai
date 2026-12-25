import { describe, expect, it } from 'vitest';
import { broj, opisNagiba, preostalo, redoviObrade, redoviOpisa, SUT, tekstIzvestaja, trajanje, ukratko, uzBroj } from './izvestaj.ts';
import type { MerenjeObrade, OpisSnimka } from './obrada/poruke.ts';

const opis: OpisSnimka = {
  kodek: 'hevc', kodekTacno: 'hvc1.1.6.L123.b0', sirina: 1080, visina: 1920, rotacija: 90,
  frejmovi: { broj: 240, trajanje: 8, fps: 30, najveciRazmak: 1 },
  fpsKamere: 120, usporenje: 4, mozeTacno: true,
  snimljeno: Date.UTC(2026, 11, 24),
};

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
    expect(preostalo(4)).toBe('još malo');
    expect(preostalo(31)).toBe('još oko 40 s');
    expect(preostalo(58)).toBe('još oko 1 min');
    expect(preostalo(95)).toBe('još oko 1,5 min');
    expect(preostalo(215)).toBe('još oko 3,5 min');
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
    const merenje = {
      procesor: 'GPU', pregledano: 245, pregledMs: 9_800, slika: 240, saTelom: 238, provereno: 12, nejasnih: 3, pripremaMs: 900,
      poSliciMs: 40, ukupnoMs: 72_000,
    } as const;
    const r = new Map(redoviObrade(merenje));
    const saka = (s: MerenjeObrade['saka']) => new Map(redoviObrade({ ...merenje, saka: s })).get('Pomoćna šaka');
    expect(r.has('Pomoćna šaka')).toBe(false);
    expect(saka({ slika: 140, nadjeno: 93, ukupnoMs: 2_300 })).toBe('nađena na 93 od 140 slika, za 2,3 s');
    expect(saka({ greska: 'nema memorije' })).toBe('nije merena: nema memorije');
    expect(r.get('Traženje šuteva')).toBe('245 slika za 9,8 s');
    expect(r.get('Telo pronađeno')).toBe('238 od 240 slika');
    expect(r.get('Cela obrada')).toBe('1 min 12 s');
    expect(r.get('Ponovo provereno')).toBe('12 slika, nejasnih ostalo 3');
  });

  it('pravi tekst za kopiranje', () => {
    expect(tekstIzvestaja([['A', [['x', '1']]], ['B', [['y', '2']]]])).toBe('A\n- x: 1\n\nB\n- y: 2');
  });
});
