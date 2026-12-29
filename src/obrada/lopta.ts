/**
 * Let lopte neposredno posle izbačaja, na snimku sa strane.
 *
 * Telefon stoji na stalku, pa je lopta mesto na kome se slika razlikuje od mirne pozadine. Ne traži se posebno na
 * svakoj slici, nego se traži kosi hitac koji se najbolje poklapa sa svim slikama zajedno. Tako vrede i slike na
 * kojima je lopta mutna, slabo osvetljena ili delom van kadra. Koliko je to tačno: docs/struka.md, odeljak 5.
 */
import { type Let, medijana, type MestoLopte, najblizaSlika, type Pokret, type Strana, tacka, uzmi } from './tacke.ts';
import type { Osobine } from './uglovi.ts';

/** Umanjene slike oko jednog izbačaja, kako ih daje platno. Dovoljan je deo iznad šake. */
export interface SlikeSuta {
  sirina: number;
  visina: number;
  /** Vreme svake slike od izbačaja, u stvarnim sekundama, poređano. */
  vremena: number[];
  rgba: Uint8ClampedArray[];
}

/** Šaka kojom se šutira u trenutku izbačaja, na istim tim slikama. */
export interface Ruka {
  /** Koren kažiprsta. */
  x: number;
  y: number;
  trup: number;
  /** Na koju stranu slike je koš: 1 desno, -1 levo. */
  smer: 1 | -1;
}

/** Trup je na slikama ovoliko piksela, a lopta tada oko 38. Dvostruko veće slike daju isti ugao, a traju duže. */
export const TRUP_NA_SLICI = 88;
/** Koliko dugo se prati lopta. Prvo se nađe na početku, pa se putanja produži dok se vidi. */
export const PRATI_S = 0.25;
const TRAZI_S = 0.09;
/** Pozadina je srednja od ovoliko slika posle izbačaja. Lopta je na istom mestu najviše na jednoj ili dve od njih. */
export const SLIKA_POZADINE = 11;
export const POZADINA_S: [number, number] = [0.1, 0.6];

/** Poluprečnik lopte u dužinama trupa: kod odraslog 0,2–0,22, a kod deteta više. */
const NAJMANJI_R = 0.17;
const NAJVECI_R = 0.37;
const PROBNI_R = [0.19, 0.22, 0.27, 0.33];
/** Brzina izbačaja u m/s. Sporiji šut ne može da stigne do obruča ni sa 1,5 m, i kad je obruč spušten za decu. */
const NAJSPORIJE = 4.6;
const NAJBRZE = 13;
/** Sredina lopte je pri izbačaju ovoliko dužina trupa od korena kažiprsta. Na našim snimcima 0,46–0,64, skoro pravo iznad. */
const OD_SAKE: [number, number] = [0.25, 0.95];
const NAJVISE_U_STRANU = 0.7;
const PRECNIK_M = 0.24;
const G = 9.81;

/** Slika vredi dok je bar ovoliki deo lopte u kadru. */
const NAJMANJE_VIDLJIVO = 0.25;
const NAJMANJE_SLIKA = 5;
/** Lopta mora da se vidi bar na putu dugom koliko njen prečnik. Na kraćem putu ugao promaši i nekoliko stepeni. */
const NAJKRACI_PUT = 1;
/**
 * Koliko se lopta najmanje izdvaja od okoline, u zbiru tri boje, i koliko puta više nego isti krug pored nje, ili na
 * istom mestu pre nego što stigne i pošto ode. Kod pravih lopti je to bar pet puta, a kod podignute ruke ni dva.
 */
const NAJMANJI_KONTRAST = 6;
const NAJMANJE_PUTA = 2.5;
const NAJVECA_GRESKA = 3;
/** Koliko grubih putanja se popravlja pre nego što se izabere najbolja. */
const PRETPOSTAVKI = 6;

const STEPEN = 180 / Math.PI;

const teza = (r: number): number => (G * 2 * r) / PRECNIK_M;

/** Gde je lopta u datom trenutku. */
export function mestoLopte(l: Pick<Let, 't' | 'x' | 'y' | 'vx' | 'vy' | 'r'>, t: number): { x: number; y: number } {
  const d = t - l.t;
  return { x: l.x + l.vx * d, y: l.y + l.vy * d + (teza(l.r) * d * d) / 2 };
}

/** Pod kojim uglom lopta leti u datom trenutku, od vodoravnog naviše. */
export function ugaoLeta(l: Pick<Let, 't' | 'vx' | 'vy' | 'r'>, t: number, smer: 1 | -1): number {
  return Math.atan2(-(l.vy + teza(l.r) * (t - l.t)), l.vx * smer) * STEPEN;
}

