import { describe, expect, it } from 'vitest';
import { najblizaSlika, tacka } from './tacke.ts';

describe('tačke', () => {
  it('brojevi odgovaraju MediaPipe modelu', () => {
    expect([tacka('rame', 'leva'), tacka('rame', 'desna'), tacka('saka', 'desna'), tacka('clanak', 'desna')]).toEqual([11, 12, 16, 28]);
  });

  it('nalazi sliku najbližu zadatom vremenu', () => {
    const v = Float64Array.from([0, 0.1, 0.2, 0.3]);
    expect([-1, 0.04, 0.06, 0.2, 0.26, 9].map((x) => najblizaSlika(v, x))).toEqual([0, 0, 1, 2, 3, 3]);
  });
});
