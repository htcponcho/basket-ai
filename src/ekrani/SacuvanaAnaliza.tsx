import { useState } from 'react';
import { vrednostiIz } from '../analiza.ts';
import { IzborIshoda, IzborSuta, OSnimku, Potvrda, Zaglavlje } from '../delovi.tsx';
import { broj, datum, opisNagiba, sati } from '../izvestaj.ts';
import { Kretnje } from '../Kretnje.tsx';
import { mereZa } from '../obrada/sazetak.ts';
import { type Analiza, dan, type SacuvanSut, vrstaSuta } from '../podaci.ts';
import { Sazetak } from '../Sazetak.tsx';
import { nazad } from '../strana.ts';
import type { Skladiste } from '../usePodaci.ts';
import { POGLEDI } from './Istorija.tsx';

const IZVORI = { libela: 'po libeli', pozadina: 'iz pozadine snimka', rucno: 'ručno podešen' };

/** Analiza iz istorije. Snimak se ne čuva, pa se vide samo brojevi i pokret nacrtan linijama. */
export function SacuvanaAnaliza({ analiza: a, skladiste }: { analiza: Analiza; skladiste: Skladiste }) {
  const [izabran, setIzabran] = useState(0);
  const sut = a.sutevi[izabran]!;
  const vrsta = vrstaSuta(a);
  const promeni = (deo: Partial<Analiza>) => skladiste.sacuvajAnalizu({ ...a, ...deo, izmenjeno: Date.now() });
  const promeniSut = (deo: Partial<SacuvanSut>) =>
    promeni({ sutevi: a.sutevi.map((s, k) => (k === izabran ? { ...s, ...deo } : s)) });
  return (
    <>
      <Zaglavlje
        naslov={`${POGLEDI[a.pogled]}, ${sati(a.snimljeno)}`}
        ispod={`${datum(a.snimljeno)} ${skladiste.podaci!.igraci.find((i) => i.id === a.igrac)?.ime ?? ''}`}
      />
      <IzborSuta sutevi={a.sutevi} izabran={izabran} promeni={setIzabran} />
      {sut.nijeSut ? (
        <p>Ovo je označeno da nije šut, pa se ne računa.</p>
      ) : (
        <>
          <IzborIshoda redni={izabran + 1} ishod={sut.ishod} promeni={(ishod) => promeniSut({ ishod })} />
          {sut.kretnja && <Kretnje key={izabran} sutevi={[{ kretnja: sut.kretnja, ruka: a.ruka, pogled: a.pogled }]} />}
          {sut.vreme === null
            ? <p>Izbačaj na ovom šutu nije nađen, pa nema brojeva.</p>
            : <Sazetak mere={mereZa(a.pogled, vrsta)} udaljenost={a.udaljenost} vrsta={vrsta} vrednosti={vrednostiIz(a)} izabran={izabran} />}
        </>
      )}
      <a className="dugme" href={`#/trening/${dan(a.snimljeno)}`}>Savet za ovaj trening</a>
      <a className="dugme sporedno" href={`#/uporedi/${a.id}/${izabran + 1}`}>Uporedi šut {izabran + 1} sa drugim</a>
      <button type="button" className="sporedno" onClick={() => promeniSut({ nijeSut: !sut.nijeSut })}>
        {sut.nijeSut ? 'Ipak jeste šut' : 'Ovo nije šut'}
      </button>

      <section>
        <h2>O snimku</h2>
        <OSnimku
          igraci={skladiste.podaci!.igraci}
          igrac={a.igrac}
          vrsta={vrsta}
          udaljenost={a.udaljenost}
          napomena={a.napomena}
          promeni={promeni}
        />
        <dl>
          <div><dt>Šuterska ruka</dt><dd>{a.ruka === 'desna' ? 'desna' : 'leva'}</dd></div>
          <div><dt>Slika u sekundi</dt><dd>{broj(a.fps)}</dd></div>
          <div>
            <dt>Nagib telefona</dt>
            <dd>{opisNagiba(a.nagib)}{a.izvorNagiba && `, ${IZVORI[a.izvorNagiba]}`}</dd>
          </div>
        </dl>
        <p className="tiho">Snimak se ne čuva u aplikaciji. Da ga gledaš sa skeletom, izaberi ga ponovo u „Nova analiza“.</p>
      </section>

      <Potvrda
        tekst="Obriši iz istorije"
        pitanje="Brojevi sa ovog snimka se brišu i ne mogu da se vrate, osim iz rezervne kopije. Sam snimak u galeriji ostaje."
        potvrdi="Obriši"
        radi={() => {
          skladiste.obrisiAnalizu(a.id);
          nazad();
        }}
      />
    </>
  );
}
