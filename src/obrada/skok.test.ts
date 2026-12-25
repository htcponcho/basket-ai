import { describe, expect, it } from 'vitest';
import { nastavi, suter, uKretanju } from './proba-suter.ts';
import { izmeriSut, MERE_SUTA } from './sazetak.ts';
import { prepoznajVrstu } from './skok.ts';
import { nadjiSuteve, nadjiTrenutke } from './sutevi.ts';
import { type Pokret, sekunda } from './tacke.ts';
import { osobine, osobineSuta, type Pogled } from './uglovi.ts';

/** Svi šutevi sa snimka, onako kako ih računa aplikacija. */
function obradi(p: Pokret, pogled: Pogled = 'strana') {
  const o = osobine(p.tacke, p.vremena.length)!;
  const sutevi = nadjiSuteve(p, o).map((s) => {
    const os = osobineSuta(p, s, o);
    const t = nadjiTrenutke(p, s, 'desna', pogled, os);
    return {
      ...t,
      vreme: sekunda(p, t.izbacaj!),
      mera: (id: string) => izmeriSut(MERE_SUTA[pogled].find((m) => m.id === id)!, p, s, t, 'desna', pogled, os),
    };
  });
  return { sutevi, vrsta: prepoznajVrstu(p, sutevi, o) };
}
const sut = (p: Pokret, pogled?: Pogled) => {
  const { sutevi, vrsta } = obradi(p, pogled);
  expect(sutevi).toHaveLength(1);
  return { ...sutevi[0]!, vrsta };
};
/** Jedan šut u drugoj sekundi, sa čučnjem dovoljno rano da igrač stigne da skoči. */
const uSkoku = (kako: Partial<Parameters<typeof uKretanju>[1]>, pogled: Pogled = 'strana') =>
  uKretanju(suter({ izbacaji: [2], cucanj: 0.5, pogled }), { izbacaj: 2, skok: 0.3, ...kako });

describe('skok', () => {
  it('visina, trenutak izbačaja i mesto doskoka su onakvi kakvi su zadati', () => {
    for (const skok of [0.1, 0.3, 0.45]) {
      for (const [posleVrha, doskok] of [[-0.1, 1], [0, 0], [0.05, -0.5]] as const) {
        const s = sut(uSkoku({ skok, posleVrha, doskok }));
        expect(s.mera('visina-skoka')).toBeCloseTo(skok, 2);
        expect(s.mera('izbacaj-skok')).toBeCloseTo(posleVrha, 2);
        expect(s.mera('doskok')).toBeCloseTo(doskok, 1);
        expect(s.mera('koleno-cucanj')).toBeCloseTo(105, 0);
      }
    }
  });

  it('spreda je doskok ka glavnoj ruci pozitivan, a ona je na slici levo', () => {
    expect(sut(uSkoku({ doskok: -1 }, 'spreda'), 'spreda').mera('doskok-u-stranu')).toBeCloseTo(1, 1);
    expect(sut(uSkoku({ doskok: 0.5 }, 'spreda'), 'spreda').mera('doskok-u-stranu')).toBeCloseTo(-0.5, 1);
  });

  it('nema ga kad igrač stoji ili se samo podigne na prste', () => {
    for (const visina of [0, 0.04]) {
      const s = sut(uSkoku({ skok: visina }));
      expect(s.skok).toBeNull();
      expect(s.vrsta).toBe('mesto');
      expect(s.mera('doskok')).toBeNull();
    }
  });

  it('kad je snimak presečen usred skoka, ne pogađa', () => {
    // Skok od 45 cm traje 0,61 s, pa je igrač u vazduhu do 2,30 s.
    const p = uSkoku({ skok: 0.45 });
    for (const kraj of [2.1, 2.2, 2.3, 2.35]) {
      expect(sut({ ...p, vremena: p.vremena.subarray(0, Math.round(kraj * 120)) }).skok).toBeNull();
    }
    expect(sut({ ...p, vremena: p.vremena.subarray(0, Math.round(2.45 * 120)) }).mera('visina-skoka')).toBeCloseTo(0.45, 2);
  });
});

describe('šut iz kretanja', () => {
  it('čučanj je kad su obe noge na podu, a ne kad je u trku jedna savijena', () => {
    for (const trci of [2.5, -2.5]) {
      for (const korak of [0, 0.11, 0.22, 0.33, 0.44, 0.55]) {
        const s = sut(uSkoku({ trci, korak }));
        expect(s.vrsta).toBe('kretanje');
        expect(s.mera('koleno-cucanj')).toBeCloseTo(105, 0);
        expect(s.mera('ritam')).toBeCloseTo(0.5, 1);
      }
    }
  });

  it('lopta kreće gore tek posle driblinga', () => {
    for (const trci of [0, 2]) {
      const s = sut(uSkoku({ dribla: true, trci }));
      expect(s.dizanje! / 120 - s.vreme).toBeCloseTo(-0.6, 1);
    }
  });

  it('kad igrač priđe kameri, stav se deli širinom ramena na mestu sa koga šutira', () => {
    for (const pre of [1, 0.8, 0.6]) expect(Math.abs(sut(uSkoku({ pre }, 'spreda'), 'spreda').mera('stav')! - 0.8)).toBeLessThan(0.1);
    expect(sut(uSkoku({ pre: 0.5 }, 'spreda'), 'spreda').vrsta).toBe('kretanje');
  });

  it('nalazi i šuteve sa različite udaljenosti od kamere', () => {
    const velicine = [1, 0.5, 1, 0.65, 0.8];
    const p = nastavi(...velicine.map((velicina) => uKretanju(suter({ izbacaji: [2], pogled: 'spreda' }), { izbacaj: 2, velicina })));
    const { sutevi, vrsta } = obradi(p, 'spreda');
    expect(sutevi).toHaveLength(5);
    expect(vrsta).toBe('mesto');
    for (const s of sutevi) expect(Math.abs(s.mera('stav')! - 0.8)).toBeLessThan(0.1);
    // Isti igrač ima isti razmak kolena, ma koliki bio na slici.
    const kolena = sutevi.map((s) => s.mera('kolena-cucanj')!);
    expect(Math.max(...kolena) - Math.min(...kolena)).toBeLessThan(0.05);
  });
});
