import type { Dvojezicno } from '../jezik.ts';
import type { StatistikaFrejmova } from './frejmovi.ts';
import type { Sut } from './sutevi.ts';
import type { Pokret, Strana } from './tacke.ts';
import type { Osobine, Pogled } from './uglovi.ts';

export type Procesor = 'GPU' | 'CPU';
/**
 * Redak pregled celog snimka, detaljno merenje šuteva, ponovno traženje tela na nejasnim slikama,
 * pa spreda pomoćna šaka, a sa strane let lopte.
 */
export type Korak = 'pregled' | 'skelet' | 'provera' | 'saka' | 'lopta';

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
  /** Kada je snimljen, u milisekundama od 1970. */
  snimljeno: number;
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
  /** Merenje pomoćne šake, samo na snimku spreda. Ako ne uspe, ostatak obrade i dalje važi. */
  saka?: { slika: number; nadjeno: number; ukupnoMs: number } | { greska: Dvojezicno };
  /** Praćenje lopte, samo na snimku sa strane, i na koliko šuteva je uspelo. */
  lopta?: { sutevi: number; nadjeno: number; slika: number; ukupnoMs: number } | { greska: Dvojezicno };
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
  /** `ceo` obrađuje sve slike i kad šutevi nisu nađeni. Šuterska ruka i pogled koji nisu upisani se prepoznaju iz snimka. */
  | { vrsta: 'obrada'; snimak: File; opis: OpisSnimka; ceo: boolean; ruka: Strana | null; pogled: Pogled | null };

export type Odgovor =
  | { vrsta: 'spreman'; blokada: boolean }
  | { vrsta: 'blokirano'; adresa: string }
  | { vrsta: 'opis'; opis: OpisSnimka }
  | { vrsta: 'napredak'; korak: Korak; uradjeno: number; ukupno: number }
  | { vrsta: 'nalaz'; nalaz: Nalaz; merenje: MerenjeObrade }
  | { vrsta: 'nemaSuteva' }
  | { vrsta: 'greska'; poruka: Dvojezicno };
