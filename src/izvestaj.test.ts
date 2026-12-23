import { describe, expect, it } from 'vitest';
import { broj, redoviMerenja, redoviOpisa, tekstIzvestaja, trajanje } from './izvestaj.ts';
import type { OpisSnimka } from './obrada/poruke.ts';

const opis: OpisSnimka = {
  kodek: 'hevc', kodekTacno: 'hvc1.1.6.L123.b0', sirina: 1080, visina: 1920, rotacija: 90,
  frejmovi: { broj: 240, trajanje: 8, fps: 30, najveciRazmak: 1 },
  fpsKamere: 120, usporenje: 4, mozeTacno: true,
};

describe('izveštaj', () => {
  it('piše brojeve i trajanje po naški', () => {
    expect(broj(3.14159, 2)).toBe('3,14');
    expect(trajanje(2.5)).toBe('2,5 s');
    expect(trajanje(59.6)).toBe('60 s');
    expect(trajanje(119.7)).toBe('2 min 0 s');
  });

  it('kaže da je snimak usporen i kojom brzinom je sniman', () => {
    const r = new Map(redoviOpisa(opis, 1024 * 1024, null));
    expect(r.get('Usporen snimak')).toBe('4,0 puta');
    expect(r.get('Kamera je snimala na')).toBe('120 slika u sekundi');
    expect(r.has('Obično puštanje')).toBe(false);
  });

  it('procenjuje obradu jednog minuta', () => {
    const m = { procesor: 'GPU' as const, frejmova: 120, saTelom: 118, pripremaMs: 900, poSliciMs: 40 };
    const r = new Map(redoviMerenja(m, opis));
    expect(r.get('Minut ovakvog snimka')).toBe('oko 1 min 12 s obrade');
    expect(r.get('Telo pronađeno')).toBe('118 od 120 slika');
  });

  it('pravi tekst za kopiranje', () => {
    expect(tekstIzvestaja([['A', [['x', '1']]], ['B', [['y', '2']]]])).toBe('A\n- x: 1\n\nB\n- y: 2');
  });
});
