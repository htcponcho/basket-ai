/**
 * Nalaženje šuteva i njihovih trenutaka iz pokreta tela, bez praćenja lopte.
 * Pragovi su provereni na 25 ručno obeleženih šuteva: docs/struka.md, odeljak 5.
 */
import { nadjiSkok, naPodu, type Skok } from './skok.ts';
import { imaTelo, type Pokret, sekunda, slikaOd, slikeIzmedju, type Strana, STRANE, tacka, uzmi } from './tacke.ts';
import { izmeri, MERE, type Osobine, osobine, osobineOko, type Pogled, skeletMoguc } from './uglovi.ts';

/** Koliko se pre i posle izbačaja detaljno obrađuje, u stvarnim sekundama. */
const PRE_S = 1.3;
const POSLE_S = 0.6;

/** Ruka je gore kad je šaka ovoliko dužina trupa iznad ramena. Dok je lopta kod čela to je oko 0,55. */
const RUKA_GORE = 0.75;
/** Kraći prekid je i dalje isti šut. */
const PREKID_S = 0.4;
/** Hvatanje lopte iznad glave nije šut: noge miruju, a ruke se odmah spuste. Dovoljno je da jedno od ta dva ne važi. */
const NAJMANJI_CUCANJ = 0.1;
const NAJKRACE_GORE_S = 0.3;

/**
 * Lopta napušta šaku malo pošto se ruka skoro ispruži. Od trenutka kad je šaka 0,12 dužina trupa ispod
 * svog vrha do ručno obeleženog izbačaja prođe u proseku 27 ms.
 */
const ISPOD_VRHA = 0.12;
const DO_IZBACAJA_S = 0.027;

/** Lopta je krenula naviše kad je šaka ovoliko dužina trupa iznad svog najnižeg mesta. */
const POCETAK_DIZANJA = 0.05;
/** Kad je pre toga šaka bila ovoliko više ili niže, to je bio dribling ili hvatanje lopte, a ne ovaj šut. */
const PRE_DIZANJA = 0.15;

/** Deo snimka koji pripada jednom šutu: prva i poslednja slika. */
export interface Sut {
  od: number;
  doo: number;
}

/** Slike ključnih trenutaka, ili null kad ne mogu da se nađu. */
export interface Trenuci {
  /** Lopta kreće naviše sa najnižeg mesta. */
  dizanje: number | null;
  /** Najdublji čučanj pre izbačaja. */
  cucanj: number | null;
  /** Prva slika na kojoj lopta više ne dodiruje šaku. */
  izbacaj: number | null;
  /** Null kad se šutira bez skoka. */
  skok: Skok | null;
}

/** Visina šake iznad ramena, u dužinama trupa. Ne zavisi od skoka ni od udaljenosti kamere. */
export function visinaSake(p: Pokret, slika: number, ruka: Strana, o: Pick<Osobine, 'trup'>): number {
  return (uzmi(p.tacke, slika, tacka('rame', ruka)).y - uzmi(p.tacke, slika, tacka('saka', ruka)).y) / o.trup;
}

/** Visina kukova na slici, u dužinama trupa. Veći broj je više. */
function visinaKukova(p: Pokret, slika: number, o: Osobine): number {
  return -(uzmi(p.tacke, slika, tacka('kuk', 'leva')).y + uzmi(p.tacke, slika, tacka('kuk', 'desna')).y) / 2 / o.trup;
}

/** Vreme u kome vrednost prvi put pređe nivo naviše. Između dve slike se računa srazmerno. */
function prelazNavise(tacke: { t: number; v: number }[], nivo: number): number | null {
  for (let k = 1; k < tacke.length; k++) {
    const a = tacke[k - 1]!;
    const b = tacke[k]!;
    if (a.v < nivo && b.v >= nivo) return a.t + ((b.t - a.t) * (nivo - a.v)) / (b.v - a.v);
  }
  return null;
}

/**
 * Nalazi šuteve i kad je telo traženo samo na svakoj desetinki sekunde.
 * Ne pita kojom rukom se šutira: računa se ona koja je više.
 */
