import { describe, expect, it } from 'vitest';
import { kadarSuta, mestoLopte, nadjiLet, POZADINA_S, PRATI_S, type Ruka, type SlikeSuta, ugaoLeta, uSnimku } from './lopta.ts';
import { suter } from './proba-suter.ts';
import { sekunda } from './sutevi.ts';
import { PO_SLICI, tacka, uzmi } from './tacke.ts';
import { osobine } from './uglovi.ts';

const W = 270;

/** Uvek isti niz slučajnih brojeva od 0 do 1, da test svaki put radi isto. */
function slucajno(seme: number) {
  let x = seme;
  return () => (x = (x * 48271) % 2147483647) / 2147483647;
}

interface Zadato {
  ugao: number;
  smer?: 1 | -1;
  /** Koliko praznog ima iznad šake, u pikselima. */
  iznad?: number;
  /** Poluprečnik lopte, u dužinama trupa. */
  r?: number;
  /** Koliko dugo je kamera otvorena, pa je lopta razmazana. */
  otvorena?: number;
  fps?: number;
  /** Koliko se lopta razlikuje od pozadine, po boji. */
  jacina?: number;
  /** Ruka koja stoji iznad mesta na kome je šaka nađena: koliko je duga i široka u dužinama trupa, nagib i do kada se vidi. */
  podignuta?: { duga: number; siroka: number; nagib: number; doKad: number };
}

/** Lopta koja leti pod zadatim uglom brzinom 6 m/s, preko šarene pozadine sa šumom, a ispod nje se pomera ruka. */
function sut({ ugao, smer = 1, iznad = 150, r = 0.21, otvorena = 0.006, fps = 120, jacina = 14, podignuta }: Zadato): [SlikeSuta, Ruka] {
  const trup = 88;
  const ruka: Ruka = { x: W / 2, y: iznad, trup, smer };
  const h = iznad + 26;
  const pr = r * trup;
  const v = (6 / 0.24) * 2 * pr;
  const a = (ugao * Math.PI) / 180;
  const put = { t: 0, x: ruka.x + 4, y: ruka.y - 0.52 * trup, vx: smer * v * Math.cos(a), vy: -v * Math.sin(a), r: pr };

  const boja = slucajno(7);
  const pozadina = Float32Array.from({ length: W * h }, (_, i) => 60 + 40 * Math.sin((i % W) / 40) + 30 * ((i / W) / h) + 12 * boja());
  const sum = slucajno(11);
  // Kao u aplikaciji: svaka slika dok se lopta prati, a posle toga samo nekoliko za pozadinu.
  const slike = new Set(Array.from({ length: Math.round(PRATI_S * fps) + 1 }, (_, k) => k));
  for (let k = 0; k < 11; k++) slike.add(Math.round((POZADINA_S[0] + (k * (POZADINA_S[1] - POZADINA_S[0])) / 10) * fps));
  const vremena = [...slike].sort((x, y) => x - y).map((k) => k / fps);
  const rgba = vremena.map((t) => {
    const slika = new Uint8ClampedArray(W * h * 4);
    const deonica = Array.from({ length: 7 }, (_, k) => mestoLopte(put, t + ((k + 0.5) / 7 - 0.5) * otvorena));
    const sredina = mestoLopte(put, t);
    const doLopte = pr + v * otvorena;
    for (let i = 0; i < W * h; i++) {
      const x = i % W;
      const y = Math.floor(i / W);
      const pokriveno = Math.abs(x - sredina.x) > doLopte || Math.abs(y - sredina.y) > doLopte ? 0
        : deonica.reduce((z, m) => z + Math.min(1, Math.max(0, pr - Math.hypot(x - m.x, y - m.y) + 0.5)), 0) / 7;
      const naRuci = Math.abs(y - ruka.y) < 9 && Math.hypot(x - ruka.x - smer * 40 * Math.min(t, 0.2), y - ruka.y) < 9 ? 70 : 0;
      const gore = (ruka.y - y) / trup;
      const naPodignutoj = podignuta && t < podignuta.doKad && gore > 0 && gore < podignuta.duga
        && Math.abs(x - ruka.x - gore * trup * Math.tan((podignuta.nagib * Math.PI) / 180)) < (podignuta.siroka * trup) / 2 ? 60 : 0;
      for (let c = 0; c < 3; c++) slika[i * 4 + c] = pozadina[i]! + naRuci + naPodignutoj - jacina * pokriveno * (c + 0.5) + 6 * (sum() - 0.5);
      slika[i * 4 + 3] = 255;
    }
    return slika;
  });
  return [{ sirina: W, visina: h, vremena, rgba }, ruka];
}

const izmeren = (z: Zadato) => {
  const [slike, ruka] = sut(z);
  const l = nadjiLet(slike, ruka);
  return l && ugaoLeta(l, 0, ruka.smer);
};

