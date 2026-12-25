/**
 * Skok pri šutu: kad se igrač odvojio od poda, kad je bio najviše i gde je doskočio. I vrsta šuta, koja zavisi od toga.
 * Računa se samo iz stopala i kukova. Kako je provereno: docs/struka.md, odeljak 5.
 */
import { druga, medijana, type Pokret, sekunda, slikeIzmedju, type Strana, STRANE, tacka, uzmi } from './tacke.ts';
import { NAJMANJA_VIDLJIVOST, type Osobine, type Pogled } from './uglovi.ts';

/** Kad igrač šutira iz mesta, prsti se na slici podignu najviše 0,07 dužina trupa. Dvostruko više, oko 8 cm, je skok. */
const NAJMANJI_SKOK = 0.15;
/** Do ove visine, u dužinama trupa, stopalo je na podu. */
const NA_PODU = 0.08;
/** U trčanju svako stopalo dodirne pod bar jednom za ovoliko vremena, i to u oba smera. */
const KORAK_S = 0.35;
/** Dužina stopala u patici, u dužinama trupa: naš račun iz odnosa trupa i visine na snimcima. */
const STOPALO = 0.5;
/** Ovoliko stopala moraju da se vide na podu pre odraza i posle doskoka. Inače je snimak možda presečen usred skoka. */
const NA_PODU_S = 0.1;
/** Vrh skoka je najviše ovoliko pre i posle izbačaja. */
const VRH_PRE_S = 0.35;
const VRH_POSLE_S = 0.45;

export interface Skok {
  /** Kad stopala napuste pod, kad je igrač najviše i kad ponovo dodirne pod, u stvarnim sekundama snimka. */
  odraz: number;
  vrh: number;
  doskok: number;
  /** U metrima, iz trajanja leta. */
  visina: number;
  /** Koliko je mesto doskoka udaljeno od mesta odraza, u dužinama stopala. Pozitivno je udesno na slici. */
  pomak: number | null;
}

/** Stopala koja se pouzdano vide: sa strane samo bliže, a to je noga sa strane šuterske ruke. */
const stopala = (ruka: Strana, pogled: Pogled): Strana[] => (pogled === 'strana' ? [ruka] : [ruka, druga(ruka)]);

/** Gde je pod ispod stopala između dva vremena, bez nekoliko slika na kojima tačka odskoči. NaN kad se stopalo ne vidi. */
function pod(p: Pokret, s: Strana, od: number, doo: number): number {
  const y = slikeIzmedju(p, od, doo).map((i) => uzmi(p.tacke, i, tacka('stopalo', s))).filter((t) => t.v >= NAJMANJA_VIDLJIVOST).map((t) => t.y);
  return y.sort((a, b) => a - b)[Math.floor(0.9 * y.length)] ?? NaN;
}

/** Da li su stopala na podu. Dok igrač trči, zamajna noga je savijena, a to nije čučanj. */
export function naPodu(p: Pokret, slika: number, ruka: Strana, pogled: Pogled, o: Osobine): boolean {
  const t = sekunda(p, slika);
  return stopala(ruka, pogled).every((s) => {
    const prsti = uzmi(p.tacke, slika, tacka('stopalo', s));
    // Kad se stopalo ne vidi, ne zna se, pa se slika ne odbacuje.
    return !(prsti.v >= NAJMANJA_VIDLJIVOST) || !(pod(p, s, t - KORAK_S, t + KORAK_S) - prsti.y > NA_PODU * o.trup);
  });
}

