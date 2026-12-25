/** Sitnice koje se pamte van baze: jezik, izabran igrač, libela, poslednja kopija. */
export function zapamceno(kljuc: string): string | null {
  try {
    return localStorage.getItem(kljuc);
  } catch {
    // Pregledač ume da zabrani čuvanje, a u pozadinskom radniku ga i nema.
    return null;
  }
}

export function zapamti(kljuc: string, vrednost: string): void {
  try {
    localStorage.setItem(kljuc, vrednost);
  } catch {
    // Tada izbor važi dok je aplikacija otvorena.
  }
}
