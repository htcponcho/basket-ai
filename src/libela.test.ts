import { describe, expect, it } from 'vitest';
import { dodajOcitavanje, mirno, type Ocitavanje, polozaj, zaSnimak } from './libela.ts';

const STEPEN = 180 / Math.PI;

/** Uglovi koje bi senzor javio kad je „naviše“ u osama telefona (x, y, z). */
function senzor(x: number, y: number, z: number): [number, number] {
  const beta = Math.asin(y) * STEPEN;
  return [z >= 0 ? beta : 180 - beta, z === 0 && x === 0 ? 0 : Math.atan2(-x, Math.abs(z)) * STEPEN * (z >= 0 ? 1 : -1)];
}

/** Telefon nagnut udesno za `udesno` i sa kamerom koja gleda naviše za `gore`, u stepenima. */
function telefon(udesno: number, gore: number) {
  const g = gore / STEPEN;
  const u = udesno / STEPEN;
  return polozaj(...senzor(-Math.sin(u) * Math.cos(g), Math.cos(u) * Math.cos(g), -Math.sin(g)));
}

describe('položaj telefona iz senzora', () => {
  it('uspravan telefon nema nagib', () => {
    expect(polozaj(90, 0)!.nagib).toBeCloseTo(0);
    expect(polozaj(90, 0)!.gledanje).toBeCloseTo(0);
  });

  it('nagib udesno je negativan, kao u pozadini snimka', () => {
    for (const nagib of [-8, -0.4, 0.3, 5]) {
      for (const gore of [-12, -3, 4, 10]) {
        const p = telefon(nagib, gore)!;
        expect(p.nagib).toBeCloseTo(-nagib, 5);
        expect(p.gledanje).toBeCloseTo(gore, 5);
      }
    }
  });

  it('kad se snima vodoravno gleda se odstupanje od 90°', () => {
    expect(telefon(-88, 5)!.nagib).toBeCloseTo(-2, 5);
    expect(telefon(91.5, 5)!.nagib).toBeCloseTo(-1.5, 5);
  });

  it('javlja na koju stranu je telefon okrenut', () => {
    expect([3, -88, 91.5, 178, -178].map((udesno) => telefon(udesno, 5)!.okret)).toEqual([0, 90, -90, 180, 180].map((x) => x || expect.closeTo(0)));
  });

  it('telefon koji leži nema nagib', () => {
    expect(polozaj(0, 0)).toBeNull();
    expect(polozaj(20, 3)).toBeNull();
  });

  it('zaokruživanje na desetinku stepena, koje radi pregledač, menja nagib za manje od 0,1°', () => {
    for (let udesno = -3; udesno <= 3; udesno += 0.37) {
      for (const gore of [-7, -1, 0.3, 2]) {
        const g = gore / STEPEN;
        const u = udesno / STEPEN;
        const [b, c] = senzor(-Math.sin(u) * Math.cos(g), Math.cos(u) * Math.cos(g), -Math.sin(g));
        expect(Math.abs(polozaj(Math.round(b * 10) / 10, Math.round(c * 10) / 10)!.nagib + udesno)).toBeLessThan(0.1);
      }
    }
  });
});

describe('mirovanje', () => {
  const niz = (f: (i: number) => number, n = 100) => Array.from({ length: n }, (_, i) => ({ vreme: 1000 + i * 16, nagib: f(i), gledanje: 0, okret: 0 }));

  it('na stalku daje prosek', () => {
    expect(mirno(niz((i) => 1 + (i % 2) * 0.1))).toBeCloseTo(1.05, 1);
  });

  it('u ruci i na samom početku nema vrednosti', () => {
    expect(mirno(niz((i) => Math.sin(i / 10)))).toBeNull();
    expect(mirno(niz(() => 0, 30))).toBeNull();
    expect(mirno([])).toBeNull();
  });
});

describe('očitavanja', () => {
  const MIN = 60_000;

  it('isti položaj produžava zapis, a novi pravi novi', () => {
    let l: Ocitavanje[] = [];
    l = dodajOcitavanje(l, 0.1, false, 0);
    l = dodajOcitavanje(l, 0.15, false, 1000);
    expect(l).toEqual([{ od: 0, doo: 1000, nagib: 0.15, vodoravno: false }]);
    l = dodajOcitavanje(l, 1.5, false, 2000);
    l = dodajOcitavanje(l, 1.5, false, 5 * MIN);
    expect(l).toHaveLength(3);
    // Telefon je okrenut, pa je to drugi položaj i kad je nagib isti.
    expect(dodajOcitavanje(l, 1.5, true, 5 * MIN + 100)).toHaveLength(4);
  });

  it('snimku pripada poslednje očitavanje pre njega, ako nije staro', () => {
    const l = ([[0, 0.1], [10, 0.2], [20, 4]] as const).map(([m, nagib]) => ({ od: m * MIN, doo: (m + 1) * MIN, nagib, vodoravno: false }));
    expect(zaSnimak(l, 12 * MIN, false)?.nagib).toBe(0.2);
    expect(zaSnimak(l, 5 * MIN, false)?.nagib).toBe(0.1);
    expect(zaSnimak(l, -MIN, false)).toBeNull();
    expect(zaSnimak(l, 200 * MIN, false)).toBeNull();
    // Snimano vodoravno, a libela je bila za uspravan telefon.
    expect(zaSnimak(l, 12 * MIN, true)).toBeNull();
  });
});
