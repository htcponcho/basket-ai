import { useEffect, useMemo, useRef, useState } from 'react';
import { broj } from './izvestaj.ts';
import { nacrtajSkelet } from './obrada/skelet.ts';
import { najblizaSlika, type Pokret, type Strana } from './obrada/tacke.ts';
import { izmeri, MERE, osobine, type Pogled } from './obrada/uglovi.ts';

const BRZINE: [number, string][] = [[1, '1×'], [1 / 2, '1/2'], [1 / 4, '1/4'], [1 / 8, '1/8']];
const KLJUC_RUKE = 'glavna-ruka';

/** Pregledač pušta video najmanje 0,0625 i najviše 16 puta brže, a van toga javlja grešku. */
const brzinaPustanja = (b: number) => Math.min(16, Math.max(0.0625, b));

function Izbor<V extends string | number>({ naziv, vrednost, ponuda, promeni }: {
  naziv: string;
  vrednost: V;
  ponuda: [V, string][];
  promeni: (v: V) => void;
}) {
  return (
    <fieldset className="izbor">
      <legend>{naziv}</legend>
      {ponuda.map(([v, tekst]) => (
        <label key={v}>
          <input type="radio" name={naziv} checked={v === vrednost} onChange={() => promeni(v)} />
          <span>{tekst}</span>
        </label>
      ))}
    </fieldset>
  );
}

