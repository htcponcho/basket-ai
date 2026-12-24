/** Izmišljen šuter za testove: zna se tačno kada je šta uradio. Ne ulazi u aplikaciju. */
import { type Deo, NOS, OKO, PO_SLICI, POLJA, type Pokret, type Strana, tacka } from './tacke.ts';
import type { Pogled } from './uglovi.ts';

const TRUP = 300;
const NOGA = 250; // Natkolenica i potkolenica, svaka.

interface Zadato {
  /** Trenuci izbačaja, u sekundama. */
  izbacaji: number[];
  /** Koliko dugo ruka posle izbačaja ostaje gore. */
  drzi?: number;
  /** Ugao kolena u najdubljem čučnju, četvrt sekunde pre izbačaja. */
  koleno?: number;
  /** Koliko pre izbačaja pomoćna ruka stane. */
  pomocna?: number;
  /** Nagib glave dok lopta ne krene gore, 0,6 s pre izbačaja. Posle toga se glava podiže. */
  glava?: number;
  ruka?: Strana;
  pogled?: Pogled;
  fps?: number;
  usporenje?: number;
  trajanje?: number;
}

const izmedju = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

export function suter({
  izbacaji, drzi = 1, koleno = 105, pomocna = 0.06, glava = 10, ruka = 'desna', pogled = 'strana', fps = 120, usporenje = 1, trajanje = 4,
}: Zadato): Pokret {
  const n = Math.round(fps * trajanje);
  const tacke = new Float32Array(n * PO_SLICI);
  const vremena = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / fps;
    vremena[i] = t * usporenje;
    // Vreme u odnosu na najbliži izbačaj.
    const r = t - izbacaji.reduce((a, b) => (Math.abs(b - t) < Math.abs(a - t) ? b : a), Infinity);

    // Šaka iznad ramena, u dužinama trupa: visi, lopta kod čela, naglo ispružanje, drži, spušta.
    const dizanje = izmedju(-0.8 + 1.35 * ((r + 0.6) / 0.25), -0.8, 0.55);
    const ispruzanje = (doVrha: number) => izmedju(0.78 + 3.5 * (doVrha + 0.027), 0.55, 0.9);
    const spustanje = izmedju(0.9 - (r - drzi) * 5, -0.8, 0.9);
    const aktivno = Number.isFinite(r) && r > -0.6;
    const glavna = !aktivno ? -0.8 : r < -0.35 ? dizanje : Math.min(ispruzanje(r), spustanje);
    // Pomoćna ide zajedno sa glavnom, a onda stane.
    const visinaPomocne = !aktivno ? -0.8 : r < -pomocna ? glavna : Math.min(ispruzanje(-pomocna), spustanje);

    // Čučanj: pravo do −1,1 s, najniže na −0,25 s, opet pravo na +0,05 s.
    const savijanje = !Number.isFinite(r) || r < -1.1 || r > 0.05 ? 0
      : r < -0.25 ? (1 - Math.cos((Math.PI * (r + 1.1)) / 0.85)) / 2 : (1 + Math.cos((Math.PI * (r + 0.25)) / 0.3)) / 2;
    const ugaoKolena = ((180 - (180 - koleno) * savijanje) * Math.PI) / 180;
    const clanak = 1500;
    const kuk = clanak - 2 * NOGA * Math.sin(ugaoKolena / 2);
    const napred = NOGA * Math.cos(ugaoKolena / 2);

    const x = pogled === 'spreda' ? 100 : 8;
    const noge = pogled === 'spreda' ? x : 0;
    const upisi = (deo: Deo, s: Strana, px: number, y: number) =>
      tacke.set([500 + (s === 'desna' ? -1 : 1) * px, y, 1], i * PO_SLICI + tacka(deo, s) * POLJA);
    for (const s of ['desna', 'leva'] as Strana[]) {
      const rame = kuk - TRUP;
      const saka = rame - TRUP * (s === ruka ? glavna : visinaPomocne);
      upisi('uho', s, x / 3, rame - 100);
      upisi('rame', s, x, rame);
      upisi('lakat', s, x * 1.2, (rame + saka) / 2);
      upisi('saka', s, x, saka);
      upisi('prsti', s, x, saka - 30);
      upisi('mali', s, x, saka - 30);
      upisi('kuk', s, noge * 0.6, kuk);
      upisi('clanak', s, noge * 0.8, clanak);
      upisi('stopalo', s, noge * 0.8, clanak + 20);
      if (pogled === 'spreda') upisi('koleno', s, noge * 0.8, (kuk + clanak) / 2);
      else tacke.set([500 + napred, (kuk + clanak) / 2, 1], i * PO_SLICI + tacka('koleno', s) * POLJA);
    }
    tacke.set([pogled === 'spreda' ? 500 : 560, kuk - TRUP - 95, 1], i * PO_SLICI + NOS * POLJA);
    // Kad se gleda pravo, oko je 15° iznad uha.
    const nagib = ((glava + (aktivno ? (r + 0.6) * 50 : 0) + 15) * Math.PI) / 180;
    for (const [s, oko] of Object.entries(OKO)) {
      const uho = 500 + ((s === 'desna' ? -1 : 1) * x) / 3;
      tacke.set([uho + 60 * Math.cos(nagib), kuk - TRUP - 100 - 60 * Math.sin(nagib), 1], i * PO_SLICI + oko * POLJA);
    }
  }
  return { sirina: 1080, visina: 1920, vremena, usporenje, tacke };
}

/** Ostavlja samo svaku `korak`-tu sliku, kao posle retkog pregleda. */
export function proredi(p: Pokret, korak: number): Pokret {
  const tacke = Float32Array.from(p.tacke);
  for (let i = 0; i < p.vremena.length; i++) if (i % korak) tacke.fill(NaN, i * PO_SLICI, (i + 1) * PO_SLICI);
  return { ...p, tacke };
}

