import type { StatistikaFrejmova } from './frejmovi.ts';
import type { Sut } from './sutevi.ts';
import type { Pokret } from './tacke.ts';
import type { Osobine } from './uglovi.ts';

export type Procesor = 'GPU' | 'CPU';
/** Redak pregled celog snimka, detaljno merenje šuteva, pa ponovno traženje tela na nejasnim slikama. */
export type Korak = 'pregled' | 'skelet' | 'provera';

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
  /** Slike pregledane u potrazi za šutevima i koliko je to trajalo. */
  pregledano: number;
  pregledMs: number;
  /** Slike detaljno obrađene u šutevima. */
  slika: number;
  saTelom: number;
  /** Slike sa nemogućim skeletom posle detaljnog merenja, i koliko ih je ostalo posle provere. */
  provereno: number;
  nejasnih: number;
  /** Priprema modela pre prve slike. */
  pripremaMs: number;
  /**
   * Prosečno vreme po slici u detaljnom merenju, čitanje i prepoznavanje zajedno. Ne razdvajaju se,
   * jer grafički čip odlaže čitanje i ono se onda uračuna u prepoznavanje.
   */
  poSliciMs: number;
  ukupnoMs: number;
}

/** Sve što je nađeno na snimku. Van šuteva postoje samo tačke iz retkog pregleda. */
export interface Nalaz {
  pokret: Pokret;
  osobine: Osobine;
  /** Prazno kad je na zahtev obrađen ceo snimak. */
  sutevi: Sut[];
}

export type Zahtev =
  | { vrsta: 'opis'; snimak: File }
  /** `ceo` obrađuje sve slike i kad šutevi nisu nađeni. */
  | { vrsta: 'obrada'; snimak: File; opis: OpisSnimka; ceo: boolean };

export type Odgovor =
  | { vrsta: 'spreman'; blokada: boolean }
  | { vrsta: 'blokirano'; adresa: string }
  | { vrsta: 'opis'; opis: OpisSnimka }
  | { vrsta: 'napredak'; korak: Korak; uradjeno: number; ukupno: number }
  | { vrsta: 'nalaz'; nalaz: Nalaz; merenje: MerenjeObrade }
  | { vrsta: 'nemaSuteva' }
  | { vrsta: 'greska'; poruka: string };
