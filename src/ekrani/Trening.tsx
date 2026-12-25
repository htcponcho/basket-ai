import { metara, Zaglavlje } from '../delovi.tsx';
import { broj, datum, SNIMAK, SUT, uzBroj } from '../izvestaj.ts';
import { Izvori } from '../Izvori.tsx';
import { raspon, velicina } from '../obrada/sazetak.ts';
import { dan, ucinak, uzrast, VRSTE } from '../podaci.ts';
import { najnejednakije, savetZa } from '../saveti.ts';
import { Traka } from '../Sazetak.tsx';
import { type Grupa, grupisi, NAJMANJE_SUTEVA, type Ocena, oceniSve, poIshodu, slikaUSekundi, ZA_POREDJENJE } from '../trening.ts';
import type { Skladiste } from '../usePodaci.ts';
import { opisSuteva, POGLEDI, Snimak } from './Istorija.tsx';

/** Broj slika se piše samo kad ima još snimaka sa istog mesta, jer se tada samo po njemu razlikuju. */
export function nazivGrupe(g: Grupa, sve: Grupa[]): string {
  const naziv = (x: Grupa) => `${POGLEDI[x.pogled]}, ${VRSTE[x.vrsta].toLowerCase()}${x.udaljenost === null ? '' : `, sa ${metara(x.udaljenost)}`}`;
  const istih = sve.filter((x) => naziv(x) === naziv(g)).length;
  return naziv(g) + (istih > 1 ? `, ${slikaUSekundi(g.analize[0]!)} slika u sekundi` : '');
}

const POLOZAJI = { u: 'u orijentiru', granica: 'na granici orijentira', ispod: 'van orijentira', iznad: 'van orijentira' } as const;

function Mera({ ocena: { mera, orijentir, vrednosti, nalaz } }: { ocena: Ocena }) {
  if (!vrednosti.length) return null;
  const prosek = nalaz?.prosek ?? null;
  return (
    <details>
      <summary>
        <span className="naziv">{mera.naziv}</span>
        <strong>{prosek === null ? raspon(mera, vrednosti) : mera.ispis(prosek)}</strong>
        <Traka mera={mera} zona={orijentir?.zona} vrednosti={[...vrednosti, prosek]} izabran={vrednosti.length} />
        <span className="oznake">
          {nalaz?.polozaj && <span className={`oznaka ${{ u: 'dobro', granica: '', ispod: 'van', iznad: 'van' }[nalaz.polozaj]}`}>{POLOZAJI[nalaz.polozaj]}</span>}
          {nalaz && mera.id !== 'ruka-gore' && <span className="oznaka">{nalaz.nejednako ? 'razlikuje se od šuta do šuta' : 'ujednačeno'}</span>}
          {!nalaz && <span className="oznaka">samo {uzBroj(vrednosti.length, SUT)}, za zaključak treba {NAJMANJE_SUTEVA}</span>}
        </span>
        <span className="tiho">
          {orijentir ? `Orijentir: ${orijentir.tekst}. ` : 'Nema orijentira. '}
          {vrednosti.length > 1 && `Na ${uzBroj(vrednosti.length, SUT)}: ${raspon(mera, vrednosti)}.`}
        </span>
      </summary>
      <p>{mera.objasnjenje}</p>
      <p className="tiho">
        Merenje obično pogreši oko {velicina(mera, mera.greska)}
        {nalaz?.polozaj === 'granica' && ', pa ova razlika od orijentira ne znači ništa'}.
      </p>
      {orijentir && <Izvori brojevi={orijentir.izvori} dokaz={orijentir.dokaz} />}
    </details>
  );
}

