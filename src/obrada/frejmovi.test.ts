import { describe, expect, it } from 'vitest';
import { brzinaKamere, opsezi, statistikaFrejmova, umanji, usporenje } from './frejmovi.ts';

const ravnomerno = (n: number, fps: number) => Array.from({ length: n }, (_, i) => i / fps);

describe('statistikaFrejmova', () => {
  it('računa brzinu i trajanje ravnomernog snimka', () => {
    const s = statistikaFrejmova(ravnomerno(180, 60))!;
    expect(s.broj).toBe(180);
    expect(s.fps).toBeCloseTo(60, 6);
    expect(s.trajanje).toBeCloseTo(3, 6);
    expect(s.najveciRazmak).toBeCloseTo(1, 6);
  });

  it('ne zavisi od redosleda, jer su slike u fajlu ispremeštane', () => {
    const t = ravnomerno(60, 30);
    const ispremestano = [...t].sort((a, b) => Math.sin(a * 999) - Math.sin(b * 999));
    expect(statistikaFrejmova(ispremestano)).toEqual(statistikaFrejmova(t));
  });

  it('otkriva preskočene slike', () => {
    const t = ravnomerno(60, 60).filter((_, i) => i < 20 || i > 22);
    expect(statistikaFrejmova(t)!.najveciRazmak).toBeCloseTo(4, 6);
  });

  it('ne izmišlja brzinu kad nema dovoljno slika', () => {
    expect(statistikaFrejmova([])).toBeNull();
    expect(statistikaFrejmova([1])).toBeNull();
    expect(statistikaFrejmova([1, 1])).toBeNull();
  });
});

describe('usporeni snimak', () => {
  it('čita brzinu kamere iz Android oznake (4 bajta)', () => {
    const b = new Uint8Array(4);
    new DataView(b.buffer).setFloat32(0, 120);
    expect(brzinaKamere({ 'com.android.capture.fps': b })).toBe(120);
  });

  it('čita i tekst, a neispravno odbija', () => {
    expect(brzinaKamere({ 'com.android.capture.fps': '240.000' })).toBe(240);
    expect(brzinaKamere({ 'com.android.capture.fps': 'x' })).toBeNull();
    expect(brzinaKamere({ 'com.android.capture.fps': '0' })).toBeNull();
    expect(brzinaKamere({})).toBeNull();
    expect(brzinaKamere(undefined)).toBeNull();
  });

  it('razlikuje usporen snimak od običnog', () => {
    expect(usporenje(30, 120)).toBe(4);
    expect(usporenje(59.94, 60)).toBe(1);
    expect(usporenje(120, 120)).toBe(1);
    expect(usporenje(60, null)).toBe(1);
  });
});

describe('umanji', () => {
  it('čuva odnos strana i nikad ne povećava', () => {
    expect(umanji(1080, 1920, 960)).toEqual([540, 960]);
    expect(umanji(3840, 2160, 960)).toEqual([960, 540]);
    expect(umanji(640, 480, 960)).toEqual([640, 480]);
  });
});

describe('opsezi', () => {
  it('spaja uzastopne slike', () => {
    const da = new Set([0, 1, 2, 5, 8, 9]);
    expect(opsezi(10, (i) => da.has(i))).toEqual([[0, 2], [5, 5], [8, 9]]);
    expect(opsezi(10, () => false)).toEqual([]);
  });
});