/** Deo snimka u kome se traži let lopte posle jednog izbačaja: cela širina, od vrha slike do malo ispod šake. */
export interface Kadar {
  /** Redni brojevi slika, poređani. */
  slike: number[];
  /** Visina tog dela, u pikselima snimka, i koliko se umanjuje. */
  visina: number;
  razmera: number;
  /** Šaka na umanjenoj slici. */
  ruka: Ruka;
}

/** Null kad šaka nije nađena, ili je toliko visoko da lopta iznad nje nije u kadru. */
export function kadarSuta(p: Pokret, izbacaj: number, ruka: Strana, o: Osobine, korak: number): Kadar | null {
  const saka = uzmi(p.tacke, izbacaj, tacka('prsti', ruka));
  if (!(saka.y > OD_SAKE[0] * o.trup)) return null;
  const naVreme = (s: number) => najblizaSlika(p.vremena, p.vremena[izbacaj]! + s * p.usporenje);
  const pracenje = Array.from({ length: Math.floor((naVreme(PRATI_S) - izbacaj) / korak) + 1 }, (_, k) => izbacaj + k * korak);
  const [od, doo] = POZADINA_S;
  const pozadina = Array.from({ length: SLIKA_POZADINE }, (_, k) => naVreme(od + (k * (doo - od)) / (SLIKA_POZADINE - 1)));
  const razmera = Math.min(1, TRUP_NA_SLICI / o.trup);
  return {
    slike: [...new Set([...pracenje, ...pozadina])].sort((a, b) => a - b),
    // Lopta je najniže tik iznad šake, a oko nje se gleda i okolina.
    visina: Math.min(p.visina, Math.round(saka.y + 0.5 * o.trup)),
    razmera,
    ruka: { x: saka.x * razmera, y: saka.y * razmera, trup: o.trup * razmera, smer: o.smer },
  };
}

/** Let sa umanjene slike preračunat u piksele i vreme snimka. Izbačaj je u trenutku `t`, u stvarnim sekundama. */
export const uSnimku = (l: Let, razmera: number, t: number): Let => ({
  ...l,
  t: l.t + t,
  doo: l.doo + t,
  x: l.x / razmera,
  y: l.y / razmera,
  vx: l.vx / razmera,
  vy: l.vy / razmera,
  r: l.r / razmera,
});

/** Srednja vrednost svake boje svakog piksela kroz slike posle izbačaja, ravnomerno po vremenu. */
function mirnaPozadina({ vremena, rgba }: SlikeSuta): Uint8Array | null {
  const kasnije = vremena.flatMap((t, k) => (t >= POZADINA_S[0] ? [k] : []));
  if (!kasnije.length) return null;
  const razmak = (vremena.at(-1)! - POZADINA_S[0]) / (SLIKA_POZADINE - 1);
  const izabrane = [...new Set(Array.from({ length: SLIKA_POZADINE }, (_, i) => {
    const t = POZADINA_S[0] + i * razmak;
    return kasnije.reduce((a, b) => (Math.abs(vremena[b]! - t) < Math.abs(vremena[a]! - t) ? b : a));
  }))];
  return izabrane.length < 5 ? null : srednjaSlika(izabrane.map((k) => rgba[k]!));
}

function srednjaSlika(slike: Uint8ClampedArray[]): Uint8Array {
  const pozadina = new Uint8Array(slike[0]!.length);
  const v = new Uint8Array(slike.length);
  for (let i = 0; i < pozadina.length; i++) {
    if (i % 4 === 3) continue;
    for (let k = 0; k < v.length; k++) v[k] = slike[k]![i]!;
    pozadina[i] = v.sort()[v.length >> 1]!;
  }
  return pozadina;
}

/** Koliko se svaki piksel razlikuje od mirne pozadine: zbir tri boje, najviše 255. */
function razlika(slika: Uint8ClampedArray, pozadina: Uint8Array): Uint8Array {
  const d = new Uint8Array(slika.length / 4);
  for (let i = 0, j = 0; i < d.length; i++, j += 4) {
    d[i] = Math.min(255, Math.abs(slika[j]! - pozadina[j]!) + Math.abs(slika[j + 1]! - pozadina[j + 1]!) + Math.abs(slika[j + 2]! - pozadina[j + 2]!));
  }
  return d;
}

interface Slika {
  t: number;
  d: Uint8Array;
}

