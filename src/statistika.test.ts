import { describe, expect, it } from 'vitest';
import { barToliko, odstupanje, odstupanjeOdMerenja, slucajnost } from './statistika.ts';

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
