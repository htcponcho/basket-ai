import type { HandLandmarkerResult } from '@mediapipe/tasks-vision';
import { describe, expect, it } from 'vitest';
import { isecakSake, okretDlana, upisiSaku } from './saka.ts';
import { PO_SACI, PO_SLICI, POLJA, type Saka, type Strana, tacka } from './tacke.ts';

/**
 * Leva šaka sa prstima naviše, gledana spreda: x je udesno na slici, y nadole, z od kamere.
 * `okret` je koliko je dlan okrenut iz položaja sa strane lopte ka kameri.
 */
function saka3D(okret: number, strana: Strana = 'leva') {
  const u = (okret * Math.PI) / 180;
  const t = Array.from({ length: 21 }, () => ({ x: 0, y: 0, z: 0, visibility: 1 }));
  // Dok je dlan okrenut u stranu, kažiprst je bliži igraču, a mali prst kameri.
  const upisi = (i: number, napred: number, gore: number) => {
    t[i] = { x: -napred * Math.sin(u), y: -gore, z: napred * Math.cos(u), visibility: 1 };
  };
  upisi(5, 0.03, 0.09);
  upisi(17, -0.03, 0.08);
  return strana === 'leva' ? t : t.map((q) => ({ ...q, x: -q.x }));
}

describe('okrenutost dlana', () => {
  it('0 je u stranu, plus ka košu, minus ispred lopte', () => {
    for (const okret of [-60, -20, 0, 45, 90]) expect(okretDlana(saka3D(okret), 'leva')).toBeCloseTo(okret);
  });

  it('desna šaka je leva u ogledalu', () => {
    for (const okret of [-60, 0, 45]) expect(okretDlana(saka3D(okret, 'desna'), 'desna')).toBeCloseTo(okret);
  });
});

describe('koja je šaka pomoćna', () => {
  const TRUP = 300;
  const telo = new Float32Array(PO_SLICI);
  const upisiTelo = (deo: 'saka' | 'prsti' | 'mali', x: number, y: number) => telo.set([x, y, 1], tacka(deo, 'leva') * POLJA);
  upisiTelo('saka', 600, 500);
  upisiTelo('prsti', 590, 440);
  upisiTelo('mali', 610, 440);
  const isecak = isecakSake(telo, 0, 'leva', TRUP);

  /** Nalaz modela sa šakama čiji je zglob na zadatom mestu slike. */
  const nalaz = (...sake: { x: number; y: number; ime: string }[]): HandLandmarkerResult => {
    const handedness = sake.map((s) => [{ score: 1, index: 0, categoryName: s.ime, displayName: s.ime }]);
    return {
      landmarks: sake.map((s) =>
        Array.from({ length: 21 }, () => ({
          x: (s.x - isecak.x) / isecak.stranica, y: (s.y - isecak.y) / isecak.stranica, z: 0, visibility: 1,
        }))),
      worldLandmarks: sake.map(() => saka3D(40)),
      handedness,
      handednesses: handedness,
    };
  };
  const prazna = (): Saka => ({ strana: 'leva', tacke: new Float32Array(PO_SACI).fill(NaN), dlan: new Float32Array(1).fill(NaN) });

  it('isečak obuhvata zglob i mesto iznad prstiju', () => {
    expect(isecak).toEqual({ x: 450, y: 260, stranica: 300 });
  });

  it('uzima šaku bližu zglobu pomoćne ruke i vraća je u piksele slike', () => {
    const s = prazna();
    expect(upisiSaku(s, 0, nalaz({ x: 520, y: 480, ime: 'Right' }, { x: 605, y: 505, ime: 'Left' }), isecak, telo, TRUP)).toBe(true);
    expect(s.tacke[0]).toBeCloseTo(605, 2);
    expect(s.tacke[1]).toBeCloseTo(505, 2);
    expect(s.dlan[0]).toBeCloseTo(40);
  });

  it('ne upisuje ništa kad je šaka daleko, kad je pogrešna ili kad je nema', () => {
    for (const n of [nalaz({ x: 480, y: 300, ime: 'Left' }), nalaz({ x: 605, y: 505, ime: 'Right' }), nalaz()]) {
      const s = prazna();
      expect(upisiSaku(s, 0, n, isecak, telo, TRUP)).toBe(false);
      expect(s.dlan[0]).toBeNaN();
      expect(s.tacke[0]).toBeNaN();
    }
  });
});
