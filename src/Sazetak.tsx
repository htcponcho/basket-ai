import { Izvori } from './Izvori.tsx';
import { tr } from './jezik.ts';
import { type MeraSuta, type Orijentir, orijentirZa, raspon, velicina } from './obrada/sazetak.ts';
import type { Vrsta } from './obrada/skok.ts';

export const NE_MOZE = () => tr('ne može pouzdano da se izmeri', 'cannot be measured reliably');

export const opisOrijentira = (o: Orijentir | undefined): string =>
  o ? `${tr('Orijentir', 'Reference')}: ${tr(o.tekst)}.` : tr('Nema orijentira.', 'There is no reference.');

/** Gde je ovaj šut na skali, gde su ostali i gde je orijentir. Isto piše i rečima ispod. */
export function Traka({ mera, zona, vrednosti, izabran }: {
  mera: MeraSuta;
  zona: [number, number] | undefined;
  vrednosti: (number | null)[];
  izabran: number;
}) {
  const [min, max] = mera.osa;
  const mesto = (v: number) => (100 * (Math.min(max, Math.max(min, v)) - min)) / (max - min);
  // Izabrani ide poslednji, da ga ostali ne prekriju.
  const tacke = vrednosti.map((v, k) => ({ v, k })).sort((a, b) => Number(a.k === izabran) - Number(b.k === izabran));
  return (
    <span className="traka" aria-hidden="true">
      <span>{tr(mera.krajevi[0])}</span>
      <span className="osa">
        {zona && <i className="zona" style={{ left: `${mesto(zona[0])}%`, right: `${100 - mesto(zona[1])}%` }} />}
        {tacke.map(({ v, k }) => v !== null && <i key={k} className={k === izabran ? 'tacka ova' : 'tacka'} style={{ left: `${mesto(v)}%` }} />)}
      </span>
      <span>{tr(mera.krajevi[1])}</span>
    </span>
  );
}

/** Mere jednog šuta, uz orijentir i ostale šuteve sa istog snimka. */
export function Sazetak({ mere, udaljenost, vrsta, vrednosti, izabran }: {
  mere: MeraSuta[];
  udaljenost: number | null;
  vrsta: Vrsta;
  /** Po meri, pa po šutu. */
  vrednosti: (number | null)[][];
  izabran: number;
}) {
  return (
    <section className="sazetak">
      <h2>{tr('Šut', 'Shot')} {izabran + 1}</h2>
      <p className="legenda">
        <span><i className="tacka ova" /> {tr('ovaj šut', 'this shot')}</span>
        <span><i className="tacka" /> {tr('ostali šutevi', 'other shots')}</span>
        <span><i className="zona" /> {tr('orijentir', 'reference')}</span>
      </p>
      {mere.map((m, i) => {
        const svi = vrednosti[i]!.filter((v) => v !== null);
        const v = vrednosti[i]![izabran] ?? null;
        const orijentir = orijentirZa(m, udaljenost, vrsta);
        return (
          <details key={m.id}>
            <summary>
              <span className="naziv">{tr(m.naziv)}</span>
              {v === null ? <em>{m.nema ? tr(m.nema) : NE_MOZE()}</em> : <strong>{m.ispis(v)}</strong>}
              <Traka mera={m} zona={orijentir?.zona} vrednosti={vrednosti[i]!} izabran={izabran} />
              <span className="tiho">
                {opisOrijentira(orijentir)}
                {svi.length > 1 && ` ${tr('Svi šutevi', 'All shots')}: ${raspon(m, svi)}.`}
              </span>
            </summary>
            <p>{tr(m.objasnjenje)}</p>
            <p className="tiho">{tr('Merenje obično pogreši oko', 'The measurement is usually off by about')} {velicina(m, m.greska)}.</p>
            {orijentir && <Izvori brojevi={orijentir.izvori} dokaz={orijentir.dokaz} />}
          </details>
        );
      })}
      <p className="tiho">
        {tr(
          'Što su tačke bliže jedna drugoj, to je pokret ujednačeniji, a to je važnije od samog broja. Orijentiri su iz istraživanja sa odraslima i saveta trenera. Nisu ocena i nisu norma za dete.',
          'The closer the dots are to each other, the more consistent the motion, and that matters more than the number itself. The references come from studies of adults and from coaches. They are not a grade and not a standard for a child.',
        )}
      </p>
    </section>
  );
}
