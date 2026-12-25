import { type BezMreze, useIkonica } from '../bezMreze.ts';
import { Zaglavlje } from '../delovi.tsx';
import { Libela } from '../Libela.tsx';

export function Podesavanja({ zastita, bezMreze: { stanje, preuzmi } }: { zastita: boolean | null; bezMreze: BezMreze }) {
  const dodajIkonicu = useIkonica();
  const saIkonice = matchMedia('(display-mode: standalone)').matches;
  return (
    <>
      <Zaglavlje naslov="Podešavanja" />
      <a className="dugme sporedno" href="#/igraci">Igrači: ime, uzrast i ruka</a>
      <a className="dugme sporedno" href="#/kopija">Rezervna kopija i brisanje podataka</a>
      <Libela />
      <section>
        <h2>Rad bez interneta</h2>
        {stanje === 'spremno' ? <p className="dobro">Spremno: aplikacija radi i bez interneta.</p>
          : stanje === 'preuzima' ? <p>Preuzima se oko 54 MB. Ostavi aplikaciju otvorenu dok se ne završi.</p>
          : stanje === 'nije' ? (
            <>
              <p>Još nije preuzeto. Dok se ne preuzme, za obradu treba internet.</p>
              <button type="button" className="sporedno" onClick={preuzmi}>Preuzmi, oko 54 MB</button>
            </>
          )
          : <p>Ovaj pregledač to ne podržava.</p>}
        {dodajIkonicu ? <button type="button" className="sporedno" onClick={dodajIkonicu}>Dodaj ikonicu na telefon</button>
          : !saIkonice && (
            <p className="tiho">
              Ikonica na telefonu: otvori meni pregledača (tri tačke), pa izaberi „Dodaj na početni ekran“ ili „Instaliraj aplikaciju“.
            </p>
          )}
      </section>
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
