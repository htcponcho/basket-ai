/** Libela: nagib telefona iz njegovog senzora, da se stalak poravna pre snimanja. */
import { zapamceno, zapamti } from './pamcenje.ts';

const STEPEN = 180 / Math.PI;
/** Do ovoliko stepeni ulevo ili udesno telefon stoji dovoljno pravo. Greška merenja uglova tela je više puta veća. */
export const PRAVO = 0.3;
/** Isto za napred i nazad. Jedan takav stepen promeni uglove najviše za oko 0,2° (docs/struka.md, odeljak 5). */
export const PRAVO_NAPRED = 1;

export interface Polozaj {
  /** Isto značenje kao u obrada/nagib.ts: pozitivno je kad je telefon nagnut ulevo. */
  nagib: number;
  /** Koliko stepeni kamera gleda naviše, a kad je negativno, naniže. */
  gledanje: number;
  /** Za koliko je telefon okrenut ulevo od uspravnog: 0, 90, 180 ili −90. */
  okret: number;
}

/** Položaj telefona iz uglova koje javlja pregledač. Null kad telefon više leži nego što stoji. */
export function polozaj(beta: number, gama: number): Polozaj | null {
  const b = beta / STEPEN;
  const g = gama / STEPEN;
  // Kuda je „naviše“ gledano iz telefona: x ka desnoj ivici, y ka gornjoj, z iz ekrana.
  const x = -Math.cos(b) * Math.sin(g);
  const y = Math.sin(b);
  const z = Math.cos(b) * Math.cos(g);
  const gledanje = -Math.asin(Math.min(1, Math.max(-1, z))) * STEPEN;
  if (Math.abs(gledanje) > 45) return null;
  const ugao = Math.atan2(x, y) * STEPEN;
  // Kad se snima vodoravno, telefon je okrenut za 90°, pa se gleda odstupanje od najbližeg pravog ugla.
  const okret = 90 * Math.round(ugao / 90);
  return { nagib: ugao - okret, gledanje, okret: okret === -180 ? 180 : okret };
}

/** Da li pregledač sme da javi nagib. „Treba“ je kad korisnik još nije pitan. */
export type Dozvola = 'ima' | 'treba' | 'odbijena';

/**
 * Safari nagib javlja tek kad ga korisnik dozvoli, i to može da se pita samo na dodir. Chrome uvodi isto, ali za sada
 * dozvolu daje sam. Kad je već odgovoreno, vraća taj odgovor i ne pita ponovo.
 */
export async function zatraziDozvolu(): Promise<Dozvola> {
  const senzor = globalThis.DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<'granted' | 'denied'> } | undefined;
  if (!senzor?.requestPermission) return 'ima';
  try {
    return (await senzor.requestPermission()) === 'granted' ? 'ima' : 'odbijena';
  } catch {
    return 'treba';
  }
}

export interface Uzorak extends Polozaj {
  /** U milisekundama. */
  vreme: number;
}

const MIRNO_TRAJE = 1500;
const MIRNO_RAZLIKA = 0.2;

/** Prosek poslednjih sekundu i po ako je telefon za to vreme mirovao. U ruci se nagib stalno menja. */
export function mirno(uzorci: Uzorak[]): number | null {
  const kraj = uzorci.at(-1)?.vreme ?? 0;
  const skoro = uzorci.filter((u) => kraj - u.vreme <= MIRNO_TRAJE);
  if (skoro.length < 10 || kraj - skoro[0]!.vreme < 0.8 * MIRNO_TRAJE) return null;
  const nagibi = skoro.map((u) => u.nagib);
  if (Math.max(...nagibi) - Math.min(...nagibi) > MIRNO_RAZLIKA) return null;
  return nagibi.reduce((z, v) => z + v, 0) / nagibi.length;
}

/** Vreme dok je telefon mirno stajao u jednom položaju, u milisekundama od 1970. */
export interface Ocitavanje {
  od: number;
  doo: number;
  nagib: number;
  /** Da li je telefon stajao vodoravno. Kad se posle toga okrene, ovo očitavanje ne važi. */
  vodoravno: boolean;
}

const KLJUC = 'libela';
const NAJVISE_ZAPISA = 40;
/** Koliko dugo posle libele snimak sme da nastane. Stalak se posle toga verovatno pomerao. */
const VAZI = 60 * 60 * 1000;

/** Isti položaj produžava poslednje očitavanje, a novi pravi novo. */
export function dodajOcitavanje(lista: Ocitavanje[], nagib: number, vodoravno: boolean, sada: number): Ocitavanje[] {
  const p = lista.at(-1);
  const isti = p && p.vodoravno === vodoravno && Math.abs(p.nagib - nagib) <= MIRNO_RAZLIKA && sada - p.doo < 10_000 && sada >= p.doo;
  return [...(isti ? lista.slice(0, -1) : lista), { od: isti ? p.od : sada, doo: sada, nagib, vodoravno }].slice(-NAJVISE_ZAPISA);
}

/** Poslednje očitavanje pre snimanja, u istom položaju telefona. Ono posle snimanja ne važi, jer je telefon tada već skinut sa stalka. */
export function zaSnimak(lista: Ocitavanje[], snimljeno: number, vodoravno: boolean): Ocitavanje | null {
  const o = lista.findLast((q) => q.od <= snimljeno);
  return o && o.vodoravno === vodoravno && snimljeno - o.doo <= VAZI ? o : null;
}

export function procitajOcitavanja(): Ocitavanje[] {
  try {
    const l: unknown = JSON.parse(zapamceno(KLJUC) ?? '[]');
    return Array.isArray(l)
      ? l.filter((o) => [o?.od, o?.doo, o?.nagib].every(Number.isFinite)).map((o) => ({ ...o, vodoravno: o.vodoravno === true }))
      : [];
  } catch {
    return [];
  }
}

export const sacuvajOcitavanja = (lista: Ocitavanje[]): void => zapamti(KLJUC, JSON.stringify(lista));