/** Koliko se krug izdvaja od prstena oko sebe, i koliki deo kruga je u kadru. Gleda se samo ono što je u kadru. */
interface Nalaz {
  k: number;
  vidljivo: number;
}

/** Tačke unutar kruga i prstena oko njega, za poluprečnik 1. */
const KRUG: [number, number][] = [];
for (let a = -7; a <= 7; a++) for (let b = -7; b <= 7; b++) if (Math.hypot(a, b) <= 7.1) KRUG.push([a / 7.4, b / 7.4]);
const PRSTEN = Array.from({ length: 96 }, (_, k): [number, number] => {
  const q = [1.12, 1.24, 1.36][k % 3]!;
  return [q * Math.cos((k * Math.PI) / 48), q * Math.sin((k * Math.PI) / 48)];
});

function kontrast(d: Uint8Array, w: number, h: number, x: number, y: number, r: number): Nalaz {
  const srednje = (tacke: [number, number][]): [number, number] => {
    let zbir = 0;
    let broj = 0;
    for (const [a, b] of tacke) {
      const px = x + a * r;
      const py = y + b * r;
      if (px < 0 || py < 0 || px >= w - 1 || py >= h - 1) continue;
      const i = px | 0;
      const j = py | 0;
      const u = px - i;
      const v = py - j;
      const o = j * w + i;
      zbir += (d[o]! * (1 - u) + d[o + 1]! * u) * (1 - v) + (d[o + w]! * (1 - u) + d[o + w + 1]! * u) * v;
      broj++;
    }
    return [broj ? zbir / broj : 0, broj / tacke.length];
  };
  const [unutra, vidljivo] = srednje(KRUG);
  return { k: unutra - srednje(PRSTEN)[0], vidljivo };
}

/** Zbir svega iznad i levo od svake tačke, da se zbir u bilo kom pravougaoniku dobije odmah. */
function zbirna(d: Uint8Array, w: number, h: number): Uint32Array {
  const z = new Uint32Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) {
    let red = 0;
    for (let x = 0; x < w; x++) {
      red += d[y * w + x]!;
      z[(y + 1) * (w + 1) + x + 1] = z[y * (w + 1) + x + 1]! + red;
    }
  }
  return z;
}

/** Isto što i `kontrast`, ali grubo i mnogo brže, sa kvadratima umesto krugova. */
function grubo(z: Uint32Array, w: number, h: number, x: number, y: number, r: number): Nalaz {
  const kvadrat = (pola: number): [number, number] => {
    const x0 = Math.max(0, Math.round(x - pola));
    const y0 = Math.max(0, Math.round(y - pola));
    const x1 = Math.min(w, Math.round(x + pola));
    const y1 = Math.min(h, Math.round(y + pola));
    if (x1 <= x0 || y1 <= y0) return [0, 0];
    const red = w + 1;
    return [z[y1 * red + x1]! - z[y0 * red + x1]! - z[y1 * red + x0]! + z[y0 * red + x0]!, (x1 - x0) * (y1 - y0)];
  };
  const [unutra, povrsina] = kvadrat(0.82 * r);
  if (!povrsina) return { k: 0, vidljivo: 0 };
  const [a, pa] = kvadrat(1.1 * r);
  const [b, pb] = kvadrat(1.45 * r);
  return { k: unutra / povrsina - (pb > pa ? (b - a) / (pb - pa) : 0), vidljivo: Math.min(1, povrsina / (1.64 * r) ** 2) };
}

/** Traženje najmanje vrednosti bez izvoda (Nelder–Mead). */
function najmanje(f: (p: number[]) => number, pocetak: number[], korak: number[], najvise: number): { p: number[]; v: number } {
  const n = pocetak.length;
  const sa = (p: number[]) => ({ p, v: f(p) });
  const s = [sa(pocetak), ...korak.map((k, i) => sa(pocetak.map((v, j) => (i === j ? v + k : v))))];
  for (let i = 0; i < najvise; i++) {
    s.sort((a, b) => a.v - b.v);
    if (s[n]!.v - s[0]!.v < 1e-4) break;
    const sredina = pocetak.map((_, j) => s.slice(0, n).reduce((z, q) => z + q.p[j]!, 0) / n);
    const ka = (k: number) => sa(sredina.map((v, j) => v + k * (v - s[n]!.p[j]!)));
    const preko = ka(1);
    if (preko.v < s[0]!.v) {
      const dalje = ka(2);
      s[n] = dalje.v < preko.v ? dalje : preko;
    } else if (preko.v < s[n - 1]!.v) {
      s[n] = preko;
    } else {
      const blize = ka(preko.v < s[n]!.v ? 0.5 : -0.5);
      if (blize.v < Math.min(preko.v, s[n]!.v)) s[n] = blize;
      else for (let k = 1; k <= n; k++) s[k] = sa(s[k]!.p.map((v, j) => (v + s[0]!.p[j]!) / 2));
    }
  }
  return s.sort((a, b) => a.v - b.v)[0]!;
}

