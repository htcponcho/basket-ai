import { describe, expect, it } from 'vitest';
import { izTeksta, KRETNJA_PRE, KRETNJA_SLIKA, okvirKretnje, sazmiKretnju, tackaKretnje, uTekst, vremeKretnje } from './kretnja.ts';
import { suter, uKretanju } from './proba-suter.ts';
import { nadjiSuteve, nadjiTrenutke } from './sutevi.ts';
import { tacka, uzmi } from './tacke.ts';
import { osobine } from './uglovi.ts';

describe('sažet pokret šuta', () => {
  const p = suter({ izbacaji: [2] });
  const o = osobine(p.tacke, p.vremena.length)!;
  const sut = nadjiSuteve(p, o)[0]!;
  const izbacaj = nadjiTrenutke(p, sut, 'desna', 'strana', o).izbacaj!;
  const k = sazmiKretnju(p, sut, izbacaj, o);

  it('čuva odnose između tačaka, u dužinama trupa', () => {
    const [saka, rame] = (['saka', 'rame'] as const).map((d) => uzmi(p.tacke, izbacaj, tacka(d, 'desna')));
    const [s, r] = (['saka', 'rame'] as const).map((d) => tackaKretnje(k, KRETNJA_PRE, d, 'desna')!);
    expect(s!.x - r!.x).toBeCloseTo((saka!.x - rame!.x) / o.trup, 2);
    expect(s!.y - r!.y).toBeCloseTo((saka!.y - rame!.y) / o.trup, 2);
    expect(vremeKretnje(KRETNJA_PRE)).toBe(0);
  });

  it('ispravlja nagib telefona', () => {
    const nagnut = sazmiKretnju(p, sut, izbacaj, { ...o, nagib: 10 });
    const ugao = (x: typeof k) => {
      const [a, b] = (['kuk', 'rame'] as const).map((d) => tackaKretnje(x, KRETNJA_PRE, d, 'desna')!);
      return (Math.atan2(b!.x - a!.x, a!.y - b!.y) * 180) / Math.PI;
    };
    expect(ugao(k) - ugao(nagnut)).toBeCloseTo(10, 0);
  });

  it('van obrađenog dela nema tačaka', () => {
    const kratak = sazmiKretnju(p, { od: izbacaj - 3, doo: izbacaj + 3 }, izbacaj, o);
    expect(tackaKretnje(kratak, 0, 'kuk', 'desna')).toBeNull();
    expect(tackaKretnje(kratak, KRETNJA_SLIKA - 1, 'kuk', 'leva')).toBeNull();
    expect(tackaKretnje(kratak, KRETNJA_PRE, 'kuk', 'desna')).not.toBeNull();
  });

  it('kad igrač skoči, pod je niže od stopala u trenutku izbačaja, za visinu skoka', () => {
    const { dole } = okvirKretnje(k);
    const skok = okvirKretnje(sazmiKretnju(uKretanju(p, { izbacaj: 2, skok: 0.26 }), sut, izbacaj, o));
    // Trup je 0,52 m, pa je 0,26 m pola njegove dužine.
    expect(skok.dole - dole).toBeCloseTo(0.5, 2);
    expect(okvirKretnje(k).gore).toBeLessThan(-3);
  });

  it('kao tekst se vraća ista, a pogrešan tekst se odbija', () => {
    expect(izTeksta(uTekst(k))).toEqual(k);
    expect(izTeksta('nije base64!')).toBeNull();
    expect(izTeksta(uTekst(k).slice(0, -8))).toBeNull();
  });
});