describe('deo snimka oko jednog izbačaja', () => {
  const p = suter({ izbacaji: [2], fps: 240, usporenje: 2 });
  const o = osobine(p.tacke, p.vremena.length)!;
  const izbacaj = 480;
  const kadar = kadarSuta(p, izbacaj, 'desna', o, 2)!;

  it('svaka druga slika dok se lopta prati, pa nekoliko za pozadinu, i kad je snimak usporen', () => {
    const vremena = kadar.slike.map((i) => sekunda(p, i) - sekunda(p, izbacaj));
    expect(vremena.slice(0, 31).map((t) => Math.round(t * 120))).toEqual(Array.from({ length: 31 }, (_, k) => k));
    expect(vremena.slice(31).every((t, k) => t > (k ? vremena[31 + k - 1]! : 0.25))).toBe(true);
    expect(vremena.at(-1)).toBeCloseTo(0.6, 2);
    expect(vremena.length).toBeLessThan(42);
  });

  it('od vrha slike do malo ispod šake, umanjeno tako da je trup uvek iste veličine', () => {
    const saka = uzmi(p.tacke, izbacaj, tacka('prsti', 'desna'));
    expect(kadar.razmera * o.trup).toBeCloseTo(88);
    expect(kadar.ruka).toEqual({ x: saka.x * kadar.razmera, y: saka.y * kadar.razmera, trup: 88, smer: 1 });
    expect(kadar.visina).toBeCloseTo(saka.y + o.trup / 2, 0);
  });

  it('kad se šaka ne vidi ili je pri samom vrhu slike, nema šta da se traži', () => {
    const tacke = Float32Array.from(p.tacke);
    tacke[izbacaj * PO_SLICI + tacka('prsti', 'desna') * 3 + 1] = 0.2 * o.trup;
    expect(kadarSuta({ ...p, tacke }, izbacaj, 'desna', o, 2)).toBeNull();
    tacke.fill(NaN, izbacaj * PO_SLICI, (izbacaj + 1) * PO_SLICI);
    expect(kadarSuta({ ...p, tacke }, izbacaj, 'desna', o, 2)).toBeNull();
  });

  it('let se vraća u piksele i vreme snimka, a ugao ostaje isti', () => {
    const l = { t: 0, x: 60, y: 80, vx: 300, vy: -400, r: 18, doo: 0.1, slika: 9, greska: 0.2 };
    const u = uSnimku(l, 0.25, 7);
    expect(u).toMatchObject({ t: 7, x: 240, y: 320, r: 72, doo: 7.1 });
    expect(ugaoLeta(u, 7.05, 1)).toBeCloseTo(ugaoLeta(l, 0.05, 1));
    expect(mestoLopte(u, 7.05).y).toBeCloseTo(4 * mestoLopte(l, 0.05).y);
  });
});

describe('let lopte', () => {
  it.each([[45, 1], [55, -1], [65, 1]] as const)('nađe ugao od %i° i kad je lopta razmazana', (ugao, smer) => {
    expect(Math.abs(izmeren({ ugao, smer })! - ugao)).toBeLessThan(1);
  });

  it('nađe ga i na 60 slika u sekundi, i kad je lopta velika prema telu, kao kod deteta', () => {
    expect(Math.abs(izmeren({ ugao: 52, fps: 60, otvorena: 0.014 })! - 52)).toBeLessThan(1);
    expect(Math.abs(izmeren({ ugao: 58, r: 0.3 })! - 58)).toBeLessThan(1);
  });

  it('kad lopta posle nekoliko slika izađe iz kadra, ili je nema, broja nema', () => {
    expect(izmeren({ ugao: 55, iznad: 52 })).toBeNull();
    expect(izmeren({ ugao: 55, jacina: 0 })).toBeNull();
  });

  it('podignuta ruka nije lopta, jer ostaje na istom mestu', () => {
    expect(izmeren({ ugao: 80, jacina: 0, podignuta: { duga: 1, siroka: 0.3, nagib: 18, doKad: 0.062 } })).toBeNull();
    expect(izmeren({ ugao: 80, jacina: 0, podignuta: { duga: 1.4, siroka: 0.24, nagib: 4, doKad: 0.045 } })).toBeNull();
  });

  it('kad se snimak završi odmah posle izbačaja, pozadina se ne zna', () => {
    const [slike, ruka] = sut({ ugao: 55 });
    const kratko = { ...slike, vremena: slike.vremena.slice(0, 14), rgba: slike.rgba.slice(0, 14) };
    expect(nadjiLet(kratko, ruka)).toBeNull();
  });

  it('ugao se u letu smanjuje, a na vrhu putanje je nula', () => {
    const l = { t: 1, x: 100, y: 200, vx: 500, vy: -700, r: 18 };
    expect(ugaoLeta(l, 1, 1)).toBeCloseTo(54.5, 1);
    expect(ugaoLeta(l, 1.01, 1)).toBeLessThan(54.5);
    const vrh = 1 + 700 / ((9.81 * 36) / 0.24);
    expect(ugaoLeta(l, vrh, 1)).toBeCloseTo(0);
    expect(mestoLopte(l, vrh).y).toBeLessThan(mestoLopte(l, vrh - 0.05).y);
  });
});
