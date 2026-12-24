import { useEffect, useRef, useState } from 'react';
import { preostalo, type Red, redoviObrade, redoviOpisa, tekstIzvestaja, ukratko } from './izvestaj.ts';
import type { Korak, MerenjeObrade, Nalaz, Odgovor, OpisSnimka } from './obrada/poruke.ts';
import { Pregled, type PregledRef, upisanaRuka } from './Pregled.tsx';
import { useRadnik } from './useRadnik.ts';

type Rad = { korak: 'citanje' | 'priprema' } | { korak: Korak; deo: number; ostalo: number | null };

const OPIS_RADA: Record<Rad['korak'], string> = {
  citanje: 'Čitam snimak',
  priprema: 'Pripremam prepoznavanje tela',
  pregled: 'Korak 1 od 2: tražim šuteve',
  skelet: 'Korak 2 od 2: merim',
  provera: 'Još jednom proveravam nejasne slike',
  saka: 'Još merim pomoćnu šaku',
};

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

function Tabela({ redovi }: { redovi: Red[] }) {
  return (
    <dl>
      {redovi.map(([naziv, vrednost]) => (
        <div key={naziv}>
          <dt>{naziv}</dt>
          <dd>{vrednost}</dd>
        </div>
      ))}
    </dl>
  );
}

export function App() {
  const [snimak, setSnimak] = useState<File | null>(null);
  const [opis, setOpis] = useState<OpisSnimka | null>(null);
  const [obicanRadi, setObicanRadi] = useState<boolean | null>(null);
  const [rad, setRad] = useState<Rad | null>(null);
  const [rezultat, setRezultat] = useState<{ nalaz: Nalaz; merenje: MerenjeObrade } | null>(null);
  const [nemaSuteva, setNemaSuteva] = useState(false);
  const [greska, setGreska] = useState<string | null>(null);
  const [kopirano, setKopirano] = useState<string | null>(null);
  const izabran = useRef<File | null>(null);
  const pocetak = useRef(0);
  const pregled = useRef<PregledRef>(null);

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
        return setRad(null);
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
  useEffect(() => {
    if (!obradjuje) return;
    let brava: WakeLockSentinel | null = null;
    let ziv = true;
    const uzmi = () => {
      if (document.visibilityState !== 'visible') return;
      navigator.wakeLock?.request('screen').then(
        (b) => {
          if (ziv) brava = b;
          else b.release();
        },
        () => undefined, // Štednja baterije može da odbije; obrada ide dalje.
      );
    };
    uzmi();
    document.addEventListener('visibilitychange', uzmi);
    return () => {
      ziv = false;
      document.removeEventListener('visibilitychange', uzmi);
      brava?.release();
    };
  }, [obradjuje]);

  function izaberi(f: File | undefined) {
    if (!f) return;
    izabran.current = f;
    setSnimak(f);
    setOpis(null);
    setObicanRadi(null);
    setRezultat(null);
    setNemaSuteva(false);
    setGreska(null);
    setKopirano(null);
    setRad({ korak: 'citanje' });
    posalji({ vrsta: 'opis', snimak: f });
    obicnoPustanje(f).then((r) => izabran.current === f && setObicanRadi(r));
  }

  function obradi() {
    if (!snimak || !opis) return;
    setGreska(null);
    setNemaSuteva(false);
    setRad({ korak: 'priprema' });
    posalji({ vrsta: 'obrada', snimak, opis, ceo: nemaSuteva, ruka: upisanaRuka() });
  }

  const podaci: [string, Red[]][] = [];
  if (opis && snimak) podaci.push(['Snimak', redoviOpisa(opis, snimak.size, obicanRadi)]);
  if (rezultat) podaci.push(['Obrada', redoviObrade(rezultat.merenje)]);

  async function kopiraj() {
    const sutevi = pregled.current?.redovi() ?? [];
    const tekst = tekstIzvestaja([
      ...podaci,
      ...(sutevi.length ? [['Šutevi', sutevi] satisfies [string, Red[]]] : []),
      ['Zaštita', [
        ['Blokada radi', zastita ? 'da' : 'ne'],
        ['Zaustavljeno', blokirano.join(', ') || 'ništa'],
        ...(greska ? [['Greška', greska] satisfies Red] : []),
      ]],
      ['Uređaj', [['Pregledač', navigator.userAgent]]],
    ]);
    try {
      await navigator.clipboard.writeText(tekst);
      setKopirano('Kopirano.');
    } catch {
      setKopirano('Kopiranje nije uspelo. Napravi sliku ekrana.');
    }
  }

  return (
    <main>
      <header>
        <h1>Basket AI</h1>
        <p className={`zastita ${zastita === null ? '' : zastita ? 'dobro' : 'lose'}`} role="status">
          {zastita === null && 'Proveravam zaštitu…'}
          {zastita && 'Snimak ostaje na ovom uređaju.'}
          {zastita === false && 'Zaštita ne radi, pa je izbor snimka isključen. Osveži stranu.'}
        </p>
      </header>

      <label className={`dugme ${snimak ? 'sporedno' : ''} ${zastita && !rad ? '' : 'iskljuceno'}`}>
        {snimak ? 'Izaberi drugi snimak' : 'Izaberi snimak'}
        <input
          type="file"
          accept="video/*"
          disabled={!zastita || rad !== null}
          onChange={(e) => {
            izaberi(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </label>

      {greska && <p className="greska" role="alert">{greska}</p>}

      {opis && !rezultat && !rad && (
        <section>
          <p>{ukratko(opis)}</p>
          {nemaSuteva && (
            <p>
              Na ovom snimku nema šuta koji mogu da prepoznam. Ceo snimak može da se obradi i bez toga, ali to traje duže i
              prikazuje samo skelet i uglove na svakoj slici.
            </p>
          )}
          {obicanRadi === false && (
            <p className="greska">Ovaj pregledač ne ume da pusti snimak, pa se posle obrade ne bi video. Probaj u Chrome-u.</p>
          )}
          {opis.mozeTacno ? (
            <button type="button" onClick={obradi} disabled={!zastita}>{nemaSuteva ? 'Obradi ceo snimak' : 'Obradi snimak'}</button>
          ) : (
            <p className="greska">Ovaj format ne može da se čita sliku po sliku. Snimi u formatu 1080p.</p>
          )}
        </section>
      )}

      {rad && (
        <section className="radi" role="status">
          <span>{OPIS_RADA[rad.korak]}…</span>
          <progress value={'deo' in rad ? rad.deo : undefined} max={1} />
          {obradjuje && (
            <>
              <span className="tiho">
                {'ostalo' in rad && rad.ostalo !== null ? preostalo(rad.ostalo) : 'Računam koliko će trajati'}. Ostavi ovu
                stranu otvorenu.
              </span>
              <button type="button" className="sporedno" onClick={() => { prekini(); setRad(null); }}>
                Prekini
              </button>
            </>
          )}
        </section>
      )}

      {rezultat && snimak && (
        <Pregled key={snimak.name + snimak.lastModified} ref={pregled} snimak={snimak} nalaz={rezultat.nalaz} />
      )}

      {podaci.length > 0 && !rad && (
        <details>
          <summary>Podaci o snimku i obradi</summary>
          {podaci.map(([naslov, redovi]) => <Tabela key={naslov} redovi={redovi} />)}
          <button type="button" className="sporedno" onClick={kopiraj}>Kopiraj podatke</button>
          {kopirano && <p role="status">{kopirano}</p>}
        </details>
      )}
    </main>
  );
}
