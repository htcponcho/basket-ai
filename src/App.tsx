import { useEffect } from 'react';
import { izracunaj, libelaZa, pocetniIzbori, zaIstoriju } from './analiza.ts';
import { useBezMreze } from './bezMreze.ts';
import { Igraci } from './ekrani/Igraci.tsx';
import { Istorija } from './ekrani/Istorija.tsx';
import { Kopija } from './ekrani/Kopija.tsx';
import { Napredak } from './ekrani/Napredak.tsx';
import { Nova } from './ekrani/Nova.tsx';
import { Pocetna } from './ekrani/Pocetna.tsx';
import { Podesavanja } from './ekrani/Podesavanja.tsx';
import { SacuvanaAnaliza } from './ekrani/SacuvanaAnaliza.tsx';
import { Trening } from './ekrani/Trening.tsx';
import { Uporedi } from './ekrani/Uporedi.tsx';
import { HvatacGresaka } from './HvatacGresaka.tsx';
import { tr } from './jezik.ts';
import { jesteVrsta, oznakaSnimka } from './podaci.ts';
import { useStrana } from './strana.ts';
import { useJezik } from './useJezik.ts';
import { useObrada } from './useObrada.ts';
import { usePodaci } from './usePodaci.ts';

export function App() {
  const jezik = useJezik();
  const skladiste = usePodaci();
  const { podaci, aktivan, greska } = skladiste;
  const strana = useStrana();
  const [ekran, id, redni] = strana;
  const bezMreze = useBezMreze();

  const obrada = useObrada((nalaz, opis) => {
    if (!nalaz.sutevi.length) return;
    // Odmah se čuva, da se posao od nekoliko minuta ne izgubi ako korisnik zatvori aplikaciju.
    const stara = podaci?.analize.find((a) => a.id === oznakaSnimka(opis.snimljeno, opis.frejmovi.broj));
    const udaljenost = obrada.udaljenost === undefined ? (stara?.udaljenost ?? null) : obrada.udaljenost;
    const r = izracunaj(nalaz, libelaZa(opis, stara), pocetniIzbori(nalaz, aktivan, { vrsta: obrada.vrsta, udaljenost }, stara));
    skladiste.sacuvajAnalizu(zaIstoriju(nalaz, opis, r, Date.now()));
  });

  // Od ovoga zavisi izgovor čitača ekrana.
  useEffect(() => {
    document.documentElement.lang = tr('sr-Latn', 'en');
  }, [jezik]);

  // U zagradama, jer noviji pregledač ovde vraća obećanje, a React bi ga shvatio kao čišćenje.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [ekran, id]);

  const analiza = ekran === 'analiza' && podaci?.analize.find((a) => a.id === id);
  // Izabrana vrsta šuta je na kraju adrese, na primer #/istorija/skok.
  const vrsta = ekran === 'trening' ? redni : id;
  const izabrana = jesteVrsta(vrsta) ? vrsta : null;
  return (
    <main>
      {greska && <p className="greska" role="alert">{tr(greska)}</p>}
      {podaci && (
        <HvatacGresaka adresa={strana.join('/')}>
          {analiza ? <SacuvanaAnaliza key={analiza.id} analiza={analiza} skladiste={skladiste} />
            : ekran === 'nova' ? <Nova obrada={obrada} skladiste={skladiste} />
            : ekran === 'istorija' || ekran === 'analiza' ? <Istorija vrsta={izabrana} skladiste={skladiste} />
            : ekran === 'napredak' ? <Napredak vrsta={izabrana} skladiste={skladiste} />
            : ekran === 'trening' ? <Trening pocetak={Number(id)} vrsta={izabrana} skladiste={skladiste} />
            : ekran === 'uporedi' ? <Uporedi key={id} id={id!} redni={redni} skladiste={skladiste} />
            : ekran === 'kopija' ? <Kopija skladiste={skladiste} />
            : ekran === 'igraci' ? <Igraci skladiste={skladiste} />
            : ekran === 'podesavanja' ? <Podesavanja zastita={obrada.zastita} bezMreze={bezMreze} />
            : <Pocetna skladiste={skladiste} obrada={obrada} bezMreze={bezMreze} />}
        </HvatacGresaka>
      )}
    </main>
  );
}
