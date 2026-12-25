import { metara, Zaglavlje } from '../delovi.tsx';
import { datum, sati, SNIMAK, SUT, uzBroj } from '../izvestaj.ts';
import { Ikona } from '../Ikona.tsx';
import { type Analiza, poDanima, pravi, type SacuvanSut, ucinak, VRSTE, vrstaSuta } from '../podaci.ts';
import type { Skladiste } from '../usePodaci.ts';

export const POGLEDI = { strana: 'Sa strane', spreda: 'Spreda' } as const;

/** Na primer: 5 šuteva, pogođeno 3 od 5. */
export function opisSuteva(sutevi: SacuvanSut[]): string {
  const { pogodaka, upisano } = ucinak(sutevi);
  return uzBroj(sutevi.length, SUT) + (upisano ? `, pogođeno ${pogodaka} od ${upisano}` : '');
}

export function Snimak({ a }: { a: Analiza }) {
  return (
    <a className="red" href={`#/analiza/${a.id}`}>
      <span>
        <strong>{sati(a.snimljeno)}, {POGLEDI[a.pogled].toLowerCase()}, {VRSTE[vrstaSuta(a)].toLowerCase()}</strong>
        <span className="tiho">
          {opisSuteva(pravi(a))}, {a.udaljenost === null ? 'udaljenost nije upisana' : `sa ${metara(a.udaljenost)}`}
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
      <Zaglavlje naslov="Istorija" ispod={<>{aktivan.ime}. <a href="#/igraci">Drugi igrač</a></>} />
      {!dani.length && (
        <section>
          <p>Ovde će biti svaki obrađen snimak. Još nema nijednog.</p>
          <a className="dugme" href="#/nova">Nova analiza</a>
        </section>
      )}
      {dani.map(({ dan, analize }) => (
        <section key={dan} className="dan">
          <h2>{datum(dan)}</h2>
          <p className="tiho">{uzBroj(analize.length, SNIMAK)}, {opisSuteva(analize.flatMap(pravi))}</p>
          <a className="dugme sporedno" href={`#/trening/${dan}`}>Savet i pregled treninga</a>
          {analize.map((a) => <Snimak key={a.id} a={a} />)}
        </section>
      ))}
    </>
  );
}
