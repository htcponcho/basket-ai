import { useRef, useState } from 'react';
import { IzborUdaljenosti, IzborVrste, Zaglavlje } from '../delovi.tsx';
import {
  kratakDatum, preostalo, type Red, redoviObrade, redoviOpisa, sati, tekstIzvestaja, ukratko,
} from '../izvestaj.ts';
import { type Dvojezicno, tr } from '../jezik.ts';
import { Libela } from '../Libela.tsx';
import { imeIgraca, oznakaSnimka } from '../podaci.ts';
import { Pregled, type PregledRef } from '../Pregled.tsx';
import type { Obrada, Rad } from '../useObrada.ts';
import type { Skladiste } from '../usePodaci.ts';

const OPIS_RADA: Record<Rad['korak'], Dvojezicno> = {
  citanje: { sr: 'Čitam snimak', en: 'Reading the clip' },
  priprema: { sr: 'Pripremam prepoznavanje tela', en: 'Getting body tracking ready' },
  pregled: { sr: 'Korak 1 od 2: tražim šuteve', en: 'Step 1 of 2: finding the shots' },
  skelet: { sr: 'Korak 2 od 2: merim', en: 'Step 2 of 2: measuring' },
  provera: { sr: 'Još jednom proveravam nejasne slike', en: 'Checking unclear frames once more' },
  saka: { sr: 'Još merim pomoćnu šaku', en: 'Now measuring the guide hand' },
  lopta: { sr: 'Još pratim loptu', en: 'Now tracking the ball' },
};

/** Visina igrača i sočiva u centimetrima: sočivo je na sredini između poda i lopte iznad glave. */
const VISINE = [[130, 80], [140, 90], [150, 95], [160, 105], [170, 110], [180, 115], [190, 120]];

const oko = (koliko: string) => tr(`oko ${koliko}`, `about ${koliko}`);