/** Putanja se u računu predstavlja sa pet brojeva: mesto i brzina pri izbačaju, i poluprečnik. */
const naPutanji = ([x, y, vx, vy, r]: number[], t: number): [number, number] => [x! + vx! * t, y! + vy! * t + (teza(r!) * t * t) / 2];

/** Lopta je pri izbačaju iznad šake, i ide naviše ka košu, brzinom kojom se šutira. */
function moguca([x, y, vx, vy, r]: number[], ruka: Ruka): boolean {
  const v = Math.hypot(vx!, vy!);
  const uMetrima = (v / (2 * r!)) * PRECNIK_M;
  const napred = (x! - ruka.x) / ruka.trup;
  const gore = (ruka.y - y!) / ruka.trup;
  const daleko = Math.hypot(napred, gore);
  return r! >= NAJMANJI_R * ruka.trup && r! <= NAJVECI_R * ruka.trup
    && uMetrima >= NAJSPORIJE && uMetrima <= NAJBRZE
    && -vy! > 0.3 * v && vx! * ruka.smer > -0.1 * v
    && daleko >= OD_SAKE[0] && daleko <= OD_SAKE[1] && gore > 0 && Math.abs(napred) < NAJVISE_U_STRANU * daleko;
}

/** Grube putanje kroz mesta koja na pojedinim slikama liče na loptu, od najbolje. */
function pretpostavi(slike: Slika[], w: number, h: number, ruka: Ruka, prazno: number): number[][] {
  const { trup } = ruka;
  const zbirne = slike.map((s) => zbirna(s.d, w, h));
  const dokaz = (i: number, x: number, y: number, r: number) => {
    const { k, vidljivo } = grubo(zbirne[i]!, w, h, x, y, r);
    return vidljivo < NAJMANJE_VIDLJIVO ? 0 : vidljivo * (k - prazno);
  };
  const mesta = slike.map((s, i) => {
    const nadjena: { x: number; y: number; r: number; k: number }[] = [];
    for (const udeo of PROBNI_R) {
      const r = udeo * trup;
      const korak = Math.max(1, r / 5);
      const najdalje = OD_SAKE[1] * trup + ((NAJBRZE * 2 * r) / PRECNIK_M) * s.t;
      for (let y = 0; y < Math.min(h, ruka.y); y += korak) {
        for (let x = 0; x < w; x += korak) {
          if (Math.hypot(x - ruka.x, y - ruka.y) > najdalje) continue;
          const k = dokaz(i, x, y, r);
          if (k > 0) nadjena.push({ x, y, r, k });
        }
      }
    }
    nadjena.sort((a, b) => b.k - a.k);
    const izabrana: typeof nadjena = [];
    for (const m of nadjena) {
      if (izabrana.length === 8) break;
      if (izabrana.every((q) => Math.hypot(q.x - m.x, q.y - m.y) > 0.5 * m.r)) izabrana.push(m);
    }
    return izabrana;
  });

  const putanje: { p: number[]; k: number }[] = [];
  for (let a = 0; a < slike.length; a++) {
    for (let b = a + 1; b < slike.length; b++) {
      const ta = slike[a]!.t;
      const dt = slike[b]!.t - ta;
      if (dt < 0.012) continue;
      for (const m of mesta[a]!) {
        for (const n of mesta[b]!) {
          const r = (m.r + n.r) / 2;
          const g = teza(r);
          const vx = (n.x - m.x) / dt;
          const vy = (n.y - m.y) / dt - (g * dt) / 2 - g * ta;
          const p = [m.x - vx * ta, m.y - vy * ta - (g * ta * ta) / 2, vx, vy, r];
          if (moguca(p, ruka)) putanje.push({ p, k: slike.reduce((z, s, i) => z + dokaz(i, ...naPutanji(p, s.t), r), 0) });
        }
      }
    }
  }
  putanje.sort((a, b) => b.k - a.k);
  const razne: number[][] = [];
  for (const { p } of putanje) {
    if (razne.length === PRETPOSTAVKI) break;
    const ista = (q: number[]) => Math.hypot(q[2]! - p[2]!, q[3]! - p[3]!) < 1.5 * trup && Math.hypot(q[0]! - p[0]!, q[1]! - p[1]!) < 0.1 * trup;
    if (!razne.some(ista)) razne.push(p);
  }
  return razne;
}

