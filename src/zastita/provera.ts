/** Završetak .invalid nikad ne postoji na internetu, pa je pokušaj bezopasan i kad blokada ne radi. */
const PROBNA_ADRESA = 'https://provera-blokade.invalid/';

/**
 * Pokušava spoljni zahtev i proverava da ga je zaustavio baš pregledač (CSP), a ne nedostatak mreže.
 * Radi i u stranici i u pozadinskom radniku.
 */
export async function blokadaRadi(): Promise<boolean> {
  return new Promise((resi) => {
    const kraj = (radi: boolean) => {
      clearTimeout(rok);
      globalThis.removeEventListener('securitypolicyviolation', naPrekrsaj);
      resi(radi);
    };
    const naPrekrsaj = (e: Event) => {
      const adresa = (e as SecurityPolicyViolationEvent).blockedURI;
      if (adresa.startsWith(PROBNA_ADRESA.slice(0, -1))) kraj(true);
    };
    const rok = setTimeout(() => kraj(false), 3000);
    globalThis.addEventListener('securitypolicyviolation', naPrekrsaj);
    fetch(PROBNA_ADRESA, { mode: 'no-cors' }).then(
      () => kraj(false),
      () => undefined, // Odluku donosi događaj iznad; bez njega ističe rok.
    );
  });
}

/** Prijavljuje svaki zaustavljen spoljni zahtev, osim naše probe. */
export function pratiBlokirano(javi: (adresa: string) => void): void {
  globalThis.addEventListener('securitypolicyviolation', (e) => {
    const adresa = (e as SecurityPolicyViolationEvent).blockedURI;
    if (!adresa.startsWith(PROBNA_ADRESA.slice(0, -1))) javi(adresa);
  });
}
