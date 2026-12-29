import { describe, expect, it } from 'vitest';
import { type Deo, GORNJI_DEO, NOS, OKO, PO_SLICI, POLJA, type Strana, tacka } from './tacke.ts';
import { izmeri, MERE, odVertikale, osobine, type Pogled, skeletMoguc, ugao } from './uglovi.ts';

type XY = [number, number];
const t = ([x, y]: XY) => ({ x, y, v: 1 });

/** Uspravno telo; pojedine tačke se zadaju po potrebi. */
function telo(pogled: Pogled, izmene: Partial<Record<`${Deo}:${Strana}` | 'nos' | 'oko', XY>> = {}): Float32Array {
  const pola = pogled === 'spreda' ? 80 : 5;
  const podrazumevano: Record<Deo, number> = {
    uho: 300, rame: 400, lakat: 550, saka: 680, prsti: 720, mali: 720, kuk: 700, koleno: 950, clanak: 1200, stopalo: 1220,
  };
  const slika = new Float32Array(PO_SLICI);
  const upisi = (j: number, [x, y]: XY) => slika.set([x, y, 1], j * POLJA);
  for (const [deo, y] of Object.entries(podrazumevano) as [Deo, number][]) {
    // Spreda je desna strana tela na levoj strani slike.
    upisi(tacka(deo, 'desna'), izmene[`${deo}:desna`] ?? [500 - (deo === 'uho' ? pola / 3 : pola), y]);
    upisi(tacka(deo, 'leva'), izmene[`${deo}:leva`] ?? [500 + (deo === 'uho' ? pola / 3 : pola), y]);
  }
  upisi(NOS, izmene.nos ?? (pogled === 'spreda' ? [500, 310] : [560, 310]));
  if (izmene.oko) for (const oko of Object.values(OKO)) upisi(oko, izmene.oko);
  return slika;
}

const snimak = (tacke: Float32Array) => ({ tacke, sirina: 1080, visina: 1920 });

function meri(pogled: Pogled, id: string, tacke: Float32Array, ruka: Strana = 'desna', o = osobine(telo(pogled), 1)!) {
  return izmeri(MERE[pogled].find((m) => m.id === id)!, snimak(tacke), 0, ruka, o);
}

describe('osnovni uglovi', () => {
  it('ugao u zglobu', () => {
    expect(ugao(t([0, 0]), t([0, 100]), t([0, 200]))).toBeCloseTo(180);
    expect(ugao(t([0, 0]), t([0, 100]), t([100, 100]))).toBeCloseTo(90);
    expect(ugao(t([100, 100]), t([0, 100]), t([0, 0]))).toBeCloseTo(90);
  });

  it('otklon od vertikale', () => {
    expect(odVertikale(t([100, 200]), t([100, 100]))).toBeCloseTo(0);
    expect(odVertikale(t([100, 200]), t([200, 100]))).toBeCloseTo(45);
    expect(odVertikale(t([100, 200]), t([0, 100]))).toBeCloseTo(-45);
  });
});

describe('nagib telefona', () => {
  it('ne menja nijednu meru kad je poznat', () => {
    /** Cela slika okrenuta oko svoje sredine za toliko stepeni, vrhom udesno. */
    const okreni = (slika: Float32Array, stepeni: number) => {
      const s = Math.sin((stepeni * Math.PI) / 180);
      const c = Math.cos((stepeni * Math.PI) / 180);
      return slika.map((v, k) => (
        k % POLJA === 0 ? 540 + (v - 540) * c - (slika[k + 1]! - 960) * s : k % POLJA === 1 ? 960 + (v - 960) * c + (slika[k - 1]! - 540) * s : v));
    };
    for (const pogled of ['strana', 'spreda'] as const) {
      const uspravno = telo(pogled, { 'saka:desna': [530, 420], 'saka:leva': [610, 430], 'prsti:leva': [600, 390], 'mali:leva': [620, 390], 'rame:desna': [440, 402] });
      const o = osobine(uspravno, 1)!;
      for (const m of MERE[pogled]) {
        const pravo = izmeri(m, snimak(uspravno), 0, 'desna', o)!;
        const nagnuto = snimak(okreni(uspravno, -4));
        expect(izmeri(m, nagnuto, 0, 'desna', { ...o, nagib: -4 })).toBeCloseTo(pravo, 3);
      }
      const trup = MERE[pogled].find((m) => m.id.startsWith('trup'))!;
      const bezIspravke = izmeri(trup, snimak(okreni(uspravno, -4)), 0, 'desna', o)!;
      expect(Math.abs(bezIspravke - izmeri(trup, snimak(uspravno), 0, 'desna', o)!)).toBeCloseTo(4, 3);
    }
  });
});

