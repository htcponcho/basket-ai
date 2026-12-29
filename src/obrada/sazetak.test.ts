import { describe, expect, it } from 'vitest';
import { promeniJezik } from '../jezik.ts';
import { suter } from './proba-suter.ts';
import { izmeriSut, MERE_SUTA, odDo, raspon, velicina } from './sazetak.ts';
import { nadjiSuteve, nadjiTrenutke, type Sut } from './sutevi.ts';
import { type Let, PO_SACI, PO_SLICI, POLJA, type Pokret, sekunda, type Strana, tacka } from './tacke.ts';
import { osobine, type Pogled } from './uglovi.ts';

const mera = (pogled: Pogled, id: string) => MERE_SUTA[pogled].find((m) => m.id === id)!;

function meri(p: Pokret, pogled: Pogled, id: string, ruka: Strana = 'desna'): number | null {
  const o = osobine(p.tacke, p.vremena.length)!;
  const s = nadjiSuteve(p, o)[0]!;
  return izmeriSut(mera(pogled, id), p, s, nadjiTrenutke(p, s, ruka, pogled, o), ruka, pogled, o);
}

describe('mere jednog šuta', () => {
  it('koleno se meri u najdubljem čučnju', () => {
    expect(meri(suter({ izbacaji: [2], koleno: 105 }), 'strana', 'koleno-cucanj')).toBeCloseTo(105, 0);
    expect(meri(suter({ izbacaji: [2], koleno: 130 }), 'strana', 'koleno-cucanj')).toBeCloseTo(130, 0);
  });

  it('glava se meri kad lopta krene gore, a ne kasnije kad se podigne', () => {
    for (const glava of [-25, 0, 20]) {
      expect(Math.abs(meri(suter({ izbacaji: [2], glava }), 'strana', 'glava-dizanje')! - glava)).toBeLessThan(2);
    }
  });

  it('od čučnja do izbačaja prođe četvrt sekunde', () => {
    expect(meri(suter({ izbacaji: [2] }), 'strana', 'ritam')).toBeCloseTo(0.25, 1);
  });

  it('meri koliko dugo ruka ostaje gore, a kad se snimak završi pre toga ne pogađa', () => {
    const kratko = meri(suter({ izbacaji: [2], drzi: 0.4 }), 'strana', 'ruka-gore')!;
    const dugo = meri(suter({ izbacaji: [2], drzi: 1.2 }), 'strana', 'ruka-gore')!;
    expect(dugo - kratko).toBeCloseTo(0.8, 1);
    expect(meri(suter({ izbacaji: [2], drzi: 5 }), 'strana', 'ruka-gore')).toBeNull();
  });

  it('pomoćna ruka: koliko pre izbačaja je stala', () => {
    // Glavna ruka tu ide 3,5 dužina trupa u sekundi, pa je pretekne posle oko 6 ms.
    expect(meri(suter({ izbacaji: [2], pogled: 'spreda', pomocna: 0.06 }), 'spreda', 'pomocna-pusta')).toBeCloseTo(0.054, 2);
    expect(meri(suter({ izbacaji: [2], pogled: 'spreda', pomocna: -0.2 }), 'spreda', 'pomocna-pusta')).toBe(0);
  });

  it('prsti pomoćne ruke se mere posle izbačaja', () => {
    expect(meri(suter({ izbacaji: [2], pogled: 'spreda' }), 'spreda', 'pomocna-saka-posle')).toBeCloseTo(0);
  });

  it('lakat u stranu: najviše od visine ramena do izbačaja, za obe ruke', () => {
    for (const ruka of ['desna', 'leva'] as const) {
      for (const lakat of [-0.1, 0, 0.3]) {
        expect(meri(suter({ izbacaji: [2], pogled: 'spreda', ruka, lakat }), 'spreda', 'lakat-u-stranu', ruka)).toBeCloseTo(lakat, 5);
      }
    }
  });

  it('lakat u stranu: ne računa se dok je lopta nisko ni posle izbačaja, a jedna loša slika ne menja broj', () => {
    const p = suter({ izbacaji: [2], pogled: 'spreda', lakat: 0.2 });
    /** Pomera lakat za još pola širine ramena u stranu, na slikama između dva vremena. */
    const pomeren = (od: number, doo: number): Pokret => {
      const tacke = Float32Array.from(p.tacke);
      for (let i = 0; i < p.vremena.length; i++) {
        if (sekunda(p, i) >= od && sekunda(p, i) <= doo) tacke[i * PO_SLICI + tacka('lakat', 'desna') * POLJA]! -= 100;
      }
      return { ...p, tacke };
    };
    const lakat = (pp: Pokret) => meri(pp, 'spreda', 'lakat-u-stranu');
    // Šaka prelazi rame oko 0,45 s pre izbačaja.
    expect(lakat(pomeren(1, 1.5))).toBeCloseTo(0.2, 5);
    expect(lakat(pomeren(2.05, 3))).toBeCloseTo(0.2, 5);
    expect(lakat(pomeren(1.8, 1.81))).toBeCloseTo(0.2, 5);
    expect(lakat(pomeren(1.75, 1.9))).toBeCloseTo(0.7, 5);
  });

  it('lakat u stranu: kad se lakat ne vidi, nema broja', () => {
    const p = suter({ izbacaji: [2], pogled: 'spreda' });
    const tacke = Float32Array.from(p.tacke);
    for (let i = 0; i < p.vremena.length; i++) tacke[i * PO_SLICI + tacka('lakat', 'desna') * POLJA + 2] = 0.3;
    expect(meri({ ...p, tacke }, 'spreda', 'lakat-u-stranu')).toBeNull();
  });

  it('dlan pomoćne ruke: dok je na lopti i posle izbačaja', () => {
    const p = suter({ izbacaji: [2], pogled: 'spreda' });
    const n = p.vremena.length;
    /** Šaka nađena na svakoj `svaka`-toj slici: 40° ispred lopte, a od 0,05 s pre izbačaja 45° ka košu. */
    const saSakom = (svaka: number): Pokret => ({
      ...p,
      saka: {
        strana: 'leva',
        tacke: new Float32Array(n * PO_SACI).fill(NaN),
        dlan: Float32Array.from(p.vremena, (t, i) => (i % svaka ? NaN : t < 1.95 ? -40 : 45)),
      },
    });
    expect(meri(saSakom(2), 'spreda', 'pomocna-na-lopti')).toBe(-40);
    expect(meri(saSakom(2), 'spreda', 'pomocna-dlan-posle')).toBe(45);
    // Dve slike su premalo, a bez merenja ili za drugu ruku nema broja.
    expect(meri(saSakom(12), 'spreda', 'pomocna-na-lopti')).toBeNull();
    expect(meri(p, 'spreda', 'pomocna-na-lopti')).toBeNull();
    expect(meri(saSakom(2), 'spreda', 'pomocna-dlan-posle', 'leva')).toBeNull();
  });

  it('ugao izbačaja lopte je ugao putanje u trenutku izbačaja, ispravljen za nagib telefona', () => {
    const p = suter({ izbacaji: [1.5, 4], trajanje: 6 });
    const o = osobine(p.tacke, p.vremena.length)!;
    const [prvi, drugi] = nadjiSuteve(p, o) as [Sut, Sut];
    const t = nadjiTrenutke(p, prvi, 'desna', 'strana', o);
    // Pri izbačaju 500 px/s udesno i 700 naviše: atan(700 / 500) = 54,5°.
    const lopta: Let[] = [{ t: sekunda(p, t.izbacaj!), x: 500, y: 700, vx: 500, vy: -700, r: 18, doo: 2, slika: 8, greska: 0.3 }];
    const ugao = (sut: Sut, izbacaj: number | null, oo = o, pp: Pokret = { ...p, lopta }) =>
      izmeriSut(mera('strana', 'ugao-lopte'), pp, sut, { ...t, izbacaj }, 'desna', 'strana', oo);

    expect(ugao(prvi, t.izbacaj)).toBeCloseTo(54.46, 1);
    // Vrh telefona udesno za 2°, pa lopta koja ide udesno na slici izgleda strmije nego što jeste, a ona ulevo ravnije.
    expect(ugao(prvi, t.izbacaj, { ...o, nagib: 2 })).toBeCloseTo(56.46, 1);
    expect(ugao(prvi, t.izbacaj, { ...o, nagib: 2, smer: -1 }, { ...p, lopta: [{ ...lopta[0]!, vx: -500 }] })).toBeCloseTo(52.46, 1);
    // Kad se izbačaj ručno pomeri malo kasnije, ugao je nešto manji, a kad se pomeri daleko, ne zna se.
    expect(ugao(prvi, t.izbacaj! + 3)).toBeLessThan(54);
    expect(ugao(prvi, t.izbacaj! + 20)).toBeNull();
    // Drugi šut nema svoj let, a bez praćenja nema ga nijedan.
    expect(ugao(drugi, nadjiTrenutke(p, drugi, 'desna', 'strana', o).izbacaj)).toBeNull();
    expect(ugao(prvi, t.izbacaj, o, p)).toBeNull();
  });

  it('stav se deli širinom ramena, bez obzira na to koliko su dugo ruke bile gore', () => {
    const kratko = meri(suter({ izbacaji: [2], pogled: 'spreda', trajanje: 8 }), 'spreda', 'stav');
    expect(kratko).toBeCloseTo(0.8, 2);
    expect(meri(suter({ izbacaji: [1.5], pogled: 'spreda', drzi: 2, trajanje: 4 }), 'spreda', 'stav')).toBeCloseTo(0.8, 2);
  });

  it('bez izbačaja nema nijednog broja', () => {
    const p = suter({ izbacaji: [2] });
    const o = osobine(p.tacke, p.vremena.length)!;
    for (const m of MERE_SUTA.strana) {
      expect(izmeriSut(m, p, { od: 0, doo: 100 }, { dizanje: null, cucanj: null, izbacaj: null, skok: null }, 'desna', 'strana', o)).toBeNull();
    }
  });
});

