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

/**
 * Za svaku meru verovatnoća da se dve grupe toliko razlikuju samo slučajno. Šutevi se više puta nasumice
 * podele u dve grupe i gleda se najveća razlika među svim merama, pa je uračunato i to što se mera gleda više.
 */
export function slucajnost(mere: (number | null)[][], uPrvoj: boolean[], podela = 4000): number[] {
  const prave = mere.map((v) => Math.abs(velicPoRazlici(v, uPrvoj)));
  const vecih = mere.map(() => 0);
  const oznake = [...uPrvoj];
  // Uvek isti niz slučajnih brojeva, da isti podaci uvek daju isti zaključak.
  let seme = 20261225;
  const slucajan = () => {
    seme = (seme + 0x6d2b79f5) | 0;
    let t = Math.imul(seme ^ (seme >>> 15), 1 | seme);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let k = 0; k < podela; k++) {
    for (let i = oznake.length - 1; i > 0; i--) {
      const j = Math.floor(slucajan() * (i + 1));
      [oznake[i], oznake[j]] = [oznake[j]!, oznake[i]!];
    }
    const najveca = Math.max(...mere.map((v) => Math.abs(velicPoRazlici(v, oznake))));
    prave.forEach((p, m) => {
      if (najveca >= p) vecih[m]!++;
    });
  }
  return vecih.map((v) => (v + 1) / (podela + 1));
}
