import { describe, expect, it } from 'vitest';
import { kadarNastavka, mestoLopte, pratiDalje, putanjaLopte, type SlikeSuta } from './lopta.ts';
import { sirinaObruca, stizeDoKosa } from './obruc.ts';
import { letLopte } from './sazetak.ts';
import type { Let, MestoLopte, Pokret } from './tacke.ts';

/** Poluprečnik lopte na snimku od 1920×1080, kad telefon stoji oko 8 m od igrača. */
const R = 21;
const M = (2 * R) / 0.24;
const RAZMERA = 9 / R;
const W = 1920;
const VISINA = 560;
const FPS = 60;
const IZBACAJ = 3;

/** Lopta sa slobodnih bacanja sa otporom vazduha, računata nezavisno i sitnim korakom. */
function hitac(ugao: number, brzina: number, do_s: number): MestoLopte[] {
  const a = (ugao * Math.PI) / 180;
  let [x, y, vx, vy] = [500, 480, brzina * Math.cos(a), -brzina * Math.sin(a)];
  const niz: MestoLopte[] = [];
  const dt = 1 / 6000;
  for (let i = 0; i <= Math.round(do_s / dt); i++) {
    if (i % 100 === 0) niz.push({ t: IZBACAJ + i * dt, x, y });
    const v = Math.hypot(vx, vy);
    const k = (0.5 * 1.2 * 0.5 * (Math.PI / 4) * 0.24 ** 2 * v) / 0.62;
    vx -= k * vx * dt;
    vy += (9.81 - k * vy) * dt;
    x += vx * M * dt;
    y += vy * M * dt;
  }
  return niz;
}

/** Ono što `nadjiLet` izmeri na početku, bez otpora vazduha, do 0,2 s posle izbačaja. */
const pocetak = (ugao: number, brzina: number): Let => {
  const a = (ugao * Math.PI) / 180;
  return { t: IZBACAJ, x: 500, y: 480, vx: brzina * M * Math.cos(a), vy: -brzina * M * Math.sin(a), r: R, doo: IZBACAJ + 0.2, slika: 20, greska: 0.3 };
};

function slucajno(seme: number) {
  let x = seme;
  return () => (x = (x * 48271) % 2147483647) / 2147483647;
}

/** Umanjene slike na kojima je lopta na zadatim mestima, ispred šarene pozadine sa šumom. Između nema ničega. */
function slike(mesta: MestoLopte[], jacina = 25, ometa?: (x: number, y: number, t: number) => number): SlikeSuta {
  const [w, h] = [Math.ceil(W * RAZMERA), Math.ceil(VISINA * RAZMERA)];
  const sum = slucajno(5);
  const r = R * RAZMERA;
  return {
    sirina: w,
    visina: h,
    vremena: mesta.map((m) => m.t),
    rgba: mesta.map((m) => {
      const s = new Uint8ClampedArray(w * h * 4);
      for (let i = 0; i < w * h; i++) {
        const [x, y] = [i % w, Math.floor(i / w)];
        const lopta = Math.min(1, Math.max(0, r - Math.hypot(x - m.x * RAZMERA, y - m.y * RAZMERA) + 0.5));
        const osnova = 80 + 30 * Math.sin(x / 23) + 20 * Math.cos(y / 17) + (ometa?.(x, y, m.t) ?? 0);
        for (let c = 0; c < 3; c++) s[i * 4 + c] = osnova - jacina * lopta + 6 * (sum() - 0.5);
        s[i * 4 + 3] = 255;
      }
      return s;
    }),
  };
}

const posle = (mesta: MestoLopte[], l: Let) => mesta.filter((m) => m.t > l.doo + 1e-6);
const najvecaGreska = (nadjeno: MestoLopte[], pravo: MestoLopte[]) =>
  Math.max(...nadjeno.map((n) => {
    const m = pravo.find((q) => Math.abs(q.t - n.t) < 1e-6)!;
    return Math.hypot(n.x - m.x, n.y - m.y);
  }));

