import { type MeraSuta, raspon } from './obrada/sazetak.ts';

/** Gde je ovaj šut na skali, gde su ostali i gde je orijentir. Isto piše i rečima ispod. */
function Traka({ mera, vrednosti, izabran }: { mera: MeraSuta; vrednosti: (number | null)[]; izabran: number }) {
  const [min, max] = mera.osa;
  const zona = mera.orijentir?.zona;
  const mesto = (v: number) => (100 * (Math.min(max, Math.max(min, v)) - min)) / (max - min);
  // Izabrani ide poslednji, da ga ostali ne prekriju.
  const tacke = vrednosti.map((v, k) => ({ v, k })).sort((a, b) => Number(a.k === izabran) - Number(b.k === izabran));
  return (
    <span className="traka" aria-hidden="true">
      <span>{mera.krajevi[0]}</span>
      <span className="osa">
        {zona && <i className="zona" style={{ left: `${mesto(zona[0])}%`, right: `${100 - mesto(zona[1])}%` }} />}
        {tacke.map(({ v, k }) => v !== null && <i key={k} className={k === izabran ? 'tacka ova' : 'tacka'} style={{ left: `${mesto(v)}%` }} />)}
      </span>
      <span>{mera.krajevi[1]}</span>
    </span>
  );
}

/** Mere jednog šuta, uz orijentir i ostale šuteve sa istog snimka. */
export function Sazetak({ mere, vrednosti, izabran }: {
  mere: MeraSuta[];
  /** Po meri, pa po šutu. */
  vrednosti: (number | null)[][];
  izabran: number;
}) {
  return (
    <section className="sazetak">
      <h2>Šut {izabran + 1}</h2>
      <p className="legenda">
        <span><i className="tacka ova" /> ovaj šut</span>
        <span><i className="tacka" /> ostali šutevi</span>
        <span><i className="zona" /> orijentir</span>
      </p>
      {mere.map((m, i) => {
        const svi = vrednosti[i]!.filter((v) => v !== null);
        const v = vrednosti[i]![izabran] ?? null;
        return (
          <details key={m.id}>
            <summary>
              <span className="naziv">{m.naziv}</span>
              {v === null ? <em>ne može pouzdano da se izmeri</em> : <strong>{m.ispis(v)}</strong>}
              <Traka mera={m} vrednosti={vrednosti[i]!} izabran={izabran} />
              <span className="tiho">
                {m.orijentir ? `Orijentir: ${m.orijentir.tekst}.` : 'Nema orijentira.'}
                {svi.length > 1 && ` Svi šutevi: ${raspon(m, svi)}.`}
              </span>
            </summary>
            <p>{m.objasnjenje}</p>
          </details>
        );
      })}
      <p className="tiho">
        Što su tačke bliže jedna drugoj, to je pokret ujednačeniji, a to je važnije od samog broja. Orijentiri su iz
        istraživanja sa odraslima i saveta trenera. Nisu ocena i nisu norma za dete.
      </p>
    </section>
  );
}