describe('prepoznavanje pogleda', () => {
  it('razlikuje snimak spreda od snimka sa strane i vidi kuda igrač gleda', () => {
    expect(osobine(telo('spreda'), 1)!.pogled).toBe('spreda');
    expect(osobine(telo('strana'), 1)).toMatchObject({ pogled: 'strana', smer: 1 });
    expect(osobine(telo('strana', { nos: [440, 310] }), 1)!.smer).toBe(-1);
  });

  it('širinu ramena uzima samo dok su ruke spuštene', () => {
    const gore = { 'saka:desna': [450, 200], 'saka:leva': [550, 200], 'rame:desna': [440, 390], 'rame:leva': [560, 390] } as const;
    const tacke = new Float32Array(PO_SLICI * 3);
    [telo('spreda'), telo('spreda', { ...gore } as never), telo('spreda', { ...gore } as never)].forEach((s, i) => tacke.set(s, i * PO_SLICI));
    expect(osobine(tacke, 3)!.ramena).toBeCloseTo(160);
  });

  it('bez tela nema osobina', () => {
    expect(osobine(new Float32Array(PO_SLICI).fill(NaN), 1)).toBeNull();
  });
});

describe('mere sa strane', () => {
  it('koleno i lakat', () => {
    expect(meri('strana', 'koleno', telo('strana'))).toBeCloseTo(180);
    const cucanj = telo('strana', { 'kuk:desna': [495, 700], 'koleno:desna': [645, 850], 'clanak:desna': [495, 1000] });
    expect(meri('strana', 'koleno', cucanj)).toBeCloseTo(90);
    const savijen = telo('strana', { 'lakat:desna': [645, 400], 'saka:desna': [645, 260] });
    expect(meri('strana', 'lakat', savijen)).toBeCloseTo(90);
  });

  it('podlaktica i trup idu ka košu i kad igrač šutira ulevo', () => {
    const udesno = telo('strana', { 'lakat:desna': [600, 400], 'saka:desna': [700, 300] });
    expect(meri('strana', 'podlaktica', udesno)).toBeCloseTo(45);
    const levak = telo('strana', { nos: [440, 310], 'lakat:leva': [400, 400], 'saka:leva': [300, 300] });
    expect(meri('strana', 'podlaktica', levak, 'leva', osobine(levak, 1)!)).toBeCloseTo(45);
  });

  it('glava: kad se gleda pravo oko je 15° iznad uha, a više od toga je nagore', () => {
    const pravo: XY = [500 + 100 * Math.cos(Math.PI / 12), 300 - 100 * Math.sin(Math.PI / 12)];
    expect(meri('strana', 'glava', telo('strana', { 'uho:desna': [500, 300], oko: pravo }))).toBeCloseTo(0);
    expect(meri('strana', 'glava', telo('strana', { 'uho:desna': [500, 300], oko: [600, 200] }))).toBeCloseTo(30);
    expect(meri('strana', 'glava', telo('strana', { 'uho:desna': [500, 300], oko: [600, 300] }))).toBeCloseTo(-15);
  });

  it('glava se kod levaka meri na levoj strani, i kad gleda ulevo', () => {
    const levak = telo('strana', { nos: [440, 310], 'uho:leva': [500, 300], oko: [400, 200] });
    expect(meri('strana', 'glava', levak, 'leva', osobine(levak, 1)!)).toBeCloseTo(30);
  });
});

