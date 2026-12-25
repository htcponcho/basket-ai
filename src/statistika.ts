export const prosek = (v: number[]): number => v.reduce((z, x) => z + x, 0) / v.length;

/** Standardno odstupanje. Za manje od dve vrednosti je NaN. */
export function odstupanje(v: number[]): number {
  const m = prosek(v);
  return Math.sqrt(v.reduce((z, x) => z + (x - m) ** 2, 0) / (v.length - 1));
}

/**
 * Koliko bi `n` potpuno istih šuteva najviše odstupalo samo zato što merenje šeta za `sum`, u 99 od 100
 * slučajeva. Hi-kvadrat raspodela, po Vilson–Hilfertiju.
 */
export function odstupanjeOdMerenja(sum: number, n: number): number {
  const k = 2 / (9 * (n - 1));
  return sum * Math.sqrt((1 - k + 2.326 * Math.sqrt(k)) ** 3);
}

/** Verovatnoća da od `n` slučajnih bude bar `k` onih koji se dešavaju sa verovatnoćom `p`. */
export function barToliko(k: number, n: number, p: number): number {
  let zbir = 0;
  let clan = (1 - p) ** n;
  for (let i = 0; i <= n; i++) {
    if (i >= k) zbir += clan;
    clan *= ((n - i) / (i + 1)) * (p / (1 - p));
  }
  return zbir;
}

function velicPoRazlici(v: (number | null)[], uPrvoj: boolean[]): number {
  const zbir = [0, 0];
  const kvadrati = [0, 0];
  const n = [0, 0];
  for (let i = 0; i < v.length; i++) {
    const x = v[i]!;
    if (x === null) continue;
    const g = uPrvoj[i] ? 0 : 1;
    zbir[g]! += x;
    kvadrati[g]! += x * x;
    n[g]!++;
  }
  if (n[0]! < 2 || n[1]! < 2) return 0;
  const rasip = [0, 1].map((g) => (kvadrati[g]! - zbir[g]! ** 2 / n[g]!) / (n[g]! - 1) / n[g]!);
  const s = Math.sqrt(rasip[0]! + rasip[1]!);
  return s > 1e-9 ? (zbir[0]! / n[0]! - zbir[1]! / n[1]!) / s : 0;
}

/** Uvek isti niz slučajnih brojeva, da isti podaci uvek daju isti zaključak. */
function mesalica() {
  let seme = 20261225;
  const slucajan = () => {
    seme = (seme + 0x6d2b79f5) | 0;
    let t = Math.imul(seme ^ (seme >>> 15), 1 | seme);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return <T>(niz: T[]) => {
    for (let i = niz.length - 1; i > 0; i--) {
      const j = Math.floor(slucajan() * (i + 1));
      [niz[i], niz[j]] = [niz[j]!, niz[i]!];
    }
  };
}

/**
 * Za svaku meru verovatnoća da se dve grupe toliko razlikuju samo slučajno. Šutevi se više puta nasumice
 * podele u dve grupe i gleda se najveća razlika među svim merama, pa je uračunato i to što se mera gleda više.
 */
export function slucajnost(mere: (number | null)[][], uPrvoj: boolean[], podela = 4000): number[] {
  const oznake = [...uPrvoj];
  return poredSlucajnih(mere.map((v) => () => Math.abs(velicPoRazlici(v, oznake))), oznake, podela);
}

/** Koliko često bi, kad se `niz` izmeša, bar jedan broj bio veći od onog koji je zaista izmeren. */
function poredSlucajnih(brojevi: (() => number)[], niz: unknown[], podela: number): number[] {
  const prave = brojevi.map((f) => f());
  const vecih = prave.map(() => 0);
  const izmesaj = mesalica();
  for (let k = 0; k < podela; k++) {
    izmesaj(niz);
    const najveci = Math.max(...brojevi.map((f) => f()));
    prave.forEach((p, m) => {
      // Zbog zaokruživanja isti raspored ne da uvek tačno isti broj.
      if (najveci >= p - 1e-9) vecih[m]!++;
    });
  }
  return vecih.map((v) => (v + 1) / (podela + 1));
}

export interface Trend {
  /** Početak i kraj prave koja najbolje prolazi kroz niz. */
  od: number;
  doo: number;
  slucajnost: number;
}

/** Prava kroz `v` na mestima `x`, i koliko niz liči na pravu: od −1 do 1. */
function prava(v: (number | null)[], x: number[]): { od: number; doo: number; r: number } | null {
  const i = v.flatMap((y, k) => (y === null ? [] : [k]));
  const mx = prosek(i.map((k) => x[k]!));
  const my = prosek(i.map((k) => v[k]!));
  let xy = 0;
  let xx = 0;
  let yy = 0;
  for (const k of i) {
    xy += (x[k]! - mx) * (v[k]! - my);
    xx += (x[k]! - mx) ** 2;
    yy += (v[k]! - my) ** 2;
  }
  if (xx < 1e-12) return null;
  const nagib = xy / xx;
  return { od: my - nagib * mx, doo: my + nagib * (x.length - 1 - mx), r: yy < 1e-12 ? 0 : xy / Math.sqrt(xx * yy) };
}

/**
 * Da li nizovi rastu ili opadaju kroz treninge, više nego što bi kad bi se treninzi ispremeštali.
 * Null za niz u kome je izmereno manje od `najmanje` treninga. I ovde je uračunato da se gleda više nizova.
 */
export function trendovi(nizovi: (number | null)[][], najmanje: number, podela = 4000): (Trend | null)[] {
  const dovoljni = nizovi.map((v) => v.filter((x) => x !== null).length >= najmanje);
  const x = nizovi[0]?.map((_, i) => i) ?? [];
  const gledaju = nizovi.filter((_, i) => dovoljni[i]);
  const prave = gledaju.map((v) => prava(v, x)!);
  const mesta = [...x];
  const p = poredSlucajnih(gledaju.map((v) => () => Math.abs(prava(v, mesta)?.r ?? 0)), mesta, podela);
  let k = 0;
  return dovoljni.map((d) => {
    if (!d) return null;
    const { od, doo } = prave[k]!;
    return { od, doo, slucajnost: p[k++]! };
  });
}

/** Da li udeo raste ili opada kroz treninge: Kokran–Armitidžov test. Parovi su [koliko, od koliko]. */
export function trendUdela(parovi: [number, number][]): Trend {
  const n = parovi.reduce((z, [, od]) => z + od, 0);
  const udeo = parovi.reduce((z, [k]) => z + k, 0) / n;
  const mx = parovi.reduce((z, [, od], i) => z + i * od, 0) / n;
  const xy = parovi.reduce((z, [k, od], i) => z + (i - mx) * (k - od * udeo), 0);
  const xx = parovi.reduce((z, [, od], i) => z + od * (i - mx) ** 2, 0);
  const z = Math.abs(xy) / Math.sqrt(udeo * (1 - udeo) * xx || Infinity);
  const nagib = xx ? xy / xx : 0;
  const u = (i: number) => Math.min(1, Math.max(0, udeo + nagib * (i - mx)));
  return { od: u(0), doo: u(parovi.length - 1), slucajnost: 2 * (1 - normalna(z)) };
}

/** Verovatnoća da je normalno raspoređen broj manji od `z`, za z ≥ 0 (Abramovic i Stegun, 26.2.17). */
function normalna(z: number): number {
  const t = 1 / (1 + 0.2316419 * z);
  const red = t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return 1 - (Math.exp((-z * z) / 2) / Math.sqrt(2 * Math.PI)) * red;
}