function KakoSeSnima() {
  return (
    <details>
      <summary>{tr('Kako se snima', 'How to film')}</summary>
      <ol>
        <li>
          {tr(
            'Telefon stoji na stalku, uspravno ili vodoravno. U kadar staje celo telo i lopta iznad glave, bez drugih ljudi:',
            'The phone stands on a tripod, upright or sideways. The whole body and the ball above the head fit in the picture, with no other people:',
          )}
          <table>
            <thead>
              <tr><th>{tr('Telefon', 'Phone')}</th><th>{tr('Spreda', 'From the front')}</th><th>{tr('Sa strane', 'From the side')}</th></tr>
            </thead>
            <tbody>
              <tr><td>{tr('uspravno', 'upright')}</td><td>{oko('3 m')}</td><td>{tr('3,5 do 4 m', '3.5 to 4 m')}</td></tr>
              <tr><td>{tr('vodoravno', 'sideways')}</td><td>{oko('5 m')}</td><td>{tr('6 do 7 m', '6 to 7 m')}</td></tr>
            </tbody>
          </table>
          {tr(
            'Uspravno je bolje kad se šutira sa jednog mesta, jer je igrač na slici veći. Vodoravno je bolje za šut iz kretanja, jer se vidi i odakle igrač dolazi.',
            'Upright is better for shots from one spot, because the player is larger in the picture. Sideways is better for shots on the move, because you can also see where the player comes from.',
          )}
        </li>
        <li>
          {tr('Sočivo je na sredini između poda i lopte iznad glave:', 'The lens is halfway between the floor and the ball above the head:')}
          <table>
            <thead><tr><th>{tr('Igrač', 'Player')}</th><th>{tr('Sočivo od poda', 'Lens above the floor')}</th></tr></thead>
            <tbody>{VISINE.map(([i, s]) => <tr key={i}><td>{i} cm</td><td>{oko(`${s} cm`)}</td></tr>)}</tbody>
          </table>
        </li>
        <li>
          <strong>{tr('Sa strane', 'From the side')}</strong>
          {tr(
            ': tačno sa strane ruke kojom igrač šutira. Vide se koleno, lakat, trup, glava i ugao pod kojim lopta izlazi iz šake. Za ugao lopte iznad ispružene ruke treba da ostane bar 1 m praznog, a za skok šut još pola metra. Reflektor ili sunce ne smeju da budu iza lopte. ',
            ': exactly from the side of the shooting hand. You see the knee, elbow, trunk, head and the angle at which the ball leaves the hand. For the ball angle, leave at least 1 m of empty space above the raised arm, and another half a metre for a jump shot. A floodlight or the sun must not be behind the ball. ',
          )}
          <strong>{tr('Spreda', 'From the front')}</strong>
          {tr(
            ': tačno ispred igrača, ne ukoso. Vide se lakat, podlaktica, pomoćna ruka i kolena.',
            ': directly in front of the player, not at an angle. You see the elbow, the forearm, the guide hand and the knees.',
          )}
        </li>
        <li>
          <strong>{tr('Let lopte do koša', 'Ball flight to the basket')}</strong>
          {tr(
            ': za slobodna bacanja stavi telefon vodoravno, sa strane igrača, na 7,5 do 8 m. Obruč treba da stane uz ivicu kadra, a iznad njega bar još 1,5 m praznog. Ako ne staje, odmakni telefon, a ne okreći ga ka košu. Posle obrade dodirni „Obeleži obruč“.',
            ': for free throws, place the phone sideways, to the side of the player, 7.5 to 8 m away. The rim should fit near the edge of the picture, with at least 1.5 m of empty space above it. If it does not fit, move the phone back instead of turning it toward the basket. After processing, tap “Mark the rim”.',
          )}
        </li>
        <li>
          {tr(
            'Izaberi usporeni snimak (slow motion) u 1080p sa 120 slika u sekundi. Radi i običan snimak sa 60. Zum ostavi na 1x.',
            'Choose slow motion in 1080p at 120 frames per second. A normal clip at 60 also works. Leave the zoom at 1x.',
          )}
        </li>
        <li>
          {tr(
            'Snimi oko pet šuteva sa istog mesta. Neka na jednom snimku budu samo šutevi iste vrste, jer se vrsta bira za ceo snimak. Posle svakog šuta ruka ostaje gore dok lopta ne stigne do koša.',
            'Film about five shots from the same spot. Keep one clip to shots of the same type, because the type is chosen for the whole clip. After every shot the hand stays up until the ball reaches the basket.',
          )}
        </li>
        <li>
          {tr(
            'Šut iz kretanja snimaj sa strane, dok igrač ide pravo ka košu. Tako je stalno jednako daleko od telefona.',
            'Film shots on the move from the side, with the player going straight to the basket. That way the distance from the phone stays the same.',
          )}
        </li>
        <li>
          {tr(
            'Mesto stalka obeleži trakom. Treninzi mogu da se porede samo kad kamera i igrač stoje na istom mestu.',
            'Mark the place of the tripod with tape. Sessions can be compared only when the camera and the player stand in the same place.',
          )}
        </li>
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
  const [kopirano, setKopirano] = useState<boolean | null>(null);
  const pregled = useRef<PregledRef>(null);

  const id = opis && oznakaSnimka(opis.snimljeno, opis.frejmovi.broj);
  const stara = skladiste.podaci!.analize.find((a) => a.id === id);
  const vrsta = obrada.vrsta ?? stara?.vrsta ?? null;
  const igraci = skladiste.podaci!.igraci;
  const { aktivan } = skladiste;

  const podaci: [string, Red[]][] = [];
  if (opis && snimak) podaci.push([tr('Snimak', 'Clip'), redoviOpisa(opis, snimak.size, obicanRadi)]);
  if (rezultat) podaci.push([tr('Obrada', 'Processing'), redoviObrade(rezultat.merenje)]);

  async function kopiraj() {
    const sutevi = pregled.current?.redovi() ?? [];
    const tekst = tekstIzvestaja([
      ...podaci,
      ...(sutevi.length ? [[tr('Šutevi', 'Shots'), sutevi] satisfies [string, Red[]]] : []),
      [tr('Zaštita', 'Privacy'), [
        [tr('Blokada radi', 'Blocking works'), zastita ? tr('da', 'yes') : tr('ne', 'no')],
        [tr('Zaustavljeno', 'Blocked'), blokirano.join(', ') || tr('ništa', 'nothing')],
        ...(greska ? [[tr('Greška', 'Error'), tr(greska)] satisfies Red] : []),
      ]],
      [tr('Uređaj', 'Device'), [[tr('Verzija', 'Version'), VERZIJA], [tr('Pregledač', 'Browser'), navigator.userAgent]]],
    ]);
    try {
      await navigator.clipboard.writeText(tekst);
      setKopirano(true);
    } catch {
      setKopirano(false);
    }
  }

  return (
    <>
      <Zaglavlje
        naslov={tr('Nova analiza', 'New analysis')}
        ispod={
          <span className={`zastita ${zastita === null ? '' : zastita ? 'dobro' : 'lose'}`} role="status">
            {zastita === null && tr('Proveravam zaštitu…', 'Checking that nothing can be sent…')}
            {zastita && tr('Snimak ostaje na ovom uređaju.', 'The clip stays on this device.')}
            {zastita === false && tr(
              'Zaštita ne radi, pa je izbor snimka isključen. Osveži stranu.',
              'Sending is not blocked, so choosing a clip is turned off. Refresh the page.',
            )}
          </span>
        }
      />

      <label className={`dugme ${snimak ? 'sporedno' : ''} ${zastita && !rad ? '' : 'iskljuceno'}`}>
        {snimak ? tr('Izaberi drugi snimak', 'Choose another clip') : tr('Izaberi snimak', 'Choose a clip')}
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

      {greska && <p className="greska" role="alert">{tr(greska)}</p>}

      {opis && !rezultat && (
        <section>
          <p>
            {tr('Snimljeno', 'Filmed on')} {kratakDatum(opis.snimljeno)} {tr('u', 'at')} {sati(opis.snimljeno)}. {ukratko(opis)}.
          </p>
          {stara && !rad && (
            <p>
              {tr('Ovaj snimak je već u istoriji.', 'This clip is already in the history.')}{' '}
              <a href={`#/analiza/${stara.id}`}>{tr('Otvori rezultate', 'Open the results')}</a>
              {tr(
                ', ili ga obradi ponovo ako hoćeš da gledaš video sa skeletom. Upisani pogoci i promašaji ostaju.',
                ', or process it again if you want to watch the video with the skeleton. The makes and misses you entered will stay.',
              )}
            </p>
          )}
          {!stara && igraci.length > 1 && (
            <p>{tr('Šutira', 'Shooter')}: <strong>{imeIgraca(aktivan)}</strong>. <a href="#/igraci">{tr('Promeni', 'Change')}</a></p>
          )}
          <IzborVrste vrednost={vrsta} promeni={obrada.setVrsta} />
          <IzborUdaljenosti
            vrednost={obrada.udaljenost === undefined ? (stara?.udaljenost ?? null) : obrada.udaljenost}
            promeni={obrada.setUdaljenost}
          />
          {!rad && (
            <>
              {nemaSuteva && (
                <p>
                  {tr(
                    'Na ovom snimku nema šuta koji mogu da prepoznam. Ceo snimak može da se obradi i bez toga, ali to traje duže i prikazuje samo skelet i uglove na svakoj slici.',
                    'There is no shot in this clip that I can recognize. The whole clip can still be processed, but that takes longer and shows only the skeleton and the angles in each frame.',
                  )}
                </p>
              )}
              {obicanRadi === false && (
                <p className="greska">
                  {tr(
                    'Ovaj pregledač ne ume da pusti snimak, pa se posle obrade ne bi video. Probaj u Chrome-u.',
                    'This browser cannot play the clip, so you would not see it after processing. Try Chrome.',
                  )}
                </p>
              )}
              {opis.mozeTacno ? (
                <>
                  {!vrsta && (
                    <p>
                      {tr(
                        'Prvo izaberi vrstu šuta. Od nje zavisi šta se meri i sa čim se poredi.',
                        'First choose the shot type. It decides what is measured and what it is compared with.',
                      )}
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => obrada.obradi(stara?.ruka ?? aktivan.ruka, stara?.pogled ?? null)}
                    disabled={!zastita || !vrsta}
                  >
                    {nemaSuteva ? tr('Obradi ceo snimak', 'Process the whole clip') : tr('Obradi snimak', 'Process clip')}
                  </button>
                </>
              ) : (
                <p className="greska">
                  {tr(
                    'Ovaj format ne može da se čita sliku po sliku. Snimi u formatu 1080p.',
                    'This format cannot be read frame by frame. Film in 1080p.',
                  )}
                </p>
              )}
            </>
          )}
        </section>
      )}

      {rad && (
        <section role="status">
          <span>{tr(OPIS_RADA[rad.korak])}…</span>
          <progress value={'deo' in rad ? rad.deo : undefined} max={1} />
          {obradjuje && (
            <>
              <span className="tiho">
                {'ostalo' in rad && rad.ostalo !== null
                  ? preostalo(rad.ostalo)
                  : tr('Računam koliko će trajati', 'Working out how long it will take')}.{' '}
                {tr(
                  'Ostavi aplikaciju otvorenu. Dok čekaš, možeš da gledaš istoriju.',
                  'Keep the app open. While you wait, you can look at the history.',
                )}
              </span>
              <button type="button" className="sporedno" onClick={obrada.prekini}>{tr('Prekini', 'Stop')}</button>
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
        <Pregled
          key={id}
          ref={pregled}
          snimak={snimak}
          opis={opis}
          nalaz={rezultat.nalaz}
          uneto={{ vrsta: obrada.vrsta, udaljenost: obrada.udaljenost ?? null }}
          skladiste={skladiste}
          obruc={obrada.obruc}
          setObruc={obrada.setObruc}
        />
      )}

      {podaci.length > 0 && !rad && (
        <details>
          <summary>{tr('Podaci o snimku i obradi', 'Clip and processing details')}</summary>
          {podaci.map(([naslov, redovi]) => <Tabela key={naslov} redovi={redovi} />)}
          <button type="button" className="sporedno" onClick={kopiraj}>{tr('Kopiraj podatke', 'Copy details')}</button>
          {kopirano !== null && (
            <p role="status">
              {kopirano ? tr('Kopirano.', 'Copied.') : tr('Kopiranje nije uspelo. Napravi sliku ekrana.', 'Copying failed. Take a screenshot.')}
            </p>
          )}
        </details>
      )}
    </>
  );
}