export function nadjiSuteve(p: Pokret, o: Osobine): Sut[] {
  const n = p.vremena.length;
  const niz: { t: number; v: number; kuk: number }[] = [];
  for (let i = 0; i < n; i++) {
    if (!imaTelo(p.tacke, i)) continue;
    const t = sekunda(p, i);
    const ovde = osobineOko(p, t, o);
    if (!skeletMoguc(p.tacke, i, ovde)) continue;
    niz.push({
      t,
      v: Math.max(...STRANE.map((r) => visinaSake(p, i, r, ovde))),
      kuk: visinaKukova(p, i, ovde),
    });
  }

  const podizanja: { t: number; v: number; kuk: number }[][] = [];
  for (const x of niz) {
    if (x.v < RUKA_GORE) continue;
    const poslednje = podizanja.at(-1);
    if (poslednje && x.t - poslednje.at(-1)!.t < PREKID_S) poslednje.push(x);
    else podizanja.push([x]);
  }

  return podizanja.flatMap((gore) => {
    const vrh = Math.max(...gore.map((x) => x.v));
    const izbacaj = gore.find((x) => x.v >= vrh - ISPOD_VRHA)!;
    const pre = niz.filter((x) => x.t < izbacaj.t && x.t > izbacaj.t - 0.8);
    const cucanj = izbacaj.kuk - Math.min(...pre.map((x) => x.kuk));
    if (cucanj < NAJMANJI_CUCANJ && gore.at(-1)!.t - gore[0]!.t < NAJKRACE_GORE_S) return [];
    return [{
      od: slikaOd(p, izbacaj.t - PRE_S),
      doo: Math.min(n, slikaOd(p, izbacaj.t + POSLE_S)) - 1,
    }];
  });
}

/** Kuda igrač gleda i sa koje strane je sniman, samo dok šutira. Između šuteva hoda, okreće se i vraća po loptu. */
export function pogledUSutevima(p: Pokret, sutevi: Sut[], o: Osobine): Pick<Osobine, 'pogled' | 'smer'> {
  const { pogled, smer } = osobine(p.tacke, p.vremena.length, (i) => sutevi.some((s) => i >= s.od && i <= s.doo)) ?? o;
  return { pogled, smer };
}

/** Trenutak kad lopta napušta šaku glavne ruke. */
function nadjiIzbacaj(p: Pokret, sut: Sut, ruka: Strana, o: Osobine): number | null {
  const niz: { t: number; v: number }[] = [];
  for (let i = sut.od; i <= sut.doo; i++) {
    const v = visinaSake(p, i, ruka, o);
    if (Number.isFinite(v)) niz.push({ t: sekunda(p, i), v });
  }
  if (!niz.length) return null;
  // Posle izbačaja ruka ume polako da ode još malo naviše. Zato se gleda samo vrh odmah posle naglog podizanja.
  const uspon = prelazNavise(niz, Math.max(...niz.map((x) => x.v)) - 0.25);
  if (uspon === null) return null;
  const vrh = Math.max(...niz.filter((x) => x.t >= uspon && x.t <= uspon + 0.2).map((x) => x.v));
  const skoroGore = prelazNavise(niz, vrh - ISPOD_VRHA);
  return skoroGore === null ? null : Math.min(sut.doo, slikaOd(p, skoroGore + DO_IZBACAJA_S - 1e-6));
}

/** Slika sa najmanjom vrednošću između dva vremena. */
function najmanje(p: Pokret, od: number, doo: number, vrednost: (slika: number) => number | null): number | null {
  let slika: number | null = null;
  let naj = Infinity;
  for (const i of slikeIzmedju(p, od, doo)) {
    const v = vrednost(i);
    if (v !== null && v < naj) {
      naj = v;
      slika = i;
    }
  }
  return slika;
}

/**
 * Trenutak kad lopta krene naviše: poslednja slika pre izbačaja na kojoj je šaka još kod svog najnižeg mesta.
 * Gleda se visina na slici, a ne u odnosu na rame, jer se u čučnju i rame spušta.
 */
