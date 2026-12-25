import { useEffect, useState } from 'react';
import { Natpis } from './delovi.tsx';
import { broj, opisNagiba, sati } from './izvestaj.ts';
import { tr } from './jezik.ts';
import {
  dodajOcitavanje, type Dozvola, mirno, type Ocitavanje, type Polozaj, polozaj, PRAVO, PRAVO_NAPRED, procitajOcitavanja,
  sacuvajOcitavanja, type Uzorak, zatraziDozvolu,
} from './libela.ts';
import { prepoznaj } from './uredjaj.ts';
import { useBudanEkran } from './useBudanEkran.ts';

/** Za koliko je slika na ekranu okrenuta ulevo. iPhone pre iOS-a 16.4 nema `screen.orientation`. */
const okretEkrana = (): number => (screen.orientation as ScreenOrientation | undefined)?.angle ?? window.orientation ?? 0;

type Stanje = 'cekam' | 'nema' | 'lezi' | Polozaj;

function Merenje() {
  /** Null dok se ne sazna. */
  const [dozvola, setDozvola] = useState<Dozvola | null>(null);
  const [stanje, setStanje] = useState<Stanje>('cekam');
  const [zapamceno, setZapamceno] = useState<Ocitavanje | null>(null);
  useBudanEkran(true);

  useEffect(() => {
    zatraziDozvolu().then(setDozvola);
  }, []);

  // Sluša i pre dozvole, jer je negde i ne treba. Kad stigne, mora ponovo, da bi Safari počeo da javlja.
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
    const rok = setTimeout(() => setStanje((s) => (s === 'cekam' && dozvola === 'ima' ? 'nema' : s)), 3000);
    window.addEventListener('deviceorientation', naPromenu);
    return () => {
      window.removeEventListener('deviceorientation', naPromenu);
      clearInterval(sat);
      clearTimeout(rok);
    };
  }, [dozvola]);

  return (
    <PrikazLibele
      dozvola={dozvola}
      stanje={stanje}
      zapamceno={zapamceno}
      // Mora pravo iz dodira. Ako ni tada ne može da se pita, isto je kao da je odbijeno.
      ukljuci={() => zatraziDozvolu().then((d) => setDozvola(d === 'treba' ? 'odbijena' : d))}
    />
  );
}

/** Jedan smer libele: za koliko je telefon nagnut, gde je to na skali i na koju stranu da se nagne. */
function Smer({ naziv, nagnut, pravo, skala, krajevi, nagni }: {
  naziv: string;
  /** U stepenima. Negativno je ka prvom kraju skale. */
  nagnut: number;
  pravo: number;
  /** Koliko stepeni na svaku stranu staje na skalu. */
  skala: number;
  krajevi: [string, string];
  /** Kuda da se nagne kad je nagnut ka prvom, odnosno drugom kraju. */
  nagni: [string, string];
}) {
  const koliko = Math.abs(nagnut);
  const dobro = koliko <= pravo;
  const naSkali = (v: number) => 50 + (50 * Math.min(skala, Math.max(-skala, v))) / skala;
  const kuda = nagni[nagnut < 0 ? 0 : 1];
  const malo = koliko < 0.4 * skala;
  return (
    <div>
      <p className="libela-smer">
        {naziv} <b className={dobro ? 'dobro' : ''}>{broj(koliko, 1)}°</b>
      </p>
      <span className="traka" aria-hidden="true">
        <span>{krajevi[0]}</span>
        <span className="osa">
          <i className="zona" style={{ left: `${naSkali(-pravo)}%`, right: `${100 - naSkali(pravo)}%` }} />
          <i className="tacka ova" style={{ left: `${naSkali(nagnut)}%` }} />
        </span>
        <span>{krajevi[1]}</span>
      </span>
      <p className={`libela-poruka ${dobro ? 'dobro' : ''}`} role="status">
        {dobro ? tr('Pravo', 'Level') : tr(`Nagni ga ${malo ? 'još malo ' : ''}${kuda}.`, `Tilt it ${malo ? 'a little more ' : ''}${kuda}.`)}
      </p>
    </div>
  );
}

