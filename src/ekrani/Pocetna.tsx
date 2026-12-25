import { type ComponentProps } from 'react';
import { type BezMreze, useIkonica } from '../bezMreze.ts';
import { broj, datum, SUT, uzBroj } from '../izvestaj.ts';
import { Ikona } from '../Ikona.tsx';
import { dan, poDanima, pravi, ucinak, uzrast } from '../podaci.ts';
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

export function Pocetna({ skladiste: { podaci, aktivan }, obrada: { rad, rezultat }, bezMreze: { zameni } }: {
  skladiste: Skladiste;
  obrada: Obrada;
  bezMreze: BezMreze;
}) {
  const dodajIkonicu = useIkonica();
  const analize = podaci!.analize.filter((a) => a.igrac === aktivan.id);
  const poslednji = poDanima(analize)[0];
  const sutevi = poslednji?.analize.flatMap(pravi) ?? [];
  const { pogodaka, upisano } = ucinak(sutevi);
  const savet = poslednji && savetZa(grupisi(poslednji.analize), uzrast(aktivan, poslednji.dan)).savet;
  return (
    <>
      <header className="naslovna">
        <img src="./ikonica.svg" alt="" width="36" height="36" />
        <h1>Basket AI</h1>
        <a className="okruglo" href="#/podesavanja" aria-label="Podešavanja"><Ikona ime="podesavanja" /></a>
      </header>

      <a className="kartica igrac" href="#/igraci">
        <span className="slika"><Ikona ime="igrac" /></span>
        <span>
          <small>Aktivni igrač</small>
          <strong>{aktivan.ime}</strong>
        </span>
        <span className="znacka">Aktivan</span>
      </a>

      {zameni && !rad && !rezultat && (
        <div className="kartica">
          <strong>Nova verzija aplikacije je spremna</strong>
          <button type="button" onClick={zameni}>Osveži</button>
        </div>
      )}
      {rad && (
        <a className="kartica red" href="#/nova">
          <span>
            <strong>Obrada je u toku</strong>
            <progress value={'deo' in rad ? rad.deo : undefined} max={1} />
          </span>
          <Ikona ime="dalje" />
        </a>
      )}
      {!rad && rezultat && (
        <a className="kartica red" href="#/nova">
          <span><strong>Snimak je obrađen</strong><span className="tiho">Pogledaj ga sa skeletom</span></span>
          <Ikona ime="dalje" />
        </a>
      )}

      <nav className="ulazi" aria-label="Delovi aplikacije">
        <Polje na="#/nova" ikona="snimak" naslov="Nova analiza" opis="Učitaj video šutiranja" glavno />
        <Polje na="#/istorija" ikona="istorija" naslov="Istorija" opis="Prethodni treninzi" />
        <Polje na="#/napredak" ikona="napredak" naslov="Napredak" opis="Poređenje treninga" />
        <Polje na="#/kopija" ikona="kopija" naslov="Rezervna kopija" opis="Izvoz i uvoz podataka" />
      </nav>

      {poslednji && (
        <a className="kartica red" href={`#/trening/${poslednji.dan}`}>
          <span>
            <small>{poslednji.dan === dan(Date.now()) ? 'Današnji trening' : 'Poslednji trening'}</small>
            <strong>{datum(poslednji.dan)}</strong>
            <span className="tiho">
              {uzBroj(sutevi.length, SUT)}
              {upisano > 0 && `, pogođeno ${pogodaka} od ${upisano} (${broj((100 * pogodaka) / upisano)}%)`}
            </span>
            {savet && <span className="ukratko">Savet: {savet.naslov}</span>}
          </span>
          <Ikona ime="dalje" />
        </a>
      )}
      {dodajIkonicu && <button type="button" className="sporedno" onClick={dodajIkonicu}>Dodaj ikonicu na telefon</button>}
    </>
  );
}
