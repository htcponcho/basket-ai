import { Zaglavlje } from '../delovi.tsx';
import { Libela } from '../Libela.tsx';

export function Podesavanja({ zastita }: { zastita: boolean | null }) {
  return (
    <>
      <Zaglavlje naslov="Podešavanja" />
      <a className="dugme sporedno" href="#/igraci">Igrači: ime, uzrast i ruka</a>
      <a className="dugme sporedno" href="#/kopija">Rezervna kopija i brisanje podataka</a>
      <Libela />
      <section>
        <h2>Zaštita</h2>
        <p className={zastita ? 'dobro' : zastita === false ? 'greska' : ''}>
          {zastita ? 'Blokada slanja radi.' : zastita === false ? 'Blokada slanja ne radi, pa je obrada isključena.' : 'Proveravam…'}
        </p>
        <p>
          Snimci i podaci ostaju na ovom telefonu. Aplikacija nema server ni nalog, a pregledač joj ne dozvoljava da pošalje
          bilo šta na drugu adresu. To se proverava pri svakom otvaranju.
        </p>
      </section>
      <section>
        <h2>O aplikaciji</h2>
        <p>
          Ovo nije zamena za trenera ni za lekara. Šta se meri, odakle su orijentiri i koliko merenje greši piše u{' '}
          <a href="https://github.com/htcponcho/basket-ai/blob/main/docs/struka.md" target="_blank" rel="noreferrer">stručnoj osnovi</a>.
        </p>
        <p className="tiho">Verzija {VERZIJA}</p>
      </section>
    </>
  );
}