export function PrikazLibele({ dozvola, stanje, zapamceno, ukljuci }: {
  dozvola: Dozvola | null;
  stanje: Stanje;
  zapamceno: Ocitavanje | null;
  ukljuci: () => void;
}) {
  if (stanje === 'cekam' && (dozvola === 'treba' || dozvola === 'odbijena')) {
    const naIphoneu = /^iP/.test(prepoznaj(navigator));
    const dozvoli = naIphoneu ? <Natpis tekst="Allow" /> : <b>{tr('Dozvoli', 'Allow')}</b>;
    if (dozvola === 'treba') {
      return (
        <>
          <p>
            {tr('Telefon će pitati da li ova strana sme da vidi njegov nagib. Izaberi ', 'The phone will ask whether this page may see its tilt. Choose ')}
            {dozvoli}. {tr('Nagib se nigde ne šalje.', 'The tilt is not sent anywhere.')}
          </p>
          <button type="button" onClick={ukljuci}>{tr('Uključi libelu', 'Turn on the level')}</button>
        </>
      );
    }
    return (
      <p className="greska" role="alert">
        {tr('Nagib nije dozvoljen, pa libela ne radi.', 'Access to the tilt is not allowed, so the level does not work.')}{' '}
        {naIphoneu ? (
          <>
            {tr(
              'Zatvori do kraja aplikaciju, ili Safari ako je otvorena u njemu, pa je otvori ponovo. Kad telefon pita, izaberi ',
              'Completely close the app, or Safari if you opened it there, then open it again. When the phone asks, choose ',
            )}
            {dozvoli}.
          </>
        ) : tr('U podešavanjima pregledača dozvoli ovom sajtu senzore pokreta.', 'In the browser settings, allow motion sensors for this site.')}
      </p>
    );
  }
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
  // Kad je okretanje ekrana zaključano, a telefon stoji vodoravno, prikaz se okrene sam.
  const jos = (okret - okretEkrana() + 720) % 360;
  return (
    <>
      <div className="lice" style={jos ? { rotate: `${jos}deg`, aspectRatio: jos === 180 ? undefined : 1 } : undefined}>
        <Smer
          naziv={tr('Levo-desno', 'Left-right')}
          nagnut={-nagib}
          pravo={PRAVO}
          skala={5}
          krajevi={[tr('ulevo', 'left'), tr('udesno', 'right')]}
          nagni={[tr('udesno', 'to the right'), tr('ulevo', 'to the left')]}
        />
        <Smer
          naziv={tr('Napred-nazad', 'Forward-back')}
          nagnut={-gledanje}
          pravo={PRAVO_NAPRED}
          skala={10}
          krajevi={[tr('nazad', 'back'), tr('napred', 'forward')]}
          nagni={[tr('napred, ka igraču', 'forward, toward the player'), tr('nazad, ka sebi', 'back, toward you')]}
        />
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
          'Stavi telefon na stalak kao za snimanje, uspravno ili vodoravno, i nagni ga dok na oba mesta ne piše „Pravo“. Onda bez pomeranja stalka otvori kameru i snimaj. Kad premestiš stalak ili okreneš telefon, uradi ovo ponovo.',
          'Put the phone on the tripod as you would for filming, upright or sideways, and tilt it until both say “Level”. Then open the camera and film without moving the tripod. When you move the tripod or turn the phone, do this again.',
        )}
      </p>
      {otvorena && <Merenje />}
      <p className="tiho">
        {tr(
          'Provera libele: uspravi telefon na ravnom stolu, pa ga okreni da ekran gleda na suprotnu stranu. Levo-desno treba da piše isti broj, ali na drugu stranu.',
          'To check the level: stand the phone upright on a flat table, then turn it so that the screen faces the opposite way. Left-right should show the same number, but to the other side.',
        )}
      </p>
    </details>
  );
}
