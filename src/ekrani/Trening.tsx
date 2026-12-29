import { merenRanije } from '../analiza.ts';
import { Kategorije, odakle, Zaglavlje } from '../delovi.tsx';
import { broj, danMesec, datum, POGODAK, PROMASAJ, SNIMAK, SUT, uzBroj } from '../izvestaj.ts';
import { Izvori } from '../Izvori.tsx';
import { type Dvojezicno, tr } from '../jezik.ts';
import { raspon, velicina } from '../obrada/sazetak.ts';
import type { Vrsta } from '../obrada/skok.ts';
import { type Analiza, dan, imeIgraca, odVrste, POGLEDI, ucinak, uzrast, VRSTE, vrsteNa } from '../podaci.ts';
import { najnejednakije, savetZa } from '../saveti.ts';
import { opisOrijentira, Traka } from '../Sazetak.tsx';
import { DOBRIH_ZA_SREDJENO, spisakZa, type Stanje, type Stavka } from '../spisak.ts';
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

const STANJA: Record<Stanje, Dvojezicno | null> = {
  vidjeno: null,
  granica: { sr: 'na granici', en: 'borderline' },
  dobro: { sr: 'dobro jednom', en: 'good once' },
  nije: { sr: 'nije provereno', en: 'not checked' },
  sredjeno: { sr: 'sređeno', en: 'fixed' },
};

/** Na primer: Viđeno 24. 12. spreda, iz mesta, sa 3 m. */
function kadJeVidjeno({ kada, grupa, pravilo, drugde }: Stavka): string {
  if (!grupa) return tr(`Viđeno ${danMesec(kada)}`, `Seen on ${danMesec(kada)}.`);
  const mesto = pravilo.poPromasajima
    ? [tr(VRSTE[grupa.vrsta]), odakle(grupa.udaljenost!, grupa.vrsta)].join(', ')
    : nazivGrupe(grupa, [grupa]);
  const malim = mesto[0]!.toLowerCase() + mesto.slice(1);
  return drugde
    ? tr(
      `Viđeno ${danMesec(kada)} Proverava se na ovakvom snimku: ${malim}.`,
      `Seen on ${danMesec(kada)}. It is checked on this kind of clip: ${malim}.`,
    )
    : tr(`Viđeno ${danMesec(kada)} ${malim}.`, `Seen on ${danMesec(kada)}: ${malim}.`);
}

/** Dokle se stiglo sa jednom stavkom, i šta treba da bi prešla dalje. Srpski datum se već završava tačkom. */
function dokleJe(s: Stavka, danas: number): string | null {
  const poslednji = s.dobro.at(-1);
  const dalje = (): string => {
    switch (s.stanje) {
      case 'vidjeno':
        return '';
      case 'granica':
        return tr(
          'Od tada je bolje, ali je još na granici, pa se ne računa kao sređeno.',
          'It is better since then, but still borderline, so it does not count as fixed.',
        );
      case 'dobro':
        return (poslednji === danas
          ? tr('Na ovom treningu je bilo dobro.', 'It was good in this session.')
          : tr(`Dobro je bilo ${danMesec(poslednji!)}`, `It was good on ${danMesec(poslednji!)}.`))
          + tr(' Kad bude dobro još jednom, prelazi u sređeno.', ' When it is good once more, it moves to fixed.');
      case 'nije':
        return s.pravilo.poPromasajima
          ? tr(
            'Od tada nema dovoljno upisanih promašaja sa tog mesta da bi se proverilo.',
            'Since then there are not enough misses entered from that spot to check it.',
          )
          : tr(
            `Od tada nema bar ${NAJMANJE_SUTEVA} šuteva snimljenih na isti način, pa ne može da se proveri.`,
            `Since then there are not at least ${NAJMANJE_SUTEVA} shots filmed the same way, so it cannot be checked.`,
          );
      case 'sredjeno':
        return tr(
          `Dobro je bilo ${s.dobro.map((d) => danMesec(d)).join(' i ')}`,
          `It was good on ${s.dobro.map((d) => danMesec(d)).join(' and ')}.`,
        ) + (s.slabi.length
          ? tr(
            ` Pažnja: ${danMesec(s.slabi[0]!)} je opet bilo na granici. Ako tako bude i sledeći put, vraća se na spisak.`,
            ` Watch out: on ${danMesec(s.slabi[0]!)} it was borderline again. If that happens next time too, it goes back on the list.`,
          )
          : '');
    }
  };
  if (s.stanje === 'granica' && s.slabi.length) {
    return tr(
      `Ovo je već bilo sređeno, ali je ${s.slabi.map((d) => danMesec(d)).join(' i ')} opet bilo na granici, pa se vratilo.`,
      `This was already fixed, but it was borderline again on ${s.slabi.map((d) => danMesec(d)).join(' and ')}, so it came back.`,
    );
  }
  const vratiloSe = s.ponovo && s.stanje !== 'sredjeno' && tr('Ovo je već bilo sređeno, pa se vratilo.', 'This was already fixed, and it came back.');
  return [vratiloSe, s.stanje !== 'vidjeno' && `${kadJeVidjeno(s)} ${dalje()}`].filter(Boolean).join(' ') || null;
}

