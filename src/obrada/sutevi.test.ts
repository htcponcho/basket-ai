import { describe, expect, it } from 'vitest';
import { proredi, suter } from './proba-suter.ts';
import { nadjiSuteve, nadjiTrenutke, pogodiRuku } from './sutevi.ts';
import { PO_SLICI, type Pokret, sekunda } from './tacke.ts';
import { osobine, type Pogled } from './uglovi.ts';

const nadji = (p: Pokret, korak = 12) => {
  const retko = proredi(p, korak);
  return nadjiSuteve(retko, osobine(retko.tacke, p.vremena.length)!);
};
const trenuci = (p: Pokret, pogled: Pogled = 'strana') =>
  nadji(p).map((s) => nadjiTrenutke(p, s, 'desna', pogled, osobine(p.tacke, p.vremena.length)!));

describe('nalaženje šuteva', () => {
  it('iz deset slika u sekundi nađe svaki šut i uzme ga celog', () => {
    const p = suter({ izbacaji: [2, 6, 9.5], trajanje: 11 });
    const s = nadji(p);
    expect(s).toHaveLength(3);
    s.forEach(({ od, doo }, k) => {
      const izbacaj = [2, 6, 9.5][k]!;
      expect(sekunda(p, od)).toBeLessThan(izbacaj - 1.1);
      expect(sekunda(p, doo)).toBeGreaterThan(izbacaj + 0.45);
    });
  });

  it('hvatanje lopte iznad glave nije šut', () => {
    // Noge miruju, a ruke se odmah spuste.
    expect(nadji(suter({ izbacaji: [2], koleno: 178, drzi: 0.05 }))).toHaveLength(0);
  });

  it('šut skoro bez čučnja ili bez zadržane ruke je i dalje šut', () => {
    expect(nadji(suter({ izbacaji: [2], koleno: 178, drzi: 0.8 }))).toHaveLength(1);
    expect(nadji(suter({ izbacaji: [2], koleno: 120, drzi: 0.05 }))).toHaveLength(1);
  });

  it('na snimku bez šuta ne nalazi ništa', () => {
    expect(nadji(suter({ izbacaji: [] }))).toEqual([]);
  });

  it('ostaje u granicama snimka kad je šut na samom početku ili kraju', () => {
    const p = suter({ izbacaji: [0.7, 3.8], trajanje: 4 });
    const s = nadji(p);
    expect(s).toHaveLength(2);
    expect(s[0]!.od).toBe(0);
    expect(s[1]!.doo).toBe(p.vremena.length - 1);
  });
});

describe('trenuci šuta', () => {
  it('izbačaj promašuje najviše jednu sliku na 60, 120 i 240 slika u sekundi', () => {
    for (const fps of [60, 120, 240]) {
      const p = suter({ izbacaji: [2], fps });
      expect(Math.abs(sekunda(p, trenuci(p)[0]!.izbacaj!) - 2)).toBeLessThanOrEqual(1.01 / fps);
    }
  });

  it('kod usporenog snimka računa stvarno vreme', () => {
    const p = suter({ izbacaji: [2], usporenje: 4 });
    expect(p.vremena.at(-1)).toBeGreaterThan(15);
    expect(Math.abs(sekunda(p, trenuci(p)[0]!.izbacaj!) - 2)).toBeLessThan(0.01);
  });

  it('najdublji čučanj nađe i sa strane i spreda', () => {
    // Spreda se gleda prosek od 0,15 s, a noge se posle čučnja opružaju brže nego što se savijaju.
    for (const [pogled, tolerancija] of [['strana', 0.01], ['spreda', 0.05]] as const) {
      const p = suter({ izbacaji: [2], pogled });
      expect(Math.abs(sekunda(p, trenuci(p, pogled)[0]!.cucanj!) - 1.75)).toBeLessThan(tolerancija);
    }
  });

  it('nađe kad lopta krene gore, sa strane i spreda', () => {
    for (const pogled of ['strana', 'spreda'] as const) {
      const p = suter({ izbacaji: [2], pogled });
      expect(Math.abs(sekunda(p, trenuci(p, pogled)[0]!.dizanje!) - 1.4)).toBeLessThan(0.03);
    }
  });

  it('kad je lopta već bila gore, ne pogađa kad je krenula', () => {
    const p = suter({ izbacaji: [2] });
    const t = nadjiTrenutke(p, { od: 200, doo: 300 }, 'desna', 'strana', osobine(p.tacke, p.vremena.length)!);
    expect(t.dizanje).toBeNull();
    expect(t.izbacaj).not.toBeNull();
  });

  it('kad je izbačaj postavljen ručno, ostali trenuci se traže pre njega', () => {
    const p = suter({ izbacaji: [2] });
    const t = nadjiTrenutke(p, nadji(p)[0]!, 'desna', 'strana', osobine(p.tacke, p.vremena.length)!, 200);
    expect(t.izbacaj).toBe(200);
    expect(t.cucanj).toBeLessThanOrEqual(200);
    expect(t.dizanje).toBeLessThan(200);
  });

  it('kratka rupa u gornjem delu tela ne pomera izbačaj za više od dve slike', () => {
    const p = suter({ izbacaji: [2] });
    p.tacke.fill(NaN, 234 * PO_SLICI, 237 * PO_SLICI);
    expect(Math.abs(trenuci(p)[0]!.izbacaj! - 240)).toBeLessThanOrEqual(2);
  });

  it('bez podataka nema ni trenutaka', () => {
    const p = suter({ izbacaji: [2] });
    const o = osobine(p.tacke, p.vremena.length)!;
    p.tacke.fill(NaN);
    expect(nadjiTrenutke(p, { od: 80, doo: 300 }, 'desna', 'strana', o)).toEqual({ dizanje: null, cucanj: null, izbacaj: null, skok: null });
  });
});

describe('glavna ruka', () => {
  it('je ona koja ide više', () => {
    for (const ruka of ['desna', 'leva'] as const) {
      const p = suter({ izbacaji: [2, 5], trajanje: 7, ruka });
      expect(pogodiRuku(p, nadji(p), osobine(p.tacke, p.vremena.length)!)).toBe(ruka);
    }
  });
});