/** Jačina lopte na snimku: najbolji krugovi iznad šake na prvim slikama. */
function jacinaLopte(slike: Slika[], w: number, h: number, ruka: Ruka): number {
  const najbolji = slike.map((s) => {
    const z = zbirna(s.d, w, h);
    const r = PROBNI_R[1]! * ruka.trup;
    let naj = 0;
    for (let y = 0; y < ruka.y - OD_SAKE[0] * ruka.trup; y += r / 5) {
      for (let x = Math.max(0, ruka.x - ruka.trup); x < Math.min(w, ruka.x + 1.5 * ruka.trup); x += r / 5) {
        const { k, vidljivo } = grubo(z, w, h, x, y, r);
        if (vidljivo > 0.6 && k > naj) naj = k;
      }
    }
    return naj;
  });
  return najbolji.sort((a, b) => b - a)[2] ?? 0;
}

/** Deo slike oko lopte na kome se poredi izgled. Ne menja se dok se putanja popravlja. */
interface Prozor {
  t: number;
  /** Mesto i razlika svake tačke. */
  x: Float32Array;
  y: Float32Array;
  d: Float32Array;
}

function prozor(s: Slika, w: number, h: number, [x, y]: [number, number], r: number): Prozor {
  const tacke: [number, number, number][] = [];
  const pola = 1.9 * r;
  const korak = Math.max(1, Math.round(r / 9));
  for (let j = Math.max(0, Math.ceil(y - pola)); j < Math.min(h, y + pola); j += korak) {
    for (let i = Math.max(0, Math.ceil(x - pola)); i < Math.min(w, x + pola); i += korak) {
      if (Math.hypot(i - x, j - y) <= pola) tacke.push([i, j, s.d[j * w + i]!]);
    }
  }
  return { t: s.t, x: Float32Array.from(tacke, (q) => q[0]), y: Float32Array.from(tacke, (q) => q[1]), d: Float32Array.from(tacke, (q) => q[2]) };
}

/**
 * Koliko promene na slikama objašnjava lopta na ovoj putanji. Šesti broj putanje je koliko dugo je kamera otvorena:
 * za to vreme se lopta pomeri, pa je razmazana. To mora da se računa, jer kad je presečena ivicom kadra vidi se samo
 * jedan kraj razmazanog dela. Lopta je na svim slikama jednako uočljiva, a okolina svake slike može da bude drugačija.
 */
function objasnjava(prozori: Prozor[], p: number[]): number {
  let zajedno = 0;
  let samo = 0;
  for (const { t, x, y, d } of prozori) {
    const [cx, cy] = naPutanji(p, t);
    const vx = p[2]!;
    const vy = p[3]! + teza(p[4]!) * t;
    const v = Math.hypot(vx, vy);
    const r2 = p[4]! ** 2;
    const pola = Math.max(0.75, (v * p[5]!) / 2);
    let zp = 0;
    let zpp = 0;
    let zd = 0;
    let zpd = 0;
    for (let i = 0; i < d.length; i++) {
      const a = x[i]! - cx;
      const b = y[i]! - cy;
      const duz = (a * vx + b * vy) / v;
      const preko = (a * vy - b * vx) / v;
      const c = Math.sqrt(Math.max(0, r2 - preko * preko));
      const pokriveno = c > 0 ? Math.max(0, Math.min(duz + c, pola) - Math.max(duz - c, -pola)) / (2 * pola) : 0;
      zp += pokriveno;
      zpp += pokriveno * pokriveno;
      zd += d[i]!;
      zpd += pokriveno * d[i]!;
    }
    zajedno += zpd - (zp * zd) / d.length;
    samo += zpp - (zp * zp) / d.length;
  }
  return zajedno > 0 && samo > 0 ? (zajedno * zajedno) / samo : 0;
}