function MereGrupe({ grupa, naziv, otvoreno }: { grupa: Grupa; naziv: string; otvoreno: boolean }) {
  const ocene = oceniSve(grupa);
  const imena = (o: Ocena[]) => o.map(({ mera: { naziv: n } }) => n[0]!.toLowerCase() + n.slice(1)).join(', ');
  const razlike = najnejednakije(ocene);
  const van = ocene.filter((o) => o.nalaz?.polozaj === 'ispod' || o.nalaz?.polozaj === 'iznad');
  return (
    <details className="grupa" open={otvoreno}>
      <summary>
        <strong>{naziv}</strong>
        <span className="tiho">
          {uzBroj(grupa.analize.length, SNIMAK)}, {uzBroj(grupa.sutevi.length, SUT)}
          {grupa.udaljenost === null && '. Udaljenost nije upisana, pa ovaj snimak ne može da se poredi sa drugima.'}
        </span>
        {grupa.sutevi.length < NAJMANJE_SUTEVA ? <span>Za zaključak treba bar {NAJMANJE_SUTEVA} šuteva.</span> : (
          <>
            <span>{razlike.length ? `Od šuta do šuta se razlikuje: ${imena(razlike)}.` : 'Šutevi su ujednačeni, koliko merenje može da vidi.'}</span>
            <span>{van.length ? `Van orijentira: ${imena(van)}.` : 'Ništa nije van orijentira.'}</span>
          </>
        )}
      </summary>
      <p className="legenda">
        <span><i className="tacka ova" /> prosek</span>
        <span><i className="tacka" /> svaki šut</span>
        <span><i className="zona" /> orijentir</span>
      </p>
      {ocene.map((o) => <Mera key={o.mera.id} ocena={o} />)}
    </details>
  );
}

/** Pogoci i promašaji sa istog mesta, sa svih treninga zajedno. */
function PoIshodu({ grupa, naziv }: { grupa: Grupa; naziv: string }) {
  const { pogodaka, promasaja, razlike } = poIshodu(grupa);
  if (grupa.udaljenost === null) return <p>{naziv}, bez upisane udaljenosti: upiši je uz snimak, da bi se ovi šutevi brojali sa ostalima.</p>;
  const jos = [
    pogodaka < ZA_POREDJENJE && uzBroj(ZA_POREDJENJE - pogodaka, ['pogodak', 'pogotka', 'pogodaka']),
    promasaja < ZA_POREDJENJE && uzBroj(ZA_POREDJENJE - promasaja, ['promašaj', 'promašaja', 'promašaja']),
  ].filter(Boolean).join(' i ');
  return (
    <>
      <p>
        <strong>{naziv}:</strong> {uzBroj(pogodaka, ['pogodak', 'pogotka', 'pogodaka'])} i{' '}
        {uzBroj(promasaja, ['promašaj', 'promašaja', 'promašaja'])}.{' '}
        {razlike === null
          ? `Za prvi zaključak nedostaje još ${jos}.`
          : razlike.length === 0
            ? 'Nema razlike koja može pouzdano da se vidi.'
            : 'Pouzdano se razlikuje:'}
      </p>
      {razlike && razlike.length > 0 && (
        <>
          <ul>
            {razlike.map(({ mera, pogodak, promasaj }) => (
              <li key={mera.id}>{mera.naziv}: {mera.ispis(pogodak)} kod pogodaka, {mera.ispis(promasaj)} kod promašaja</li>
            ))}
          </ul>
          <p>To još ne znači da je baš to uzrok promašaja, ali vredi obratiti pažnju.</p>
        </>
      )}
    </>
  );
}

