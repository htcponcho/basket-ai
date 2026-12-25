/** Izmišljeni zapisi za testove. Ne ulazi u aplikaciju. */
import type { Analiza, Ishod, SacuvanSut } from './podaci.ts';

export const sut = (mere: Record<string, number> = {}, ishod: Ishod | null = null): SacuvanSut => ({
  vreme: 1, dizanje: -0.6, cucanj: -0.25, rucno: false, nijeSut: false, ishod, mere, kretnja: null,
});

let redni = 0;
export const analiza = (sutevi: SacuvanSut[], a: Partial<Analiza> = {}): Analiza => ({
  id: String(++redni), igrac: 'a', snimljeno: redni * 1000, izmenjeno: 1, pogled: 'strana', vrsta: 'mesto', ruka: 'desna', smer: 1,
  udaljenost: 3, nagib: 0, izvorNagiba: 'libela', metoda: 1, fps: 120, napomena: '', sutevi, ...a,
});
