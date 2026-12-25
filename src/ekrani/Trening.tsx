import { merenRanije } from '../analiza.ts';
import { Kategorije, odakle, Zaglavlje } from '../delovi.tsx';
import { broj, datum, POGODAK, PROMASAJ, SNIMAK, SUT, uzBroj } from '../izvestaj.ts';
import { Izvori } from '../Izvori.tsx';
import { type Dvojezicno, tr } from '../jezik.ts';
import { raspon, velicina } from '../obrada/sazetak.ts';
import type { Vrsta } from '../obrada/skok.ts';
import { dan, imeIgraca, odVrste, POGLEDI, ucinak, uzrast, VRSTE, vrsteNa } from '../podaci.ts';
import { najnejednakije, savetZa } from '../saveti.ts';
import { opisOrijentira, Traka } from '../Sazetak.tsx';
import { type Grupa, grupisi, NAJMANJE_SUTEVA, type Ocena, oceniSve, poIshodu, slikaUSekundi, ZA_POREDJENJE } from '../trening.ts';
import type { Skladiste } from '../usePodaci.ts';
import { opisSuteva, Snimak } from './Istorija.tsx';

/** Broj slika se piše samo kad ima još snimaka sa istog mesta, jer se tada samo po njemu razlikuju. */
export function nazivGrupe(g: Grupa, sve: Grupa[], saVrstom = true): string {
  const naziv = (x: Grupa) => [
    tr(POGLEDI[x.pogled]),
    saVrstom && tr(VRSTE[x.vrsta]).toLowerCase(),
    x.udaljenost !== null && odakle(x.udaljenost, x.vrsta),
    merenRanije(x.analize[0]!) && tr('mereno na stariji način', 'measured the older way'),
  ].filter(Boolean).join(', ');
  const istih = sve.filter((x) => naziv(x) === naziv(g)).length;
  return naziv(g) + (istih > 1 ? `, ${slikaUSekundi(g.analize[0]!)} ${tr('slika u sekundi', 'frames per second')}` : '');
}

const VAN: Dvojezicno = { sr: 'van orijentira', en: 'outside the reference' };
const POLOZAJI: Record<NonNullable<NonNullable<Ocena['nalaz']>['polozaj']>, Dvojezicno> = {
  u: { sr: 'u orijentiru', en: 'within the reference' },
  granica: { sr: 'na granici orijentira', en: 'at the edge of the reference' },
  ispod: VAN,
  iznad: VAN,
};

function Mera({ ocena: { mera, orijentir, vrednosti, nalaz } }: { ocena: Ocena }) {
  if (!vrednosti.length) return null;
  const prosek = nalaz?.prosek ?? null;
  const suteva = uzBroj(vrednosti.length, SUT);
  return (
    <details>
      <summary>
        <span className="naziv">{tr(mera.naziv)}</span>
        <strong>{prosek === null ? raspon(mera, vrednosti) : mera.ispis(prosek)}</strong>
        <Traka mera={mera} zona={orijentir?.zona} vrednosti={[...vrednosti, prosek]} izabran={vrednosti.length} />
        <span className="oznake">
          {nalaz?.polozaj && <span className={`oznaka ${{ u: 'dobro', granica: '', ispod: 'van', iznad: 'van' }[nalaz.polozaj]}`}>{tr(POLOZAJI[nalaz.polozaj])}</span>}
          {nalaz && mera.id !== 'ruka-gore' && (
            <span className="oznaka">
              {nalaz.nejednako ? tr('razlikuje se od šuta do šuta', 'varies from shot to shot') : tr('ujednačeno', 'consistent')}
            </span>
          )}
          {!nalaz && (
            <span className="oznaka">
              {tr(`samo ${suteva}, za zaključak treba ${NAJMANJE_SUTEVA}`, `only ${suteva}, a conclusion needs ${NAJMANJE_SUTEVA}`)}
            </span>
          )}
        </span>
        <span className="tiho">
          {opisOrijentira(orijentir)}
          {vrednosti.length > 1 && ` ${tr('Na', 'Over')} ${suteva}: ${raspon(mera, vrednosti)}.`}
        </span>
      </summary>
      <p>{tr(mera.objasnjenje)}</p>
      <p className="tiho">
        {tr('Merenje obično pogreši oko', 'The measurement is usually off by about')} {velicina(mera, mera.greska)}
        {nalaz?.polozaj === 'granica'
          && tr(', pa ova razlika od orijentira ne znači ništa', ', so this difference from the reference means nothing')}.
      </p>
      {orijentir && <Izvori brojevi={orijentir.izvori} dokaz={orijentir.dokaz} />}
    </details>
  );
}