/** Skok u kome je izbačaj, ili null kad ga nema ili se doskok ne vidi. */
export function nadjiSkok(p: Pokret, doo: number, izbacaj: number, ruka: Strana, pogled: Pogled, o: Osobine): Skok | null {
  const t0 = sekunda(p, izbacaj);
  const kraj = sekunda(p, doo);
  const noge = stopala(ruka, pogled);
  const niz = slikeIzmedju(p, t0 - 0.9, kraj).flatMap((i) => {
    const prsti = noge.map((s) => uzmi(p.tacke, i, tacka('stopalo', s)));
    if (!prsti.every((q) => q.v >= NAJMANJA_VIDLJIVOST)) return [];
    const [a, b] = STRANE.map((s) => uzmi(p.tacke, i, tacka('kuk', s)).y);
    return [{ t: sekunda(p, i), y: prsti.map((q) => q.y), x: prsti.reduce((z, q) => z + q.x, 0) / prsti.length, kuk: (a! + b!) / 2 }];
  });
  const okoVrha = niz.filter((q) => q.t >= t0 - VRH_PRE_S && q.t <= t0 + VRH_POSLE_S);
  if (!okoVrha.length) return null;
  const gore = okoVrha.reduce((a, b) => (Math.max(...b.y) < Math.max(...a.y) ? b : a));
  // Kad igrač doskoči bliže kameri, i pod je na slici niže, pa se posebno gleda pre i posle.
  const pre = noge.map((s) => pod(p, s, gore.t - 0.7, gore.t));
  const posle = noge.map((s) => pod(p, s, gore.t, kraj));
  /** Visina nižeg stopala iznad poda, u dužinama trupa. */
  const iznad = (y: number[], tlo: number[]) => Math.min(...y.map((v, k) => tlo[k]! - v)) / o.trup;
  const visina = Math.min(iznad(gore.y, pre), iznad(gore.y, posle));
  if (!(visina >= NAJMANJI_SKOK)) return null;

  /** Gde stopalo prođe kroz visinu `NA_PODU`, gledano od vrha. Između dve slike se računa srazmerno. */
  const dodir = (deo: typeof niz, tlo: number[]) => {
    for (let k = 1; k < deo.length; k++) {
      const [a, b] = [iznad(deo[k - 1]!.y, tlo), iznad(deo[k]!.y, tlo)];
      if (b <= NA_PODU) return { t: deo[k - 1]!.t + ((deo[k]!.t - deo[k - 1]!.t) * (a - NA_PODU)) / (a - b), kuk: deo[k]!.kuk };
    }
    return null;
  };
  const odlazak = dodir(niz.filter((q) => q.t <= gore.t).reverse(), pre);
  const povratak = dodir(niz.filter((q) => q.t >= gore.t), posle);
  if (!odlazak || !povratak || odlazak.t - niz[0]!.t < NA_PODU_S || niz.at(-1)!.t - povratak.t < NA_PODU_S) return null;
  // U skoku se diže celo telo. Kad se podigne samo stopalo, igrač korača.
  if ((odlazak.kuk - gore.kuk) / o.trup < 0.4 * visina) return null;

  // Stopalo je u vazduhu i dok je niže od `NA_PODU`, pa let traje malo duže nego između ta dva prolaza.
  const trajanje = (povratak.t - odlazak.t) * Math.sqrt(visina / (visina - NA_PODU));
  const vrh = (odlazak.t + povratak.t) / 2;
  const mesto = (od: number, doVremena: number) => medijana(niz.filter((q) => q.t >= od && q.t <= doVremena).map((q) => q.x));
  const pomak = (mesto(povratak.t + 0.03, povratak.t + 0.2) - mesto(odlazak.t - 0.1, odlazak.t - 0.02)) / (STOPALO * o.trup);
  return {
    odraz: vrh - trajanje / 2,
    vrh,
    doskok: vrh + trajanje / 2,
    visina: (9.81 * trajanje ** 2) / 8,
    pomak: Number.isFinite(pomak) ? pomak : null,
  };
}

/** Kad se šutira iz mesta, kukovi se pred šut pomere do 0,06, a pod ispod stopala do 0,02 dužina trupa. */
const DOLAZAK_U_STRANU = 0.8;
/** Kad igrač prilazi kameri, stopala su na slici sve niže: za pola metra bliže oko 0,2 dužine trupa. */
const DOLAZAK_KA_KAMERI = 0.2;

/** Da li je igrač na mesto sa koga šutira došao u poslednjoj sekundi: driblingom, trčanjem ili korakom. */
function dosao(p: Pokret, t: number, o: Osobine): boolean {
  const [pre, posle] = ([[-1.3, -1], [-0.6, -0.4]] as const).map(([od, doo]) => ({
    x: medijana(slikeIzmedju(p, t + od, t + doo).map((i) => uzmi(p.tacke, i, tacka('kuk', 'desna')).x).filter(Number.isFinite)),
    y: Math.max(...STRANE.map((s) => pod(p, s, t + od, t + doo)).filter(Number.isFinite)),
  }));
  return Math.abs(posle!.x - pre!.x) > DOLAZAK_U_STRANU * o.trup || Math.abs(posle!.y - pre!.y) > DOLAZAK_KA_KAMERI * o.trup;
}

/** Iz mesta, skok šut, ili iz kretanja. Za svaku se gleda nešto drugo, i brojevi ne smeju da se mešaju. */
export type Vrsta = 'mesto' | 'skok' | 'kretanje';

/** Vrsta koje na snimku ima najviše. Korisnik može da je promeni. */
export function prepoznajVrstu(p: Pokret, sutevi: { izbacaj: number | null; skok: Skok | null }[], o: Osobine): Vrsta | null {
  const broj: Record<Vrsta, number> = { mesto: 0, skok: 0, kretanje: 0 };
  for (const { izbacaj, skok } of sutevi) {
    if (izbacaj === null) continue;
    const t = sekunda(p, izbacaj);
    broj[dosao(p, t, o) ? 'kretanje' : skok && skok.odraz < t && t < skok.doskok ? 'skok' : 'mesto']++;
  }
  const vrsta = (['mesto', 'skok', 'kretanje'] as const).reduce((a, b) => (broj[b] > broj[a] ? b : a));
  return broj[vrsta] > 0 ? vrsta : null;
}
