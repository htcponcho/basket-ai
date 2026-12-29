/** Izmišljen šuter za testove: zna se tačno kada je šta uradio. Ne ulazi u aplikaciju. */
import { type Deo, NOS, OKO, PO_SLICI, POLJA, type Pokret, sekunda, type Strana, STRANE, tacka } from './tacke.ts';
import type { Pogled } from './uglovi.ts';

const TRUP = 300;
const NOGA = 250; // Natkolenica i potkolenica, svaka.
const CLANAK = 1500;
const POD = CLANAK + 20;

interface Zadato {
  /** Trenuci izbačaja, u sekundama. */
  izbacaji: number[];
  /** Koliko dugo ruka posle izbačaja ostaje gore. */
  drzi?: number;
  /** Ugao kolena u najdubljem čučnju, i koliko pre izbačaja je to. */
  koleno?: number;
  cucanj?: number;
  /** Koliko pre izbačaja pomoćna ruka stane. */
  pomocna?: number;
  /** Koliko je lakat šuterske ruke u stranu dok je šaka iznad ramena, u širinama ramena. Važi za snimak spreda. */
  lakat?: number;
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
  izbacaji, drzi = 1, koleno = 105, cucanj = 0.25, pomocna = 0.06, lakat = 0.1, glava = 10, ruka = 'desna', pogled = 'strana', fps = 120,
  usporenje = 1, trajanje = 4,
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

