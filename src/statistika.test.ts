import { describe, expect, it } from 'vitest';
import { barToliko, odstupanje, odstupanjeOdMerenja, slucajnost, trendovi, trendUdela } from './statistika.ts';

/** Ponovljivi slučajni brojevi sa normalnom raspodelom. */
function normalni(seme: number) {
  let x = seme;
  const u = () => (x = (x * 48271) % 2147483647) / 2147483647;
  return () => Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u());
}

describe('statistika', () => {
  it('odstupanje je sa n − 1, a za jednu vrednost ga nema', () => {
    expect(odstupanje([2, 4, 4, 4, 5, 5, 7, 9])).toBeCloseTo(2.138, 3);
    expect(odstupanje([5])).toBeNaN();
  });

  it('granica za samo merenje odgovara tablici hi-kvadrat raspodele', () => {
    // 99. percentil: 13,277 za 4, 21,666 za 9 i 49,588 za 29 stepeni slobode.
    for (const [n, hi] of [[5, 13.277], [10, 21.666], [30, 49.588]] as const) {
      expect(odstupanjeOdMerenja(2, n) / (2 * Math.sqrt(hi / (n - 1)))).toBeCloseTo(1, 1.7);
    }
  });

  it('verovatnoća da se nešto desi bar toliko puta', () => {
    expect(barToliko(4, 5, 0.25)).toBeCloseTo(0.015625, 6);
    expect(barToliko(5, 5, 0.5)).toBeCloseTo(0.03125, 6);
    expect(barToliko(0, 7, 0.3)).toBeCloseTo(1, 9);
  });

  it('nalazi pravu razliku između dve grupe, a slučajnu ne', () => {
    const g = normalni(7);
    const prva = Array.from({ length: 40 }, (_, i) => i % 2 === 0);
    const razlika = prva.map((p) => g() + (p ? 2 : 0));
    const isto = prva.map(() => g());
    // Neizmereni šutevi ne smeju da smetaju.
    const saRupama = razlika.map((v, i) => (i % 7 === 0 ? null : v));
    const [a, b, c] = slucajnost([razlika, isto, saRupama], prva);
    expect(a).toBeLessThan(0.01);
    expect(c).toBeLessThan(0.01);
    expect(b).toBeGreaterThan(0.05);
    expect(slucajnost([razlika, isto, saRupama], prva)).toEqual([a, b, c]);
  });

  it('kad razlike nema, retko je „nađe“, i kad gleda šest mera odjednom', () => {
    const g = normalni(11);
    const prva = Array.from({ length: 24 }, (_, i) => i < 12);
    let laznih = 0;
    for (let k = 0; k < 200; k++) {
      const mere = Array.from({ length: 6 }, () => prva.map(() => g()));
      if (slucajnost(mere, prva, 200).some((p) => p < 0.05)) laznih++;
    }
    // Očekuje se do 5%, a 10% bi od 200 pokušaja bilo retko i slučajno.
    expect(laznih).toBeLessThan(20);
  });
});

describe('promena kroz treninge', () => {
  it('nalazi pravilan rast, i kad su treninzi sa rupama', () => {
    const g = normalni(3);
    const rast = Array.from({ length: 10 }, (_, i) => 0.6 + 0.04 * i + 0.01 * g());
    const rupe = rast.map((v, i) => (i === 3 || i === 7 ? null : v));
    const isto = Array.from({ length: 10 }, () => 0.6 + 0.04 * g());
    const [a, b, c, d] = trendovi([rast, rupe, isto, [1, 2, 3, 4, ...Array(6).fill(null)]], 5);
    expect(a!.slucajnost).toBeLessThan(0.01);
    expect([a!.od, a!.doo]).toEqual([expect.closeTo(0.6, 1), expect.closeTo(0.96, 1)]);
    expect(b!.slucajnost).toBeLessThan(0.01);
    expect(c!.slucajnost).toBeGreaterThan(0.05);
    // Samo četiri treninga.
    expect(d).toBeNull();
    expect(trendovi([], 5)).toEqual([]);
  });

  it('kad promene nema, retko je „nađe“, i kad gleda dvadeset nizova odjednom', () => {
    const g = normalni(29);
    let laznih = 0;
    for (let k = 0; k < 200; k++) {
      const nizovi = Array.from({ length: 20 }, () => Array.from({ length: 8 }, () => g()));
      if (trendovi(nizovi, 5, 200).some((t) => t!.slucajnost < 0.05)) laznih++;
    }
    expect(laznih).toBeLessThan(20);
  });

  it('niz bez ikakve razlike nije promena', () => {
    expect(trendovi([Array(6).fill(3)], 5)[0]).toMatchObject({ od: 3, doo: 3, slucajnost: 1 });
  });

  it('procenat pogodaka: isto što i ručni račun Kokran–Armitidžovog testa', () => {
    // Udeo je 0,4, zbirovi su 20 i 200, pa je hi-kvadrat 20² / (0,4 · 0,6 · 200) = 25/3, a p = 0,003892.
    const t = trendUdela([[10, 40], [14, 40], [18, 40], [22, 40]]);
    expect(t.slucajnost).toBeCloseTo(0.003892, 5);
    expect([t.od, t.doo]).toEqual([expect.closeTo(0.25, 5), expect.closeTo(0.55, 5)]);
    expect(trendUdela([[5, 10], [5, 10], [5, 10]]).slucajnost).toBeCloseTo(1, 5);
    expect(trendUdela([[10, 10], [10, 10]]).slucajnost).toBeCloseTo(1, 5);
  });
});