// Traže loptu na mnogo slika, pa na zauzetom računaru traju duže od uobičajenih pet sekundi.
describe('lopta do koša', { timeout: 30_000 }, () => {
  const l = pocetak(52, 7.3);
  const let_ = hitac(52, 7.3, 1.1);

  it('prati se do kraja, i mesto ne promaši ni za petinu lopte', () => {
    const pravo = posle(let_, l);
    const nadjeno = pratiDalje(slike(pravo), l, RAZMERA);
    expect(nadjeno.length).toBeGreaterThan(0.95 * pravo.length);
    expect(najvecaGreska(nadjeno, pravo)).toBeLessThan(0.2 * 2 * R);
  });

  it('nastavi se i kad je lopta kratko ispred reflektora pa se ne vidi', () => {
    const pravo = posle(let_, l);
    const ulaz = slike(pravo);
    const prazno = slike(pravo.map((m) => ({ ...m, y: -500 })));
    for (const i of [15, 16, 17]) ulaz.rgba[i] = prazno.rgba[i]!;
    const nadjeno = pratiDalje(ulaz, l, RAZMERA);
    expect(nadjeno.at(-1)!.t).toBeCloseTo(pravo.at(-1)!.t, 1);
    expect(najvecaGreska(nadjeno, pravo)).toBeLessThan(0.2 * 2 * R);
  });

  it('završi se pre donje ivice isečka, gde je lopta presečena', () => {
    const pravo = posle(hitac(52, 7.3, 1.5), l);
    expect(pravo.at(-1)!.y).toBeGreaterThan(VISINA);
    const nadjeno = pratiDalje(slike(pravo), l, RAZMERA);
    expect(nadjeno.at(-1)!.y).toBeLessThanOrEqual(VISINA - 0.8 * R);
    expect(najvecaGreska(nadjeno, pravo)).toBeLessThan(0.2 * 2 * R);
  });

  it('kad lopte više nema, nema ni mesta', () => {
    const pravo = posle(let_, l);
    expect(pratiDalje(slike(pravo, 0), l, RAZMERA)).toEqual([]);
    const nestane = slike(pravo.map((m, i) => (i < 20 ? m : { ...m, y: -500 })));
    expect(pratiDalje(nestane, l, RAZMERA).at(-1)!.t).toBeLessThanOrEqual(pravo[19]!.t + 1e-6);
  });

  it('čovek koji prođe kroz kadar ne odvuče liniju', () => {
    const pravo = posle(let_, l);
    const hoda = (x: number, y: number, t: number) => (y > 120 && Math.abs(x - 300 - 60 * (t - IZBACAJ)) < 14 ? 60 : 0);
    const nadjeno = pratiDalje(slike(pravo, 25, hoda), l, RAZMERA);
    expect(nadjeno.length).toBeGreaterThan(0.8 * pravo.length);
    expect(najvecaGreska(nadjeno, pravo)).toBeLessThan(0.4 * 2 * R);
  });

  const snimak = (sirina: number, visina: number): Pokret =>
    ({ sirina, visina, usporenje: 1, vremena: Float64Array.from({ length: 480 }, (_, i) => i / FPS), tacke: new Float32Array(0) });

  it('slike se uzimaju samo dok lopta može da bude u kadru', () => {
    const k = kadarNastavka(snimak(1920, 1080), l, 1)!;
    expect(k.slike[0]).toBe(Math.round((IZBACAJ + 0.2) * FPS) + 1);
    expect(k.slike.at(-1)! / FPS).toBeGreaterThan(IZBACAJ + 1);
    expect(k.slike.at(-1)! / FPS).toBeLessThan(IZBACAJ + 1.9);
    // Na uspravnom snimku lopta izađe preko gornje ivice i ne vrati se.
    expect(kadarNastavka(snimak(620, 1080), { ...l, y: 60 }, 1)).toBeNull();
  });

  it('linija se nastavlja na izmereni početak', () => {
    const dalje = posle(let_, l);
    const p = putanjaLopte({ ...l, dalje });
    expect(p[0]).toMatchObject({ t: IZBACAJ, x: 500, y: 480 });
    expect(p.at(-1)).toEqual(dalje.at(-1));
    expect(p.every((m, i) => !i || m.t > p[i - 1]!.t)).toBe(true);
    expect(putanjaLopte(l).at(-1)).toMatchObject(mestoLopte(l, l.doo));
  });
});

describe('obruč koji menja boju', () => {
  const l = { ...pocetak(52, 7.3), dalje: posle(hitac(52, 7.3, 1.1), pocetak(52, 7.3)) };
  const sirina = sirinaObruca(l, { trup: 90 });

  it('širok je skoro kao dve lopte, a kad lopte nema računa se prema trupu', () => {
    expect(sirina).toBeCloseTo(0.45 * M, 5);
    expect(sirinaObruca(undefined, { trup: 0.52 * M })).toBeCloseTo(0.45 * M, 5);
  });

  it('menja boju kad je lopta najbliža obruču', () => {
    const m = l.dalje[40]!;
    expect(stizeDoKosa(l, { x: m.x, y: m.y + 5 }, sirina, IZBACAJ, null)).toBeCloseTo(m.t, 1);
  });

  it('kad lopta nije praćena do obruča, vreme se računa iz udaljenosti', () => {
    const daleko = { x: 5000, y: 300 };
    expect(stizeDoKosa(l, daleko, sirina, IZBACAJ, 6.75)).toBeCloseTo(IZBACAJ + letLopte(6.75));
    expect(stizeDoKosa(undefined, daleko, sirina, IZBACAJ, null)).toBeCloseTo(IZBACAJ + letLopte(4.2));
  });
});
