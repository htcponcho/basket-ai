import { useRef, useState } from 'react';
import { IzborUdaljenosti, Zaglavlje } from '../delovi.tsx';
import {
  kratakDatum, preostalo, type Red, redoviObrade, redoviOpisa, sati, tekstIzvestaja, ukratko,
} from '../izvestaj.ts';
import { Libela } from '../Libela.tsx';
import { oznakaSnimka } from '../podaci.ts';
import { Pregled, type PregledRef } from '../Pregled.tsx';
import type { Obrada, Rad } from '../useObrada.ts';
import type { Skladiste } from '../usePodaci.ts';

const OPIS_RADA: Record<Rad['korak'], string> = {
  citanje: 'Čitam snimak',
  priprema: 'Pripremam prepoznavanje tela',
  pregled: 'Korak 1 od 2: tražim šuteve',
  skelet: 'Korak 2 od 2: merim',
  provera: 'Još jednom proveravam nejasne slike',
  saka: 'Još merim pomoćnu šaku',
  lopta: 'Još pratim loptu',
};

/** Visina igrača i sočiva u centimetrima: sočivo je na sredini između poda i lopte iznad glave. */
const VISINE = [[130, 80], [140, 90], [150, 95], [160, 105], [170, 110], [180, 115], [190, 120]];

function KakoSeSnima() {
  return (
    <details>
      <summary>Kako se snima</summary>
      <ol>
        <li>
          Telefon stoji na stalku, uspravno ili vodoravno. U kadar staje celo telo i lopta iznad glave, bez drugih ljudi:
          <table>
            <thead><tr><th>Telefon</th><th>Spreda</th><th>Sa strane</th></tr></thead>
            <tbody>
              <tr><td>uspravno</td><td>oko 3 m</td><td>3,5 do 4 m</td></tr>
              <tr><td>vodoravno</td><td>oko 5 m</td><td>6 do 7 m</td></tr>
            </tbody>
          </table>
          Uspravno je bolje kad se šutira sa jednog mesta, jer je igrač na slici veći. Vodoravno je bolje za šut iz kretanja,
          jer se vidi i odakle igrač dolazi.
        </li>
        <li>
          Sočivo je na sredini između poda i lopte iznad glave:
          <table>
            <thead><tr><th>Igrač</th><th>Sočivo od poda</th></tr></thead>
            <tbody>{VISINE.map(([i, s]) => <tr key={i}><td>{i} cm</td><td>oko {s} cm</td></tr>)}</tbody>
          </table>
        </li>
        <li>
          <strong>Sa strane</strong>: tačno sa strane ruke kojom igrač šutira. Vide se koleno, lakat, trup, glava i ugao pod
          kojim lopta izlazi iz šake. Za ugao lopte iznad ispružene ruke treba da ostane bar 1 m praznog, a za skok šut još
          pola metra. Reflektor ili sunce ne smeju da budu iza lopte. <strong>Spreda</strong>: tačno ispred igrača, ne ukoso. Vide se podlaktica,
          pomoćna ruka i kolena.
        </li>
        <li>Izaberi usporeni snimak (slow motion) u 1080p sa 120 slika u sekundi. Radi i običan snimak sa 60.</li>
        <li>
          Snimi oko pet šuteva sa istog mesta, i to iste vrste: ili iz mesta, ili skok šut, ili iz kretanja. Posle svakog šuta
          ruka ostaje gore dok lopta ne stigne do koša.
        </li>
        <li>
          Šut iz kretanja snimaj sa strane, dok igrač ide pravo ka košu. Tako je stalno jednako daleko od telefona.
        </li>
        <li>Mesto stalka obeleži trakom. Treninzi mogu da se porede samo kad kamera i igrač stoje na istom mestu.</li>
      </ol>
    </details>
  );
}

