import { Kategorije, odakle, Zaglavlje } from '../delovi.tsx';
import { datum, sati, SNIMAK, SUT, uzBroj } from '../izvestaj.ts';
import { Ikona } from '../Ikona.tsx';
import { tr } from '../jezik.ts';
import type { Vrsta } from '../obrada/skok.ts';
import {
  type Analiza, imeIgraca, odVrste, poDanima, POGLEDI, pravi, type SacuvanSut, SLOBODNA_BACANJA, ucinak, VRSTE, vrstaSuta,
} from '../podaci.ts';
import type { Skladiste } from '../usePodaci.ts';

/** Na primer: 5 šuteva, pogođeno 3 od 5. */
export function opisSuteva(sutevi: SacuvanSut[]): string {
  const { pogodaka, upisano } = ucinak(sutevi);
  return uzBroj(sutevi.length, SUT) + (upisano ? tr(`, pogođeno ${pogodaka} od ${upisano}`, `, ${pogodaka} of ${upisano} made`) : '');
}

export function Snimak({ a }: { a: Analiza }) {
  const vrsta = vrstaSuta(a);
  return (
    <a className="red" href={`#/analiza/${a.id}`}>
      <span>
        <strong>{tr(VRSTE[vrsta])}, {tr(POGLEDI[a.pogled]).toLowerCase()}</strong>
        <span className="tiho">
          {sati(a.snimljeno)}, {opisSuteva(pravi(a))},{' '}
          {a.udaljenost === null ? tr('udaljenost nije upisana', 'distance not entered') : odakle(a.udaljenost, vrsta)}
        </span>
        {a.napomena && <span className="tiho napomena">{a.napomena}</span>}
      </span>
      <Ikona ime="dalje" />
    </a>
  );
}

/** Ukupno za jednu vrstu šuta. Slobodna bacanja su šutevi iz mesta sa svoje linije. */
function Ukupno({ vrsta, analize }: { vrsta: Vrsta; analize: Analiza[] }) {
  const slobodna = analize.filter((a) => a.udaljenost === SLOBODNA_BACANJA).flatMap(pravi);
  return (
    <section>
      <h2>{tr(VRSTE[vrsta])}</h2>
      <p>{tr('Ukupno', 'Total:')} {uzBroj(analize.length, SNIMAK)}, {opisSuteva(analize.flatMap(pravi))}.</p>
      {vrsta === 'mesto' && (
        <p className="tiho">
          {slobodna.length
            ? `${tr('Od toga slobodna bacanja', 'Free throws among them')}: ${opisSuteva(slobodna)}.`
            : tr(
              'Slobodna bacanja se broje posebno kad uz snimak upišeš udaljenost 4,2 m.',
              'Free throws are counted separately when you enter a distance of 4.2 m for the clip.',
            )}
        </p>
      )}
      <a className="dugme sporedno" href={`#/napredak/${vrsta}`}>{tr('Napredak za ovu vrstu šuta', 'Progress for this shot type')}</a>
    </section>
  );
}

export function Istorija({ vrsta, skladiste: { podaci, aktivan } }: { vrsta: Vrsta | null; skladiste: Skladiste }) {
  const njegove = podaci!.analize.filter((a) => a.igrac === aktivan.id);
  const izabrane = odVrste(njegove, vrsta);
  return (
    <>
      <Zaglavlje naslov={tr('Istorija', 'History')} ispod={<>{imeIgraca(aktivan)}. <a href="#/igraci">{tr('Drugi igrač', 'Another player')}</a></>} />
      {njegove.length > 0 && <Kategorije na="#/istorija" izabrana={vrsta} analize={njegove} sve />}
      {!izabrane.length && (
        <section>
          <p>
            {njegove.length
              ? tr('Još nema nijednog snimka ove vrste šuta.', 'There are no clips of this shot type yet.')
              : tr('Ovde će biti svaki obrađen snimak. Još nema nijednog.', 'Every processed clip will be here. There are none yet.')}
          </p>
          <a className="dugme" href="#/nova">{tr('Nova analiza', 'New analysis')}</a>
        </section>
      )}
      {vrsta && izabrane.length > 0 && <Ukupno vrsta={vrsta} analize={izabrane} />}
      {poDanima(izabrane).map(({ dan, analize }) => (
        <section key={dan} className="dan">
          <h2>{datum(dan)}</h2>
          <p className="tiho">{uzBroj(analize.length, SNIMAK)}, {opisSuteva(analize.flatMap(pravi))}</p>
          <a className="dugme sporedno" href={`#/trening/${dan}${vrsta ? `/${vrsta}` : ''}`}>
            {tr('Savet i pregled treninga', 'Tip and session overview')}
          </a>
          {analize.map((a) => <Snimak key={a.id} a={a} />)}
        </section>
      ))}
    </>
  );
}
