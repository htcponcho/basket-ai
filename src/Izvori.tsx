import { DOKAZI, type Dokaz, IZVORI } from './izvori.ts';

/** Odakle je tvrdnja i koliko joj se može verovati. */
export function Izvori({ brojevi, dokaz }: { brojevi: readonly number[]; dokaz: Dokaz }) {
  return (
    <div className="izvori tiho">
      <p>Pouzdanost: {DOKAZI[dokaz]}.</p>
      <ul>
        {brojevi.map((b) => {
          const { ime, vrsta, adresa } = IZVORI[b]!;
          return <li key={b}>{vrsta === 'treneri' ? 'Treneri' : 'Istraživanje'}: <a href={adresa} target="_blank" rel="noreferrer">{ime}</a></li>;
        })}
      </ul>
    </div>
  );
}
