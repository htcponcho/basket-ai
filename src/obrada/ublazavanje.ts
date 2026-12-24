import { BROJ_TACAKA, PO_SLICI, POLJA, type Pokret } from './tacke.ts';

/**
 * Koliko pre i posle svake slike se gleda, u stvarnom vremenu. Isto za 60, 120 i 240 slika u sekundi.
 * Duže bi zaravnalo opružanje lakta, koje traje oko 0,15 s.
 */
export const PROZOR_MS = 50;

/** Odstupanje do ovog dela visine slike je običan šum. */
const SUM = 0.002;
/** Tačka je skok kad od suseda odstupa ovoliko puta više nego što je na tom mestu uobičajeno. */
const SKOK = 6;

/**
 * Uklanja podrhtavanje bez kašnjenja. Prvo se izbacuju skokovi od jedne ili dve slike, a zatim se kroz
 * susedne slike, pre i posle, provlači kvadratna kriva i uzima njena vrednost na mestu slike.
 *
 * Gde telo nije nađeno ostaje NaN: ništa se ne izmišlja. Vidljivost se ne menja.
 */
export function ublazi(p: Pokret, prozorMs = PROZOR_MS): Float32Array {
  const n = p.vremena.length;
  const pola = (prozorMs / 1000) * p.usporenje;
  const rezultat = Float32Array.from(p.tacke);

  // Za svaku sliku: prva i poslednja slika koje ulaze u njen prozor.
  const prva = new Int32Array(n);
  const poslednja = new Int32Array(n);
  for (let i = 0, a = 0, b = 0; i < n; i++) {
    // Mala zaliha, da slika tačno na ivici ne zavisi od zaokruživanja.
    while (p.vremena[i]! - p.vremena[a]! > pola * 1.001) a++;
    while (b < n - 1 && p.vremena[b + 1]! - p.vremena[i]! <= pola * 1.001) b++;
    prva[i] = a;
    poslednja[i] = b;
  }

  const x = new Float64Array(n);
  const y = new Float64Array(n);
  for (let j = 0; j < BROJ_TACAKA; j++) {
    for (let i = 0; i < n; i++) {
      x[i] = p.tacke[i * PO_SLICI + j * POLJA]!;
      y[i] = p.tacke[i * PO_SLICI + j * POLJA + 1]!;
    }
    for (const i of skokovi(x, y, prva, poslednja, p.visina * SUM)) x[i] = NaN;

    for (let i = 0; i < n; i++) {
      const o = i * PO_SLICI + j * POLJA;
      if (Number.isNaN(p.tacke[o])) continue;
      const v = naKrivi(p.vremena, x, y, i, prva[i]!, poslednja[i]!, pola);
      if (v) rezultat.set(v, o);
    }
  }
  return rezultat;
}

/**
 * Ublažava jedan obrađeni deo snimka, od prve do poslednje slike. Kad je obrađena tek svaka `korak`-ta slika,
 * jer je snimak brži nego što merenju treba, one između se popune pravom linijom. Tu pokret traje najviše 8 ms.
 */
export function ublaziDeo(p: Pokret, od: number, doo: number, korak: number): void {
  const slike: number[] = [];
  for (let i = od; i <= doo; i += korak) slike.push(i);
  const deo = new Float32Array(slike.length * PO_SLICI);
  slike.forEach((i, k) => deo.set(p.tacke.subarray(i * PO_SLICI, (i + 1) * PO_SLICI), k * PO_SLICI));
  const mirno = ublazi({ ...p, vremena: Float64Array.from(slike, (i) => p.vremena[i]!), tacke: deo });

  slike.forEach((i, k) => p.tacke.set(mirno.subarray(k * PO_SLICI, (k + 1) * PO_SLICI), i * PO_SLICI));
  popuniIzmedju(p.tacke, PO_SLICI, od, doo, korak);
}

/** Između svake dve obrađene slike popunjava ostale, pravom linijom. Gde jedna od te dve nema tačku, nema je ni između. */
export function popuniIzmedju(niz: Float32Array, poSlici: number, od: number, doo: number, korak: number): void {
  for (let a = od; a + korak <= doo; a += korak) {
    for (let m = 1; m < korak; m++) {
      for (let j = 0; j < poSlici; j++) {
        const pre = niz[a * poSlici + j]!;
        niz[(a + m) * poSlici + j] = pre + ((niz[(a + korak) * poSlici + j]! - pre) * m) / korak;
      }
    }
  }
}

/** Slike na kojima je tačka naglo odskočila i odmah se vratila. */
function skokovi(x: Float64Array, y: Float64Array, prva: Int32Array, poslednja: Int32Array, sum: number): number[] {
  const n = x.length;
  // Sredina dva srednja od četiri suseda: jedan ili dva pogrešna suseda je ne pomeraju mnogo.
  const izSuseda = (v: Float64Array, i: number) => {
    const [a, b, c, d] = [v[i - 2]!, v[i - 1]!, v[i + 1]!, v[i + 2]!];
    return (a + b + c + d - Math.min(a, b, c, d) - Math.max(a, b, c, d)) / 2;
  };
  const odstupanje = new Float64Array(n);
  for (let i = 2; i < n - 2; i++) odstupanje[i] = Math.hypot(x[i]! - izSuseda(x, i), y[i]! - izSuseda(y, i)) || 0;

  const nadjeni: number[] = [];
  for (let i = 0; i < n; i++) {
    if (odstupanje[i]! <= SKOK * sum) continue;
    const okolo = odstupanje.slice(prva[i]!, poslednja[i]! + 1).sort();
    if (odstupanje[i]! > SKOK * okolo[okolo.length >> 1]!) nadjeni.push(i);
  }
  return nadjeni;
}

/** Vrednost u slici `i` na krivoj a + b·t + c·t² kroz slike `od`–`doo`, bliže slike vrede više. */
function naKrivi(
  vremena: Float64Array, x: Float64Array, y: Float64Array, i: number, od: number, doo: number, pola: number,
): [number, number] | null {
  let broj = 0;
  let s0 = 0, s1 = 0, s2 = 0, s3 = 0, s4 = 0;
  let x0 = 0, x1 = 0, x2 = 0, y0 = 0, y1 = 0, y2 = 0;
  for (let k = od; k <= doo; k++) {
    if (Number.isNaN(x[k])) continue;
    const t = (vremena[k]! - vremena[i]!) / pola;
    const w = (1 - Math.abs(0.9 * t) ** 3) ** 3;
    broj++;
    s0 += w; s1 += w * t; s2 += w * t * t; s3 += w * t ** 3; s4 += w * t ** 4;
    x0 += w * x[k]!; x1 += w * t * x[k]!; x2 += w * t * t * x[k]!;
    y0 += w * y[k]!; y1 += w * t * y[k]!; y2 += w * t * t * y[k]!;
  }
  const m0 = s2 * s4 - s3 * s3;
  const m1 = s1 * s4 - s2 * s3;
  const m2 = s1 * s3 - s2 * s2;
  const d = s0 * m0 - s1 * m1 + s2 * m2;
  if (broj < 5 || Math.abs(d) < 1e-9) return null; // Premalo suseda: ostaje izmereno.
  return [(x0 * m0 - x1 * m1 + x2 * m2) / d, (y0 * m0 - y1 * m1 + y2 * m2) / d];
}
