import type { BezMreze } from '../bezMreze.ts';
import { Zaglavlje } from '../delovi.tsx';
import { Ikonica } from '../Ikonica.tsx';
import { tr } from '../jezik.ts';
import { Libela } from '../Libela.tsx';

export function Podesavanja({ zastita, bezMreze: { stanje, preuzmi } }: { zastita: boolean | null; bezMreze: BezMreze }) {
  return (
    <>
      <Zaglavlje naslov={tr('Podešavanja', 'Settings')} />
      <a className="dugme sporedno" href="#/igraci">{tr('Igrači: ime, uzrast i ruka', 'Players: name, age and hand')}</a>
      <a className="dugme sporedno" href="#/kopija">{tr('Rezervna kopija i brisanje podataka', 'Backup and deleting data')}</a>
      <Libela />
      <section>
        <h2>{tr('Rad bez interneta', 'Working offline')}</h2>
        {stanje === 'spremno' ? (
          <p className="dobro">{tr('Spremno: aplikacija radi i bez interneta.', 'Ready: the app also works without internet.')}</p>
        ) : stanje === 'preuzima' ? (
          <p>
            {tr(
              'Preuzima se oko 54 MB. Ostavi aplikaciju otvorenu dok se ne završi.',
              'Downloading about 54 MB. Keep the app open until it is done.',
            )}
          </p>
        ) : stanje === 'nije' ? (
          <>
            <p>
              {tr(
                'Još nije preuzeto. Dok se ne preuzme, za obradu treba internet.',
                'Not downloaded yet. Until it is, processing needs internet.',
              )}
            </p>
            <button type="button" className="sporedno" onClick={preuzmi}>{tr('Preuzmi, oko 54 MB', 'Download, about 54 MB')}</button>
          </>
        ) : <p>{tr('Ovaj pregledač to ne podržava.', 'This browser does not support it.')}</p>}
        <Ikonica uputstvo />
      </section>
      <section>
        <h2>{tr('Zaštita', 'Privacy')}</h2>
        <p className={zastita ? 'dobro' : zastita === false ? 'greska' : ''}>
          {zastita ? tr('Blokada slanja radi.', 'Sending is blocked.')
            : zastita === false ? tr('Blokada slanja ne radi, pa je obrada isključena.', 'Sending is not blocked, so processing is turned off.')
            : tr('Proveravam…', 'Checking…')}
        </p>
        <p>
          {tr(
            'Snimci i podaci ostaju na ovom uređaju. Aplikacija nema server ni nalog, a pregledač joj ne dozvoljava da pošalje bilo šta na drugu adresu. To se proverava pri svakom otvaranju.',
            'Clips and data stay on this device. The app has no server and no account, and the browser does not let it send anything to another address. This is checked every time you open the app.',
          )}
        </p>
      </section>
      <section>
        <h2>{tr('O aplikaciji', 'About the app')}</h2>
        <p>
          {tr(
            'Ovo nije zamena za trenera ni za lekara. Šta se meri, odakle su orijentiri i koliko merenje greši piše u ',
            'This does not replace a coach or a doctor. What is measured, where the references come from and how far off the measurements can be is explained in the ',
          )}
          <a href="https://github.com/htcponcho/basket-ai/blob/main/docs/struka.md" target="_blank" rel="noreferrer">
            {tr('stručnoj osnovi', 'background document, in Serbian')}
          </a>.
        </p>
        <p className="tiho">{tr('Verzija', 'Version')} {VERZIJA}</p>
      </section>
    </>
  );
}
