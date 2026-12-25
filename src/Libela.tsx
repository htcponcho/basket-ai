import { useEffect, useState } from 'react';
import { broj, opisNagiba, sati } from './izvestaj.ts';
import { tr } from './jezik.ts';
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

  if (stanje === 'cekam') return <p role="status">{tr('Čekam senzor telefona…', 'Waiting for the phone sensor…')}</p>;
  if (stanje === 'nema') {
    return (
      <p className="greska" role="alert">
        {tr('Ovaj uređaj ne javlja svoj nagib, pa libela ne radi.', 'This device does not report its tilt, so the level does not work.')}
      </p>
    );
  }
  if (stanje === 'lezi') {
    return (
      <p role="status">
        {tr(
          'Telefon leži. Stavi ga na stalak, tako da kamera gleda ka igraču.',
          'The phone is lying flat. Put it on the tripod with the camera facing the player.',
        )}
      </p>
    );
  }

  const { nagib, gledanje, okret } = stanje;
  const pravo = Math.abs(nagib) <= PRAVO;
  // Kad je okretanje ekrana zaključano, a telefon stoji vodoravno, prikaz se okrene sam.
  const jos = (okret - screen.orientation.angle + 720) % 360;
  const malo = Math.abs(nagib) < 2;
  const kamera = broj(Math.abs(gledanje));
  return (
    <>
      <div className="lice" style={jos ? { rotate: `${jos}deg`, aspectRatio: jos === 180 ? undefined : 1 } : undefined}>
        <p className="libela-broj" aria-hidden="true">{broj(Math.abs(nagib), 1)}°</p>
        <span className="traka" aria-hidden="true">
          <span>{tr('ulevo', 'left')}</span>
          <span className="osa">
            <i className="zona" style={{ left: `${naSkali(-PRAVO)}%`, right: `${100 - naSkali(PRAVO)}%` }} />
            <i className="tacka ova" style={{ left: `${naSkali(-nagib)}%` }} />
          </span>
          <span>{tr('udesno', 'right')}</span>
        </span>
        <p className={`libela-poruka ${pravo ? 'dobro' : ''}`} role="status">
          {pravo ? tr('Telefon stoji pravo.', 'The phone is level.') : tr(
            `Nagni ga ${malo ? 'još malo ' : ''}${nagib < 0 ? 'ulevo' : 'udesno'}.`,
            `Tilt it ${malo ? 'a little more ' : ''}to the ${nagib < 0 ? 'left' : 'right'}.`,
          )}
        </p>
        {Math.abs(gledanje) > NAJVISE_GLEDANJE && (
          <p className="greska">
            {tr(
              `Kamera gleda ${kamera}° ${gledanje > 0 ? 'nagore' : 'nadole'}. Ispravi telefon, jer se telo tako vidi iskrivljeno.`,
              `The camera points ${kamera}° ${gledanje > 0 ? 'up' : 'down'}. Straighten the phone, because the body looks distorted this way.`,
            )}
          </p>
        )}
      </div>
      {zapamceno && (
        <p className="tiho">
          {tr('Zapamćeno u', 'Saved at')} {sati(zapamceno.doo)}: {opisNagiba(zapamceno.nagib)}.{' '}
          {tr('Važi za snimke napravljene u narednih sat vremena.', 'It applies to clips filmed in the next hour.')}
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
      <summary>{tr('Libela: poravnaj telefon na stalku', 'Level: straighten the phone on the tripod')}</summary>
      <p>
        {tr(
          'Stavi telefon na stalak kao za snimanje, uspravno ili vodoravno, i nagni ga dok ne piše da stoji pravo. Onda bez pomeranja stalka otvori kameru i snimaj. Kad premestiš stalak ili okreneš telefon, uradi ovo ponovo.',
          'Put the phone on the tripod as you would for filming, upright or sideways, and tilt it until it says it is level. Then open the camera and film without moving the tripod. When you move the tripod or turn the phone, do this again.',
        )}
      </p>
      {otvorena && <Merenje />}
      <p className="tiho">
        {tr(
          'Provera libele: uspravi telefon na ravnom stolu, pa ga okreni da ekran gleda na suprotnu stranu. Treba da piše isti broj, ali na drugu stranu.',
          'To check the level: stand the phone upright on a flat table, then turn it so that the screen faces the opposite way. It should show the same number, but to the other side.',
        )}
      </p>
    </details>
  );
}
