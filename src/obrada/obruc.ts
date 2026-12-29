/**
 * Obruč koji korisnik obeleži na snimku. Telefon stoji na stalku, pa je na svim slikama na istom mestu.
 * Da li je lopta ušla upisuje korisnik: sa strane se ne vidi da li je prošla kroz obruč, ispred njega ili iza.
 */
import { putanjaLopte } from './lopta.ts';
import { letLopte } from './sazetak.ts';
import type { Let } from './tacke.ts';
import type { Osobine } from './uglovi.ts';

export interface Tacka {
  x: number;
  y: number;
}

/** Prečnik obruča je 0,45 m, a lopte 0,24 m. Bez lopte se računa prema trupu od 0,52 m. */
export const sirinaObruca = (l: Let | undefined, o: Pick<Osobine, 'trup'>): number => (l ? (0.45 / 0.24) * 2 * l.r : (0.45 / 0.52) * o.trup);

/** Koliko daleko od sredine obruča lopta sme da bude na kraju praćenja, u širinama obruča, pa da je to dolazak do koša. */
const KOD_OBRUCA = 1.2;

/**
 * Kad lopta stigne do koša, u stvarnim sekundama. Ako je praćena do obruča, to je trenutak kad mu je bila najbliža.
 * Inače se računa iz udaljenosti, a kad ni ona nije upisana, kao sa slobodnih bacanja.
 */
export function stizeDoKosa(l: Let | undefined, obruc: Tacka, sirina: number, izbacaj: number, udaljenost: number | null): number {
  const razmak = (m: Tacka) => Math.hypot(m.x - obruc.x, m.y - obruc.y);
  const najblize = l?.dalje?.length ? putanjaLopte(l).reduce((a, b) => (razmak(b) < razmak(a) ? b : a)) : null;
  return najblize && razmak(najblize) <= KOD_OBRUCA * sirina ? najblize.t : izbacaj + letLopte(udaljenost ?? 4.2);
}