/** Let lopte posle jednog izbačaja, ili null kad se ne vidi dovoljno dugo ili dovoljno jasno. */
export function nadjiLet(ulaz: SlikeSuta, ruka: Ruka): Let | null {
  const { sirina: w, visina: h, vremena, rgba } = ulaz;
  const pozadina = mirnaPozadina(ulaz);
  if (!pozadina) return null;
  const posle = vremena.flatMap((t, k): Slika[] => (t > -0.003 && t <= PRATI_S ? [{ t, d: razlika(rgba[k]!, pozadina) }] : []));
  if (posle.length < NAJMANJE_SLIKA) return null;
  const prve = posle.filter((s) => s.t <= TRAZI_S);
  const jacina = jacinaLopte(prve, w, h, ruka);
  if (jacina < NAJMANJI_KONTRAST) return null;
  // Sve što je jače od lopte se seče na njenu jačinu. Tako šare, odsjaj i ruka ne prevagnu nad oblikom.
  for (const s of posle) for (let i = 0; i < s.d.length; i++) if (s.d[i]! > jacina) s.d[i] = jacina;
  // Toliko se računa kao da nema ničega: putanja kroz prazno je tada gora od one koja izađe iz slike.
  const prazno = 0.3 * jacina;

  const naMestu = (s: Slika, q: number[]) => kontrast(s.d, w, h, ...naPutanji(q, s.t), q[4]!);
  const pomeraj = (r: number, k: number) => [0.12 * r * k, 0.12 * r * k, 2.2 * r * k, 2.2 * r * k, 0.05 * r * k];

  let najbolja: { p: number[]; v: number } | null = null;
  const dokazi = (q: number[]) => (moguca(q, ruka) ? -prve.reduce((z, s) => {
    const { k, vidljivo } = naMestu(s, q);
    return vidljivo < NAJMANJE_VIDLJIVO ? z : z + vidljivo * (k - prazno);
  }, 0) : 1e3);
  for (const p of pretpostavi(prve, w, h, ruka, prazno)) {
    const q = najmanje(dokazi, p, pomeraj(p[4]!, 1), 160);
    if (!najbolja || q.v < najbolja.v) najbolja = q;
  }
  if (!najbolja) return null;

  /** Slike na kojima se lopta vidi, sve dok ne izađe iz kadra ili se izgubi u pozadini. */
  const naKojimaJe = (q: number[]): Slika[] => {
    const sve = posle.map((s) => ({ s, ...naMestu(s, q) }));
    const kraj = sve.findIndex((x, i) => x.vidljivo < NAJMANJE_VIDLJIVO || (x.k < prazno && (sve[i + 1]?.k ?? 0) < prazno));
    return (kraj < 0 ? sve : sve.slice(0, kraj)).filter((x) => x.k >= prazno).map((x) => x.s);
  };
  const razmak = (posle.at(-1)!.t - posle[0]!.t) / (posle.length - 1);
  // Ovde se ne traži da lopta krene od šake. Ako poklapanje odvuče putanju dalje, to se vidi na kraju i broja nema.
  const popravi = (p: number[], prozori: Prozor[], k: number, koraka: number) =>
    najmanje(
      (q) => (q[4]! >= NAJMANJI_R * ruka.trup && q[4]! <= NAJVECI_R * ruka.trup && q[5]! >= 0 && q[5]! <= razmak ? -objasnjava(prozori, q) : 0),
      p, [...pomeraj(p[4]!, k), 0.25 * razmak * k * (p[5]! > razmak / 2 ? -1 : 1)], koraka,
    ).p;
  let p = [...najbolja.p, razmak / 2];
  let slike: Slika[] = [];
  let prozori: Prozor[] = [];
  for (let krug = 1; krug <= 3; krug++) {
    slike = naKojimaJe(p);
    if (slike.length < NAJMANJE_SLIKA) return null;
    prozori = slike.map((s) => prozor(s, w, h, naPutanji(p, s.t), p[4]!));
    p = popravi(p, prozori, 1 / krug, 300);
  }
  const [x, y, vx, vy, r] = p as [number, number, number, number, number];
  const v = Math.hypot(vx, vy);
  if (!moguca(p, ruka) || v * (slike.at(-1)!.t - slike[0]!.t) < NAJKRACI_PUT * 2 * r) return null;

  // Isti krug pored putanje, sa obe strane, mora da bude mnogo slabiji. Tako grane i prolaznici ne postanu lopta.
  const srednji = (q: number[]) => slike.reduce((z, s) => z + naMestu(s, q).k, 0) / slike.length;
  const pored = [-1, 1].map((strana) => srednji([x + (strana * 2.7 * r * vy) / v, y - (strana * 2.7 * r * vx) / v, vx, vy, r]));
  // Kroz svako mesto lopta samo prođe, a podignuta ruka je tu i pre i posle. Zato se isto mesto gleda i na slikama
  // na kojima je lopta bar jedan svoj prečnik ispred ili iza njega.
  const bezLopte = [-1, 1].map((k) => medijana(slike.flatMap((u) =>
    slike.filter((s) => k * (s.t - u.t) * v >= 2 * r).map((s) => kontrast(s.d, w, h, ...naPutanji(p, u.t), r).k))));
  const jasno = srednji(p);
  if (jasno < 0.4 * jacina || jasno < NAJMANJE_PUTA * Math.max(...pored, ...bezLopte)) return null;

  // Koliko se ugao menja kad se izostavi deo slika (jackknife), a delova je najviše osam.
  const ugao = (q: number[]) => Math.atan2(-q[3]!, q[2]! * ruka.smer) * STEPEN;
  const delova = Math.min(8, slike.length);
  const uglovi = Array.from({ length: delova }, (_, k) => ugao(popravi(p, prozori.filter((_, i) => i % delova !== k), 0.4, 150)));
  const prosek = uglovi.reduce((z, u) => z + u, 0) / delova;
  const greska = Math.sqrt(((delova - 1) / delova) * uglovi.reduce((z, u) => z + (u - prosek) ** 2, 0));
  if (greska > NAJVECA_GRESKA) return null;

  return { t: 0, x, y, vx, vy, r, doo: slike.at(-1)!.t, slika: slike.length, greska };
}

