import { describe, expect, it } from 'vitest';
import { blize, kretanja, pogoci, poTreninzima } from './napredak.ts';
import { analiza, sut } from './proba-zapisi.ts';

const DAN = 86_400_000;
const trening = (i: number, sutevi: ReturnType<typeof sut>[], a = {}) => analiza(sutevi, { snimljeno: new Date(2026, 8, 1, 17).getTime() + i * 7 * DAN, ...a });
/** Pet šuteva oko `v`, sa malim razlikama. */
const oko = (id: string, v: number, razlika = 0.5) => [-2, -1, 0, 1, 2].map((k) => sut({ [id]: v + k * razlika }));

describe('po treninzima', () => {
  it('više snimaka istog dana je jedan trening, a ono što nije šut se ne broji', () => {
    const t = poTreninzima({ analize: [trening(1, [sut()]), trening(0, [sut(), sut()]), trening(1, [sut(), { ...sut(), nijeSut: true }])] });
    expect(t.map((x) => x.sutevi.length)).toEqual([2, 2]);
    expect(t[0]!.dan).toBeLessThan(t[1]!.dan);
    expect(poTreninzima({ analize: [trening(0, [{ ...sut(), nijeSut: true }])] })).toEqual([]);
  });
});

describe('promena jedne mere', () => {
  const mera = (id: string, analize: ReturnType<typeof trening>[]) => kretanja(poTreninzima({ analize }), { pogled: 'strana', vrsta: 'mesto' }).find((k) => k.mera.id === id)!;

  it('pravilan rast se vidi od pet treninga', () => {
    const niz = (n: number) => Array.from({ length: n }, (_, i) => trening(i, oko('trup-izbacaj', -14 + 2 * i)));
    expect(mera('trup-izbacaj', niz(4)).prosek).toBeNull();
    const { prosek, rasipanje } = mera('trup-izbacaj', niz(7));
    expect(prosek).toEqual({ od: expect.closeTo(-14, 5), doo: expect.closeTo(-2, 5) });
    expect(rasipanje).toBeNull();
  });

  it('pravilna, ali sitna promena se ne prijavljuje', () => {
    expect(mera('trup-izbacaj', Array.from({ length: 8 }, (_, i) => trening(i, oko('trup-izbacaj', 0.3 * i)))).prosek).toBeNull();
  });

  it('vidi se i kad šutevi postanu ujednačeniji, a prosek ostane isti', () => {
    const { prosek, rasipanje } = mera('koleno-cucanj', Array.from({ length: 8 }, (_, i) => trening(i, oko('koleno-cucanj', 110, 6 - 0.7 * i))));
    expect(prosek).toBeNull();
    expect(rasipanje!.doo).toBeLessThan(rasipanje!.od / 2);
  });

  it('bliže orijentiru je samo ako je zaista bliže', () => {
    expect(blize({ od: -14, doo: -2 }, [-5, 5])).toBe(true);
    expect(blize({ od: -2, doo: 14 }, [-5, 5])).toBe(false);
    expect(blize({ od: -4, doo: 4 }, [-5, 5])).toBeNull();
    expect(blize({ od: -14, doo: -2 }, undefined)).toBeNull();
  });
});

describe('pogoci', () => {
  const sutevi = (pogodaka: number, od: number) => Array.from({ length: od }, (_, i) => sut({}, i < pogodaka ? 'pogodak' : 'kratak'));

  const ovde = { udaljenost: 3, vrsta: 'mesto' } as const;

  it('broji se po udaljenosti i vrsti šuta, sa obe strane snimanja, a neupisano se preskače', () => {
    const p = pogoci([
      trening(0, sutevi(3, 10)), trening(0, sutevi(2, 5), { pogled: 'spreda' }), trening(1, sutevi(4, 5), { udaljenost: 6.75 }), trening(2, [sut()]),
      trening(3, sutevi(1, 5), { vrsta: 'skok' }),
    ], ovde);
    expect(p).toEqual({ dani: [{ dan: expect.any(Number), pogodaka: 5, upisano: 15 }], pogodaka: 5, upisano: 15, promena: null });
  });

  it('promena se prijavljuje tek kad je pouzdana i ima dovoljno šuteva', () => {
    expect(pogoci([2, 4, 6, 8, 10].map((k, i) => trening(i, sutevi(k, 12))), ovde).promena).toEqual({ od: expect.closeTo(1 / 6, 2), doo: expect.closeTo(5 / 6, 2) });
    expect(pogoci([1, 2, 3, 4, 5].map((k, i) => trening(i, sutevi(k, 6))), ovde).promena).toBeNull();
    expect(pogoci([6, 5, 7, 6, 5].map((k, i) => trening(i, sutevi(k, 12))), ovde).promena).toBeNull();
  });
});
