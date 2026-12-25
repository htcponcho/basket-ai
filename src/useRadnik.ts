import { useEffect, useEffectEvent, useRef, useState } from 'react';
import type { Odgovor, Zahtev } from './obrada/poruke.ts';
import Radnik from './obrada/radnik.ts?worker&inline';
import { blokadaRadi, pratiBlokirano } from './zastita/provera.ts';

/** Samo ime servera, bez ostatka adrese. */
function imeAdrese(adresa: string): string {
  return URL.canParse(adresa) ? new URL(adresa).host : adresa;
}

/** Pravi pozadinskog radnika i pre svega proverava da li je slanje na druge adrese zaista blokirano. */
export function useRadnik(naOdgovor: (o: Odgovor) => void) {
  const radnik = useRef<Worker | null>(null);
  const [redni, setRedni] = useState(0);
  const [zastita, setZastita] = useState<boolean | null>(null);
  const [blokirano, setBlokirano] = useState<string[]>([]);
  const javi = useEffectEvent(naOdgovor);

  useEffect(() => {
    let ziv = true;
    const w = new Radnik({ name: new URL('.', location.href).href });
    radnik.current = w;
    const dodaj = (adresa: string) => {
      const ime = imeAdrese(adresa);
      if (ziv) setBlokirano((b) => (b.includes(ime) ? b : [...b, ime]));
    };
    pratiBlokirano(dodaj);

    const radnikSpreman = new Promise<boolean>((resi) => {
      w.onmessage = (e: MessageEvent<Odgovor>) => {
        if (e.data.vrsta === 'spreman') resi(e.data.blokada);
        else if (e.data.vrsta === 'blokirano') dodaj(e.data.adresa);
        else javi(e.data);
      };
      w.onerror = (e) => {
        const poruka = {
          sr: `Pozadinska obrada je stala: ${e.message || 'nepoznat razlog'}`,
          en: `Background processing stopped: ${e.message || 'unknown reason'}`,
        };
        javi({ vrsta: 'greska', poruka });
        resi(false);
      };
    });
    Promise.all([blokadaRadi(), radnikSpreman]).then(([a, b]) => ziv && setZastita(a && b));
    return () => {
      ziv = false;
      w.terminate();
    };
  }, [redni]);

  return {
    zastita,
    blokirano,
    posalji: (z: Zahtev) => radnik.current?.postMessage(z),
    /** Odmah zaustavlja obradu. Novi radnik ponovo prolazi proveru zaštite. */
    prekini: () => {
      setZastita(null);
      setRedni((r) => r + 1);
    },
  };
}
