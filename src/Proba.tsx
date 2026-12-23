import { useEffect, useRef, useState } from 'react';
import { redoviMerenja, redoviOpisa, tekstIzvestaja } from './izvestaj.ts';
import type { Odgovor, OpisSnimka, Procesor, RezultatMerenja, Zahtev } from './obrada/poruke.ts';
import Radnik from './obrada/radnik.ts?worker&inline';
import { nacrtajSkelet } from './obrada/skelet.ts';
import { blokadaRadi, pratiBlokirano } from './zastita/provera.ts';

/** Za duže probe (pregrevanje telefona): dodati ?slika=1500 na adresu. */
const FREJMOVA_ZA_MERENJE = Number(new URLSearchParams(location.search).get('slika')) || 120;
const REDOSLED: Procesor[] = ['GPU', 'CPU'];
const NAZIV: Record<Procesor, string> = { GPU: 'Grafički čip (GPU)', CPU: 'Procesor (CPU)' };

/** Da li pregledač ume da pusti snimak na običan način, ako tačno čitanje ne radi. */
function obicnoPustanje(snimak: File): Promise<boolean> {
  return new Promise((resi) => {
    const video = document.createElement('video');
    const adresa = URL.createObjectURL(snimak);
    const kraj = (radi: boolean) => {
      clearTimeout(rok);
      video.removeAttribute('src');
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

/** Samo ime servera, bez ostatka adrese. */
function imeAdrese(adresa: string): string {
  return URL.canParse(adresa) ? new URL(adresa).host : adresa;
}

function Tabela({ redovi }: { redovi: [string, string][] }) {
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

export function Proba() {
  const radnik = useRef<Worker | null>(null);
  const platno = useRef<HTMLCanvasElement | null>(null);
  const cekaju = useRef<Procesor[]>([]);
  const izabran = useRef<File | null>(null);

  const [zastita, setZastita] = useState<boolean | null>(null);
  const [blokirano, setBlokirano] = useState<string[]>([]);
  const [snimak, setSnimak] = useState<File | null>(null);
  const [opis, setOpis] = useState<OpisSnimka | null>(null);
  const [obicanRadi, setObicanRadi] = useState<boolean | null>(null);
  const [radi, setRadi] = useState<string | null>(null);
  const [napredak, setNapredak] = useState(0);
  const [rezultati, setRezultati] = useState<RezultatMerenja[]>([]);
  const [greske, setGreske] = useState<string[]>([]);
  const [imaSliku, setImaSliku] = useState(false);
  const [kopirano, setKopirano] = useState<string | null>(null);

  const posalji = (z: Zahtev) => radnik.current?.postMessage(z);

  function sledeceMerenje() {
    const procesor = cekaju.current.shift();
    setNapredak(0);
    if (!procesor || !izabran.current) return setRadi(null);
    setRadi(`Merim: ${NAZIV[procesor]}`);
    posalji({ vrsta: 'merenje', snimak: izabran.current, procesor, najviseFrejmova: FREJMOVA_ZA_MERENJE });
  }

  useEffect(() => {
    const w = new Radnik({ name: new URL('.', location.href).href });
    radnik.current = w;
    let ziv = true;
    const dodajBlokirano = (adresa: string) => ziv && setBlokirano((b) => (b.includes(imeAdrese(adresa)) ? b : [...b, imeAdrese(adresa)]));
    pratiBlokirano(dodajBlokirano);

    const radnikSpreman = new Promise<boolean>((resi) => {
      w.onmessage = (e: MessageEvent<Odgovor>) => {
        const o = e.data;
        switch (o.vrsta) {
          case 'spreman':
            return resi(o.blokada);
          case 'blokirano':
            return dodajBlokirano(o.adresa);
          case 'opis':
            setOpis(o.opis);
            return setRadi(null);
          case 'napredak':
            return setNapredak(o.uradjeno / o.ukupno);
          case 'slika': {
            const p = platno.current;
            if (!p) return o.slika.close();
            p.width = o.slika.width;
            p.height = o.slika.height;
            const c = p.getContext('2d')!;
            c.drawImage(o.slika, 0, 0);
            o.slika.close();
            if (o.tacke) nacrtajSkelet(c, o.tacke);
            return setImaSliku(true);
          }
          case 'rezultat':
            setRezultati((r) => [...r, o.rezultat]);
            return sledeceMerenje();
          case 'greska':
            setGreske((g) => [...g, o.procesor ? `${NAZIV[o.procesor]}: ${o.poruka}` : o.poruka]);
            return o.procesor ? sledeceMerenje() : setRadi(null);
        }
      };
      w.onerror = (e) => {
        setGreske((g) => [...g, `Pozadinska obrada je stala: ${e.message || 'nepoznat razlog'}`]);
        setRadi(null);
        resi(false);
      };
    });

    Promise.all([blokadaRadi(), radnikSpreman]).then(([a, b]) => ziv && setZastita(a && b));
    return () => {
      ziv = false;
      w.terminate();
    };
  }, []);

  function izaberi(f: File | undefined) {
    if (!f) return;
    izabran.current = f;
    setSnimak(f);
    setOpis(null);
    setObicanRadi(null);
    setRezultati([]);
    setGreske([]);
    setImaSliku(false);
    setKopirano(null);
    setRadi('Čitam snimak');
    posalji({ vrsta: 'opis', snimak: f });
    obicnoPustanje(f).then((r) => izabran.current === f && setObicanRadi(r));
  }

  function izmeri() {
    setRezultati([]);
    setGreske([]);
    setKopirano(null);
    cekaju.current = [...REDOSLED];
    sledeceMerenje();
  }

  const opisRedovi = opis && snimak ? redoviOpisa(opis, snimak.size, obicanRadi) : null;

  async function kopiraj() {
    if (!opis || !opisRedovi) return;
    const tekst = tekstIzvestaja([
      ['Snimak', opisRedovi],
      ...rezultati.map((r): [string, [string, string][]] => [NAZIV[r.procesor], redoviMerenja(r, opis)]),
      ['Zaštita', [
        ['Blokada radi', zastita ? 'da' : 'ne'],
        ['Zaustavljeno', blokirano.join(', ') || 'ništa'],
        ...greske.map((g): [string, string] => ['Greška', g]),
      ]],
      ['Uređaj', [['Pregledač', navigator.userAgent]]],
    ]);
    try {
      await navigator.clipboard.writeText(tekst);
      setKopirano('Kopirano. Nalepi u razgovor.');
    } catch {
      setKopirano('Kopiranje nije uspelo. Napravi sliku ekrana.');
    }
  }

  return (
    <main>
      <header>
        <h1>Basket AI</h1>
        <p>Proba: da li telefon čita tvoje snimke i koliko brzo ih obrađuje.</p>
      </header>

      <p className={`zastita ${zastita === null ? '' : zastita ? 'dobro' : 'lose'}`} role="status">
        {zastita === null && 'Proveravam zaštitu…'}
        {zastita && 'Snimak ostaje na ovom uređaju. Slanje na druge adrese je blokirano.'}
        {zastita === false && 'Zaštita ne radi, pa je izbor snimka isključen. Osveži stranu.'}
        {blokirano.length > 0 && ` Zaustavljeno: ${blokirano.join(', ')}.`}
      </p>

      <label className={`dugme ${zastita && !radi ? '' : 'iskljuceno'}`}>
        {snimak ? 'Izaberi drugi snimak' : 'Izaberi snimak'}
        <input
          type="file"
          accept="video/*"
          disabled={!zastita || radi !== null}
          onChange={(e) => {
            izaberi(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </label>

      {opisRedovi && (
        <section>
          <h2>Snimak</h2>
          <Tabela redovi={opisRedovi} />
          {opis!.mozeTacno && (
            <button type="button" onClick={izmeri} disabled={radi !== null}>
              Izmeri brzinu
            </button>
          )}
        </section>
      )}

      {radi && (
        <div className="radi" role="status">
          <span>{radi}…</span>
          <progress value={napredak || undefined} max={1} />
        </div>
      )}

      {greske.map((g, i) => (
        <p key={i} className="greska" role="alert">
          {g}
        </p>
      ))}

      <canvas ref={platno} hidden={!imaSliku} aria-label="Slika iz snimka sa ucrtanim skeletom" />

      {opis &&
        rezultati.map((r) => (
          <section key={r.procesor}>
            <h2>{NAZIV[r.procesor]}</h2>
            <Tabela redovi={redoviMerenja(r, opis)} />
          </section>
        ))}

      {opis && !radi && (
        <button type="button" className="sporedno" onClick={kopiraj}>
          Kopiraj rezultat
        </button>
      )}
      {kopirano && <p role="status">{kopirano}</p>}
    </main>
  );
}
