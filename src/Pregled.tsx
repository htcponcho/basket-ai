import { type Ref, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { type Izbori, izracunaj, libelaZa, type OSutu, pocetniIzbori, type Uneto, vrednostiIz, zaIstoriju } from './analiza.ts';
import { Dalje, Izbor, IzborIshoda, IzborSuta, jesteIliNije, NIJE_SUT, OSnimku, ponuda } from './delovi.tsx';
import { broj, odIzbacaja, opisNagiba, type Red, sati } from './izvestaj.ts';
import { tr } from './jezik.ts';
import type { Nalaz, OpisSnimka } from './obrada/poruke.ts';
import { letSuta, mereZa } from './obrada/sazetak.ts';
import { NAJVECI_NAGIB } from './obrada/nagib.ts';
import { sirinaObruca, stizeDoKosa, type Tacka } from './obrada/obruc.ts';
import { deoZaPrikaz, nacrtajLet, nacrtajObruc, nacrtajSkelet, nacrtajUspravno } from './obrada/skelet.ts';
import { druga, najblizaSlika, sekunda, slikaOd, type Strana, tacka, uzmi } from './obrada/tacke.ts';
import { izmeri, MERE } from './obrada/uglovi.ts';
import { oznakaSnimka, POGLEDI, VRSTE } from './podaci.ts';
import { NE_MOZE, Sazetak } from './Sazetak.tsx';
import type { Skladiste } from './usePodaci.ts';

const BRZINE: [number, string][] = [[1, '1×'], [1 / 2, '1/2'], [1 / 4, '1/4'], [1 / 8, '1/8']];
/** Koliko puta se uveća šaka. Na ekranu telefona je inače visoka oko pola centimetra. */
const UVECANJE = 4;
/** Kraća strana platna sa skeletom, u pikselima. */
const PLATNO = 1080;
/** Kad se libela i pozadina toliko razlikuju, stalak je možda pomeren posle libele. */
const RAZLIKA_NAGIBA = 1.5;
/** Koliko dugo se snimak gleda pošto lopta stigne do koša. */
const POSLE_KOSA_S = 0.6;

/** Pregledač pušta video najmanje 0,0625 i najviše 16 puta brže, a van toga javlja grešku. */
const brzinaPustanja = (b: number) => Math.min(16, Math.max(0.0625, b));

export interface PregledRef {
  /** Brojevi svih šuteva za kopiranje. */
  redovi: () => Red[];
}

/** Snimak sa skeletom, šut po šut i sliku po sliku, i ono što je izmereno. */
export function Pregled({ snimak, opis, nalaz, uneto, skladiste, obruc, setObruc, ref }: {
  snimak: File;
  opis: OpisSnimka;
  nalaz: Nalaz;
  /** Važi dok snimka nema u istoriji. */
  uneto: Uneto;
  skladiste: Skladiste;
  obruc: Tacka | null;
  setObruc: (o: Tacka | null) => void;
  ref: Ref<PregledRef>;
}) {
  const { pokret, sutevi } = nalaz;
  const { vremena, usporenje } = pokret;
  const n = vremena.length;

  const id = oznakaSnimka(opis.snimljeno, opis.frejmovi.broj);
  const sacuvana = skladiste.podaci!.analize.find((a) => a.id === id);
  const [libela] = useState(() => libelaZa(opis, sacuvana));
  const [r, setR] = useState(() =>
    izracunaj(nalaz, libela, pocetniIzbori(nalaz, skladiste.aktivan, sacuvana ?? uneto, sacuvana)),
  );
  const { izbori, vidjena, o, nadjeni, trenuci } = r;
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

  const letovi = useMemo(() => sutevi.map((s) => letSuta(pokret, s)), [pokret, sutevi]);
  /** Kad lopta stigne do obeleženog obruča. */
  const uKosu = (k: number): number | null => {
    const izbacaj = trenuci[k]?.izbacaj ?? null;
    if (!obruc || izbacaj === null) return null;
    return stizeDoKosa(letovi[k], obruc, sirinaObruca(letovi.find((l) => l), nalaz.osobine), sekunda(pokret, izbacaj), izbori.udaljenost);
  };
  /** Šut se meri do 0,6 s posle izbačaja, a gleda se dok lopta ne stigne do koša. */
  const deo = (k: number) => {
    const s = sutevi[k];
    if (!s) return { od: 0, doo: n - 1 };
    const kraj = Math.max(uKosu(k) ?? 0, letovi[k]?.dalje?.at(-1)?.t ?? 0);
    return { od: s.od, doo: Math.max(s.doo, Math.min(n - 1, slikaOd(pokret, kraj + POSLE_KOSA_S))) };
  };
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
  const [obelezava, setObelezava] = useState(false);

  useImperativeHandle(ref, () => ({
    redovi: () => [
      [tr('Nagib telefona', 'Phone tilt'), [
        `${opisNagiba(nagib)}${mojNagib === null ? '' : tr(', ručno', ', by hand')}`,
        ...(libela ? [`${tr('libela u', 'level at')} ${sati(libela.doo)}: ${opisNagiba(libela.nagib)}`] : []),
        `${tr('iz pozadine', 'from the background')}: ${opisNagiba(izPozadine)}`,
      ].join('; ')],
      [
        tr('Vrsta šuta', 'Shot type'),
        tr(VRSTE[vrsta]).toLowerCase()
          + (vidjena && vidjena !== vrsta ? `${tr(', a na snimku se vidi', ', but the clip shows')}: ${tr(VRSTE[vidjena]).toLowerCase()}` : ''),
      ],
      ...sutevi.map((_, k): Red => {
        const { izbacaj, dizanje } = trenuci[k]!;
        const { izbacaj: rucno, nijeSut } = izbori.sutevi[k]!;
        const nadjen = nadjeni[k]!.izbacaj;
        const pomeren = rucno !== null && nadjen !== null
          ? [`${tr('izbačaj ručno pomeren za', 'release moved by hand by')} ${broj(1000 * (sekunda(pokret, rucno) - sekunda(pokret, nadjen)))} ms`]
          : [];
        const naziv = `${tr('Šut', 'Shot')} ${k + 1}`
          + (izbacaj === null ? '' : `, ${tr('izbačaj na', 'release at')} ${broj(sekunda(pokret, izbacaj) - sekunda(pokret, 0), 2)} s`);
        if (nijeSut) return [naziv, tr('nije šut', 'not a shot')];
        const kretanje = izbacaj === null || dizanje === null
          ? []
          : [`${tr('lopta kreće gore', 'ball starts up')} ${odIzbacaja(sekunda(pokret, dizanje) - sekunda(pokret, izbacaj))}`];
        const l = letSuta(pokret, sutevi[k]!);
        const lopta = l
          ? [tr(
            `lopta praćena na ${l.slika} slika, ${broj(1000 * (l.doo - l.t))} ms, šetanje ugla ${broj(l.greska, 1)}°`,
            `ball tracked in ${l.slika} frames, ${broj(1000 * (l.doo - l.t))} ms, angle variation ${broj(l.greska, 1)}°`,
          )]
          : [];
        const izmereno = mere.map((m, i) => {
          const v = vrednosti[i]![k]!;
          return `${tr(m.naziv)}: ${v === null ? tr('nije izmereno', 'not measured') : m.ispis(v)}`;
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

  const { od, doo } = deo(izabran);
  useEffect(() => {
    granice.current = { od, doo };
  }, [od, doo]);

  const letIzabranog = letovi[izabran];
  const krajMerenja = sutevi[izabran]?.doo ?? n - 1;
  const stigla = uKosu(izabran);
  const ishod = izbori.sutevi[izabran]?.ishod ?? null;
  useEffect(() => {
    const p = platno.current!;
    const c = p.getContext('2d')!;
    c.clearRect(0, 0, p.width, p.height);
    // Uvećane linije bi prekrile prste, pa se crtaju tanje.
    const debljina = uvecano ? 0.4 : 1;
    // Posle merenog dela telo je nađeno samo na ponekoj slici, pa bi skelet treperio.
    if (slika <= krajMerenja) nacrtajSkelet(c, pokret, slika, ruka, debljina);
    if (obruc) {
      const stiglaJe = stigla !== null && ishod !== null && sekunda(pokret, slika) >= stigla - 1e-6;
      nacrtajObruc(c, pokret, obruc, sirinaObruca(letovi.find((l) => l), nalaz.osobine), !stiglaJe ? 'ceka' : ishod === 'pogodak' ? 'pogodak' : 'promasaj');
    }
    if (letIzabranog) nacrtajLet(c, pokret, slika, letIzabranog, debljina);
    if (proveravaNagib) nacrtajUspravno(c, nagib ?? 0);
    const saka = uzmi(pokret.tacke, slika, tacka('saka', druga(ruka)));
    for (const { style } of [video.current!, p]) {
      style.scale = uvecano ? String(UVECANJE) : '';
      // Uvećava se oko šake. Gde ona nije nađena, ostaje prethodno mesto.
      if (!Number.isNaN(saka.x)) style.transformOrigin = `${(100 * saka.x) / pokret.sirina}% ${(100 * saka.y) / pokret.visina}%`;
    }
  }, [pokret, slika, ruka, proveravaNagib, nagib, uvecano, krajMerenja, obruc, stigla, ishod, letovi, letIzabranog, nalaz]);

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
  const trenutak = trenuci[izabran];
  const oSutu = izbori.sutevi[izabran];
  const vreme = sekunda(pokret, pozicija);
  // Dok se obruč obeležava vidi se cela slika, jer je on obično uz njenu ivicu.
  const prikaz = useMemo(
    () => (obelezava ? { levo: 0, sirina: pokret.sirina } : deoZaPrikaz(pokret, od, doo, [...(letIzabranog?.dalje ?? []), ...(obruc ? [obruc] : [])])),
    [pokret, od, doo, letIzabranog, obruc, obelezava],
  );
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
          className={obelezava ? 'obelezava' : undefined}
          onClick={(e) => {
            if (!obelezava) return;
            const okvir = e.currentTarget.getBoundingClientRect();
            setObruc({
              x: ((e.clientX - okvir.left) / okvir.width) * pokret.sirina,
              y: ((e.clientY - okvir.top) / okvir.height) * pokret.visina,
            });
            setObelezava(false);
          }}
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
          aria-label={tr('Mesto u snimku', 'Position in the clip')}
        />
        <output>
          {broj(vreme - sekunda(pokret, 0), 2)} s
          {trenutak && trenutak.izbacaj !== null && `, ${odIzbacaja(vreme - sekunda(pokret, trenutak.izbacaj))}`}
        </output>
        <div className="dugmad">
          <button type="button" className="sporedno" onClick={() => idi(cilj.current - 10)} aria-label={tr('10 slika nazad', 'Back 10 frames')}>−10</button>
          <button type="button" className="sporedno" onClick={() => idi(cilj.current - 1)} aria-label={tr('Slika nazad', 'Back one frame')}>−1</button>
          <button type="button" onClick={pustiIliStani}>{pusta ? tr('Stani', 'Pause') : tr('Pusti', 'Play')}</button>
          <button type="button" className="sporedno" onClick={() => idi(cilj.current + 1)} aria-label={tr('Slika napred', 'Forward one frame')}>+1</button>
          <button type="button" className="sporedno" onClick={() => idi(cilj.current + 10)} aria-label={tr('10 slika napred', 'Forward 10 frames')}>+10</button>
        </div>
        {trenutak && (
          <div className="trenuci">
            <button type="button" className="sporedno" disabled={trenutak.dizanje === null} onClick={() => idi(trenutak.dizanje!)}>
              {tr('Lopta kreće gore', 'Ball starts up')}
            </button>
            <button type="button" className="sporedno" disabled={trenutak.cucanj === null} onClick={() => idi(trenutak.cucanj!)}>
              {tr('Najniži položaj', 'Lowest point')}
            </button>
            <button type="button" className="sporedno" disabled={trenutak.izbacaj === null} onClick={() => idi(trenutak.izbacaj!)}>
              {tr('Izbačaj', 'Release')}
            </button>
          </div>
        )}
        {pogled === 'strana' && sutevi.length > 0 && (
          <div className="obruc">
            <button type="button" className="sporedno" aria-pressed={obelezava} onClick={() => setObelezava(!obelezava)}>
              {obelezava ? tr('Odustani', 'Cancel') : obruc ? tr('Pomeri obruč', 'Move the rim') : tr('Obeleži obruč', 'Mark the rim')}
            </button>
            {obruc && !obelezava && (
              <button type="button" className="sporedno" onClick={() => setObruc(null)}>{tr('Ukloni obruč', 'Remove the rim')}</button>
            )}
            {(obelezava || (obruc && ishod === null)) && (
              <p className="tiho" role="status">
                {obelezava
                  ? tr('Dodirni sredinu obruča na slici. Ako se obruč ne vidi, odustani.', 'Tap the middle of the rim in the picture. If the rim is not visible, cancel.')
                  : tr(
                    'Upiši ispod kako se šut završio, pa će obruč pozeleneti ili pocrveneti kad lopta stigne.',
                    'Enter below how the shot ended, and the rim will turn green or red when the ball arrives.',
                  )}
              </p>
            )}
          </div>
        )}
        {imaSaku && (
          <button type="button" className="sporedno" onClick={() => setZeliUvecano(!zeliUvecano)}>
            {uvecano ? tr('Prikaži celu sliku', 'Show the whole picture') : tr('Uvećaj pomoćnu šaku', 'Zoom in on guide hand')}
          </button>
        )}
        <Izbor naziv={tr('Brzina', 'Speed')} vrednost={brzina} ponuda={BRZINE} promeni={promeniBrzinu} />
      </div>

      {oSutu && !oSutu.nijeSut && (
        <IzborIshoda redni={izabran + 1} ishod={oSutu.ishod} promeni={(ishod) => promeniSut({ ishod })} />
      )}

      {oSutu && (
        <section>
          <h2>{tr('O snimku', 'About the clip')}</h2>
          <OSnimku
            igraci={skladiste.podaci!.igraci}
            igrac={izbori.igrac}
            vrsta={vrsta}
            vidjena={vidjena}
            udaljenost={izbori.udaljenost}
            napomena={izbori.napomena}
            promeni={promeni}
          />
          {sacuvana ? (
            <>
              <p className="dobro">{tr('Sačuvano u istoriji.', 'Saved to the history.')}</p>
              <Dalje id={id} snimljeno={opis.snimljeno} redni={izabran + 1} />
            </>
          ) : (
            <button type="button" onClick={() => sacuvaj()}>{tr('Sačuvaj u istoriju', 'Save to history')}</button>
          )}
        </section>
      )}

      <details className="nagib" onToggle={(e) => setProveravaNagib(e.currentTarget.open)}>
        <summary>
          {tr('Nagib telefona', 'Phone tilt')}: {opisNagiba(nagib)}
          {libela && mojNagib === null && tr(', po libeli', ', measured with the level')}
          {libela && mojNagib === null && neslaganje && tr(', a pozadina pokazuje drugačije', ', but the background shows otherwise')}
        </summary>
        {libela && (
          <p>
            {tr(`Libela je u ${sati(libela.doo)}, pre snimanja, pokazala`, `At ${sati(libela.doo)}, before filming, the level showed`)}:{' '}
            {opisNagiba(libela.nagib)}.
          </p>
        )}
        {neslaganje && mojNagib === null && (
          <>
            <p>
              {tr('Stvari u pozadini pokazuju', 'Things in the background show')}: {opisNagiba(izPozadine)}.{' '}
              {tr('Ako je stalak posle libele pomeren, uzmi taj broj.', 'If the tripod was moved after you used the level, use that number.')}
            </p>
            <button type="button" className="sporedno" onClick={() => setMojNagib(izPozadine)}>
              {tr('Uzmi nagib iz pozadine', 'Use the tilt from the background')}
            </button>
          </>
        )}
        <p>
          {nagib === null
            ? tr(
              'Na snimku nema dovoljno uspravnih stvari iz kojih bi se video nagib, pa nije uračunat.',
              'There are not enough upright things in the clip to see the tilt, so it is not taken into account.',
            )
            : tr('Svi uglovi su ispravljeni za ovaj nagib.', 'All angles are corrected for this tilt.')}{' '}
          {tr(
            'Isprekidane linije na slici treba da budu u istom pravcu kao stubovi, vrata ili ivice zgrada blizu igrača. Ako nisu, pomeri klizač.',
            'The dashed lines in the picture should run in the same direction as poles, doors or edges of buildings near the player. If they do not, move the slider.',
          )}
        </p>
        <input
          type="range"
          min={-NAJVECI_NAGIB}
          max={NAJVECI_NAGIB}
          step={0.1}
          value={nagib ?? 0}
          onChange={(e) => setMojNagib(Number(e.target.value))}
          aria-label={tr('Nagib telefona', 'Phone tilt')}
          aria-valuetext={opisNagiba(nagib)}
        />
        {mojNagib !== null && (
          <button type="button" className="sporedno" onClick={() => setMojNagib(null)}>
            {izmeren === null ? tr('Ne uračunavaj nagib', 'Ignore the tilt') : tr('Vrati izmereni nagib', 'Restore the measured tilt')}
          </button>
        )}
      </details>

      {trenutak && oSutu && (
        <>
          <details>
            <summary>{tr('Izbačaj nije na pravom mestu, ili ovo nije šut', 'The release is in the wrong place, or this is not a shot')}</summary>
            <p>
              {tr(
                'Nađi prvu sliku na kojoj lopta više ne dodiruje šaku, pa pritisni:',
                'Find the first frame in which the ball no longer touches the hand, then press:',
              )}
            </p>
            <button type="button" onClick={() => promeniSut({ izbacaj: slika })}>{tr('Izbačaj je na ovoj slici', 'The release is in this frame')}</button>
            {oSutu.izbacaj !== null && (
              <button type="button" className="sporedno" onClick={() => promeniSut({ izbacaj: null })}>
                {tr('Vrati izbačaj koji je nađen', 'Restore the release that was found')}
              </button>
            )}
            <button type="button" className="sporedno" onClick={() => promeniSut({ nijeSut: !oSutu.nijeSut })}>
              {jesteIliNije(oSutu.nijeSut)}
            </button>
          </details>
          {oSutu.nijeSut ? (
            <p>{NIJE_SUT()}</p>
          ) : trenutak.izbacaj === null ? (
            <p>
              {tr(
                'Izbačaj na ovom šutu nije nađen, pa nema brojeva. Možeš da ga postaviš iznad.',
                'The release of this shot was not found, so there are no numbers. You can set it above.',
              )}
            </p>
          ) : (
            <Sazetak mere={mere} udaljenost={izbori.udaljenost} vrsta={vrsta} vrednosti={vrednosti} izabran={izabran} />
          )}
        </>
      )}

      <section className="podesavanja">
        <Izbor
          naziv={tr('Šuterska ruka', 'Shooting hand')}
          vrednost={ruka}
          ponuda={[['desna', tr('Desna', 'Right')], ['leva', tr('Leva', 'Left')]]}
          promeni={promeniRuku}
        />
        {pogled === 'spreda' && pokret.saka?.strana === ruka && (
          <p className="tiho">
            {tr(
              'Pomoćna šaka je merena za drugu ruku. Da se izmeri ova, izaberi snimak ponovo.',
              'The guide hand was measured on the other arm. To measure this one, choose the clip again.',
            )}
          </p>
        )}
        <Izbor naziv={tr('Snimano', 'Filmed')} vrednost={pogled} ponuda={ponuda(POGLEDI)} promeni={(p) => promeni({ pogled: p })} />
        {pogled === 'strana' && nalaz.osobine.pogled === 'spreda' && !pokret.lopta && sutevi.length > 0 && (
          <p className="tiho">
            {tr(
              'Let lopte nije meren, jer je snimak prvo prepoznat kao snimak spreda. Da se izmeri, izaberi snimak ponovo.',
              'The flight of the ball was not measured, because the clip was first recognized as a front view. To measure it, choose the clip again.',
            )}
          </p>
        )}
        {pogled === 'spreda' && nalaz.osobine.pogled === 'strana' && !pokret.saka && sutevi.length > 0 && (
          <p className="tiho">
            {tr(
              'Pomoćna šaka nije merena, jer je snimak prvo prepoznat kao snimak sa strane. Da se izmeri, izaberi snimak ponovo.',
              'The guide hand was not measured, because the clip was first recognized as a side view. To measure it, choose the clip again.',
            )}
          </p>
        )}
      </section>

      <details open={!sutevi.length}>
        <summary>{tr('Uglovi na slici koja se vidi', 'Angles in the frame on screen')}</summary>
        <ul className="mere">
          {MERE[pogled].map((m) => {
            const v = izmeri(m, pokret, slika, ruka, r.uSutu[izabran] ?? o);
            return (
              <li key={m.id}>
                <span>{tr(m.naziv)}</span>
                {v === null ? <em>{NE_MOZE()}</em> : <strong>{m.ispis(v)}</strong>}
              </li>
            );
          })}
        </ul>
        <dl className="objasnjenja">
          {MERE[pogled].map((m) => (
            <div key={m.id}>
              <dt>{tr(m.naziv)}</dt>
              <dd>{tr(m.objasnjenje)}</dd>
            </div>
          ))}
        </dl>
        <p className="tiho">
          {tr(
            'Deo tela koji na nekoj slici nije pouzdano nađen se ne crta i ne meri.',
            'A part of the body that is not found reliably in a frame is neither drawn nor measured.',
          )}
        </p>
      </details>
    </>
  );
}