function MereGrupe({ grupa, naziv, otvoreno }: { grupa: Grupa; naziv: string; otvoreno: boolean }) {
  const ocene = oceniSve(grupa);
  const imena = (o: Ocena[]) => o.map(({ mera }) => tr(mera.naziv)).map((n) => n[0]!.toLowerCase() + n.slice(1)).join(', ');
  const razlike = najnejednakije(ocene);
  const van = ocene.filter((o) => o.nalaz?.polozaj === 'ispod' || o.nalaz?.polozaj === 'iznad');
  return (
    <details className="grupa" open={otvoreno}>
      <summary>
        <strong>{naziv}</strong>
        <span className="tiho">
          {uzBroj(grupa.analize.length, SNIMAK)}, {uzBroj(grupa.sutevi.length, SUT)}
          {grupa.udaljenost === null && tr(
            '. Udaljenost nije upisana, pa ovaj snimak ne može da se poredi sa drugima.',
            '. The distance is not entered, so this clip cannot be compared with others.',
          )}
        </span>
        {grupa.sutevi.length < NAJMANJE_SUTEVA ? (
          <span>{tr(`Za zaključak treba bar ${NAJMANJE_SUTEVA} šuteva.`, `A conclusion needs at least ${NAJMANJE_SUTEVA} shots.`)}</span>
        ) : (
          <>
            <span>
              {razlike.length
                ? `${tr('Od šuta do šuta se razlikuje', 'Varies from shot to shot')}: ${imena(razlike)}.`
                : tr('Šutevi su ujednačeni, koliko merenje može da vidi.', 'The shots are consistent, as far as the measurements can tell.')}
            </span>
            <span>
              {van.length
                ? `${tr('Van orijentira', 'Outside the reference')}: ${imena(van)}.`
                : tr('Ništa nije van orijentira.', 'Nothing is outside the reference.')}
            </span>
          </>
        )}
      </summary>
      <p className="legenda">
        <span><i className="tacka ova" /> {tr('prosek', 'average')}</span>
        <span><i className="tacka" /> {tr('svaki šut', 'each shot')}</span>
        <span><i className="zona" /> {tr('orijentir', 'reference')}</span>
      </p>
      {ocene.map((o) => <Mera key={o.mera.id} ocena={o} />)}
    </details>
  );
}

