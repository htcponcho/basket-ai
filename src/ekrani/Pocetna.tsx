import { type ComponentProps } from 'react';
import type { BezMreze } from '../bezMreze.ts';
import { PrekidacJezika } from '../delovi.tsx';
import { broj, datum, SUT, uzBroj } from '../izvestaj.ts';
import { Ikona } from '../Ikona.tsx';
import { Ikonica } from '../Ikonica.tsx';
import { tr } from '../jezik.ts';
import { stanjeKopije } from '../kopija.ts';
import { dan, imeIgraca, odVrste, poDanima, pravi, type SacuvanSut, ucinak, uzrast, VRSTE, vrsteNa } from '../podaci.ts';
import { savetZa } from '../saveti.ts';
import { grupisi } from '../trening.ts';
import type { Obrada } from '../useObrada.ts';
import type { Skladiste } from '../usePodaci.ts';

function Polje({ na, ikona, naslov, opis, glavno }: {
  na: string;
  ikona: ComponentProps<typeof Ikona>['ime'];
  naslov: string;
  opis: string;
  glavno?: boolean;
}) {
  return (
    <a className={`kartica ulaz ${glavno ? 'glavno' : ''}`} href={na}>
      <Ikona ime={ikona} />
      <strong>{naslov}</strong>
      <span>{opis}</span>
    </a>
  );
}

/** Na primer: 10 šuteva, pogođeno 4 od 8 (50%). */
function opis(sutevi: SacuvanSut[]): string {
  const { pogodaka, upisano } = ucinak(sutevi);
  const procenat = broj((100 * pogodaka) / upisano);
  return uzBroj(sutevi.length, SUT)
    + (upisano > 0 ? tr(`, pogođeno ${pogodaka} od ${upisano} (${procenat}%)`, `, ${pogodaka} of ${upisano} made (${procenat}%)`) : '');
}

export function Pocetna({ skladiste: { podaci, aktivan }, obrada: { rad, rezultat }, bezMreze: { zameni } }: {
  skladiste: Skladiste;
  obrada: Obrada;
  bezMreze: BezMreze;
}) {
  const analize = podaci!.analize.filter((a) => a.igrac === aktivan.id);
  const poslednji = poDanima(analize)[0];
  const savet = poslednji && savetZa(grupisi(poslednji.analize), uzrast(aktivan, poslednji.dan)).savet;
  return (
    <>
      <header className="naslovna">
        <img src="./ikonica.svg" alt="" width="36" height="36" />
        <h1>Basket AI</h1>
        <a className="okruglo" href="#/podesavanja" aria-label={tr('Podešavanja', 'Settings')}><Ikona ime="podesavanja" /></a>
        <PrekidacJezika />
      </header>

      <a className="kartica igrac" href="#/igraci">
        <span className="slika"><Ikona ime="igrac" /></span>
        <span>
          <small>{tr('Aktivni igrač', 'Active player')}</small>
          <strong>{imeIgraca(aktivan)}</strong>
        </span>
        <span className="znacka">{tr('Aktivan', 'Active')}</span>
      </a>

      {zameni && !rad && !rezultat && (
        <div className="kartica">
          <strong>{tr('Nova verzija aplikacije je spremna', 'A new version of the app is ready')}</strong>
          <button type="button" onClick={zameni}>{tr('Osveži', 'Update')}</button>
        </div>
      )}
      {rad && (
        <a className="kartica red" href="#/nova">
          <span>
            <strong>{tr('Obrada je u toku', 'A clip is being processed')}</strong>
            <progress value={'deo' in rad ? rad.deo : undefined} max={1} />
          </span>
          <Ikona ime="dalje" />
        </a>
      )}
      {!rad && rezultat && (
        <a className="kartica red" href="#/nova">
          <span>
            <strong>{tr('Snimak je obrađen', 'The clip is processed')}</strong>
            <span className="tiho">{tr('Pogledaj ga sa skeletom', 'Watch it with the skeleton')}</span>
          </span>
          <Ikona ime="dalje" />
        </a>
      )}

      <nav className="ulazi" aria-label={tr('Delovi aplikacije', 'Parts of the app')}>
        <Polje na="#/nova" ikona="snimak" naslov={tr('Nova analiza', 'New analysis')} opis={tr('Učitaj video šutiranja', 'Load a video of your shots')} glavno />
        <Polje na="#/istorija" ikona="istorija" naslov={tr('Istorija', 'History')} opis={tr('Prethodni treninzi', 'Past sessions')} />
        <Polje na="#/napredak" ikona="napredak" naslov={tr('Napredak', 'Progress')} opis={tr('Poređenje treninga', 'Compare sessions')} />
        <Polje na="#/kopija" ikona="kopija" naslov={tr('Rezervna kopija', 'Backup')} opis={stanjeKopije(podaci!.analize)} />
      </nav>

      {poslednji && (
        <a className="kartica red" href={`#/trening/${poslednji.dan}`}>
          <span>
            <small>{poslednji.dan === dan(Date.now()) ? tr('Današnji trening', 'Today’s session') : tr('Poslednji trening', 'Last session')}</small>
            <strong>{datum(poslednji.dan)}</strong>
            {vrsteNa(poslednji.analize).map((v) => (
              <span key={v} className="tiho">{tr(VRSTE[v])}: {opis(odVrste(poslednji.analize, v).flatMap(pravi))}</span>
            ))}
            {savet && <span className="ukratko">{tr('Savet', 'Tip')}: {tr(savet.naslov)}</span>}
          </span>
          <Ikona ime="dalje" />
        </a>
      )}
      <Ikonica />
    </>
  );
}
