import { describe, expect, it } from 'vitest';
import { nagibIzLinija, type Pozadina, sabiracPozadine, uspravneLinije } from './nagib.ts';

const W = 1080;
const H = 1920;

interface Stub {
  x: number;
  od: number;
  doo: number;
  /** Otklon od uspravnog, vrhom udesno. */
  ugao: number;
}

/** Siva pozadina sa svetlim stubovima širine 20 piksela i blagim šumom. */
function slika(stubovi: Stub[], nemir = 1): Pozadina {
  const siva = new Float32Array(W * H);
  for (let i = 0; i < siva.length; i++) siva[i] = 90 + ((i * 7919) % 5) * 0.4;
  for (const { x, od, doo, ugao } of stubovi) {
    const nagib = Math.tan((ugao * Math.PI) / 180);
    for (let y = od; y < doo; y++) {
      const levo = x - (y - (od + doo) / 2) * nagib;
      for (let k = Math.floor(levo); k <= levo + 20; k++) {
        // Ivica pada između piksela, pa je piksel na njoj delom obojen.
        const deo = Math.min(1, k + 1 - levo, levo + 20 - k);
        if (k >= 0 && k < W && deo > 0) siva[y * W + k]! += 60 * deo;
      }
    }
  }
  return { sirina: W, visina: H, siva, nemir: new Float32Array(W * H).fill(nemir) };
}

const nagib = (p: Pozadina, x = W / 2) => nagibIzLinija(uspravneLinije(p), p, x);
const stubovi = (ugao: number, sirenje = 0): Stub[] =>
  [150, 420, 700, 960].map((x, i) => ({ x, od: 200 + 60 * i, doo: 800 + 90 * i, ugao: ugao + (sirenje * (x - W / 2)) / (W / 2) }));

/** Prozori zgrade preko puta igrališta: visoki samo 22 piksela, u dva reda. */
const prozori = (ugao: number, kolone: number[]): Stub[] =>
  kolone.flatMap((x) => [640, 730, 820].map((od) => ({ x: x - (od - H / 2) * Math.tan((ugao * Math.PI) / 180), od, doo: od + 22, ugao })));

describe('nagib telefona', () => {
  it('čita se sa stvari koje stoje uspravno', () => {
    for (const ugao of [-6, -1.7, 0, 3.2]) expect(nagib(slika(stubovi(ugao)))).toBeCloseTo(ugao, 0.5);
  });

  it('jedna nakrivljena stvar ga ne menja', () => {
    expect(nagib(slika([...stubovi(-1.7), { x: 560, od: 300, doo: 1100, ugao: 3 }]))).toBeCloseTo(-1.7, 0.5);
  });

  it('kad se uspravne stvari u slici razilaze, važi nagib na mestu igrača', () => {
    const p = slika(stubovi(1, 2));
    expect(Math.abs(nagib(p, 270)! - 0)).toBeLessThan(0.4);
    expect(Math.abs(nagib(p, 810)! - 2)).toBeLessThan(0.4);
  });

  it('mnogo malih prozora vredi više od nekoliko krivih stabala', () => {
    const stabla = [{ x: 730, od: 500, doo: 560, ugao: 1 }, { x: 930, od: 600, doo: 665, ugao: 3.4 }, { x: 1010, od: 420, doo: 490, ugao: 2.2 }];
    for (const ugao of [-0.8, 1.5]) {
      const v = nagib(slika([...prozori(ugao, [60, 250, 440, 630, 820]), ...stabla]));
      expect(Math.abs(v! - ugao)).toBeLessThan(0.3);
    }
    expect(nagib(slika(prozori(-0.8, [200])))).toBeNull();
  });

  it('ne pogađa kad nema iz čega da se vidi', () => {
    expect(nagib(slika([]))).toBeNull();
    // Jedan stub može i sam da bude kriv.
    expect(nagib(slika([{ x: 500, od: 200, doo: 1500, ugao: 2 }]))).toBeNull();
    // Dve grupe stvari koje tvrde različito.
    const [a, b, c, d] = stubovi(0);
    expect(nagib(slika([{ ...a!, ugao: -3 }, { ...b!, ugao: 3 }, { ...c!, ugao: -3 }, { ...d!, ugao: 3 }]))).toBeNull();
  });

  it('ne gleda ono što se pomera', () => {
    expect(uspravneLinije(slika(stubovi(0), 80))).toEqual([]);
  });
});

describe('sabiranje slika u pozadinu', () => {
  it('daje prosek i koliko se piksel menja', () => {
    const s = sabiracPozadine(2, 1);
    for (const v of [100, 140]) s.dodaj(Uint8ClampedArray.from([50, 50, 50, 255, v, v, v, 255]));
    const { siva, nemir } = s.pozadina();
    expect(siva[0]).toBeCloseTo(50, 3);
    expect(siva[1]).toBeCloseTo(120, 3);
    expect(nemir[0]).toBeCloseTo(0, 1);
    expect(nemir[1]).toBeCloseTo(20, 1);
  });
});
