import { describe, expect, it } from 'vitest';
import { podeoci } from './Grafikon.tsx';

describe('skala grafikona', () => {
  it('daje okrugle brojeve unutar granica', () => {
    expect(podeoci(0, 1)).toEqual([0, 0.5, 1]);
    expect(podeoci(83, 128)).toEqual([100, 120]);
    expect(podeoci(-7, 12)).toEqual([0, 10]);
    expect(podeoci(0.71, 1.18).map((v) => v.toFixed(1))).toEqual(['0.8', '1.0']);
  });

  it('uvek ima bar jedan broj, a nikad ih nije previše', () => {
    for (let min = -40; min < 40; min += 3.7) {
      for (const sirina of [0.13, 0.9, 7, 33, 180]) {
        const p = podeoci(min, min + sirina);
        expect(p.length).toBeGreaterThan(0);
        expect(p.length).toBeLessThan(5);
        expect(Math.min(...p)).toBeGreaterThanOrEqual(min - 1e-6);
        expect(Math.max(...p)).toBeLessThanOrEqual(min + sirina + 1e-6);
      }
    }
  });
});
