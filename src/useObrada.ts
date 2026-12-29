import { useRef, useState } from 'react';
import type { Dvojezicno } from './jezik.ts';
import type { Korak, MerenjeObrade, Nalaz, Odgovor, OpisSnimka } from './obrada/poruke.ts';
import type { Tacka } from './obrada/obruc.ts';
import type { Vrsta } from './obrada/skok.ts';
import type { Strana } from './obrada/tacke.ts';
import type { Pogled } from './obrada/uglovi.ts';
import { useBudanEkran } from './useBudanEkran.ts';
import { useRadnik } from './useRadnik.ts';

export type Rad = { korak: 'citanje' | 'priprema' } | { korak: Korak; deo: number; ostalo: number | null };

/** Da li pregledač ume da pusti snimak, jer se tako prikazuje ispod skeleta. */
function obicnoPustanje(snimak: File): Promise<boolean> {
  return new Promise((resi) => {
    const video = document.createElement('video');
    const adresa = URL.createObjectURL(snimak);
    const kraj = (radi: boolean) => {
      clearTimeout(rok);
      video.removeAttribute('src');
      // Bez ovoga video nastavi da čita snimak i drži čitač dok traje obrada.
      video.load();
      URL.revokeObjectURL(adresa);
      resi(radi);
    };
    const rok = setTimeout(() => kraj(false), 8000);
    video.muted = true;
    video.preload = 'auto';
    // Zvuk može da se učita i kad slika ne može, pa se gleda širina slike.
    video.onloadeddata = () => kraj(video.videoWidth > 0);
    video.onerror = () => kraj(false);
    video.src = adresa;
  });
}

/** Izabrani snimak i njegova obrada. Traje i dok korisnik gleda druge ekrane. */
export function useObrada(naNalaz: (nalaz: Nalaz, opis: OpisSnimka) => void) {
  const [snimak, setSnimak] = useState<File | null>(null);
  const [opis, setOpis] = useState<OpisSnimka | null>(null);
  const [obicanRadi, setObicanRadi] = useState<boolean | null>(null);
  const [rad, setRad] = useState<Rad | null>(null);
  const [rezultat, setRezultat] = useState<{ nalaz: Nalaz; merenje: MerenjeObrade } | null>(null);
  const [nemaSuteva, setNemaSuteva] = useState(false);
  const [greska, setGreska] = useState<Dvojezicno | null>(null);
  /** Dok korisnik ne izabere, važe vrsta i udaljenost iz ranije obrade istog snimka. */
  const [vrsta, setVrsta] = useState<Vrsta | null>(null);
  const [udaljenost, setUdaljenost] = useState<number | null | undefined>(undefined);
  /** Gde je obruč na ovom snimku, kad ga korisnik obeleži. */
  const [obruc, setObruc] = useState<Tacka | null>(null);
  const izabran = useRef<File | null>(null);
  const pocetak = useRef(0);

  const { zastita, blokirano, posalji, prekini } = useRadnik((o: Odgovor) => {
    switch (o.vrsta) {
      case 'opis':
        setOpis(o.opis);
        return setRad(null);
      case 'napredak': {
        if (o.uradjeno <= 10) pocetak.current = performance.now();
        const proslo = (performance.now() - pocetak.current) / 1000;
        const deo = o.uradjeno / o.ukupno;
        return setRad({ korak: o.korak, deo, ostalo: proslo > 3 ? (proslo / deo) * (1 - deo) : null });
      }
      case 'nalaz':
        setRezultat({ nalaz: o.nalaz, merenje: o.merenje });
        // Pre obračuna: ako on padne, na ekranu ostaje poruka, a ne traka napretka bez kraja.
        setRad(null);
        return naNalaz(o.nalaz, opis!);
      case 'nemaSuteva':
        setNemaSuteva(true);
        return setRad(null);
      case 'greska':
        setGreska(o.poruka);
        return setRad(null);
    }
  });

  // Dok obrada traje ekran ne sme da se ugasi, jer telefon tada uspori ili zaustavi obradu.
  const obradjuje = rad !== null && rad.korak !== 'citanje';
  useBudanEkran(obradjuje);

  return {
    snimak, opis, obicanRadi, rad, obradjuje, rezultat, nemaSuteva, greska, zastita, blokirano,
    vrsta, setVrsta, udaljenost, setUdaljenost, obruc, setObruc,
    izaberi(f: File) {
      izabran.current = f;
      setSnimak(f);
      setOpis(null);
      setObicanRadi(null);
      setRezultat(null);
      setNemaSuteva(false);
      setGreska(null);
      setVrsta(null);
      setUdaljenost(undefined);
      setObruc(null);
      setRad({ korak: 'citanje' });
      posalji({ vrsta: 'opis', snimak: f });
      obicnoPustanje(f).then((r) => izabran.current === f && setObicanRadi(r));
    },
    /** Ruka i pogled su ono što je već upisano uz ovaj snimak ili igrača, a null kad treba da se prepoznaju iz snimka. */
    obradi(ruka: Strana | null, pogled: Pogled | null) {
      if (!snimak || !opis) return;
      setGreska(null);
      setNemaSuteva(false);
      setRad({ korak: 'priprema' });
      posalji({ vrsta: 'obrada', snimak, opis, ceo: nemaSuteva, ruka, pogled });
    },
    prekini() {
      prekini();
      setRad(null);
    },
  };
}

export type Obrada = ReturnType<typeof useObrada>;
