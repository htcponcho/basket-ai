import { describe, expect, it } from 'vitest';
import { suter, uKretanju } from './proba-suter.ts';
import { deoZaPrikaz } from './skelet.ts';
import type { Pokret } from './tacke.ts';

describe('deo snimka koji se prikazuje', () => {
  const uspravno = suter({ izbacaji: [2] });
  const vodoravno: Pokret = { ...uspravno, sirina: 1920, visina: 1080 };

  it('uspravan snimak se vidi ceo', () => {
    expect(deoZaPrikaz(uspravno, 0, 400)).toEqual({ levo: 0, sirina: uspravno.sirina });
  });

  it('na vodoravnom je to deo oko igrača, bez obzira na njegovu veličinu u kadru', () => {
    const { levo, sirina } = deoZaPrikaz(vodoravno, 0, 400);
    expect(sirina).toBeGreaterThan(0.75 * 1080);
    expect(sirina).toBeLessThan(1080);
    // Šuter stoji na x = 500.
    expect(levo).toBeLessThan(500);
    expect(levo + sirina).toBeGreaterThan(500);
  });

  it('kad igrač trči, vidi se ceo put, ali se nikad ne izlazi iz slike', () => {
    const p = { ...uKretanju(uspravno, { izbacaj: 2, trci: 2 }), sirina: 1920, visina: 1080 };
    const stoji = deoZaPrikaz(p, 190, 300);
    const trci = deoZaPrikaz(p, 120, 300);
    expect(trci.sirina).toBeGreaterThan(stoji.sirina);
    expect(trci.levo).toBeGreaterThanOrEqual(0);
    expect(trci.levo + trci.sirina).toBeLessThanOrEqual(1920);
  });

  it('kad se vidi let ili je obeležen obruč, i oni stanu u prikaz', () => {
    const sam = deoZaPrikaz(vodoravno, 0, 400);
    const { levo, sirina } = deoZaPrikaz(vodoravno, 0, 400, [{ x: 1700, y: 300 }]);
    expect(levo).toBe(sam.levo);
    expect(levo + sirina).toBeGreaterThan(1750);
    expect(levo + sirina).toBeLessThanOrEqual(1920);
    expect(deoZaPrikaz(vodoravno, 0, 400, [{ x: 520, y: 100 }])).toEqual(sam);
  });

  it('bez ijedne tačke se vidi ceo', () => {
    expect(deoZaPrikaz({ ...vodoravno, tacke: new Float32Array(vodoravno.tacke.length).fill(NaN) }, 0, 400)).toEqual({ levo: 0, sirina: 1920 });
  });
});
