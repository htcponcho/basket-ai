import { type Ref, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { type Izbori, izracunaj, libelaZa, type OSutu, pocetniIzbori, vrednostiIz, zaIstoriju } from './analiza.ts';
import { Izbor, IzborIshoda, IzborSuta, OSnimku } from './delovi.tsx';
import { broj, opisNagiba, type Red, sati } from './izvestaj.ts';
import type { Nalaz, OpisSnimka } from './obrada/poruke.ts';
import { letSuta, mereZa } from './obrada/sazetak.ts';
import { NAJVECI_NAGIB } from './obrada/nagib.ts';
import { deoZaPrikaz, nacrtajSkelet, nacrtajUspravno } from './obrada/skelet.ts';
import { druga, najblizaSlika, sekunda, type Strana, tacka, uzmi } from './obrada/tacke.ts';
import { izmeri, MERE } from './obrada/uglovi.ts';
import { dan, oznakaSnimka, VRSTE } from './podaci.ts';
import { Sazetak } from './Sazetak.tsx';
import type { Skladiste } from './usePodaci.ts';

const BRZINE: [number, string][] = [[1, '1×'], [1 / 2, '1/2'], [1 / 4, '1/4'], [1 / 8, '1/8']];
/** Koliko puta se uveća šaka. Na ekranu telefona je inače visoka oko pola centimetra. */
const UVECANJE = 4;
/** Kraća strana platna sa skeletom, u pikselima. */
const PLATNO = 1080;
/** Kad se libela i pozadina toliko razlikuju, stalak je možda pomeren posle libele. */
const RAZLIKA_NAGIBA = 1.5;

/** Pregledač pušta video najmanje 0,0625 i najviše 16 puta brže, a van toga javlja grešku. */
const brzinaPustanja = (b: number) => Math.min(16, Math.max(0.0625, b));

/** Vreme u odnosu na izbačaj, rečima. */
function odIzbacaja(s: number): string {
  if (Math.abs(s) < 0.002) return 'izbačaj';
  return `${broj(Math.abs(s), 2)} s ${s < 0 ? 'pre' : 'posle'} izbačaja`;
}

export interface PregledRef {
  /** Brojevi svih šuteva za kopiranje. */
  redovi: () => Red[];
}

/** Snimak sa skeletom, šut po šut i sliku po sliku, i ono što je izmereno. */
export function Pregled({ snimak, opis, nalaz, skladiste, ref }: {
  snimak: File;
  opis: OpisSnimka;
  nalaz: Nalaz;
  skladiste: Skladiste;
  ref: Ref<PregledRef>;
}) {
  const { pokret, sutevi } = nalaz;
  const { vremena, usporenje } = pokret;
  const n = vremena.length;

  const id = oznakaSnimka(opis.snimljeno, opis.frejmovi.broj);
  const sacuvana = skladiste.podaci!.analize.find((a) => a.id === id);
  const [libela] = useState(() => libelaZa(opis, sacuvana));
  const [r, setR] = useState(() =>
    izracunaj(nalaz, libela, pocetniIzbori(nalaz, skladiste.aktivan, sacuvana?.udaljenost ?? null, sacuvana)),
  );
  const { izbori, o, nadjeni, trenuci } = r;
  const { pogled, vrsta, ruka } = izbori;
  // „Lopta se nije dovoljno videla“ sme da piše samo kad je lopta tražena.
  const mere = mereZa(pogled, vrsta).map((m) => (m.id === 'ugao-lopte' && !pokret.lopta ? { ...m, nema: undefined } : m));
  const zapis = useMemo(() => zaIstoriju(nalaz, opis, r, 0), [nalaz, opis, r]);
  const vrednosti = useMemo(() => vrednostiIz(zapis), [zapis]);

  const sacuvaj = (novo = r) => skladiste.sacuvajAnalizu(zaIstoriju(nalaz, opis, novo, Date.now()));
  function promeni(deo: Partial<Izbori>) {
    const novo = izracunaj(nalaz, libela, { ...izbori, ...deo });
    setR(novo);
    // Ono što je korisnik obrisao iz istorije se ne vraća samo od sebe.
    if (sacuvana) sacuvaj(novo);
  }
  const promeniSut = (deo: Partial<OSutu>) =>
    promeni({ sutevi: izbori.sutevi.map((s, k) => (k === izabran ? { ...s, ...deo } : s)) });

  const izPozadine = nalaz.osobine.nagib;
  const izmeren = libela?.nagib ?? izPozadine;
  const neslaganje = libela !== null && izPozadine !== null && Math.abs(libela.nagib - izPozadine) >= RAZLIKA_NAGIBA;
  const mojNagib = izbori.nagib;
  const setMojNagib = (nagib: number | null) => promeni({ nagib });
  const [proveravaNagib, setProveravaNagib] = useState(false);
  const { nagib } = o;
  const [izabran, setIzabran] = useState(0);

  const deo = (k: number) => sutevi[k] ?? { od: 0, doo: n - 1 };
  const granice = useRef(deo(0));
  const video = useRef<HTMLVideoElement>(null);
  const platno = useRef<HTMLCanvasElement>(null);
  const cilj = useRef(trenuci[0]?.izbacaj ?? granice.current.od);
  const trazeno = useRef(-1);
  const [slika, setSlika] = useState(cilj.current);
  const [klizac, setKlizac] = useState(cilj.current);
  const [pusta, setPusta] = useState(false);
  const [brzina, setBrzina] = useState(1 / 4);
  const imaSaku = pogled === 'spreda' && pokret.saka?.strana === druga(ruka);
  const [zeliUvecano, setZeliUvecano] = useState(false);
  const uvecano = imaSaku && zeliUvecano;

  useImperativeHandle(ref, () => ({
    redovi: () => [
      ['Nagib telefona', [
        `${opisNagiba(nagib)}${mojNagib === null ? '' : ', ručno'}`,
        ...(libela ? [`libela u ${sati(libela.doo)}: ${opisNagiba(libela.nagib)}`] : []),
        `iz pozadine: ${opisNagiba(izPozadine)}`,
      ].join('; ')],
      ['Vrsta šuta', VRSTE[vrsta].toLowerCase()],
      ...sutevi.map((_, k): Red => {
        const { izbacaj, dizanje } = trenuci[k]!;
        const { izbacaj: rucno, nijeSut } = izbori.sutevi[k]!;
        const nadjen = nadjeni[k]!.izbacaj;
        const pomeren = rucno !== null && nadjen !== null
          ? [`izbačaj ručno pomeren za ${broj(1000 * (sekunda(pokret, rucno) - sekunda(pokret, nadjen)))} ms`]
          : [];
        const naziv = `Šut ${k + 1}${izbacaj === null ? '' : `, izbačaj na ${broj(sekunda(pokret, izbacaj) - sekunda(pokret, 0), 2)} s`}`;
        if (nijeSut) return [naziv, 'nije šut'];
        const kretanje = izbacaj === null || dizanje === null
          ? []
          : [`lopta kreće gore ${odIzbacaja(sekunda(pokret, dizanje) - sekunda(pokret, izbacaj))}`];
        const l = letSuta(pokret, sutevi[k]!);
        const lopta = l
          ? [`lopta praćena na ${l.slika} slika, ${broj(1000 * (l.doo - l.t))} ms, šetanje ugla ${broj(l.greska, 1)}°`]
          : [];
        const izmereno = mere.map((m, i) => {
          const v = vrednosti[i]![k]!;
          return `${m.naziv}: ${v === null ? 'nije izmereno' : m.ispis(v)}`;
        });
        return [naziv, [...pomeren, ...kretanje, ...lopta, ...izmereno].join('; ')];
      }),
    ],
  }));

  /** Sredina trajanja slike: na samoj granici pregledač ume da prikaže susednu. */
  const sredina = (i: number) => {
    const razmak = i + 1 < n ? vremena[i + 1]! - vremena[i]! : vremena[i]! - vremena[i - 1]!;
    return vremena[i]! + razmak / 2;
  };

  function idi(i: number) {
    const v = video.current;
    if (!v) return;
    cilj.current = Math.min(granice.current.doo, Math.max(granice.current.od, i));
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
      v.load();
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
        if (cilj.current >= granice.current.doo) v.pause();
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
    // Uvećane linije bi prekrile prste, pa se crtaju tanje.
    nacrtajSkelet(c, pokret, slika, ruka, uvecano ? 0.4 : 1);
    if (proveravaNagib) nacrtajUspravno(c, nagib ?? 0);
    const saka = uzmi(pokret.tacke, slika, tacka('saka', druga(ruka)));
    for (const { style } of [video.current!, p]) {
      style.scale = uvecano ? String(UVECANJE) : '';
      // Uvećava se oko šake. Gde ona nije nađena, ostaje prethodno mesto.
      if (!Number.isNaN(saka.x)) style.transformOrigin = `${(100 * saka.x) / pokret.sirina}% ${(100 * saka.y) / pokret.visina}%`;
    }
  }, [pokret, slika, ruka, proveravaNagib, nagib, uvecano]);

  function pustiIliStani() {
    const v = video.current!;
    if (!v.paused) return v.pause();
    if (slika >= granice.current.doo - 1) v.currentTime = sredina(granice.current.od);
    v.playbackRate = brzinaPustanja(brzina * usporenje);
    v.play().catch(() => undefined);
  }

  function promeniBrzinu(b: number) {
    setBrzina(b);
    video.current!.playbackRate = brzinaPustanja(b * usporenje);
  }

  /** Igrač uvek šutira istom rukom, pa ispravka važi i za sledeće snimke. */
  function promeniRuku(nova: Strana) {
    promeni({ ruka: nova });
    const igrac = skladiste.podaci!.igraci.find((i) => i.id === izbori.igrac);
    if (igrac) skladiste.upisi({ igraci: [{ ...igrac, ruka: nova, izmenjeno: Date.now() }] });
  }

  function izaberiSut(k: number) {
    setIzabran(k);
    granice.current = deo(k);
    idi(trenuci[k]!.izbacaj ?? deo(k).od);
  }

  const pozicija = pusta ? slika : klizac;
  const { od, doo } = deo(izabran);
  const trenutak = trenuci[izabran];
  const oSutu = izbori.sutevi[izabran];
  const vreme = sekunda(pokret, pozicija);
  const prikaz = useMemo(() => deoZaPrikaz(pokret, od, doo), [pokret, od, doo]);
  const celaSlika = { left: `${(-100 * prikaz.levo) / prikaz.sirina}%`, width: `${(100 * pokret.sirina) / prikaz.sirina}%` };
  const naPlatno = PLATNO / Math.min(pokret.sirina, pokret.visina);

  return (
    <>
      <div
        className="ekran"
        style={{
          aspectRatio: `${prikaz.sirina} / ${pokret.visina}`,
          width: `min(100%, calc(var(--visina-ekrana) * ${prikaz.sirina / pokret.visina}))`,
        }}
      >
        <video
          ref={video}
          style={celaSlika}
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
        <canvas
          ref={platno}
          style={celaSlika}
          width={Math.round(naPlatno * pokret.sirina)}
          height={Math.round(naPlatno * pokret.visina)}
          aria-hidden="true"
        />
      </div>

      {sutevi.length > 0 && (
        <IzborSuta sutevi={izbori.sutevi} izabran={izabran} promeni={izaberiSut} />
      )}

      <div className="komande">
        <input
          type="range"
          min={od}
          max={doo}
          value={pozicija}
          onChange={(e) => idi(Number(e.target.value))}
          aria-label="Mesto u snimku"
        />
        <output>
          {broj(vreme - sekunda(pokret, 0), 2)} s
          {trenutak && trenutak.izbacaj !== null && `, ${odIzbacaja(vreme - sekunda(pokret, trenutak.izbacaj))}`}
        </output>
        <div className="dugmad">
          <button type="button" className="sporedno" onClick={() => idi(cilj.current - 10)} aria-label="10 slika nazad">−10</button>
          <button type="button" className="sporedno" onClick={() => idi(cilj.current - 1)} aria-label="Slika nazad">−1</button>
          <button type="button" onClick={pustiIliStani}>{pusta ? 'Stani' : 'Pusti'}</button>
          <button type="button" className="sporedno" onClick={() => idi(cilj.current + 1)} aria-label="Slika napred">+1</button>
          <button type="button" className="sporedno" onClick={() => idi(cilj.current + 10)} aria-label="10 slika napred">+10</button>
        </div>
        {trenutak && (
          <div className="trenuci">
            <button type="button" className="sporedno" disabled={trenutak.dizanje === null} onClick={() => idi(trenutak.dizanje!)}>
              Lopta kreće gore
            </button>
            <button type="button" className="sporedno" disabled={trenutak.cucanj === null} onClick={() => idi(trenutak.cucanj!)}>
              Najdublji čučanj
            </button>
            <button type="button" className="sporedno" disabled={trenutak.izbacaj === null} onClick={() => idi(trenutak.izbacaj!)}>
              Izbačaj
            </button>
          </div>
        )}
        {imaSaku && (
          <button type="button" className="sporedno" onClick={() => setZeliUvecano(!zeliUvecano)}>
            {uvecano ? 'Prikaži celu sliku' : 'Uvećaj pomoćnu šaku'}
          </button>
        )}
        <Izbor naziv="Brzina" vrednost={brzina} ponuda={BRZINE} promeni={promeniBrzinu} />
      </div>

      {oSutu && !oSutu.nijeSut && (
        <IzborIshoda redni={izabran + 1} ishod={oSutu.ishod} promeni={(ishod) => promeniSut({ ishod })} />
      )}

      {oSutu && (
        <section>
          <h2>O snimku</h2>
          <OSnimku
            igraci={skladiste.podaci!.igraci}
            igrac={izbori.igrac}
            vrsta={vrsta}
            udaljenost={izbori.udaljenost}
            napomena={izbori.napomena}
            promeni={promeni}
          />
          {sacuvana ? (
            <>
              <p className="dobro">Sačuvano u istoriji.</p>
              <a className="dugme" href={`#/trening/${dan(opis.snimljeno)}`}>Savet za ovaj trening</a>
              <a className="dugme sporedno" href={`#/uporedi/${id}/${izabran + 1}`}>Uporedi šut {izabran + 1} sa drugim</a>
            </>
          ) : (
            <button type="button" onClick={() => sacuvaj()}>Sačuvaj u istoriju</button>
          )}
        </section>
      )}

      <details className="nagib" onToggle={(e) => setProveravaNagib(e.currentTarget.open)}>
        <summary>
          Nagib telefona: {opisNagiba(nagib)}
          {libela && mojNagib === null && (neslaganje ? ', po libeli, a pozadina pokazuje drugačije' : ', po libeli')}
        </summary>
        {libela && <p>Libela je u {sati(libela.doo)}, pre snimanja, pokazala: {opisNagiba(libela.nagib)}.</p>}
        {neslaganje && mojNagib === null && (
          <>
            <p>Stvari u pozadini pokazuju: {opisNagiba(izPozadine)}. Ako je stalak posle libele pomeren, uzmi taj broj.</p>
            <button type="button" className="sporedno" onClick={() => setMojNagib(izPozadine)}>Uzmi nagib iz pozadine</button>
          </>
        )}
        <p>
          {nagib === null
            ? 'Na snimku nema dovoljno uspravnih stvari iz kojih bi se video nagib, pa nije uračunat.'
            : 'Svi uglovi su ispravljeni za ovaj nagib.'}{' '}
          Isprekidane linije na slici treba da budu u istom pravcu kao stubovi, vrata ili ivice zgrada blizu igrača. Ako
          nisu, pomeri klizač.
        </p>
        <input
          type="range"
          min={-NAJVECI_NAGIB}
          max={NAJVECI_NAGIB}
          step={0.1}
          value={nagib ?? 0}
          onChange={(e) => setMojNagib(Number(e.target.value))}
          aria-label="Nagib telefona"
          aria-valuetext={opisNagiba(nagib)}
        />
        {mojNagib !== null && (
          <button type="button" className="sporedno" onClick={() => setMojNagib(null)}>
            {izmeren === null ? 'Ne uračunavaj nagib' : 'Vrati izmereni nagib'}
          </button>
        )}
      </details>

      {trenutak && oSutu && (
        <>
          <details>
            <summary>Izbačaj nije na pravom mestu, ili ovo nije šut</summary>
            <p>Nađi prvu sliku na kojoj lopta više ne dodiruje šaku, pa pritisni:</p>
            <button type="button" onClick={() => promeniSut({ izbacaj: slika })}>Izbačaj je na ovoj slici</button>
            {oSutu.izbacaj !== null && (
              <button type="button" className="sporedno" onClick={() => promeniSut({ izbacaj: null })}>
                Vrati izbačaj koji je nađen
              </button>
            )}
            <button type="button" className="sporedno" onClick={() => promeniSut({ nijeSut: !oSutu.nijeSut })}>
              {oSutu.nijeSut ? 'Ipak jeste šut' : 'Ovo nije šut'}
            </button>
          </details>
          {oSutu.nijeSut ? (
            <p>Ovo je označeno da nije šut, pa se ne računa.</p>
          ) : trenutak.izbacaj === null ? (
            <p>Izbačaj na ovom šutu nije nađen, pa nema brojeva. Možeš da ga postaviš iznad.</p>
          ) : (
            <Sazetak mere={mere} udaljenost={izbori.udaljenost} vrsta={vrsta} vrednosti={vrednosti} izabran={izabran} />
          )}
        </>
      )}

      <section className="podesavanja">
        <Izbor naziv="Glavna ruka" vrednost={ruka} ponuda={[['desna', 'Desna'], ['leva', 'Leva']]} promeni={promeniRuku} />
        {pogled === 'spreda' && pokret.saka?.strana === ruka && (
          <p className="tiho">Pomoćna šaka je merena za drugu ruku. Da se izmeri ova, izaberi snimak ponovo.</p>
        )}
        <Izbor naziv="Snimano" vrednost={pogled} ponuda={[['strana', 'Sa strane'], ['spreda', 'Spreda']]} promeni={(p) => promeni({ pogled: p })} />
        {pogled === 'strana' && nalaz.osobine.pogled === 'spreda' && !pokret.lopta && sutevi.length > 0 && (
          <p className="tiho">Let lopte nije meren, jer je snimak prvo prepoznat kao snimak spreda. Da se izmeri, izaberi snimak ponovo.</p>
        )}
        {pogled === 'spreda' && nalaz.osobine.pogled === 'strana' && !pokret.saka && sutevi.length > 0 && (
          <p className="tiho">Pomoćna šaka nije merena, jer je snimak prvo prepoznat kao snimak sa strane. Da se izmeri, izaberi snimak ponovo.</p>
        )}
      </section>

      <details open={!sutevi.length}>
        <summary>Uglovi na slici koja se vidi</summary>
        <ul className="mere">
          {MERE[pogled].map((m) => {
            const v = izmeri(m, pokret, slika, ruka, r.uSutu[izabran] ?? o);
            return (
              <li key={m.id}>
                <span>{m.naziv}</span>
                {v === null ? <em>ne može pouzdano da se izmeri</em> : <strong>{m.ispis(v)}</strong>}
              </li>
            );
          })}
        </ul>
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