/** Snimak sa skeletom, sliku po sliku, i uglovi za sliku koja se vidi. */
export function Pregled({ snimak, pokret }: { snimak: File; pokret: Pokret }) {
  const { vremena, usporenje, tacke } = pokret;
  const n = vremena.length;
  const o = useMemo(() => osobine(tacke, n), [tacke, n]);

  const video = useRef<HTMLVideoElement>(null);
  const platno = useRef<HTMLCanvasElement>(null);
  const cilj = useRef(0);
  const trazeno = useRef(-1);
  const [slika, setSlika] = useState(0);
  const [klizac, setKlizac] = useState(0);
  const [pusta, setPusta] = useState(false);
  const [brzina, setBrzina] = useState(1 / 4);
  const [pogled, setPogled] = useState<Pogled>(o?.pogled ?? 'strana');
  const [ruka, setRuka] = useState<Strana>(() => (localStorage.getItem(KLJUC_RUKE) === 'leva' ? 'leva' : 'desna'));

  /** Sredina trajanja slike: na samoj granici pregledač ume da prikaže susednu. */
  const sredina = (i: number) => {
    const razmak = i + 1 < n ? vremena[i + 1]! - vremena[i]! : vremena[i]! - vremena[i - 1]!;
    return vremena[i]! + razmak / 2;
  };

  function idi(i: number) {
    const v = video.current;
    if (!v) return;
    cilj.current = Math.min(n - 1, Math.max(0, i));
    setKlizac(cilj.current);
    if (!v.paused) v.pause();
    // Dok traje jedno premotavanje pamti se samo poslednji cilj, da brzo pomeranje klizača ne zaguši telefon.
    if (!v.seeking) premotaj(v);
  }

  function premotaj(v: HTMLVideoElement) {
    trazeno.current = cilj.current;
    v.currentTime = sredina(cilj.current);
  }

  useEffect(() => {
    const v = video.current!;
    const adresa = URL.createObjectURL(snimak);
    v.src = adresa;
    return () => {
      v.removeAttribute('src');
      URL.revokeObjectURL(adresa);
    };
  }, [snimak]);

  // Tokom puštanja pregledač javlja tačno vreme slike koja je na ekranu, pa skelet pripada baš njoj.
  // Dok video stoji zna se koja je slika tražena, pa je dovoljan kraj premotavanja.
  useEffect(() => {
    const v = video.current!;
    let id = 0;
    const naSliku = (_: number, m: VideoFrameCallbackMetadata) => {
      if (!v.paused) {
        cilj.current = najblizaSlika(vremena, m.mediaTime);
        setSlika(cilj.current);
      }
      id = v.requestVideoFrameCallback(naSliku);
    };
    id = v.requestVideoFrameCallback(naSliku);
    return () => v.cancelVideoFrameCallback(id);
  }, [vremena]);

  useEffect(() => {
    const p = platno.current!;
    const c = p.getContext('2d')!;
    c.clearRect(0, 0, p.width, p.height);
    nacrtajSkelet(c, pokret, slika, ruka);
  }, [pokret, slika, ruka]);

  function pustiIliStani() {
    const v = video.current!;
    if (!v.paused) return v.pause();
    if (slika >= n - 2) v.currentTime = 0;
    v.playbackRate = brzinaPustanja(brzina * usporenje);
    v.play().catch(() => undefined);
  }

  function promeniBrzinu(b: number) {
    setBrzina(b);
    video.current!.playbackRate = brzinaPustanja(b * usporenje);
  }

  function promeniRuku(r: Strana) {
    setRuka(r);
    localStorage.setItem(KLJUC_RUKE, r);
  }

  const pozicija = pusta ? slika : klizac;

  return (
    <>
      <div
        className="ekran"
        style={{
          aspectRatio: `${pokret.sirina} / ${pokret.visina}`,
          width: `min(100%, ${(60 * pokret.sirina) / pokret.visina}svh)`,
        }}
      >
        <video
          ref={video}
          muted
          playsInline
          preload="auto"
          onLoadedMetadata={() => idi(cilj.current)}
          onSeeked={(e) => {
            const v = e.currentTarget;
            if (!v.paused) return;
            setSlika(trazeno.current);
            if (trazeno.current !== cilj.current) premotaj(v);
          }}
          onPlay={() => setPusta(true)}
          onPause={(e) => {
            setPusta(false);
            // Kad je klizač zaustavio video, premotavanje je već počelo.
            if (!e.currentTarget.seeking) idi(cilj.current);
          }}
          onEnded={() => idi(n - 1)}
        />
        <canvas ref={platno} width={1080} height={Math.round((1080 * pokret.visina) / pokret.sirina)} aria-hidden="true" />
      </div>

      <div className="komande">
        <input
          type="range"
          min={0}
          max={n - 1}
          value={pozicija}
          onChange={(e) => idi(Number(e.target.value))}
          aria-label="Mesto u snimku"
        />
        <output>{broj((vremena[pozicija]! - vremena[0]!) / usporenje, 2)} s</output>
        <div className="dugmad">
          <button type="button" className="sporedno" onClick={() => idi(cilj.current - 10)} aria-label="10 slika nazad">−10</button>
          <button type="button" className="sporedno" onClick={() => idi(cilj.current - 1)} aria-label="Slika nazad">−1</button>
          <button type="button" onClick={pustiIliStani}>{pusta ? 'Stani' : 'Pusti'}</button>
          <button type="button" className="sporedno" onClick={() => idi(cilj.current + 1)} aria-label="Slika napred">+1</button>
          <button type="button" className="sporedno" onClick={() => idi(cilj.current + 10)} aria-label="10 slika napred">+10</button>
        </div>
      </div>

      <ul className="mere">
        {MERE[pogled].map((m) => {
          const v = o && izmeri(m, pokret, slika, ruka, o);
          return (
            <li key={m.id}>
              <span>{m.naziv}</span>
              {v === null ? <em>ne može pouzdano da se izmeri</em> : <strong>{m.ispis(v)}</strong>}
            </li>
          );
        })}
      </ul>

      <section className="podesavanja">
        <Izbor naziv="Brzina" vrednost={brzina} ponuda={BRZINE} promeni={promeniBrzinu} />
        <Izbor naziv="Glavna ruka" vrednost={ruka} ponuda={[['desna', 'Desna'], ['leva', 'Leva']]} promeni={promeniRuku} />
        <Izbor naziv="Snimano" vrednost={pogled} ponuda={[['strana', 'Sa strane'], ['spreda', 'Spreda']]} promeni={setPogled} />
      </section>

      <details>
        <summary>Šta znače ovi brojevi</summary>
        <dl className="objasnjenja">
          {MERE[pogled].map((m) => (
            <div key={m.id}>
              <dt>{m.naziv}</dt>
              <dd>{m.objasnjenje}</dd>
            </div>
          ))}
        </dl>
        <p className="tiho">Deo tela koji na nekoj slici nije pouzdano nađen se ne crta i ne meri.</p>
      </details>
    </>
  );
}