/** Pogoci i promašaji sa istog mesta, sa svih treninga zajedno. */
function PoIshodu({ grupa, naziv }: { grupa: Grupa; naziv: string }) {
  const { pogodaka, promasaja, razlike } = poIshodu(grupa);
  if (grupa.udaljenost === null) {
    return (
      <p>
        {naziv}
        {tr(
          ', bez upisane udaljenosti: upiši je uz snimak, da bi se ovi šutevi brojali sa ostalima.',
          ', no distance entered: add it to the clip, so that these shots are counted with the others.',
        )}
      </p>
    );
  }
  const jos = [
    pogodaka < ZA_POREDJENJE && uzBroj(ZA_POREDJENJE - pogodaka, POGODAK),
    promasaja < ZA_POREDJENJE && uzBroj(ZA_POREDJENJE - promasaja, PROMASAJ),
  ].filter(Boolean).join(tr(' i ', ' and '));
  return (
    <>
      <p>
        <strong>{naziv}:</strong> {uzBroj(pogodaka, POGODAK)} {tr('i', 'and')} {uzBroj(promasaja, PROMASAJ)}.{' '}
        {razlike === null
          ? tr(`Za prvi zaključak nedostaje još ${jos}.`, `Still needed for the first conclusion: ${jos}.`)
          : razlike.length === 0
            ? tr('Nema razlike koja može pouzdano da se vidi.', 'There is no difference that can be seen reliably.')
            : tr('Pouzdano se razlikuje:', 'Reliably different:')}
      </p>
      {razlike && razlike.length > 0 && (
        <>
          <ul>
            {razlike.map(({ mera, pogodak, promasaj }) => (
              <li key={mera.id}>
                {tr(mera.naziv)}: {mera.ispis(pogodak)} {tr('kod pogodaka', 'in makes')}, {mera.ispis(promasaj)} {tr('kod promašaja', 'in misses')}
              </li>
            ))}
          </ul>
          <p>
            {tr(
              'To još ne znači da je baš to uzrok promašaja, ali vredi obratiti pažnju.',
              'That does not yet mean it causes the misses, but it is worth watching.',
            )}
          </p>
        </>
      )}
    </>
  );
}