    // Čučanj: spušta se 0,85 s, a diže 0,3 s.
    const c = r + cucanj;
    const savijanje = !Number.isFinite(c) || c < -0.85 || c > 0.3 ? 0
      : c < 0 ? (1 - Math.cos((Math.PI * (c + 0.85)) / 0.85)) / 2 : (1 + Math.cos((Math.PI * c) / 0.3)) / 2;
    const ugaoKolena = ((180 - (180 - koleno) * savijanje) * Math.PI) / 180;
    const clanak = CLANAK;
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
      upisi('lakat', s, x * (pogled === 'spreda' && s === ruka && glavna > 0 ? 1 + 2 * lakat : 1.2), (rame + saka) / 2);
      upisi('saka', s, x, saka);
      upisi('prsti', s, x, saka - 30);
      upisi('mali', s, x, saka - 30);
      upisi('kuk', s, noge * 0.6, kuk);
      upisi('clanak', s, noge * 0.8, clanak);
      upisi('stopalo', s, noge * 0.8, POD);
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

/** Piksela u metru, jer je trup dugačak oko 0,52 m. */
const METAR = TRUP / 0.52;

interface Kretanje {
  /** Trenutak izbačaja, u sekundama. */
  izbacaj: number;
  /** Visina skoka u metrima, i koliko posle vrha skoka lopta napusti šaku. Pre vrha je negativno. */
  skok?: number;
  posleVrha?: number;
  /** Koliko stopala dalje doskoči, udesno na slici. */
  doskok?: number;
  /** Kojom brzinom trči udesno, u metrima u sekundi, i koliko pre izbačaja stane. */
  trci?: number;
  stane?: number;
  /** Koja noga je u trčanju napred: menja se na svakih 0,33. */
  korak?: number;
  dribla?: boolean;
  /** Koliki je na slici, i koliki je bio pre nego što je prišao kameri. */
  velicina?: number;
  pre?: number;
}

/** Isti šuter, ali skače, trči, dribla ili prilazi kameri. */
export function uKretanju(p: Pokret, {
  izbacaj, skok = 0, posleVrha = 0, doskok = 0, trci = 0, stane = 0.55, korak = 0, dribla = false, velicina = 1, pre = velicina,
}: Kretanje): Pokret {
  const tacke = Float32Array.from(p.tacke);
  const trajanje = 2 * Math.sqrt((2 * skok) / 9.81);
  for (let i = 0; i < p.vremena.length; i++) {
    const r = sekunda(p, i) - izbacaj;
    const mesto = (deo: Deo, s: Strana) => i * PO_SLICI + tacka(deo, s) * POLJA;
    const pomeri = (x: number, y: number) => {
      for (let k = i * PO_SLICI; k < (i + 1) * PO_SLICI; k += POLJA) {
        tacke[k]! += x;
        tacke[k + 1]! += y;
      }
    };
    if (dribla && r < -0.75) {
      for (const d of ['saka', 'prsti', 'mali'] as const) tacke[mesto(d, 'desna') + 1]! += TRUP * 0.5 * Math.max(0, Math.sin(4 * Math.PI * r));
    }
    if (trci && r < -stane - 0.12) {
      // Noge se smenjuju na 0,33 s, a koleno zamajne se savije do 75°.
      for (const [k, s] of STRANE.entries()) {
        const faza = (2 * Math.PI * (r + korak + k * 0.33)) / 0.66;
        const napred = 0.35 * Math.cos(faza);
        const nazad = napred - ((180 - 165 + 90 * Math.max(0, Math.sin(faza))) * Math.PI) / 180;
        const kuk = mesto('kuk', s);
        const koleno = [tacke[kuk]! + NOGA * Math.sin(napred), tacke[kuk + 1]! + NOGA * Math.cos(napred)] as const;
        const clanak = [koleno[0] + NOGA * Math.sin(nazad), koleno[1] + NOGA * Math.cos(nazad)] as const;
        tacke.set(koleno, mesto('koleno', s));
        tacke.set(clanak, mesto('clanak', s));
        tacke.set([clanak[0] + 20, clanak[1] + 20], mesto('stopalo', s));
      }
      // Telo se digne koliko treba da stopalo ne propadne kroz pod.
      pomeri(0, Math.min(0, POD - Math.max(...STRANE.map((s) => tacke[mesto('stopalo', s) + 1]!))));
    }
    // Do zaustavljanja trči, a onda još malo klizi.
    const put = r < -stane ? -r - stane + 0.12 : r < -stane + 0.24 ? 0.12 * ((0.24 - stane - r) / 0.24) ** 2 : 0;
    const uLetu = trajanje ? Math.min(1, Math.max(0, (r + posleVrha) / trajanje + 0.5)) : 0;
    pomeri(doskok * (TRUP / 2) * uLetu - trci * METAR * put, -skok * METAR * 4 * uLetu * (1 - uLetu));
    // Kamera je u visini kukova.
    const v = velicina + (pre - velicina) * Math.min(1, Math.max(0, (-r - stane) / 1.5));
    for (let k = i * PO_SLICI; k < (i + 1) * PO_SLICI; k += POLJA) {
      tacke[k] = 500 + (tacke[k]! - 500) * v;
      tacke[k + 1] = 1000 + (tacke[k + 1]! - 1000) * v;
    }
  }
  return { ...p, tacke };
}

/** Nadovezuje snimke jedan na drugi. */
export function nastavi(...delovi: Pokret[]): Pokret {
  const n = delovi.reduce((z, d) => z + d.vremena.length, 0);
  const tacke = new Float32Array(n * PO_SLICI);
  const vremena = new Float64Array(n);
  let i = 0;
  for (const d of delovi) {
    tacke.set(d.tacke, i * PO_SLICI);
    const korak = d.vremena[1]! - d.vremena[0]!;
    d.vremena.forEach((t, k) => { vremena[i + k] = (i ? vremena[i - 1]! + korak : 0) + t - d.vremena[0]!; });
    i += d.vremena.length;
  }
  return { ...delovi[0]!, vremena, tacke };
}

/** Ostavlja samo svaku `korak`-tu sliku, kao posle retkog pregleda. */
export function proredi(p: Pokret, korak: number): Pokret {
  const tacke = Float32Array.from(p.tacke);
  for (let i = 0; i < p.vremena.length; i++) if (i % korak) tacke.fill(NaN, i * PO_SLICI, (i + 1) * PO_SLICI);
  return { ...p, tacke };
}