function nadjiDizanje(p: Pokret, sut: Sut, izbacaj: number, ruka: Strana, o: Osobine): number | null {
  const dole = (i: number) => uzmi(p.tacke, i, tacka('saka', ruka)).y;
  let najnize = -Infinity;
  // Gde je šaka mirovala bar desetinku sekunde.
  let zastoj = NaN;
  let od = izbacaj;
  for (; od >= sut.od; od--) {
    const y = dole(od);
    // Iznad ramena se lopta samo namešta, pa tamo ni zastoj ni malo spuštanje nisu početak podizanja.
    if (najnize > uzmi(p.tacke, od, tacka('rame', ruka)).y) {
      if (y < najnize - PRE_DIZANJA * o.trup) break;
      if (y > zastoj + PRE_DIZANJA * o.trup) {
        najnize = zastoj;
        break;
      }
      if (Number.isNaN(zastoj) && Math.abs(dole(slikaOd(p, sekunda(p, od) + 0.1)) - y) < 0.02 * o.trup) zastoj = y;
    }
    if (y > najnize) najnize = y;
  }
  for (let i = izbacaj; i > od; i--) {
    if (dole(i) < najnize - POCETAK_DIZANJA * o.trup || Number.isNaN(dole(i))) continue;
    // Kad je i tu iznad ramena, lopta je podignuta pre početka ovog dela snimka.
    return visinaSake(p, i, ruka, o) < 0 ? i : null;
  }
  return null;
}

/** Najdublji čučanj pre izbačaja, dok su stopala na podu: sa strane je to najmanji ugao kolena, a spreda najniži kukovi. */
function nadjiCucanj(p: Pokret, izbacaj: number, ruka: Strana, pogled: Pogled, o: Osobine): number | null {
  const t = sekunda(p, izbacaj);
  if (pogled === 'strana') {
    const koleno = MERE.strana.find((m) => m.id === 'koleno')!;
    return najmanje(p, t - 1, t, (i) => (naPodu(p, i, ruka, pogled, o) ? izmeri(koleno, p, i, ruka, o) : null));
  }
  // Kad lopta prođe ispred lica, i kukovi na slici na tren poskoče. Zato se traži najniži prosek od 0,15 s.
  return najmanje(p, t - 0.8, t - 0.05, (i) => {
    if (!naPodu(p, i, ruka, pogled, o)) return null;
    let zbir = 0;
    let broj = 0;
    for (const k of slikeIzmedju(p, sekunda(p, i) - 0.075, sekunda(p, i) + 0.075)) {
      if (!imaTelo(p.tacke, k)) continue;
      zbir += visinaKukova(p, k, o);
      broj++;
    }
    return broj ? zbir / broj : null;
  });
}

/** Svi trenuci šuta. Izbačaj se nalazi sam, osim kad ga je korisnik postavio. */
export function nadjiTrenutke(
  p: Pokret, sut: Sut, ruka: Strana, pogled: Pogled, o: Osobine, izbacaj = nadjiIzbacaj(p, sut, ruka, o),
): Trenuci {
  if (izbacaj === null) return { dizanje: null, cucanj: null, izbacaj, skok: null };
  return {
    dizanje: nadjiDizanje(p, sut, izbacaj, ruka, o),
    cucanj: nadjiCucanj(p, izbacaj, ruka, pogled, o),
    izbacaj,
    skok: nadjiSkok(p, sut.doo, izbacaj, ruka, pogled, o),
  };
}

/** Ruka kojom se šutira ide više od pomoćne. Gledaju se svi šutevi zajedno. */
export function pogodiRuku(p: Pokret, sutevi: Sut[], o: Osobine): Strana {
  let razlika = 0;
  for (const { od, doo } of sutevi) {
    const vrh: Record<Strana, number> = { desna: -Infinity, leva: -Infinity };
    for (let i = od; i <= doo; i++) {
      for (const r of STRANE) {
        const v = visinaSake(p, i, r, o);
        if (v > vrh[r]) vrh[r] = v;
      }
    }
    if (Number.isFinite(vrh.desna - vrh.leva)) razlika += vrh.desna - vrh.leva;
  }
  return razlika < 0 ? 'leva' : 'desna';
}