/** Svi snimci jednog dana, ili samo jedne vrste šuta: jedan savet, šta je ujednačeno i šta odstupa. */
export function Trening({ pocetak, vrsta: trazena, skladiste: { podaci, aktivan } }: {
  pocetak: number;
  vrsta: Vrsta | null;
  skladiste: Skladiste;
}) {
  const njegove = podaci!.analize.filter((a) => a.igrac === aktivan.id);
  const togDana = njegove.filter((a) => dan(a.snimljeno) === pocetak).sort((a, b) => a.snimljeno - b.snimljeno);
  const vrste = vrsteNa(togDana);
  const vrsta = trazena && vrste.includes(trazena) ? trazena : null;
  const analize = odVrste(togDana, vrsta);
  const grupe = grupisi(analize);
  const saIshodom = grupisi(njegove).filter((g) => grupe.some((x) => x.uslovi === g.uslovi) && ucinak(g.sutevi).upisano > 0);
  const godina = uzrast(aktivan, pocetak);
  const { savet, kasnije, nema } = savetZa(grupe, godina);
  const prvi = analize.find((a) => a.sutevi.some((s) => !s.nijeSut && s.kretnja));
  return (
    <>
      <Zaglavlje naslov={tr('Trening', 'Session')} ispod={`${datum(pocetak)}${tr(' ', ', ')}${imeIgraca(aktivan)}`} />
      {vrste.length > 1 && <Kategorije na={`#/trening/${pocetak}`} izabrana={vrsta} analize={togDana} vrste={vrste} sve />}
      {!analize.length && <p>{tr('Za ovaj dan nema nijednog snimka.', 'There are no clips for this day.')}</p>}
      {analize.length > 0 && (
        <>
          <section className="savet">
            <small>{tr('Savet za sledeći trening', 'Tip for the next session')}</small>
            {savet ? (
              <>
                <h2>{tr(savet.naslov)}</h2>
                <p>{savet.vidjeno}</p>
                <ol>{savet.vezba.map((v) => <li key={v.sr}>{tr(v)}</li>)}</ol>
                <p>{tr(savet.zasto)}</p>
                <Izvori brojevi={savet.izvori} dokaz={savet.dokaz} />
              </>
            ) : <p>{nema}</p>}
            {godina !== null && godina <= 10 && (
              <>
                <p>
                  {tr(
                    'Do 10 godina su niži koš, kraća udaljenost i zabava važniji od ispravljanja tehnike.',
                    'Up to the age of 10, a lower basket, a shorter distance and fun matter more than correcting technique.',
                  )}
                </p>
                <Izvori brojevi={[8]} dokaz="treneri" />
              </>
            )}
            {(godina === null || godina < 14) && grupe.some((g) => g.vrsta !== 'mesto') && (
              <>
                <p>
                  {tr(
                    'Skok šut traži snagu. Treneri savetuju da se sa njim sačeka dok igrač dovoljno ne ojača, jer se inače kvari tehnika.',
                    'A jump shot takes strength. Coaches advise waiting with it until the player is strong enough, because otherwise technique suffers.',
                  )}
                </p>
                <Izvori brojevi={[33]} dokaz="treneri" />
              </>
            )}
            {godina === null && (
              <p className="tiho">
                {tr('Mesec i godina rođenja nisu upisani, a od uzrasta zavisi savet.', 'The month and year of birth are not entered, and the tip depends on age.')}{' '}
                <a href="#/igraci">{tr('Upiši ih', 'Enter them')}</a>
              </p>
            )}
          </section>
          {kasnije.length > 0 && (
            <details>
              <summary>{tr('Još primećeno, za neki drugi trening', 'Also noticed, for another session')}: {broj(kasnije.length)}</summary>
              <p className="tiho">
                {tr('Treneri savetuju da se na jednom treningu radi samo na jednoj stvari.', 'Coaches advise working on only one thing per session.')}
              </p>
              {kasnije.map((k) => (
                <div key={k.id}>
                  <p><strong>{tr(k.naslov)}.</strong> {k.vidjeno} {k.odlozeno}</p>
                  <Izvori brojevi={k.izvori} dokaz={k.dokaz} />
                </div>
              ))}
            </details>
          )}

          <section className="sazetak">
            <h2>{tr('Doslednost i tehnika', 'Consistency and technique')}</h2>
            <p>
              {tr(
                'Bolje pogađaju igrači kojima brzina lopte manje varira od šuta do šuta. Zato je ujednačen pokret važniji od samog broja.',
                'Players whose ball speed varies less from shot to shot shoot better. That is why a consistent motion matters more than the number itself.',
              )}
            </p>
            <Izvori brojevi={[2]} dokaz="srednje" />
            {grupe.map((g) => <MereGrupe key={g.uslovi} grupa={g} naziv={nazivGrupe(g, grupe)} otvoreno={grupe.length === 1} />)}
          </section>

          <section>
            <h2>{tr('Pogodak i promašaj', 'Makes and misses')}</h2>
            <p className="tiho">
              {tr(
                'Broje se šutevi iste vrste sa svih treninga, snimljeni sa iste strane i sa iste udaljenosti.',
                'This counts shots of the same type from all sessions, filmed from the same side and taken from the same distance.',
              )}
            </p>
            {saIshodom.map((g) => <PoIshodu key={g.uslovi} grupa={g} naziv={nazivGrupe(g, grupe)} />)}
            {!saIshodom.length && (
              <p>
                {tr(
                  'Još nije upisano nijedno. Upiši uz svaki šut da li je pogodak, da bi se videlo čime se pogoci razlikuju od promašaja.',
                  'Nothing is entered yet. Mark every shot as a make or a miss, to see how makes differ from misses.',
                )}
              </p>
            )}
            <p className="tiho">
              {tr(
                `Sa po ${ZA_POREDJENJE} pogodaka i promašaja vidi se samo velika razlika, od oko 9°. Za male, kakve nalaze istraživanja, treba oko 85 i 85.`,
                `With ${ZA_POREDJENJE} makes and ${ZA_POREDJENJE} misses only a large difference shows, of about 9°. Small ones, like those found in studies, take about 85 of each.`,
              )}
            </p>
            <Izvori brojevi={[3, 4]} dokaz="slabo" />
          </section>

          {prvi && <a className="dugme sporedno" href={`#/uporedi/${prvi.id}`}>{tr('Uporedi dva šuta', 'Compare two shots')}</a>}

          <section className="dan">
            <h2>{tr('Snimci', 'Clips')}</h2>
            <p className="tiho">{opisSuteva(grupe.flatMap((g) => g.sutevi))}</p>
            {analize.map((a) => <Snimak key={a.id} a={a} />)}
          </section>
        </>
      )}
    </>
  );
}
