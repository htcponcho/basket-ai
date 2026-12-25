import { useState } from 'react';
import { Kategorije, odakle, Polje, Zaglavlje } from '../delovi.tsx';
import { Grafikon, GUSTO, type Kolona } from '../Grafikon.tsx';
import { broj, danMesec, kratakDatum, odUkupno, SNIMAK, SUT, TRENING, uzBroj } from '../izvestaj.ts';
import { Izvori } from '../Izvori.tsx';
import { tr } from '../jezik.ts';
import {
  blize, type Dan, kretanja, type KretanjeMere, NAJMANJE_ISHODA, NAJMANJE_TRENINGA, type Pogoci, pogoci, poTreninzima,
} from '../napredak.ts';
import { odDo, orijentirZa, raspon, velicina } from '../obrada/sazetak.ts';
import type { Vrsta } from '../obrada/skok.ts';
import { imeIgraca, odVrste, pravi, VRSTE } from '../podaci.ts';
import { opisOrijentira } from '../Sazetak.tsx';
import { odstupanje, prosek } from '../statistika.ts';
import { type Grupa, grupisi, NAJMANJE_SUTEVA } from '../trening.ts';
import type { Skladiste } from '../usePodaci.ts';
import { nazivGrupe } from './Trening.tsx';

/** Koliko poslednjih treninga staje na grafikon a da svaki može da se dodirne. */
const NA_EKRANU = 15;

interface Izbor {
  izabran: number | null;
  izaberi: (dan: number) => void;
}

const procenat = (deo: number) => `${broj(100 * deo)}%`;

/** Izabrana kolona, a dok ništa nije izabrano ili je tu nema, poslednja. */
const nadji = <T extends { dan: number }>(dani: T[], izabran: number | null): T => dani.find((d) => d.dan === izabran) ?? dani.at(-1)!;

function Datumi({ dani }: { dani: { dan: number }[] }) {
  const [prvi, poslednji] = [dani[0]!.dan, dani.at(-1)!.dan];
  const ispisi = new Date(prvi).getFullYear() === new Date(poslednji).getFullYear() ? danMesec : kratakDatum;
  return (
    <>
      <span>{ispisi(prvi)}</span>
      {dani.length > 1 && <span>{ispisi(poslednji)}</span>}
    </>
  );
}

function GrafikonPogodaka({ p, naziv, izabran, izaberi }: { p: Pogoci; naziv: string } & Izbor) {
  if (!p.dani.length) return null;
  const d = nadji(p.dani, izabran);
  const nedostaje = [
    p.dani.length < NAJMANJE_TRENINGA && tr(`bar ${NAJMANJE_TRENINGA} treninga`, `at least ${NAJMANJE_TRENINGA} sessions`),
    p.upisano < NAJMANJE_ISHODA && tr(`bar ${NAJMANJE_ISHODA} upisanih šuteva`, `at least ${NAJMANJE_ISHODA} shots entered`),
  ].filter(Boolean).join(tr(' i ', ' and '));
  const promena = p.promena && { od: procenat(p.promena.od), doo: procenat(p.promena.doo), raste: p.promena.doo > p.promena.od };
  return (
    <section>
      <h2>{naziv}</h2>
      <p>
        {tr('Ukupno', 'Total:')} {odUkupno(p.pogodaka, p.upisano)}, {procenat(p.pogodaka / p.upisano)}.{' '}
        {promena ? (
          <strong>
            {tr(
              `Pouzdano ${promena.raste ? 'raste' : 'opada'}: sa oko ${promena.od} na oko ${promena.doo}.`,
              `Reliably going ${promena.raste ? 'up' : 'down'}: from about ${promena.od} to about ${promena.doo}.`,
            )}
          </strong>
        ) : nedostaje
          ? tr(`Za zaključak treba ${nedostaje}.`, `A conclusion needs ${nedostaje}.`)
          : tr('Promena još nije veća od slučajne.', 'The change is not yet larger than chance.')}
      </p>
      <p className="tiho ocitano">
        <a href={`#/trening/${d.dan}`}>{kratakDatum(d.dan)}</a>: {odUkupno(d.pogodaka, d.upisano)}, {procenat(d.pogodaka / d.upisano)}
      </p>
      <Grafikon
        kolone={p.dani.map((x) => {
          // Procenat od nekoliko šuteva skače, pa ne ide u liniju.
          const malo = x.upisano < NAJMANJE_SUTEVA;
          const udeo = x.pogodaka / x.upisano;
          return {
            kljuc: x.dan, glavna: malo ? null : udeo, ostale: malo ? [udeo] : [], opis: `${kratakDatum(x.dan)}: ${odUkupno(x.pogodaka, x.upisano)}`,
          };
        })}
        od={0}
        doo={1}
        oznaka={procenat}
        izabrana={d.dan}
        izaberi={izaberi}
        ispod={<Datumi dani={p.dani} />}
      />
    </section>
  );
}

