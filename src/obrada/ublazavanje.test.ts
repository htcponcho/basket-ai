import { describe, expect, it } from 'vitest';
import { PO_SLICI, type Pokret, POLJA } from './tacke.ts';
import { ublazi, ublaziDeo } from './ublazavanje.ts';

const SAKA = 16;

/** Snimak u kom se samo jedna tačka kreće po zadatoj putanji; `t` je stvarno vreme u sekundama. */
function pokret(fps: number, trajanje: number, putanja: (t: number, i: number) => [number, number], usporenje = 1): Pokret {
  const n = Math.round(fps * trajanje);
  const tacke = new Float32Array(n * PO_SLICI).fill(1);
  for (let i = 0; i < n; i++) tacke.set(putanja(i / fps, i), i * PO_SLICI + SAKA * POLJA);
  return { sirina: 1080, visina: 1920, vremena: Float64Array.from({ length: n }, (_, i) => (i / fps) * usporenje), usporenje, tacke };
}
const x = (t: Float32Array, i: number) => t[i * PO_SLICI + SAKA * POLJA]!;

describe('ublaži', () => {
  it('ravnomerno ubrzanje prolazi netaknuto, bez kašnjenja', () => {
    const p = pokret(120, 0.5, (t) => [100 + 900 * t + 4000 * t * t, 500]);
    const u = ublazi(p);
    for (let i = 0; i < p.vremena.length; i++) expect(x(u, i)).toBeCloseTo(x(p.tacke, i), 1);
  });

  it('nagli pokret kao pri izbačaju ne kasni i ne gubi više od 2% visine', () => {
    // Pokret od 300 piksela za oko 0,15 s, sredina na 0,25 s.
    const s = (t: number) => 300 / (1 + Math.exp(-(t - 0.25) / 0.025));
    for (const fps of [60, 120, 240]) {
      const p = pokret(fps, 0.5, (t) => [s(t), 500]);
      const u = ublazi(p);
      const najvece = Math.max(...Array.from(p.vremena, (t, i) => Math.abs(x(u, i) - s(t))));
      expect(najvece).toBeLessThan(6);
      expect(x(u, Math.round(0.25 * fps))).toBeCloseTo(150, 0);
    }
  });

  it('smanjuje podrhtavanje bar upola', () => {
    const sum = (i: number) => 5 * Math.sin(i * 2.4) + 3 * Math.cos(i * 1.7 + 1);
    const p = pokret(120, 1, (_, i) => [400 + sum(i), 500]);
    const u = ublazi(p);
    const rasipanje = (t: Float32Array) => Math.sqrt(p.vremena.reduce((z, _, i) => z + (x(t, i) - 400) ** 2, 0) / p.vremena.length);
    expect(rasipanje(u)).toBeLessThan(rasipanje(p.tacke) / 2);
  });

  it('skok na jednoj slici ne utiče na rezultat', () => {
    const p = pokret(60, 1, (t, i) => [i === 30 ? 900 : 200 + 100 * t, 500]);
    const u = ublazi(p);
    for (const i of [28, 29, 30, 31, 32]) expect(x(u, i)).toBeCloseTo(200 + (100 * i) / 60, 0);
  });

  it('ne izmišlja tačke tamo gde telo nije nađeno', () => {
    const p = pokret(120, 0.5, (t) => [100 * t, 500]);
    p.tacke.fill(NaN, 20 * PO_SLICI, 23 * PO_SLICI);
    const u = ublazi(p);
    expect(x(u, 21)).toBeNaN();
    expect(x(u, 19)).toBeCloseTo((100 * 19) / 120, 1);
  });

  it('kod usporenog snimka gleda stvarno vreme, a ne vreme u fajlu', () => {
    const s = (t: number): [number, number] => [300 / (1 + Math.exp(-(t - 0.25) / 0.025)) + 4 * Math.sin(t * 700), 500];
    const obican = ublazi(pokret(120, 0.5, s));
    const usporen = ublazi(pokret(120, 0.5, s, 4));
    for (let i = 0; i < 60; i++) expect(x(usporen, i)).toBeCloseTo(x(obican, i), 2);
  });
});

describe('ublaži deo', () => {
  it('menja samo zadati deo snimka', () => {
    const p = pokret(120, 1, (t, i) => [100 * t + (i % 2 ? 4 : -4), 500]);
    const pre = Float32Array.from(p.tacke);
    ublaziDeo(p, 40, 80, 1);
    expect([...p.tacke.subarray(0, 40 * PO_SLICI)]).toEqual([...pre.subarray(0, 40 * PO_SLICI)]);
    expect([...p.tacke.subarray(81 * PO_SLICI)]).toEqual([...pre.subarray(81 * PO_SLICI)]);
    expect(x(p.tacke, 60)).toBeCloseTo(50, 0);
  });

  it('kad je obrađena svaka druga ili svaka osma slika, popuni one između i izbaci skok', () => {
    for (const [fps, korak] of [[240, 2], [960, 8]] as const) {
      const p = pokret(fps, 0.5, (t) => [100 + 900 * t + 4000 * t * t, 500]);
      const tacno = Float32Array.from(p.tacke);
      const doo = p.vremena.length - 1;
      for (let i = 0; i <= doo; i++) if (i % korak) p.tacke.fill(NaN, i * PO_SLICI, (i + 1) * PO_SLICI);
      p.tacke[20 * korak * PO_SLICI + SAKA * POLJA] = 5000;
      ublaziDeo(p, 0, doo, korak);
      for (let i = 0; i <= doo - korak; i++) expect(Math.abs(x(p.tacke, i) - x(tacno, i))).toBeLessThan(1);
    }
  });
});
