import { useEffect, useState } from 'react';
import { broj, opisNagiba, sati } from './izvestaj.ts';
import {
  dodajOcitavanje, mirno, NAJVISE_GLEDANJE, type Ocitavanje, type Polozaj, polozaj, PRAVO, procitajOcitavanja,
  sacuvajOcitavanja, type Uzorak,
} from './libela.ts';
import { useBudanEkran } from './useBudanEkran.ts';

/** Koliko stepeni na svaku stranu staje na skalu. */
const SKALA = 5;
const naSkali = (udesno: number) => 50 + (50 * Math.min(SKALA, Math.max(-SKALA, udesno))) / SKALA;

function Merenje() {
  const [stanje, setStanje] = useState<'cekam' | 'nema' | 'lezi' | Polozaj>('cekam');
  const [zapamceno, setZapamceno] = useState<Ocitavanje | null>(null);
  useBudanEkran(true);

  useEffect(() => {
    let javljeno: Polozaj | null | undefined;
    let uzorci: Uzorak[] = [];
    const naPromenu = ({ beta, gamma }: DeviceOrientationEvent) => {
      if (beta !== null && gamma !== null) javljeno = polozaj(beta, gamma);
    };
    // Dok telefon potpuno miruje pregledač ništa ne javlja, pa se poslednji položaj čita u jednakim razmacima.
    const sat = setInterval(() => {
      if (javljeno === undefined || document.visibilityState !== 'visible') return;
      if (javljeno === null) {
        uzorci = [];
        return setStanje('lezi');
      }
      const sada = Date.now();
      uzorci = [...uzorci.filter((u) => sada - u.vreme < 3000), { ...javljeno, vreme: sada }];
      const skoro = uzorci.slice(-4);
      const prosek = (f: (u: Uzorak) => number) => skoro.reduce((z, u) => z + f(u), 0) / skoro.length;
      setStanje({ nagib: prosek((u) => u.nagib), gledanje: prosek((u) => u.gledanje), okret: javljeno.okret });
      const nagib = mirno(uzorci);
      if (nagib === null) return;
      const lista = dodajOcitavanje(procitajOcitavanja(), nagib, javljeno.okret % 180 !== 0, sada);
      sacuvajOcitavanja(lista);
      setZapamceno(lista.at(-1)!);
    }, 100);
    const rok = setTimeout(() => setStanje((s) => (s === 'cekam' ? 'nema' : s)), 3000);
    window.addEventListener('deviceorientation', naPromenu);
    return () => {
      window.removeEventListener('deviceorientation', naPromenu);
      clearInterval(sat);
      clearTimeout(rok);
    };
  }, []);

  if (stanje === 'cekam') return <p role="status">Čekam senzor telefona…</p>;
  if (stanje === 'nema') return <p className="greska" role="alert">Ovaj uređaj ne javlja svoj nagib, pa libela ne radi.</p>;
  if (stanje === 'lezi') return <p role="status">Telefon leži. Stavi ga na stalak, tako da kamera gleda ka igraču.</p>;

  const { nagib, gledanje, okret } = stanje;
  const pravo = Math.abs(nagib) <= PRAVO;
  // Kad je okretanje ekrana zaključano, a telefon stoji vodoravno, prikaz se okrene sam.
  const jos = (okret - screen.orientation.angle + 720) % 360;
  return (
    <>
      <div className="lice" style={jos ? { rotate: `${jos}deg`, aspectRatio: jos === 180 ? undefined : 1 } : undefined}>
        <p className="libela-broj" aria-hidden="true">{broj(Math.abs(nagib), 1)}°</p>
        <span className="traka" aria-hidden="true">
          <span>ulevo</span>
          <span className="osa">
            <i className="zona" style={{ left: `${naSkali(-PRAVO)}%`, right: `${100 - naSkali(PRAVO)}%` }} />
            <i className="tacka ova" style={{ left: `${naSkali(-nagib)}%` }} />
          </span>
          <span>udesno</span>
        </span>
        <p className={`libela-poruka ${pravo ? 'dobro' : ''}`} role="status">
          {pravo ? 'Telefon stoji pravo.' : `Nagni ga ${Math.abs(nagib) < 2 ? 'još malo ' : ''}${nagib < 0 ? 'ulevo' : 'udesno'}.`}
        </p>
        {Math.abs(gledanje) > NAJVISE_GLEDANJE && (
          <p className="greska">
            Kamera gleda {broj(Math.abs(gledanje))}° {gledanje > 0 ? 'nagore' : 'nadole'}. Ispravi telefon, jer se telo tako vidi iskrivljeno.
          </p>
        )}
      </div>
      {zapamceno && (
        <p className="tiho">
          Zapamćeno u {sati(zapamceno.doo)}: {opisNagiba(zapamceno.nagib)}. Važi za snimke napravljene u narednih sat vremena.
        </p>
      )}
    </>
  );
}

/** Pomoć da telefon na stalku stoji pravo, pa nagib ne mora da se traži iz pozadine snimka. */
export function Libela() {
  const [otvorena, setOtvorena] = useState(false);
  return (
    <details onToggle={(e) => setOtvorena(e.currentTarget.open)}>
      <summary>Libela: poravnaj telefon na stalku</summary>
      <p>
        Stavi telefon na stalak kao za snimanje, uspravno ili vodoravno, i nagni ga dok ne piše da stoji pravo. Onda bez
        pomeranja stalka otvori kameru i snimaj. Kad premestiš stalak ili okreneš telefon, uradi ovo ponovo.
      </p>
      {otvorena && <Merenje />}
      <p className="tiho">
        Provera libele: uspravi telefon na ravnom stolu, pa ga okreni da ekran gleda na suprotnu stranu. Treba da piše isti
        broj, ali na drugu stranu.
      </p>
    </details>
  );
}