/** Let do koša traje najviše oko 1,5 s, i sa trojke. */
const NAJDUZI_LET_S = 1.8;
/** Lopta je na slikama za praćenje do koša ovoliko piksela od sredine do ivice. */
const R_DALJE = 9;
/** Kraći nastavak se ne prati: lopta je tada izašla iz kadra, kao na uspravnom snimku. */
const NAJKRACI_NASTAVAK_S = 0.1;
/** Toliko dugo lopta sme da se ne vidi, na primer ispred reflektora, a da se praćenje ne prekine. */
const PREKID_S = 0.1;
/** Brzina se računa iz ovoliko poslednjih sekundi leta. */
const PAMTI_S = 0.15;
/** Otpor vazduha po metru puta: gustina 1,2 kg/m³, koeficijent 0,5, lopta od 0,24 m i 0,62 kg (naš račun). */
const OTPOR = 0.022;

/** Ubrzanje lopte zbog teže i otpora vazduha, u pikselima. */
function ubrzanje(vx: number, vy: number, r: number): [number, number] {
  const k = (OTPOR * PRECNIK_M * Math.hypot(vx, vy)) / (2 * r);
  return [-k * vx, teza(r) - k * vy];
}

/** Slike na kojima se lopta prati posle prve četvrtine sekunde, i kako se umanjuju. */
export interface Nastavak {
  slike: number[];
  visina: number;
  razmera: number;
}

/** Null kad lopta odmah izađe iz kadra. Kad izađe samo preko gornje ivice, može i da se vrati. */
export function kadarNastavka(p: Pokret, l: Let, korak: number): Nastavak | null {
  const visina = Math.min(p.visina, Math.round(l.y + 4 * l.r));
  let { x, y } = mestoLopte(l, l.doo);
  let [vx, vy] = [l.vx, l.vy + teza(l.r) * (l.doo - l.t)];
  const dt = 1 / 120;
  let kraj = l.doo;
  for (let t = l.doo; t < l.t + NAJDUZI_LET_S; t += dt) {
    if (x < -l.r || x > p.sirina + l.r || y > visina) break;
    if (y > 0) kraj = t;
    const [ax, ay] = ubrzanje(vx, vy, l.r);
    x += vx * dt;
    y += vy * dt;
    vx += ax * dt;
    vy += ay * dt;
  }
  if (kraj - l.doo < NAJKRACI_NASTAVAK_S) return null;
  const naVreme = (t: number) => najblizaSlika(p.vremena, t * p.usporenje);
  const [od, doo] = [naVreme(l.doo) + korak, naVreme(kraj + PREKID_S)];
  const slike = Array.from({ length: Math.max(0, Math.floor((doo - od) / korak) + 1) }, (_, k) => od + k * korak);
  return slike.length < 5 ? null : { slike, visina, razmera: Math.min(1, R_DALJE / l.r) };
}

/**
 * Prati loptu sliku po sliku, od mesta gde se `nadjiLet` završio. Traži se samo oko mesta na kome bi po dosadašnjem letu
 * trebalo da bude. Kad udari u obruč ili tablu, naglo skrene i praćenje se tu završi. Let `l` i vremena su iz snimka,
 * a slike su umanjene za `razmera`.
 */