describe('prikaz', () => {
  it('orijentir se bar delom vidi na skali', () => {
    for (const m of [...MERE_SUTA.strana, ...MERE_SUTA.spreda]) {
      expect(m.osa[0]).toBeLessThan(m.osa[1]);
      const zona = m.orijentir?.zona;
      if (zona) expect(Math.max(zona[0], m.osa[0])).toBeLessThan(Math.min(zona[1], m.osa[1]));
    }
  });

  it('veličina je broj sa celom jedinicom, kod svake mere', () => {
    expect(velicina(mera('strana', 'doskok'), 1.9)).toBe('1,9 stopala');
    expect(odDo(mera('strana', 'doskok'), 1.9, 0.7)).toBe('sa 1,9 stopala na 0,7 stopala napred');
    for (const m of [...MERE_SUTA.strana, ...MERE_SUTA.spreda]) {
      for (const v of m.osa) if (/^\d/.test(m.ispis(v))) expect(m.ispis(v).slice(velicina(m, v).length), `${m.id} ${v}`).toMatch(/^( |$)/);
    }
  });

  it('na engleskom su raspon i promena bez ponavljanja, i svaka jedinica je cela', () => {
    promeniJezik('en');
    const r = [
      raspon(mera('spreda', 'podlaktica-pre'), [-24, -36, -31]), raspon(mera('strana', 'glava-dizanje'), [-4, 0, -2]),
      raspon(mera('spreda', 'pomocna-pusta'), [0.031, 0.052]), odDo(mera('strana', 'doskok'), 1.9, 0.7),
      odDo(mera('spreda', 'podlaktica-izbacaj'), -4, 3), velicina(mera('strana', 'doskok'), 1.9), velicina(mera('strana', 'ruka-gore'), 0.9),
    ];
    promeniJezik('sr');
    expect(r).toEqual([
      '24° to 36° toward the head', 'from straight to 4° down', '0.03 to 0.05 s before release', 'from 1.9 foot lengths to 0.7 foot lengths forward',
      'from 4° toward the head to 3° away from the head', '1.9 foot lengths', '0.9 s',
    ]);
  });

  it('raspon ne ponavlja jedinicu i smer', () => {
    expect(raspon(mera('strana', 'koleno-cucanj'), [107, 98, 109])).toBe('98° do 109°');
    expect(raspon(mera('spreda', 'podlaktica-pre'), [-24, -36, -31])).toBe('24° do 36° ka glavi');
    expect(raspon(mera('spreda', 'podlaktica-izbacaj'), [-2, 3])).toBe('2° ka glavi do 3° od glave');
    expect(raspon(mera('spreda', 'pomocna-pusta'), [0.031, 0.052])).toBe('0,03 do 0,05 s pre izbačaja');
    expect(raspon(mera('spreda', 'pomocna-na-lopti'), [-50, -37])).toBe('37° do 50° ispred lopte');
    expect(raspon(mera('spreda', 'lakat-u-stranu'), [0.31, 0.02, 0.35])).toBe('pravo do 0,35 širine ramena u stranu');
    expect(raspon(mera('spreda', 'lakat-u-stranu'), [0.31, 0.35])).toBe('0,31 do 0,35 širine ramena u stranu');
    expect(raspon(mera('strana', 'ruka-gore'), [0.91, 0.93])).toBe('0,9 s');
    expect(raspon(mera('strana', 'trup-izbacaj'), [0.2, -0.4])).toBe('pravo');
    expect(raspon(mera('strana', 'glava-dizanje'), [-4, 0, -2])).toBe('pravo do 4° nadole');
    expect(raspon(mera('strana', 'glava-dizanje'), [0, 3])).toBe('pravo do 3° nagore');
  });

  it('promena piše smer jednom, a kad se on promeni, oba puta', () => {
    expect(odDo(mera('strana', 'koleno-cucanj'), 118, 104)).toBe('sa 118° na 104°');
    expect(odDo(mera('spreda', 'podlaktica-pre'), -31, -12)).toBe('sa 31° na 12° ka glavi');
    expect(odDo(mera('spreda', 'podlaktica-izbacaj'), -4, 3)).toBe('sa 4° ka glavi na 3° od glave');
    expect(odDo(mera('strana', 'glava-dizanje'), 9, 0)).toBe('sa 9° nagore na pravo');
  });
});