/** Svi snimci jednog dana: jedan savet, šta je ujednačeno i šta odstupa. */
export function Trening({ pocetak, skladiste: { podaci, aktivan } }: { pocetak: number; skladiste: Skladiste }) {
  const njegove = podaci!.analize.filter((a) => a.igrac === aktivan.id);
  const analize = njegove.filter((a) => dan(a.snimljeno) === pocetak).sort((a, b) => a.snimljeno - b.snimljeno);
  const grupe = grupisi(analize);
  const saIshodom = grupisi(njegove).filter((g) => grupe.some((x) => x.uslovi === g.uslovi) && ucinak(g.sutevi).upisano > 0);
  const godina = uzrast(aktivan, pocetak);
  const { savet, kasnije, nema } = savetZa(grupe, godina);
  const prvi = analize.find((a) => a.sutevi.some((s) => !s.nijeSut && s.kretnja));
  return (
    <>
      <Zaglavlje naslov="Trening" ispod={`${datum(pocetak)} ${aktivan.ime}`} />
      {!analize.length && <p>Za ovaj dan nema nijednog snimka.</p>}
      {analize.length > 0 && (
        <>
          <section className="savet">
            <small>Savet za sledeći trening</small>
            {savet ? (
              <>
                <h2>{savet.naslov}</h2>
                <p>{savet.vidjeno}</p>
                <ol>{savet.vezba.map((v) => <li key={v}>{v}</li>)}</ol>
                <p>{savet.zasto}</p>
                <Izvori brojevi={savet.izvori} dokaz={savet.dokaz} />
              </>
            ) : <p>{nema}</p>}
            {godina !== null && godina <= 10 && (
              <>
                <p>Do 10 godina su niži koš, kraća udaljenost i zabava važniji od ispravljanja tehnike.</p>
                <Izvori brojevi={[8]} dokaz="treneri" />
              </>
            )}
            {(godina === null || godina < 14) && grupe.some((g) => g.vrsta !== 'mesto') && (
              <>
                <p>Skok šut traži snagu. Treneri savetuju da se sačeka dok je igrač nema dovoljno, jer se inače kvari tehnika.</p>
                <Izvori brojevi={[33]} dokaz="treneri" />
              </>
            )}
            {godina === null && (
              <p className="tiho">Godina rođenja nije upisana, a od uzrasta zavisi savet. <a href="#/igraci">Upiši je</a></p>
            )}
          </section>
          {kasnije.length > 0 && (
            <details>
              <summary>Još primećeno, za neki drugi trening: {broj(kasnije.length)}</summary>
              <p className="tiho">Treneri savetuju da se na jednom treningu radi samo na jednoj stvari.</p>
              {kasnije.map((k) => (
                <div key={k.id}>
                  <p><strong>{k.naslov}.</strong> {k.vidjeno} {k.odlozeno}</p>
                  <Izvori brojevi={k.izvori} dokaz={k.dokaz} />
                </div>
              ))}
            </details>
          )}

          <section className="sazetak">
            <h2>Doslednost i tehnika</h2>
            <p>Bolje pogađaju igrači kojima brzina lopte manje varira od šuta do šuta. Zato je ujednačen pokret važniji od samog broja.</p>
            <Izvori brojevi={[2]} dokaz="srednje" />
            {grupe.map((g) => <MereGrupe key={g.uslovi} grupa={g} naziv={nazivGrupe(g, grupe)} otvoreno={grupe.length === 1} />)}
          </section>

          <section>
            <h2>Pogodak i promašaj</h2>
            <p className="tiho">Broje se šutevi iste vrste sa svih treninga, snimljeni sa iste strane i sa iste udaljenosti.</p>
            {saIshodom.map((g) => <PoIshodu key={g.uslovi} grupa={g} naziv={nazivGrupe(g, grupe)} />)}
            {!saIshodom.length && (
              <p>Još nije upisano nijedno. Upiši uz svaki šut da li je pogodak, da bi se videlo čime se pogoci razlikuju od promašaja.</p>
            )}
            <p className="tiho">
              Sa po {ZA_POREDJENJE} pogodaka i promašaja vidi se samo velika razlika, od oko 9°. Za male, kakve nalaze
              istraživanja, treba oko 85 i 85.
            </p>
            <Izvori brojevi={[3, 4]} dokaz="slabo" />
          </section>

          {prvi && <a className="dugme sporedno" href={`#/uporedi/${prvi.id}`}>Uporedi dva šuta</a>}

          <section className="dan">
            <h2>Snimci</h2>
            <p className="tiho">{opisSuteva(grupe.flatMap((g) => g.sutevi))}</p>
            {analize.map((a) => <Snimak key={a.id} a={a} />)}
          </section>
        </>
      )}
    </>
  );
}