describe('mere spreda', () => {
  it('podlaktica ka glavi je negativna i za desnu i za levu ruku', () => {
    // Desna ruka je na levoj strani slike, pa je „ka glavi“ udesno.
    expect(meri('spreda', 'podlaktica-bocno', telo('spreda', { 'lakat:desna': [380, 380], 'saka:desna': [430, 330] }))).toBeCloseTo(-45);
    expect(meri('spreda', 'podlaktica-bocno', telo('spreda', { 'lakat:leva': [620, 380], 'saka:leva': [570, 330] }), 'leva')).toBeCloseTo(-45);
  });

  it('lakat u stranu je pozitivan i za desnu i za levu ruku, a 1 je širina ramena', () => {
    const lakat = (izmene: Parameters<typeof telo>[1], ruka: Strana) => meri('spreda', 'lakat-bocno', telo('spreda', izmene), ruka);
    // Ramena su na 420 i 580, dakle 160 piksela.
    expect(lakat({ 'lakat:desna': [420, 380] }, 'desna')).toBeCloseTo(0);
    expect(lakat({ 'lakat:desna': [372, 380] }, 'desna')).toBeCloseTo(0.3);
    expect(lakat({ 'lakat:leva': [628, 380] }, 'leva')).toBeCloseTo(0.3);
    expect(lakat({ 'lakat:desna': [452, 380] }, 'desna')).toBeCloseTo(-0.2);
    // Kad ode samo šaka, a lakat ostane u liniji ramena, naginje se podlaktica, a ne beži lakat.
    const samoSaka = { 'lakat:desna': [420, 380], 'saka:desna': [470, 330] } as const;
    expect(lakat({ ...samoSaka } as never, 'desna')).toBeCloseTo(0);
    expect(meri('spreda', 'podlaktica-bocno', telo('spreda', { ...samoSaka } as never))).toBeCloseTo(-45);
  });

  it('prsti pomoćne ruke od lopte su pozitivni i kad je pomoćna leva i kad je desna', () => {
    // Pomoćna ruka dešnjaka je na desnoj strani slike, pa je „od lopte“ udesno.
    const desnjak = { 'saka:leva': [560, 300], 'prsti:leva': [590, 270], 'mali:leva': [610, 250] } as const;
    expect(meri('spreda', 'pomocna-saka', telo('spreda', { ...desnjak } as never))).toBeCloseTo(45);
    const levak = { 'saka:desna': [440, 300], 'prsti:desna': [410, 270], 'mali:desna': [390, 250] } as const;
    expect(meri('spreda', 'pomocna-saka', telo('spreda', { ...levak } as never), 'leva')).toBeCloseTo(45);
  });

  it('dok pomoćna ruka visi ne prikazuje ugao prstiju', () => {
    const visi = meri('spreda', 'pomocna-saka', telo('spreda'))!;
    expect(MERE.spreda.find((m) => m.id === 'pomocna-saka')!.ispis(visi)).toBe('prsti su nadole');
  });

  it('kolena: 1 je iznad članaka, manje od 1 je ka unutra', () => {
    expect(meri('spreda', 'kolena', telo('spreda'))).toBeCloseTo(1);
    expect(meri('spreda', 'kolena', telo('spreda', { 'koleno:desna': [460, 950], 'koleno:leva': [540, 950] }))).toBeCloseTo(0.5);
  });

  it.each([[1080, 1920], [1920, 1080]])('savijena kolena su bliža telefonu, a zbog toga ne ispadnu razmaknutija, %i×%i', (sirina, visina) => {
    /** Noge kako ih vidi telefon na daljini `d` i visini `h`. Potkolenica je 0,42 m i nagnuta napred. */
    const noge = (d: number, h: number, odnos: number, napred: number) => {
      const vidi = (x: number, y: number, bliza: number): XY =>
        [sirina / 2 + (0.78 * 1920 * x) / (d - bliza), visina / 2 + (0.78 * 1920 * (h - y)) / (d - bliza)];
      const u = (napred * Math.PI) / 180;
      const [gore, bliza] = [0.07 + 0.42 * Math.cos(u), 0.42 * Math.sin(u)];
      return telo('spreda', {
        'clanak:desna': vidi(-0.15, 0.07, 0), 'clanak:leva': vidi(0.15, 0.07, 0),
        'koleno:desna': vidi(-0.15 * odnos, gore, bliza), 'koleno:leva': vidi(0.15 * odnos, gore, bliza),
      });
    };
    const kolena = MERE.spreda.find((m) => m.id === 'kolena')!;
    for (const [d, h] of [[2, 0.7], [3, 1], [3, 1.4], [5, 0.9]] as const) {
      for (const odnos of [0.8, 1, 1.3]) {
        const stoji = noge(d, h, odnos, 0);
        const o = osobine(stoji, 1)!;
        for (const napred of [0, 25, 38]) {
          expect(izmeri(kolena, { tacke: noge(d, h, odnos, napred), sirina, visina }, 0, 'desna', o)).toBeCloseTo(odnos, 2);
        }
      }
    }
  });

  it('dužina potkolenice se uzima dok igrač stoji pravo i na uobičajenoj daljini', () => {
    const cucanj = telo('spreda', { 'koleno:desna': [420, 1000], 'koleno:leva': [580, 1000] });
    // Prišao je telefonu, pa je dva puta veći.
    const blizu = telo('spreda').map((v, k) => (k % POLJA === 2 ? v : 2 * v));
    const puta = (n: number, slika: Float32Array) => Array<Float32Array>(n).fill(slika);
    const slike = [...puta(4, telo('spreda')), ...puta(3, cucanj), ...puta(5, blizu)];
    const tacke = new Float32Array(PO_SLICI * slike.length);
    slike.forEach((s, i) => tacke.set(s, i * PO_SLICI));
    expect(osobine(tacke, slike.length)!.potkolenica).toBe(250);
  });

  it('kad su stopala spojena, razmak kolena se ne meri', () => {
    expect(meri('spreda', 'kolena', telo('spreda', { 'clanak:desna': [495, 1200], 'clanak:leva': [505, 1200] }))).toBeNull();
  });

  it('nagib glave ka glavnoj ruci je pozitivan', () => {
    const o = meri('spreda', 'glava-bocno', telo('spreda', { 'uho:desna': [470, 330], 'uho:leva': [530, 270] }));
    expect(o).toBeCloseTo(45);
  });
});

