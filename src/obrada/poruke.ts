import type { NormalizedLandmark } from '@mediapipe/tasks-vision';
import type { StatistikaFrejmova } from './frejmovi.ts';

export type Procesor = 'GPU' | 'CPU';

export interface OpisSnimka {
  kodek: string | null;
  kodekTacno: string | null;
  sirina: number;
  visina: number;
  rotacija: number;
  frejmovi: StatistikaFrejmova;
  fpsKamere: number | null;
  usporenje: number;
  mozeTacno: boolean;
}

export interface RezultatMerenja {
  procesor: Procesor;
  frejmova: number;
  saTelom: number;
  /** Priprema modela pre prve slike. */
  pripremaMs: number;
  /**
   * Prosečno vreme po slici, čitanje i prepoznavanje zajedno. Ne razdvajaju se,
   * jer grafički čip odlaže čitanje i ono se onda uračuna u prepoznavanje.
   */
  poSliciMs: number;
}

export type Zahtev =
  | { vrsta: 'opis'; snimak: File }
  | { vrsta: 'merenje'; snimak: File; procesor: Procesor; najviseFrejmova: number };

export type Odgovor =
  | { vrsta: 'spreman'; blokada: boolean }
  | { vrsta: 'blokirano'; adresa: string }
  | { vrsta: 'opis'; opis: OpisSnimka }
  | { vrsta: 'napredak'; procesor: Procesor; uradjeno: number; ukupno: number }
  | { vrsta: 'slika'; slika: ImageBitmap; tacke: NormalizedLandmark[] | null }
  | { vrsta: 'rezultat'; rezultat: RezultatMerenja }
  | { vrsta: 'greska'; procesor?: Procesor; poruka: string };
