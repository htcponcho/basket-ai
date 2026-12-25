import { useIkonica } from './bezMreze.ts';
import { tr } from './jezik.ts';
import { prepoznaj } from './uredjaj.ts';

/** Natpis na samom telefonu, koji na iPhone-u nije na srpskom. */
const Natpis = ({ tekst }: { tekst: string }) => <b lang="en">{tekst}</b>;

/**
 * Dodavanje ikonice, onako kako može na ovom uređaju: dugme ako ga pregledač dozvoljava, a na iPhone-u i iPad-u uputstvo.
 * Na računaru koji to ne ume, i kad je aplikacija već otvorena sa ikonice, ne piše ništa.
 */
export function Ikonica({ uputstvo = false }: { uputstvo?: boolean }) {
  const dodaj = useIkonica();
  if (matchMedia('(display-mode: standalone)').matches) return null;
  const uredjaj = prepoznaj(navigator);
  if (dodaj) {
    return (
      <button type="button" className="sporedno" onClick={dodaj}>
        {uredjaj === 'racunar' ? tr('Dodaj ikonicu na računar', 'Add an icon to this computer')
          : uredjaj === 'tablet' ? tr('Dodaj ikonicu na tablet', 'Add an icon to your tablet')
          : tr('Dodaj ikonicu na telefon', 'Add an icon to your phone')}
      </button>
    );
  }
  if (uredjaj === 'iPhone' || uredjaj === 'iPad') {
    return (
      <details>
        <summary>{tr(`Dodaj ikonicu na ${uredjaj}`, `Add an icon to your ${uredjaj}`)}</summary>
        <ol>
          <li>{tr('Otvori ovu stranu u Safariju.', 'Open this page in Safari.')}</li>
          <li>
            {tr('Pritisni ', 'Tap ')}<Natpis tekst="Share" />
            {tr(
              ', kvadrat sa strelicom naviše. Ako ga ne vidiš, prvo otvori meni pored adrese.',
              ', the square with an arrow pointing up. If you do not see it, open the menu next to the address first.',
            )}
          </li>
          <li>
            {tr('Izaberi ', 'Choose ')}<Natpis tekst="Add to Home Screen" />{tr(', pa ', ', then ')}<Natpis tekst="Add" />
            {tr('. Ako ponudi ', '. If it offers ')}<Natpis tekst="Open as Web App" />{tr(', uključi to.', ', turn it on.')}
          </li>
        </ol>
        <p>
          {tr(
            'Uradi to pre prvog snimka i posle otvaraj aplikaciju samo sa ikonice. Safari briše podatke sajta koji se ne koristi 7 dana, a aplikaciji sa ikonicom ih ne briše. Ono što je već upisano u Safariju ne prelazi samo na ikonicu, ali može da se prenese rezervnom kopijom.',
            'Do this before the first clip, and from then on open the app only from its icon. Safari deletes the data of a website that has not been used for 7 days, but not the data of an app with an icon. What you have already entered in Safari does not move to the icon by itself, but you can transfer it with a backup.',
          )}
        </p>
      </details>
    );
  }
  if (uredjaj === 'racunar' || !uputstvo) return null;
  return (
    <p className="tiho">
      {tr(
        'Ikonica na početnom ekranu: otvori meni pregledača (tri tačke), pa izaberi „Dodaj na početni ekran“ ili „Instaliraj aplikaciju“.',
        'Icon on the home screen: open the browser menu (three dots), then choose “Add to Home screen” or “Install app”.',
      )}
    </p>
  );
}