function oznakaZa(s: Stavka): string | null {
  if (s.odlozeno) return tr('čeka uzrast', 'waiting for age');
  if (s.stanje === 'sredjeno' && s.slabi.length) return tr('opet na granici', 'borderline again');
  if (s.ponovo && s.stanje !== 'sredjeno' && s.stanje !== 'dobro') return tr('vratilo se', 'came back');
  const stanje = STANJA[s.stanje];
  return stanje && tr(stanje);
}

function StavkaSpiska({ stavka: s, redni, danas, otvoreno }: { stavka: Stavka; redni: number | null; danas: number; otvoreno?: boolean }) {
  const { naslov, vezba, izvori, dokaz } = s.pravilo;
  const oznaka = oznakaZa(s);
  const boja = oznaka && (s.stanje === 'sredjeno' ? (s.slabi.length ? 'van' : 'dobro') : s.ponovo && !s.odlozeno && s.stanje !== 'dobro' ? 'van' : '');
  const dokle = dokleJe(s, danas);
  return (
    <details open={otvoreno}>
      <summary>
        <span className="redni" aria-hidden="true">{redni ?? '✓'}</span>
        <span>{tr(naslov)}</span>
        {oznaka && <span className={`oznaka ${boja}`}>{oznaka}</span>}
      </summary>
      {dokle && <p>{dokle}</p>}
      {s.stanje === 'vidjeno' && <p>{s.vidjeno}</p>}
      {s.odlozeno && <p>{s.odlozeno}</p>}
      {s.stanje !== 'sredjeno' && !s.odlozeno && <ol>{vezba.map((v) => <li key={v.sr}>{tr(v)}</li>)}</ol>}
      <Izvori brojevi={izvori} dokaz={dokaz} />
    </details>
  );
}

/** Šta se vežba sada, šta čeka i šta je sređeno, zaključno sa ovim treningom. */
function SpisakZaVezbanje({ analize, danas, godina, savet, bezUdaljenosti }: {
  analize: Analiza[];
  danas: number;
  godina: number | null;
  /** Vežba za prvu stavku već piše u savetu iznad. */
  savet: boolean;
  bezUdaljenosti: boolean;
}) {
  const { sada, ceka, sredjeno } = spisakZa(analize, danas, godina);
  if (!sada && !ceka.length && !sredjeno.length) return null;
  return (
    <section className="spisak">
      <h2>{tr('Spisak za vežbanje', 'Practice list')}</h2>
      <p className="tiho">
        {tr(
          'Treneri savetuju da se na jednom treningu radi samo na jednoj stvari. Redosled je po uzoru na trenere: prvo stav, pa završni pokret. To ne znači da prva stavka najviše kvari šut.',
          'Coaches advise working on only one thing per session. The order follows coaches: the stance first, then the follow-through. It does not mean that the first item hurts the shot the most.',
        )}
      </p>
      <h3>{tr('Sada se vežba', 'Working on now')}</h3>
      {sada
        ? <StavkaSpiska stavka={sada} redni={1} danas={danas} otvoreno={!savet} />
        : <p>{tr('Za sada ništa.', 'Nothing for now.')}</p>}
      <h3>{tr('Čeka', 'Waiting')}: {broj(ceka.length)}</h3>
      {ceka.map((s, k) => <StavkaSpiska key={s.pravilo.id} stavka={s} redni={k + (sada ? 2 : 1)} danas={danas} />)}
      <h3>{tr('Sređeno', 'Fixed')}: {broj(sredjeno.length)}</h3>
      {sredjeno.map((s) => <StavkaSpiska key={s.pravilo.id} stavka={s} redni={null} danas={danas} />)}
      <p className="tiho">
        {tr(
          `Stavka je sređena kad je dobra na ${DOBRIH_ZA_SREDJENO} treninga zaredom, snimljena sa istog mesta i sa iste udaljenosti kao kad je viđena. Ako se posle opet pogorša, vraća se na spisak.`,
          `An item is fixed when it is good in ${DOBRIH_ZA_SREDJENO} sessions in a row, filmed from the same spot and shot from the same distance as when it was seen. If it gets worse again later, it goes back on the list.`,
        )}
        {bezUdaljenosti && ` ${tr(
          'Na ovom treningu ima snimaka bez upisane udaljenosti. Upiši je, inače za njih ne može da se vidi šta je sređeno.',
          'This session has clips with no distance entered. Add it, because otherwise the app cannot tell what is fixed for them.',
        )}`}
      </p>
    </section>
  );
}

/** Svi snimci jednog dana, ili samo jedne vrste šuta: jedan savet, spisak za vežbanje, šta je ujednačeno i šta odstupa. */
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
  const { savet, nema } = savetZa(grupe, godina);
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
          <SpisakZaVezbanje
            analize={odVrste(njegove, vrsta)}
            danas={pocetak}
            godina={godina}
            savet={savet !== null}
            bezUdaljenosti={grupe.some((g) => g.udaljenost === null)}
          />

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
