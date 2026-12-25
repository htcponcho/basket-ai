import { DOKAZI, type Dokaz, IZVORI } from './izvori.ts';
import { tr } from './jezik.ts';

/** Odakle je tvrdnja i koliko joj se može verovati. */
export function Izvori({ brojevi, dokaz }: { brojevi: readonly number[]; dokaz: Dokaz }) {
  return (
    <div className="izvori tiho">
      <p>{tr('Pouzdanost', 'Reliability')}: {tr(DOKAZI[dokaz])}.</p>
      <ul>
        {brojevi.map((b) => {
          const { ime, vrsta, adresa } = IZVORI[b]!;
          return (
            <li key={b}>
              {vrsta === 'treneri' ? tr('Treneri', 'Coaches') : tr('Istraživanje', 'Study')}:{' '}
              <a href={adresa} target="_blank" rel="noreferrer">{tr(ime)}</a>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
