import type { StatistikaFrejmova } from './frejmovi.ts';
import type { Pokret } from './tacke.ts';

export type Procesor = 'GPU' | 'CPU';
/** Prvi prolaz kroz sve slike, pa ponovno traženje tela na nejasnim slikama. */
export type Korak = 'skelet' | 'provera';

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

export interface MerenjeObrade {
  procesor: Procesor;
  slika: number;
  saTelom: number;
  /** Slike sa nemogućim skeletom posle prvog prolaza, i koliko ih je ostalo posle provere. */
  provereno: number;
  nejasnih: number;
  /** Priprema modela pre prve slike. */
  pripremaMs: number;
  /**
   * Prosečno vreme po slici, čitanje i prepoznavanje zajedno. Ne razdvajaju se,
   * jer grafički čip odlaže čitanje i ono se onda uračuna u prepoznavanje.
   */
  poSliciMs: number;
  ukupnoMs: number;
}

export type Zahtev = { vrsta: 'opis'; snimak: File } | { vrsta: 'obrada'; snimak: File; opis: OpisSnimka };

export type Odgovor =
  | { vrsta: 'spreman'; blokada: boolean }
  | { vrsta: 'blokirano'; adresa: string }
  | { vrsta: 'opis'; opis: OpisSnimka }
  | { vrsta: 'napredak'; korak: Korak; uradjeno: number; ukupno: number }
  | { vrsta: 'pokret'; pokret: Pokret; merenje: MerenjeObrade }
  | { vrsta: 'greska'; poruka: string };