export function pratiDalje({ sirina: w, visina: h, vremena, rgba }: SlikeSuta, l: Let, razmera: number): MestoLopte[] {
  if (rgba.length < 5) return [];
  const pozadina = srednjaSlika(Array.from({ length: Math.min(SLIKA_POZADINE, rgba.length) }, (_, k, n = Math.min(SLIKA_POZADINE, rgba.length)) =>
    rgba[Math.round((k * (rgba.length - 1)) / (n - 1))]!));
  const r = l.r * razmera;
  // Početak leta je već izmeren, pa se odatle zna brzina.
  const vidjeno: MestoLopte[] = Array.from({ length: 10 }, (_, k) => {
    const t = l.doo - ((9 - k) / 9) * Math.min(PAMTI_S, l.doo - l.t);
    const m = mestoLopte(l, t);
    return { t, x: m.x * razmera, y: m.y * razmera };
  });
  const pocetak = vidjeno.length;
  const jacine: number[] = [];
  let brzina: [number, number] = [l.vx * razmera, (l.vy + teza(l.r) * (l.doo - l.t)) * razmera];

  /** Mesto u trenutku `t` i brzina, po poslednjih `PAMTI_S` leta. */
  const ocekuj = (t: number): { x: number; y: number } => {
    const poslednje = vidjeno.at(-1)!.t;
    const niz = vidjeno.filter((m) => m.t >= poslednje - PAMTI_S);
    const a = ubrzanje(...brzina, r);
    // Kad se oduzme ono što nose teža i otpor, ostaje prava linija kroz viđena mesta.
    const prava = (mesto: (m: MestoLopte) => number, u: number): [number, number] => {
      const q = niz.map((m) => ({ t: m.t - poslednje, v: mesto(m) - (u * (m.t - poslednje) ** 2) / 2 }));
      const [st, sv] = [q.reduce((z, m) => z + m.t, 0) / q.length, q.reduce((z, m) => z + m.v, 0) / q.length];
      const nagib = q.reduce((z, m) => z + (m.t - st) * (m.v - sv), 0) / q.reduce((z, m) => z + (m.t - st) ** 2, 0);
      return [sv - nagib * st, nagib];
    };
    const [x, vx] = prava((m) => m.x, a[0]);
    const [y, vy] = prava((m) => m.y, a[1]);
    brzina = [vx, vy];
    const d = t - poslednje;
    return { x: x + vx * d + (a[0] * d * d) / 2, y: y + vy * d + (a[1] * d * d) / 2 };
  };

  let bezNje = 0;
  for (let i = 0; i < rgba.length; i++) {
    const t = vremena[i]!;
    const gde = ocekuj(t);
    const izmedjuSlika = i ? t - vremena[i - 1]! : 0;
    // Iznad gornje ivice ne može da se vidi, ali se vraća.
    if (gde.y < r) continue;
    // Pri dnu isečka se vidi samo deo lopte, pa bi mesto bilo pomereno naviše.
    if (gde.x < -r || gde.x > w + r || gde.y > h - r) break;
    const d = razlika(rgba[i]!, pozadina);
    const daleko = r * (1 + 8 * Math.max(0, t - vidjeno.at(-1)!.t - 0.02));
    let naj = { x: gde.x, y: gde.y, k: -Infinity };
    const probaj = (x: number, y: number) => {
      const { k, vidljivo } = kontrast(d, w, h, x, y, r);
      if (vidljivo >= 0.6 && k > naj.k) naj = { x, y, k };
    };
    for (let a = -daleko; a <= daleko; a += r / 4) {
      for (let b = -daleko; b <= daleko; b += r / 4) if (Math.hypot(a, b) <= daleko) probaj(gde.x + a, gde.y + b);
    }
    for (let k = r / 8; k > 0.1; k /= 2) {
      const { x, y } = naj;
      for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [-1, 1], [1, -1]] as const) probaj(x + a * k, y + b * k);
    }
    if (naj.k >= Math.max(NAJMANJI_KONTRAST, jacine.length ? 0.35 * medijana(jacine) : 0)) {
      vidjeno.push({ t, x: naj.x, y: naj.y });
      jacine.push(naj.k);
      bezNje = 0;
    } else if ((bezNje += izmedjuSlika) > PREKID_S) break;
  }
  const dalje = vidjeno.slice(pocetak);
  return dalje.length < 3 ? [] : dalje.map(({ t, x, y }) => ({ t, x: x / razmera, y: y / razmera }));
}

/** Sva mesta kroz koja je lopta prošla, od izbačaja dokle god se vidi. */
export function putanjaLopte(l: Let): MestoLopte[] {
  const pocetak = Array.from({ length: 21 }, (_, k) => {
    const t = l.t + (k / 20) * (l.doo - l.t);
    return { t, ...mestoLopte(l, t) };
  });
  return [...pocetak, ...(l.dalje ?? [])];
}
