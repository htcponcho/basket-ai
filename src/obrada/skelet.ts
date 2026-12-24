import { type Deo, druga, OKO, type Pokret, type Strana, type T, tacka, uzmi } from './tacke.ts';
import { NAJMANJA_VIDLJIVOST } from './uglovi.ts';

const RUKA: [Deo, Deo][] = [['rame', 'lakat'], ['lakat', 'saka'], ['saka', 'prsti']];
const OSTALO: [Deo, Deo][] = [['rame', 'kuk'], ['kuk', 'koleno'], ['koleno', 'clanak'], ['clanak', 'stopalo']];

const GLAVNA_RUKA = '#ffb02e';
const TELO = '#3df0b4';

/** Crta skelet preko platna. Glavna ruka je istaknuta. Delovi koje model slabo vidi se ne crtaju. */
export function nacrtajSkelet(c: CanvasRenderingContext2D, p: Pokret, slika: number, glavna: Strana): void {
  const kx = c.canvas.width / p.sirina;
  const ky = c.canvas.height / p.visina;
  const t = (deo: Deo, s: Strana) => uzmi(p.tacke, slika, tacka(deo, s));
  const pomocna = druga(glavna);
  const osnovna = Math.max(2, c.canvas.height / 260);

  const linija = (a: T, b: T, boja: string, debljina: number) => {
    if (!(Math.min(a.v, b.v) >= NAJMANJA_VIDLJIVOST)) return;
    // Tamna ivica, da se linija vidi i na svetloj odeći i na nebu.
    for (const [b1, d] of [['#000a', debljina * 1.9], [boja, debljina]] as const) {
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
  c.restore();
}