describe('pouzdanost', () => {
  it('ne prikazuje broj kad model tačku ne vidi dobro', () => {
    const s = telo('strana');
    s[tacka('koleno', 'desna') * POLJA + 2] = 0.3;
    expect(meri('strana', 'koleno', s)).toBeNull();
    expect(meri('strana', 'lakat', s)).not.toBeNull();
  });

  it('kad je gornji deo tela obrisan, noge se i dalje mere', () => {
    const s = telo('spreda').fill(NaN, 0, GORNJI_DEO);
    expect(meri('spreda', 'podlaktica-bocno', s)).toBeNull();
    expect(meri('spreda', 'glava-bocno', s)).toBeNull();
    expect(meri('spreda', 'kolena', s)).toBeCloseTo(1);
  });

  it('dok ruka visi ne prikazuje ugao podlaktice', () => {
    const visi = meri('spreda', 'podlaktica-bocno', telo('spreda'))!;
    expect(MERE.spreda[0]!.ispis(visi)).toBe('šaka je ispod lakta');
  });

  it('odbacuje skelet kome je trup nemoguće dugačak, i kad je vidljivost odlična', () => {
    const o = osobine(telo('spreda'), 1)!;
    // Kao na probnom snimku: ramena „pobegnu“ na visinu lica jer je lopta zamenjena za glavu.
    const pogresan = telo('spreda', { 'rame:desna': [420, 320], 'rame:leva': [580, 320] });
    expect(skeletMoguc(pogresan, 0, o)).toBe(false);
    // Podignute ruke normalno podignu i ramena, za oko 10%.
    expect(skeletMoguc(telo('spreda', { 'rame:desna': [430, 370], 'rame:leva': [570, 370] }), 0, o)).toBe(true);
  });
});
