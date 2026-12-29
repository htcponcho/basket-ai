import { putanjaLopte } from './lopta.ts';
import type { Tacka } from './obruc.ts';
import {
  type Deo, druga, type Let, type MestoLopte, OKO, PO_SACI, type Pokret, sekunda, type Strana, STRANE, type T, tacka, uzmi,
} from './tacke.ts';
import { NAJMANJA_VIDLJIVOST } from './uglovi.ts';

const RUKA: [Deo, Deo][] = [['rame', 'lakat'], ['lakat', 'saka'], ['saka', 'prsti']];
const OSTALO: [Deo, Deo][] = [['rame', 'kuk'], ['kuk', 'koleno'], ['koleno', 'clanak'], ['clanak', 'stopalo']];

/** Palac, četiri prsta i koreni prstiju. Numeracija je iz modela šake. */
const PRSTI = [[0, 1, 2, 3, 4], [0, 5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [0, 17, 18, 19, 20], [5, 9, 13, 17]];

const GLAVNA_RUKA = '#ffb02e';
const TELO = '#3df0b4';
const LOPTA = '#fff';
const TRAG = '#7dff9b';

/** Crta skelet preko platna. Glavna ruka je istaknuta. Delovi koje model slabo vidi se ne crtaju. */
export function nacrtajSkelet(c: CanvasRenderingContext2D, p: Pokret, slika: number, glavna: Strana, debljina = 1): void {
  const kx = c.canvas.width / p.sirina;
  const ky = c.canvas.height / p.visina;
  const t = (deo: Deo, s: Strana) => uzmi(p.tacke, slika, tacka(deo, s));
  const pomocna = druga(glavna);
  const osnovna = Math.max(2, c.canvas.height / 260) * debljina;

  const linija = (a: T, b: T, boja: string, siroko: number) => {
    if (!(Math.min(a.v, b.v) >= NAJMANJA_VIDLJIVOST)) return;
    // Tamna ivica, da se linija vidi i na svetloj odeći i na nebu.
    for (const [b1, d] of [['#000a', siroko * 1.9], [boja, siroko]] as const) {
      c.strokeStyle = b1;
      c.lineWidth = d;
      c.beginPath();
      c.moveTo(a.x * kx, a.y * ky);
      c.lineTo(b.x * kx, b.y * ky);
      c.stroke();
    }
  };

  c.save();
  c.lineCap = 'round';
  linija(t('rame', 'leva'), t('rame', 'desna'), TELO, osnovna);
  linija(t('kuk', 'leva'), t('kuk', 'desna'), TELO, osnovna);
  for (const s of [pomocna, glavna]) {
    for (const [a, b] of OSTALO) linija(t(a, s), t(b, s), TELO, osnovna);
    for (const [a, b] of RUKA) linija(t(a, s), t(b, s), s === glavna ? GLAVNA_RUKA : TELO, osnovna * (s === glavna ? 1.6 : 1));
    linija(t('uho', s), uzmi(p.tacke, slika, OKO[s]), TELO, osnovna);
  }
  if (p.saka?.strana === pomocna) {
    const prst = (k: number): T => {
      const [x, y] = p.saka!.tacke.subarray(slika * PO_SACI + 2 * k);
      return { x: x!, y: y!, v: Number.isNaN(x) ? 0 : 1 };
    };
    for (const niz of PRSTI) niz.slice(1).forEach((k, i) => linija(prst(niz[i]!), prst(k), TELO, osnovna * 0.5));
  }
  c.restore();
}

/** Trag lopte od izbačaja do ove slike i krug na mestu gde je sada. Posle leta trag ostaje ceo. */
export function nacrtajLet(c: CanvasRenderingContext2D, p: Pokret, slika: number, l: Let, debljina = 1): void {
  const vreme = sekunda(p, slika);
  if (vreme < l.t - 1e-6) return;
  const [kx, ky] = [c.canvas.width / p.sirina, c.canvas.height / p.visina];
  const siroko = Math.max(2, c.canvas.height / 260) * debljina;
  const putanja = putanjaLopte(l);
  const sada = mestoNaPutanji(putanja, vreme);
  const trag = [...putanja.filter((m) => m.t < vreme), ...(sada ? [sada] : [])];
  const crtaj = (boja: string, debelo: number) => {
    c.strokeStyle = boja;
    c.lineWidth = debelo;
    c.stroke();
  };
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.beginPath();
  trag.forEach(({ x, y }, k) => (k ? c.lineTo(x * kx, y * ky) : c.moveTo(x * kx, y * ky)));
  crtaj('#000a', siroko * 2.6);
  crtaj(TRAG, siroko * 1.5);
  if (sada) {
    c.beginPath();
    c.ellipse(sada.x * kx, sada.y * ky, l.r * kx, l.r * ky, 0, 0, 2 * Math.PI);
    crtaj('#000a', siroko * 1.9);
    crtaj(LOPTA, siroko);
  }
  c.restore();
}

/** Gde je lopta na putanji u datom trenutku, ili null kad je let prošao. */
function mestoNaPutanji(putanja: MestoLopte[], t: number): MestoLopte | null {
  const k = putanja.findIndex((m) => m.t >= t - 1e-6);
  if (k < 0) return null;
  const [a, b] = [putanja[Math.max(0, k - 1)]!, putanja[k]!];
  const u = b.t > a.t ? (t - a.t) / (b.t - a.t) : 1;
  return { t, x: a.x + u * (b.x - a.x), y: a.y + u * (b.y - a.y) };
}

/** Kako obruč izgleda dok lopta ne stigne, ili dok se ne upiše kako se šut završio, i posle toga. */
export type BojaObruca = 'ceka' | 'pogodak' | 'promasaj';
const OBRUC: Record<BojaObruca, string> = { ceka: '#fff', pogodak: '#2bea62', promasaj: '#ff4538' };

/** Obruč preko snimka. Gleda se malo odozdo, pa je na slici spljošten. */
export function nacrtajObruc(c: CanvasRenderingContext2D, p: Pokret, { x, y }: Tacka, sirina: number, boja: BojaObruca): void {
  const [kx, ky] = [c.canvas.width / p.sirina, c.canvas.height / p.visina];
  const siroko = Math.max(2, c.canvas.height / 260) * (boja === 'ceka' ? 1 : 2.2);
  c.save();
  c.beginPath();
  c.ellipse(x * kx, y * ky, (sirina / 2) * kx, 0.13 * sirina * ky, 0, 0, 2 * Math.PI);
  c.strokeStyle = '#000a';
  c.lineWidth = siroko * 1.9;
  c.stroke();
  if (boja !== 'ceka') {
    c.shadowColor = OBRUC[boja];
    c.shadowBlur = siroko * 5;
  }
  c.strokeStyle = OBRUC[boja];
  c.lineWidth = siroko;
  c.stroke();
  c.restore();
}

/**
 * Vodoravan snimak je na telefonu sitan, pa se po širini prikazuje samo deo u kome je igrač tokom šuta, i ono što mora
 * da stane pored njega: lopta u letu i obruč. Uspravan se vidi ceo.
 */
export function deoZaPrikaz(p: Pokret, od: number, doo: number, iOvo: Tacka[] = []): { levo: number; sirina: number } {
  // Levo i desno od kukova staju i ispružena ruka i početak leta lopte.
  const oko = 0.4 * p.visina;
  let [levo, desno] = [Infinity, -Infinity];
  for (let i = od; i <= doo; i++) {
    for (const s of STRANE) {
      const { x } = uzmi(p.tacke, i, tacka('kuk', s));
      if (Number.isNaN(x)) continue;
      levo = Math.min(levo, x - oko);
      desno = Math.max(desno, x + oko);
    }
  }
  if (p.sirina <= p.visina || levo > desno) return { levo: 0, sirina: p.sirina };
  for (const { x } of iOvo) {
    levo = Math.min(levo, x - 0.12 * p.visina);
    desno = Math.max(desno, x + 0.12 * p.visina);
  }
  levo = Math.max(0, levo);
  return { levo, sirina: Math.min(p.sirina, desno) - levo };
}

/** Isprekidane linije u pravcu u kome bi na slici trebalo da stoje uspravne stvari. */
export function nacrtajUspravno(c: CanvasRenderingContext2D, nagib: number): void {
  const { width: w, height: h } = c.canvas;
  const pomak = (Math.tan((nagib * Math.PI) / 180) * h) / 2;
  c.save();
  for (const [boja, debljina] of [['#000a', 5], ['#fff', 2.5]] as const) {
    c.strokeStyle = boja;
    c.lineWidth = (debljina * Math.min(w, h)) / 1080;
    c.setLineDash([h / 60, h / 90]);
    c.beginPath();
    for (let k = 1; k < 8; k++) {
      c.moveTo((k * w) / 8 - pomak, h);
      c.lineTo((k * w) / 8 + pomak, 0);
    }
    c.stroke();
  }
  c.restore();
}