function GrafikonMere({ dani, k: { mera, treninzi, prosek: promena, rasipanje }, g, izabran, izaberi }: {
  dani: Dan[];
  k: KretanjeMere;
  g: Grupa;
} & Izbor) {
  const sve = treninzi.flat();
  if (!sve.length) return null;
  const orijentir = orijentirZa(mera, g.udaljenost, g.vrsta);
  const zona = orijentir?.zona;
  const [min, max] = [Math.min(...sve), Math.max(...sve)];
  // Najbliža ivica orijentira mora da se vidi, a sitno šetanje merenja ne sme da izgleda kao velika promena.
  const ivice = zona ? [max < zona[0] ? zona[0] : min > zona[1] ? zona[1] : min] : [];
  const [a, b] = [Math.min(min, ...ivice), Math.max(max, ...ivice)];
  const dopuna = Math.max(0.08 * (b - a), (8 * mera.sum - (b - a)) / 2);
  const nijeIzmereno = tr('nije izmereno', 'not measured');
  const prosekOd = (v: number[]) => `${tr('prosek', 'average')} ${mera.ispis(prosek(v))}`;
  const kolone: Kolona[] = dani.map((d, i) => {
    const v = treninzi[i]!;
    return {
      kljuc: d.dan,
      glavna: v.length ? prosek(v) : null,
      ostale: v,
      opis: `${kratakDatum(d.dan)}: ${v.length ? `${prosekOd(v)}, ${uzBroj(v.length, SUT)}` : nijeIzmereno}`,
    };
  });
  const d = nadji(dani, izabran);
  const v = treninzi[dani.indexOf(d)]!;
  const bolje = promena && blize(promena, zona);
  return (
    <article>
      <h3>{tr(mera.naziv)}</h3>
      {(promena || rasipanje) && (
        <p>
          {promena && (
            <>
              {tr('Pouzdana promena', 'Reliable change')}: {odDo(mera, promena.od, promena.doo)}
              {bolje !== null && (bolje ? tr(', bliže orijentiru', ', closer to the reference') : tr(', dalje od orijentira', ', farther from the reference'))}.{' '}
            </>
          )}
          {rasipanje && (rasipanje.doo < rasipanje.od
            ? tr('Šutevi su sve ujednačeniji.', 'The shots are getting more consistent.')
            : tr('Šutevi se sve više razlikuju.', 'The shots are getting less consistent.'))}
        </p>
      )}
      <p className="tiho ocitano">
        <a href={`#/trening/${d.dan}`}>{kratakDatum(d.dan)}</a>:{' '}
        {v.length ? <>{prosekOd(v)}{v.length > 1 && <>, {uzBroj(v.length, SUT)}: {raspon(mera, v)}</>}</> : nijeIzmereno}
      </p>
      <Grafikon
        kolone={kolone}
        od={a - dopuna}
        doo={b + dopuna}
        zona={zona}
        krajevi={[tr(mera.krajevi[0]), tr(mera.krajevi[1])]}
        oznaka={(x) => velicina(mera, Math.abs(x)) || '0'}
        izabrana={d.dan}
        izaberi={izaberi}
        ispod={<Datumi dani={dani} />}
      />
      <details>
        <summary>{tr('Brojevi u tabeli', 'Numbers in a table')}</summary>
        <table>
          <thead>
            <tr><th>{tr('Trening', 'Session')}</th><th>{tr('Prosek', 'Average')}</th><th>{tr('Rasipanje', 'Spread')}</th><th>{tr('Šuteva', 'Shots')}</th></tr>
          </thead>
          <tbody>
            {dani.map((x, i) => {
              const t = treninzi[i]!;
              return (
                <tr key={x.dan}>
                  <th scope="row">{kratakDatum(x.dan)}</th>
                  <td>{t.length ? mera.ispis(prosek(t)) : '–'}</td>
                  <td>{t.length > 1 ? velicina(mera, odstupanje(t)) || '0' : '–'}</td>
                  <td>{t.length}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="tiho">
          {opisOrijentira(orijentir)}{' '}
          {tr(
            'Rasipanje je standardno odstupanje: što je manje, šutevi su ujednačeniji.',
            'Spread is the standard deviation: the smaller it is, the more consistent the shots.',
          )}
        </p>
        {orijentir && <Izvori brojevi={orijentir.izvori} dokaz={orijentir.dokaz} />}
      </details>
    </article>
  );
}

/** Izabran trening je zajednički za sve grafikone. Zaseban je deo da se zbog dodira ne računa sve iz početka. */
function Grafikoni({ dani, k, p, g }: { dani: Dan[]; k: KretanjeMere[]; p: Pogoci; g: Grupa }) {
  const [izabran, izaberi] = useState<number | null>(null);
  const izbor = { izabran, izaberi };
  return (
    <>
      <GrafikonPogodaka p={p} naziv={`${tr('Pogoci', 'Makes')} ${odakle(g.udaljenost!, g.vrsta)}, ${tr(VRSTE[g.vrsta]).toLowerCase()}`} {...izbor} />
      <section className="grafikoni">
        <h2>{tr('Pokret', 'Motion')}</h2>
        <p className="legenda">
          <span><i className="tacka ova" /> {tr('prosek treninga', 'session average')}</span>
          {dani.length <= GUSTO && <span><i className="tacka" /> {tr('svaki šut', 'each shot')}</span>}
          <span><i className="zona" /> {tr('orijentir', 'reference')}</span>
        </p>
        <p className="tiho">{tr('Dodirni trening na grafikonu da vidiš brojeve.', 'Tap a session on the chart to see its numbers.')}</p>
        {k.map((x) => <GrafikonMere key={x.mera.id} dani={dani} k={x} g={g} {...izbor} />)}
      </section>
    </>
  );
}

export function Napredak({ vrsta: trazena, skladiste: { podaci, aktivan } }: { vrsta: Vrsta | null; skladiste: Skladiste }) {
  const njegove = podaci!.analize.filter((a) => a.igrac === aktivan.id && pravi(a).length > 0);
  const sveGrupe = grupisi(njegove.filter((a) => a.udaljenost !== null))
    .map((g) => ({ g, dani: poTreninzima(g) }))
    .sort((a, b) => b.dani.length - a.dani.length || b.dani.at(-1)!.dan - a.dani.at(-1)!.dan);
  // Dok ništa nije izabrano, prikazuje se vrsta sa kojom ima najviše treninga.
  const vrsta = trazena ?? sveGrupe[0]?.g.vrsta ?? 'mesto';
  const analize = odVrste(njegove, vrsta);
  const bezUdaljenosti = analize.filter((a) => a.udaljenost === null).length;
  const grupe = sveGrupe.filter((x) => x.g.vrsta === vrsta);
  const [uslovi, setUslovi] = useState<string | null>(null);
  const [svi, setSvi] = useState(false);
  const naziv = (g: Grupa) => nazivGrupe(g, grupe.map((x) => x.g), false);

  const izabrana = grupe.find((x) => x.g.uslovi === uslovi) ?? grupe[0];
  const zaglavlje = (
    <>
      <Zaglavlje naslov={tr('Napredak', 'Progress')} ispod={imeIgraca(aktivan)} />
      {njegove.length > 0 && <Kategorije na="#/napredak" izabrana={vrsta} analize={njegove} />}
    </>
  );
  const upozorenje = bezUdaljenosti > 0 && (
    <p className="tiho">
      {tr('Bez upisane udaljenosti', 'No distance entered')}: {uzBroj(bezUdaljenosti, SNIMAK)}.{' '}
      {tr('To se ovde ne računa dok je ne upišeš u ', 'This is not counted here until you enter it in the ')}
      <a href={`#/istorija/${vrsta}`}>{tr('istoriji', 'history')}</a>.
    </p>
  );
  if (!izabrana) {
    return (
      <>
        {zaglavlje}
        <p>
          {njegove.length ? tr(
            'Za ovu vrstu šuta još nema snimka sa upisanom udaljenošću, a bez nje treninzi ne mogu da se porede.',
            'There is no clip of this shot type with a distance yet, and without it sessions cannot be compared.',
          ) : tr(
            'Ovde se vidi kako se šut menja kroz treninge. Prvo snimi trening i upiši sa koje udaljenosti.',
            'This shows how the shot changes from session to session. First film a session and enter the distance.',
          )}
        </p>
        {upozorenje}
      </>
    );
  }
  const { g } = izabrana;
  const dani = svi ? izabrana.dani : izabrana.dani.slice(-NA_EKRANU);
  const k = kretanja(dani, g);
  const promene = k.filter((x) => x.prosek || x.rasipanje);
  return (
    <>
      {zaglavlje}
      <Polje naziv={tr('Snimano', 'Filmed')}>
        <select value={g.uslovi} onChange={(e) => setUslovi(e.target.value)}>
          {grupe.map((x) => <option key={x.g.uslovi} value={x.g.uslovi}>{naziv(x.g)} ({x.dani.length})</option>)}
        </select>
        <small className="tiho">{uzBroj(izabrana.dani.length, TRENING)}, {uzBroj(g.sutevi.length, SUT)}</small>
      </Polje>
      {upozorenje}

      <section>
        <h2>{tr('Šta se promenilo', 'What has changed')}</h2>
        {dani.length < NAJMANJE_TRENINGA ? (
          <p>
            {tr(
              `Za zaključak treba bar ${NAJMANJE_TRENINGA} treninga snimljenih sa istog mesta i udaljenosti, a sada ${dani.length === 1 ? 'je jedan' : `ih ima ${dani.length}`}.`,
              `A conclusion needs at least ${NAJMANJE_TRENINGA} sessions filmed from the same spot and distance. So far there ${dani.length === 1 ? 'is one' : `are ${dani.length}`}.`,
            )}
          </p>
        ) : promene.length ? (
          <ul>
            {promene.map(({ mera, prosek: m, rasipanje: r }) => (
              <li key={mera.id}>
                <strong>{tr(mera.naziv)}:</strong> {m && odDo(mera, m.od, m.doo)}{m && r && ', '}
                {r && (r.doo < r.od ? tr('sve ujednačenije', 'more and more consistent') : tr('sve različitije', 'less and less consistent'))}
              </li>
            ))}
          </ul>
        ) : <p>{tr('Još nema promene koja može pouzdano da se vidi.', 'There is no change yet that can be seen reliably.')}</p>}
        <p className="tiho">
          {tr(
            'Piše samo ono što je veće od slučajnog šetanja između treninga. Važi ako telefon svaki put stoji na istom mestu i istoj visini.',
            'Only changes larger than the random variation between sessions are listed. This holds if the phone stands in the same place and at the same height every time.',
          )}
        </p>
      </section>

      <Grafikoni
        dani={dani}
        k={[...promene, ...k.filter((x) => !promene.includes(x))]}
        p={pogoci(analize, g)}
        g={g}
      />
      {izabrana.dani.length > NA_EKRANU && (
        <button type="button" className="sporedno" onClick={() => setSvi(!svi)}>
          {svi
            ? tr(`Prikaži poslednjih ${NA_EKRANU} treninga`, `Show the last ${NA_EKRANU} sessions`)
            : `${tr('Prikaži sve treninge', 'Show all sessions')} (${izabrana.dani.length})`}
        </button>
      )}
    </>
  );
}
