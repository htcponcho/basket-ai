import { useState } from 'react';
import { merenRanije, vrednostiIz } from '../analiza.ts';
import { Dalje, IzborIshoda, IzborSuta, jesteIliNije, NIJE_SUT, OSnimku, Potvrda, Zaglavlje } from '../delovi.tsx';
import { broj, datum, opisNagiba, sati } from '../izvestaj.ts';
import { type Dvojezicno, tr } from '../jezik.ts';
import { Kretnje } from '../Kretnje.tsx';
import { mereZa } from '../obrada/sazetak.ts';
import { type Analiza, imeIgraca, type IzvorNagiba, POGLEDI, type SacuvanSut, VRSTE, vrstaSuta } from '../podaci.ts';
import { Sazetak } from '../Sazetak.tsx';
import { nazad } from '../strana.ts';
import type { Skladiste } from '../usePodaci.ts';

const IZVORI: Record<IzvorNagiba, Dvojezicno> = {
  libela: { sr: 'po libeli', en: 'measured with the level' },
  pozadina: { sr: 'iz pozadine snimka', en: 'from the background of the clip' },
  rucno: { sr: 'ručno podešen', en: 'set by hand' },
};

/** Analiza iz istorije. Snimak se ne čuva, pa se vide samo brojevi i pokret nacrtan linijama. */
export function SacuvanaAnaliza({ analiza: a, skladiste }: { analiza: Analiza; skladiste: Skladiste }) {
  const [izabran, setIzabran] = useState(0);
  const sut = a.sutevi[izabran]!;
  const vrsta = vrstaSuta(a);
  const igrac = skladiste.podaci!.igraci.find((i) => i.id === a.igrac);
  const promeni = (deo: Partial<Analiza>) => skladiste.sacuvajAnalizu({ ...a, ...deo, izmenjeno: Date.now() });
  const promeniSut = (deo: Partial<SacuvanSut>) =>
    promeni({ sutevi: a.sutevi.map((s, k) => (k === izabran ? { ...s, ...deo } : s)) });
  return (
    <>
      <Zaglavlje
        naslov={tr(VRSTE[vrsta])}
        ispod={
          <>
            {tr(POGLEDI[a.pogled])}, {datum(a.snimljeno)} {tr('u', 'at')} {sati(a.snimljeno)}{igrac && `. ${imeIgraca(igrac)}`}
          </>
        }
      />
      <IzborSuta sutevi={a.sutevi} izabran={izabran} promeni={setIzabran} />
      {sut.nijeSut ? (
        <p>{NIJE_SUT()}</p>
      ) : (
        <>
          <IzborIshoda redni={izabran + 1} ishod={sut.ishod} promeni={(ishod) => promeniSut({ ishod })} />
          {sut.kretnja && <Kretnje key={izabran} sutevi={[{ kretnja: sut.kretnja, ruka: a.ruka, pogled: a.pogled }]} />}
          {sut.vreme === null
            ? <p>{tr('Izbačaj na ovom šutu nije nađen, pa nema brojeva.', 'The release of this shot was not found, so there are no numbers.')}</p>
            : <Sazetak mere={mereZa(a.pogled, vrsta)} udaljenost={a.udaljenost} vrsta={vrsta} vrednosti={vrednostiIz(a)} izabran={izabran} />}
        </>
      )}
      <Dalje id={a.id} snimljeno={a.snimljeno} redni={izabran + 1} />
      <button type="button" className="sporedno" onClick={() => promeniSut({ nijeSut: !sut.nijeSut })}>
        {jesteIliNije(sut.nijeSut)}
      </button>

      <section>
        <h2>{tr('O snimku', 'About the clip')}</h2>
        <OSnimku
          igraci={skladiste.podaci!.igraci}
          igrac={a.igrac}
          vrsta={vrsta}
          udaljenost={a.udaljenost}
          napomena={a.napomena}
          promeni={promeni}
        />
        <dl>
          <div><dt>{tr('Šuterska ruka', 'Shooting hand')}</dt><dd>{a.ruka === 'desna' ? tr('desna', 'right') : tr('leva', 'left')}</dd></div>
          <div><dt>{tr('Slika u sekundi', 'Frames per second')}</dt><dd>{broj(a.fps)}</dd></div>
          <div>
            <dt>{tr('Nagib telefona', 'Phone tilt')}</dt>
            <dd>{opisNagiba(a.nagib)}{a.izvorNagiba && `, ${tr(IZVORI[a.izvorNagiba])}`}</dd>
          </div>
        </dl>
        {merenRanije(a) && (
          <p>
            {tr(
              'Ovo je mereno na stariji način, kad su savijena kolena spreda izgledala razmaknutija nego što jesu. Obradi snimak ponovo da bi mogao da se poredi sa novim. Upisani pogoci i napomena ostaju.',
              'This was measured the older way, when bent knees looked wider apart from the front than they are. Process the clip again so that it can be compared with new ones. The makes and the note you entered will stay.',
            )}
          </p>
        )}
        <p className="tiho">
          {tr(
            'Snimak se ne čuva u aplikaciji. Da ga gledaš sa skeletom, izaberi ga ponovo u „Nova analiza“.',
            'The clip is not kept in the app. To watch it with the skeleton, choose it again in “New analysis”.',
          )}
        </p>
      </section>

      <Potvrda
        tekst={tr('Obriši iz istorije', 'Delete from history')}
        pitanje={tr(
          'Brojevi sa ovog snimka se brišu i ne mogu da se vrate, osim iz rezervne kopije. Sam snimak u galeriji ostaje.',
          'The numbers from this clip will be deleted and can be restored only from a backup. The clip itself stays in your gallery.',
        )}
        potvrdi={tr('Obriši', 'Delete')}
        radi={() => {
          skladiste.obrisiAnalizu(a.id);
          nazad();
        }}
      />
    </>
  );
}
