import { type Deo, druga, OKO, PO_SACI, type Pokret, type Strana, type T, tacka, uzmi } from './tacke.ts';
import { NAJMANJA_VIDLJIVOST } from './uglovi.ts';

const RUKA: [Deo, Deo][] = [['rame', 'lakat'], ['lakat', 'saka'], ['saka', 'prsti']];
const OSTALO: [Deo, Deo][] = [['rame', 'kuk'], ['kuk', 'koleno'], ['koleno', 'clanak'], ['clanak', 'stopalo']];

/** Palac, četiri prsta i koreni prstiju. Numeracija je iz modela šake. */
const PRSTI = [[0, 1, 2, 3, 4], [0, 5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [0, 17, 18, 19, 20], [5, 9, 13, 17]];

const GLAVNA_RUKA = '#ffb02e';
const TELO = '#3df0b4';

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

/** Isprekidane linije u pravcu u kome bi na slici trebalo da stoje uspravne stvari. */
export function nacrtajUspravno(c: CanvasRenderingContext2D, nagib: number): void {
  const { width: w, height: h } = c.canvas;
  const pomak = (Math.tan((nagib * Math.PI) / 180) * h) / 2;
  c.save();
  for (const [boja, debljina] of [['#000a', 5], ['#fff', 2.5]] as const) {
    c.strokeStyle = boja;
    c.lineWidth = (debljina * w) / 1080;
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
