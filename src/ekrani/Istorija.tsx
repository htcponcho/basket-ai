import { saUdaljenosti, Zaglavlje } from '../delovi.tsx';
import { datum, sati, SNIMAK, SUT, uzBroj } from '../izvestaj.ts';
import { Ikona } from '../Ikona.tsx';
import { tr } from '../jezik.ts';
import { type Analiza, imeIgraca, poDanima, POGLEDI, pravi, type SacuvanSut, ucinak, VRSTE, vrstaSuta } from '../podaci.ts';
import type { Skladiste } from '../usePodaci.ts';

/** Na primer: 5 šuteva, pogođeno 3 od 5. */
export function opisSuteva(sutevi: SacuvanSut[]): string {
  const { pogodaka, upisano } = ucinak(sutevi);
  return uzBroj(sutevi.length, SUT) + (upisano ? tr(`, pogođeno ${pogodaka} od ${upisano}`, `, ${pogodaka} of ${upisano} made`) : '');
}

export function Snimak({ a }: { a: Analiza }) {
  return (
    <a className="red" href={`#/analiza/${a.id}`}>
      <span>
        <strong>{sati(a.snimljeno)}, {tr(POGLEDI[a.pogled]).toLowerCase()}, {tr(VRSTE[vrstaSuta(a)]).toLowerCase()}</strong>
        <span className="tiho">
          {opisSuteva(pravi(a))}, {a.udaljenost === null ? tr('udaljenost nije upisana', 'distance not entered') : saUdaljenosti(a.udaljenost)}
        </span>
        {a.napomena && <span className="tiho napomena">{a.napomena}</span>}
      </span>
      <Ikona ime="dalje" />
    </a>
  );
}

export function Istorija({ skladiste: { podaci, aktivan } }: { skladiste: Skladiste }) {
  const dani = poDanima(podaci!.analize.filter((a) => a.igrac === aktivan.id));
  return (
    <>
      <Zaglavlje naslov={tr('Istorija', 'History')} ispod={<>{imeIgraca(aktivan)}. <a href="#/igraci">{tr('Drugi igrač', 'Another player')}</a></>} />
      {!dani.length && (
        <section>
          <p>{tr('Ovde će biti svaki obrađen snimak. Još nema nijednog.', 'Every processed clip will be here. There are none yet.')}</p>
          <a className="dugme" href="#/nova">{tr('Nova analiza', 'New analysis')}</a>
        </section>
      )}
      {dani.map(({ dan, analize }) => (
        <section key={dan} className="dan">
          <h2>{datum(dan)}</h2>
          <p className="tiho">{uzBroj(analize.length, SNIMAK)}, {opisSuteva(analize.flatMap(pravi))}</p>
          <a className="dugme sporedno" href={`#/trening/${dan}`}>{tr('Savet i pregled treninga', 'Tip and session overview')}</a>
          {analize.map((a) => <Snimak key={a.id} a={a} />)}
        </section>
      ))}
    </>
  );
}