function Tabela({ redovi }: { redovi: Red[] }) {
  return (
    <dl>
      {redovi.map(([naziv, vrednost]) => (
        <div key={naziv}>
          <dt>{naziv}</dt>
          <dd>{vrednost}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Nova({ obrada, skladiste }: { obrada: Obrada; skladiste: Skladiste }) {
  const { snimak, opis, obicanRadi, rad, obradjuje, rezultat, nemaSuteva, greska, zastita, blokirano } = obrada;
  const [kopirano, setKopirano] = useState<string | null>(null);
  const pregled = useRef<PregledRef>(null);

  const id = opis && oznakaSnimka(opis.snimljeno, opis.frejmovi.broj);
  const stara = skladiste.podaci!.analize.find((a) => a.id === id);
  const igraci = skladiste.podaci!.igraci;
  const { aktivan } = skladiste;

  const podaci: [string, Red[]][] = [];
  if (opis && snimak) podaci.push(['Snimak', redoviOpisa(opis, snimak.size, obicanRadi)]);
  if (rezultat) podaci.push(['Obrada', redoviObrade(rezultat.merenje)]);

  async function kopiraj() {
    const sutevi = pregled.current?.redovi() ?? [];
    const tekst = tekstIzvestaja([
      ...podaci,
      ...(sutevi.length ? [['Šutevi', sutevi] satisfies [string, Red[]]] : []),
      ['Zaštita', [
        ['Blokada radi', zastita ? 'da' : 'ne'],
        ['Zaustavljeno', blokirano.join(', ') || 'ništa'],
        ...(greska ? [['Greška', greska] satisfies Red] : []),
      ]],
      ['Uređaj', [['Verzija', VERZIJA], ['Pregledač', navigator.userAgent]]],
    ]);
    try {
      await navigator.clipboard.writeText(tekst);
      setKopirano('Kopirano.');
    } catch {
      setKopirano('Kopiranje nije uspelo. Napravi sliku ekrana.');
    }
  }

  return (
    <>
      <Zaglavlje
        naslov="Nova analiza"
        ispod={
          <span className={`zastita ${zastita === null ? '' : zastita ? 'dobro' : 'lose'}`} role="status">
            {zastita === null && 'Proveravam zaštitu…'}
            {zastita && 'Snimak ostaje na ovom uređaju.'}
            {zastita === false && 'Zaštita ne radi, pa je izbor snimka isključen. Osveži stranu.'}
          </span>
        }
      />

      <label className={`dugme ${snimak ? 'sporedno' : ''} ${zastita && !rad ? '' : 'iskljuceno'}`}>
        {snimak ? 'Izaberi drugi snimak' : 'Izaberi snimak'}
        <input
          type="file"
          accept="video/*"
          disabled={!zastita || rad !== null}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) obrada.izaberi(f);
            setKopirano(null);
            e.target.value = '';
          }}
        />
      </label>

      {greska && <p className="greska" role="alert">{greska}</p>}

      {opis && !rezultat && (
        <section>
          <p>
            Snimljeno {kratakDatum(opis.snimljeno)} u {sati(opis.snimljeno)}. {ukratko(opis)}.
          </p>
          {stara && !rad && (
            <p>
              Ovaj snimak je već u istoriji. <a href={`#/analiza/${stara.id}`}>Otvori rezultate</a>, ili ga obradi ponovo ako
              hoćeš da gledaš video sa skeletom. Upisani pogoci i promašaji ostaju.
            </p>
          )}
          {!stara && igraci.length > 1 && <p>Šutira: <strong>{aktivan.ime}</strong>. <a href="#/igraci">Promeni</a></p>}
          <IzborUdaljenosti
            vrednost={obrada.udaljenost === undefined ? (stara?.udaljenost ?? null) : obrada.udaljenost}
            promeni={obrada.setUdaljenost}
          />
          {!rad && (
            <>
              {nemaSuteva && (
                <p>
                  Na ovom snimku nema šuta koji mogu da prepoznam. Ceo snimak može da se obradi i bez toga, ali to traje duže i
                  prikazuje samo skelet i uglove na svakoj slici.
                </p>
              )}
              {obicanRadi === false && (
                <p className="greska">Ovaj pregledač ne ume da pusti snimak, pa se posle obrade ne bi video. Probaj u Chrome-u.</p>
              )}
              {opis.mozeTacno ? (
                <button type="button" onClick={() => obrada.obradi(stara?.ruka ?? aktivan.ruka, stara?.pogled ?? null)} disabled={!zastita}>
                  {nemaSuteva ? 'Obradi ceo snimak' : 'Obradi snimak'}
                </button>
              ) : (
                <p className="greska">Ovaj format ne može da se čita sliku po sliku. Snimi u formatu 1080p.</p>
              )}
            </>
          )}
        </section>
      )}

      {rad && (
        <section role="status">
          <span>{OPIS_RADA[rad.korak]}…</span>
          <progress value={'deo' in rad ? rad.deo : undefined} max={1} />
          {obradjuje && (
            <>
              <span className="tiho">
                {'ostalo' in rad && rad.ostalo !== null ? preostalo(rad.ostalo) : 'Računam koliko će trajati'}. Ostavi
                aplikaciju otvorenu. Dok čekaš, možeš da gledaš istoriju.
              </span>
              <button type="button" className="sporedno" onClick={obrada.prekini}>Prekini</button>
            </>
          )}
        </section>
      )}

      {!rezultat && !rad && (
        <>
          <Libela />
          <KakoSeSnima />
        </>
      )}

      {rezultat && snimak && opis && (
        <Pregled key={id} ref={pregled} snimak={snimak} opis={opis} nalaz={rezultat.nalaz} skladiste={skladiste} />
      )}

      {podaci.length > 0 && !rad && (
        <details>
          <summary>Podaci o snimku i obradi</summary>
          {podaci.map(([naslov, redovi]) => <Tabela key={naslov} redovi={redovi} />)}
          <button type="button" className="sporedno" onClick={kopiraj}>Kopiraj podatke</button>
          {kopirano && <p role="status">{kopirano}</p>}
        </details>
      )}
    </>
  );
}
