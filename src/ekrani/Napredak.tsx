import { useState } from 'react';
import { metara, Polje, Zaglavlje } from '../delovi.tsx';
import { Grafikon, GUSTO, type Kolona } from '../Grafikon.tsx';
import { broj, danMesec, kratakDatum, SNIMAK, SUT, TRENING, uzBroj } from '../izvestaj.ts';
import { Izvori } from '../Izvori.tsx';
import {
  blize, type Dan, kretanja, type KretanjeMere, NAJMANJE_ISHODA, NAJMANJE_TRENINGA, type Pogoci, pogoci, poTreninzima,
} from '../napredak.ts';
import { odDo, orijentirZa, raspon, velicina } from '../obrada/sazetak.ts';
import { pravi } from '../podaci.ts';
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
    p.dani.length < NAJMANJE_TRENINGA && `bar ${NAJMANJE_TRENINGA} treninga`,
    p.upisano < NAJMANJE_ISHODA && `bar ${NAJMANJE_ISHODA} upisanih šuteva`,
  ].filter(Boolean).join(' i ');
  return (
    <section>
      <h2>{naziv}</h2>
      <p>
        Ukupno {p.pogodaka} od {p.upisano}, {procenat(p.pogodaka / p.upisano)}.{' '}
        {p.promena
          ? <strong>Pouzdano {p.promena.doo > p.promena.od ? 'raste' : 'opada'}: sa oko {procenat(p.promena.od)} na oko {procenat(p.promena.doo)}.</strong>
          : nedostaje ? `Za zaključak treba ${nedostaje}.` : 'Promena još nije veća od slučajne.'}
      </p>
      <p className="tiho ocitano">
        <a href={`#/trening/${d.dan}`}>{kratakDatum(d.dan)}</a>: {d.pogodaka} od {d.upisano}, {procenat(d.pogodaka / d.upisano)}
      </p>
      <Grafikon
        kolone={p.dani.map((x) => {
          // Procenat od nekoliko šuteva skače, pa ne ide u liniju.
          const malo = x.upisano < NAJMANJE_SUTEVA;
          const udeo = x.pogodaka / x.upisano;
          return {
            kljuc: x.dan, glavna: malo ? null : udeo, ostale: malo ? [udeo] : [], opis: `${kratakDatum(x.dan)}: ${x.pogodaka} od ${x.upisano}`,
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

function GrafikonMere({ dani, k: { mera, treninzi, prosek: promena, rasipanje }, udaljenost, izabran, izaberi }: {
  dani: Dan[];
  k: KretanjeMere;
  udaljenost: number | null;
} & Izbor) {
  const sve = treninzi.flat();
  if (!sve.length) return null;
  const orijentir = orijentirZa(mera, udaljenost);
  const zona = orijentir?.zona;
  const [min, max] = [Math.min(...sve), Math.max(...sve)];
  // Najbliža ivica orijentira mora da se vidi, a sitno šetanje merenja ne sme da izgleda kao velika promena.
  const ivice = zona ? [max < zona[0] ? zona[0] : min > zona[1] ? zona[1] : min] : [];
  const [a, b] = [Math.min(min, ...ivice), Math.max(max, ...ivice)];
  const dopuna = Math.max(0.08 * (b - a), (8 * mera.sum - (b - a)) / 2);
  const kolone: Kolona[] = dani.map((d, i) => {
    const v = treninzi[i]!;
    return {
      kljuc: d.dan,
      glavna: v.length ? prosek(v) : null,
      ostale: v,
      opis: `${kratakDatum(d.dan)}: ${v.length ? `prosek ${mera.ispis(prosek(v))}, ${uzBroj(v.length, SUT)}` : 'nije izmereno'}`,
    };
  });
  const d = nadji(dani, izabran);
  const v = treninzi[dani.indexOf(d)]!;
  const bolje = promena && blize(promena, zona);
  return (
    <article>
      <h3>{mera.naziv}</h3>
      {(promena || rasipanje) && (
        <p>
          {promena && <>Pouzdana promena: {odDo(mera, promena.od, promena.doo)}{bolje !== null && (bolje ? ', bliže orijentiru' : ', dalje od orijentira')}. </>}
          {rasipanje && (rasipanje.doo < rasipanje.od ? 'Šutevi su sve ujednačeniji.' : 'Šutevi se sve više razlikuju.')}
        </p>
      )}
      <p className="tiho ocitano">
        <a href={`#/trening/${d.dan}`}>{kratakDatum(d.dan)}</a>:{' '}
        {v.length ? <>prosek {mera.ispis(prosek(v))}{v.length > 1 && <>, {uzBroj(v.length, SUT)}: {raspon(mera, v)}</>}</> : 'nije izmereno'}
      </p>
      <Grafikon
        kolone={kolone}
        od={a - dopuna}
        doo={b + dopuna}
        zona={zona}
        krajevi={mera.krajevi}
        oznaka={(x) => velicina(mera, Math.abs(x)) || '0'}
        izabrana={d.dan}
        izaberi={izaberi}
        ispod={<Datumi dani={dani} />}
      />
      <details>
        <summary>Brojevi u tabeli</summary>
        <table>
          <thead><tr><th>Trening</th><th>Prosek</th><th>Rasipanje</th><th>Šuteva</th></tr></thead>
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
          {orijentir ? `Orijentir: ${orijentir.tekst}.` : 'Nema orijentira.'} Rasipanje je standardno odstupanje: što je manje, šutevi su ujednačeniji.
        </p>
        {orijentir && <Izvori brojevi={orijentir.izvori} dokaz={orijentir.dokaz} />}
      </details>
    </article>
  );
}

/** Izabran trening je zajednički za sve grafikone. Zaseban je deo da se zbog dodira ne računa sve iz početka. */
function Grafikoni({ dani, k, p, udaljenost }: { dani: Dan[]; k: KretanjeMere[]; p: Pogoci; udaljenost: number }) {
  const [izabran, izaberi] = useState<number | null>(null);
  const izbor = { izabran, izaberi };
  return (
    <>
      <GrafikonPogodaka p={p} naziv={`Pogoci sa ${metara(udaljenost)}`} {...izbor} />
      <section className="grafikoni">
        <h2>Pokret</h2>
        <p className="legenda">
          <span><i className="tacka ova" /> prosek treninga</span>
          {dani.length <= GUSTO && <span><i className="tacka" /> svaki šut</span>}
          <span><i className="zona" /> orijentir</span>
        </p>
        <p className="tiho">Dodirni trening na grafikonu da vidiš brojeve.</p>
        {k.map((x) => <GrafikonMere key={x.mera.id} dani={dani} k={x} udaljenost={udaljenost} {...izbor} />)}
      </section>
    </>
  );
}

export function Napredak({ skladiste: { podaci, aktivan } }: { skladiste: Skladiste }) {
  const analize = podaci!.analize.filter((a) => a.igrac === aktivan.id && pravi(a).length > 0);
  const bezUdaljenosti = analize.filter((a) => a.udaljenost === null).length;
  const grupe = grupisi(analize.filter((a) => a.udaljenost !== null))
    .map((g) => ({ g, dani: poTreninzima(g) }))
    .sort((a, b) => b.dani.length - a.dani.length || b.dani.at(-1)!.dan - a.dani.at(-1)!.dan);
  const [uslovi, setUslovi] = useState<string | null>(null);
  const [svi, setSvi] = useState(false);
  const naziv = (g: Grupa) => nazivGrupe(g, grupe.map((x) => x.g));

  const izabrana = grupe.find((x) => x.g.uslovi === uslovi) ?? grupe[0];
  const upozorenje = bezUdaljenosti > 0 && (
    <p className="tiho">
      Bez upisane udaljenosti: {uzBroj(bezUdaljenosti, SNIMAK)}. To se ovde ne računa dok je ne upišeš u <a href="#/istorija">istoriji</a>.
    </p>
  );
  if (!izabrana) {
    return (
      <>
        <Zaglavlje naslov="Napredak" ispod={aktivan.ime} />
        <p>Ovde se vidi kako se šut menja kroz treninge. Prvo snimi trening i upiši sa koje udaljenosti.</p>
        {upozorenje}
      </>
    );
  }
  const { g } = izabrana;
  const dani = svi ? izabrana.dani : izabrana.dani.slice(-NA_EKRANU);
  const k = kretanja(dani, g.pogled);
  const promene = k.filter((x) => x.prosek || x.rasipanje);
  return (
    <>
      <Zaglavlje naslov="Napredak" ispod={aktivan.ime} />
      <Polje naziv="Snimano">
        <select value={g.uslovi} onChange={(e) => setUslovi(e.target.value)}>
          {grupe.map((x) => <option key={x.g.uslovi} value={x.g.uslovi}>{naziv(x.g)} ({x.dani.length})</option>)}
        </select>
        <small className="tiho">{uzBroj(izabrana.dani.length, TRENING)}, {uzBroj(g.sutevi.length, SUT)}</small>
      </Polje>
      {upozorenje}

      <section>
        <h2>Šta se promenilo</h2>
        {dani.length < NAJMANJE_TRENINGA ? (
          <p>
            Za zaključak treba bar {NAJMANJE_TRENINGA} treninga snimljenih sa istog mesta i udaljenosti, a sada {dani.length === 1 ? 'je jedan' : `ih ima ${dani.length}`}.
          </p>
        ) : promene.length ? (
          <ul>
            {promene.map(({ mera, prosek: m, rasipanje: r }) => (
              <li key={mera.id}>
                <strong>{mera.naziv}:</strong> {m && odDo(mera, m.od, m.doo)}{m && r && ', '}
                {r && (r.doo < r.od ? 'sve ujednačenije' : 'sve različitije')}
              </li>
            ))}
          </ul>
        ) : <p>Još nema promene koja može pouzdano da se vidi.</p>}
        <p className="tiho">
          Piše samo ono što je veće od slučajnog šetanja između treninga. Važi ako telefon svaki put stoji na istom mestu i istoj visini.
        </p>
      </section>

      <Grafikoni
        dani={dani}
        k={[...promene, ...k.filter((x) => !promene.includes(x))]}
        p={pogoci(analize, g.udaljenost)}
        udaljenost={g.udaljenost!}
      />
      {izabrana.dani.length > NA_EKRANU && (
        <button type="button" className="sporedno" onClick={() => setSvi(!svi)}>
          {svi ? `Prikaži poslednjih ${NA_EKRANU} treninga` : `Prikaži sve treninge (${izabrana.dani.length})`}
        </button>
      )}
    </>
  );
}
