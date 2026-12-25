/**
 * Sažet pokret jednog šuta, bez ijedne slike, da može da se sačuva i kasnije uporedi sa drugim šutem.
 * Mere su u hiljaditim delovima dužine trupa, pa se porede i snimci sa različite udaljenosti.
 */
import type { Sut } from './sutevi.ts';
import { type Deo, najblizaSlika, OKO, type Pokret, sekunda, STRANE, tacka, type T, uzmi } from './tacke.ts';
import { NAJMANJA_VIDLJIVOST, type Osobine } from './uglovi.ts';

export const KRETNJA_FPS = 60;
/** Koliko slika ima pre i posle izbačaja: 1 s i 0,6 s. */
export const KRETNJA_PRE = 60;
const KRETNJA_POSLE = 36;
export const KRETNJA_SLIKA = KRETNJA_PRE + 1 + KRETNJA_POSLE;

/** Redosled tačaka na svakoj slici: prvo sve desne, pa sve leve. */
export const DELOVI_KRETNJE = ['uho', 'oko', 'rame', 'lakat', 'saka', 'prsti', 'kuk', 'koleno', 'clanak', 'stopalo'] as const;
export type DeoKretnje = (typeof DELOVI_KRETNJE)[number];
export const BROJEVA_KRETNJE = KRETNJA_SLIKA * STRANE.length * DELOVI_KRETNJE.length * 2;
const NEMA = -32768;

/** Za svaku sliku x i y svake tačke, od sredine stopala u trenutku izbačaja. y raste nadole. */
export type Kretnja = Int16Array;

const uPokretu = (p: Pokret, slika: number, deo: DeoKretnje, strana: (typeof STRANE)[number]): T =>
  uzmi(p.tacke, slika, deo === 'oko' ? OKO[strana] : tacka(deo as Deo, strana));

export function sazmiKretnju(p: Pokret, sut: Sut, izbacaj: number, o: Osobine): Kretnja {
  const sredina = (deo: DeoKretnje) => {
    const [a, b] = STRANE.map((s) => uPokretu(p, izbacaj, deo, s));
    return { x: (a!.x + b!.x) / 2, y: (a!.y + b!.y) / 2 };
  };
  const stopala = sredina('clanak');
  const pocetak = Number.isNaN(stopala.x) ? sredina('kuk') : stopala;
  // Telefon je možda bio nagnut, pa se sve okreće da uspravno bude zaista uspravno.
  const ugao = ((o.nagib ?? 0) * Math.PI) / 180;
  const [c, s] = [Math.cos(ugao), Math.sin(ugao)];
  const k = 1000 / o.trup;

  const izlaz = new Int16Array(BROJEVA_KRETNJE).fill(NEMA);
  let mesto = 0;
  for (let i = 0; i < KRETNJA_SLIKA; i++) {
    const vreme = p.vremena[izbacaj]! + ((i - KRETNJA_PRE) / KRETNJA_FPS) * p.usporenje;
    const slika = najblizaSlika(p.vremena, vreme);
    // Van šuta je telo traženo samo na svakoj desetinki sekunde.
    const ima = slika >= sut.od && slika <= sut.doo && Math.abs(p.vremena[slika]! - vreme) < (0.75 / KRETNJA_FPS) * p.usporenje;
    for (const strana of STRANE) {
      for (const deo of DELOVI_KRETNJE) {
        const t = ima ? uPokretu(p, slika, deo, strana) : null;
        if (t && t.v >= NAJMANJA_VIDLJIVOST) {
          const x = (t.x - pocetak.x) * k;
          const y = (t.y - pocetak.y) * k;
          izlaz[mesto] = Math.round(x * c + y * s);
          izlaz[mesto + 1] = Math.round(y * c - x * s);
        }
        mesto += 2;
      }
    }
  }
  return izlaz;
}

/** Tačka u dužinama trupa, ili null kad na toj slici nije viđena. */
export function tackaKretnje(
  k: Kretnja, slika: number, deo: DeoKretnje, strana: (typeof STRANE)[number],
): { x: number; y: number } | null {
  const mesto = 2 * (DELOVI_KRETNJE.length * (slika * STRANE.length + STRANE.indexOf(strana)) + DELOVI_KRETNJE.indexOf(deo));
  const x = k[mesto];
  return x === undefined || x === NEMA ? null : { x: x / 1000, y: k[mesto + 1]! / 1000 };
}

/** Koliko prostora zauzme ceo pokret, u dužinama trupa. */
export function okvirKretnje(k: Kretnja): { levo: number; desno: number; gore: number; dole: number } {
  const o = { levo: 0, desno: 0, gore: 0, dole: 0 };
  for (let i = 0; i < k.length; i += 2) {
    if (k[i] === NEMA) continue;
    const [x, y] = [k[i]! / 1000, k[i + 1]! / 1000];
    o.levo = Math.min(o.levo, x);
    o.desno = Math.max(o.desno, x);
    o.gore = Math.min(o.gore, y);
    o.dole = Math.max(o.dole, y);
  }
  return o;
}

export function uTekst(k: Kretnja): string {
  let s = '';
  for (const b of new Uint8Array(k.buffer, k.byteOffset, k.byteLength)) s += String.fromCharCode(b);
  return btoa(s);
}

/** Null kad tekst nije pokret iz ove aplikacije. */
export function izTeksta(t: string): Kretnja | null {
  let s: string;
  try {
    s = atob(t);
  } catch {
    return null;
  }
  if (s.length !== 2 * BROJEVA_KRETNJE) return null;
  return new Int16Array(Uint8Array.from(s, (z) => z.charCodeAt(0)).buffer);
}

/** Vreme slike u odnosu na izbačaj, u sekundama. */
export const vremeKretnje = (slika: number): number => (slika - KRETNJA_PRE) / KRETNJA_FPS;

/** Vreme izbačaja u stvarnim sekundama od početka snimka. */
export const vremeIzbacaja = (p: Pokret, izbacaj: number): number => sekunda(p, izbacaj) - sekunda(p, 0);
