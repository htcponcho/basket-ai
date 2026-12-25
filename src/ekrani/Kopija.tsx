import { useEffect, useState } from 'react';
import { Potvrda, Zaglavlje } from '../delovi.tsx';
import { kratakDatum, type Reci, sati, SNIMAK, uzBroj } from '../izvestaj.ts';
import { porukaGreske, tr } from '../jezik.ts';
import { izvezi, poslednjaKopija, vanKopije } from '../kopija.ts';
import { imeIgraca, type Kopija as Procitana, otvoriKopiju, type Podaci, spoji } from '../podaci.ts';
import type { Skladiste } from '../usePodaci.ts';

const IGRACA: Reci = { sr: ['igrač', 'igrača', 'igrača'], en: ['player', 'players'] };

/** Na primer: 24. 12. 2026. u 9:05. */
const kada = (vreme: number) => tr(`${kratakDatum(vreme)} u ${sati(vreme)}`, `${kratakDatum(vreme)} at ${sati(vreme)}`);

export function Kopija({ skladiste }: { skladiste: Skladiste }) {
  const podaci = skladiste.podaci!;
  const [poslednja, setPoslednja] = useState(poslednjaKopija);
  const [procitana, setProcitana] = useState<Procitana | null>(null);
  /** Tekst se pravi pri crtanju, da poruka koja je na ekranu promeni jezik zajedno sa ostalim. */
  const [poruka, setPoruka] = useState<{ tekst: () => string; lose?: boolean } | null>(null);
  /** Da li je pregledač obećao da podatke neće sam obrisati. Null dok se ne zna. */
  const [trajno, setTrajno] = useState<boolean | null>(null);
  const posle = vanKopije(podaci.analize, poslednja);
  const imaSnimaka = podaci.analize.length > 0;

  useEffect(() => {
    if (imaSnimaka) navigator.storage?.persist?.().then(setTrajno, () => undefined);
  }, [imaSnimaka]);

  async function otvori(f: File | undefined) {
    setPoruka(null);
    setProcitana(null);
    if (!f) return;
    try {
      setProcitana(await otvoriKopiju(f));
    } catch (e) {
      setPoruka({ tekst: () => tr(porukaGreske(e)), lose: true });
    }
  }

  function vrati(kopija: Podaci) {
    const s = spoji(podaci, kopija);
    skladiste.upisi(s.upisi);
    setProcitana(null);
    setPoruka({
      tekst: () => [
        `${tr('Dodato', 'Added')}: ${uzBroj(s.novih, SNIMAK)}.`,
        s.zamenjenih > 0 && `${tr('Zamenjeno novijim iz kopije', 'Replaced with newer ones from the backup')}: ${uzBroj(s.zamenjenih, SNIMAK)}.`,
        s.istih > 0 && `${tr('Ovde već isti ili noviji', 'Already the same or newer here')}: ${uzBroj(s.istih, SNIMAK)}.`,
      ].filter(Boolean).join(' '),
    });
  }

  const izmenjeno = uzBroj(posle, SNIMAK);
  const zamenjuje = procitana ? spoji(podaci, procitana).zamenjenih : 0;
  const sve = [uzBroj(podaci.igraci.length, IGRACA), uzBroj(podaci.analize.length, SNIMAK)] as const;
  return (
    <>
      <Zaglavlje naslov={tr('Rezervna kopija', 'Backup')} />
      <section>
        <h2>{tr('Izvoz', 'Export')}</h2>
        <p>
          {tr(
            'Podaci postoje samo na ovom uređaju. Kopija je jedan fajl sa svim igračima i brojevima, bez snimaka i slika. Prebaci je i na neki drugi uređaj, da ostane ako se ovaj izgubi ili pokvari.',
            'Your data exists only on this device. A backup is a single file with all players and numbers, without clips or pictures. Copy it to another device too, so that you still have it if this one is lost or breaks.',
          )}
        </p>
        <p className="tiho">
          {poslednja === null ? tr('Još nije napravljena nijedna kopija.', 'No backup has been made yet.') : (
            <>
              {tr('Poslednja kopija', 'Last backup')}: {kada(poslednja)}.{' '}
              {posle
                ? tr(`Posle nje je novo ili izmenjeno: ${izmenjeno}.`, `New or changed since then: ${izmenjeno}.`)
                : tr('Posle nje nema promena.', 'Nothing has changed since then.')}
            </>
          )}
        </p>
        {trajno === false && (
          <p>
            {tr(
              'Kad uređaju ponestane mesta, pregledač sme sam da obriše ove podatke. Obično ih čuva ako aplikaciju dodaš kao ikonicu i otvaraš je sa nje.',
              'When the device runs low on space, the browser may delete this data on its own. It usually keeps it if you add the app as an icon and open it from there.',
            )}
          </p>
        )}
        <button
          type="button"
          onClick={() => {
            try {
              setPoruka({ tekst: izvezi(podaci) });
              setPoslednja(poslednjaKopija());
            } catch (e) {
              setPoruka({ tekst: () => tr(porukaGreske(e)), lose: true });
            }
          }}
        >
          {tr('Napravi kopiju', 'Make a backup')}
        </button>
      </section>

      <section>
        <h2>{tr('Uvoz', 'Import')}</h2>
        <p>
          {tr(
            'Uvoz ništa ne briše. Dodaje ono čega nema, a od dva ista zapisa ostaje noviji.',
            'Import does not delete anything. It adds what is missing, and of two copies of the same record the newer one stays.',
          )}
        </p>
        <label className="dugme sporedno">
          {tr('Izaberi kopiju', 'Choose a backup')}
          <input
            type="file"
            accept=".json,application/json"
            onChange={(e) => {
              otvori(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </label>
        {procitana && (
          <>
            <p>
              {tr('Kopija od', 'Backup from')} {kada(procitana.napravljena)}:{' '}
              {uzBroj(procitana.igraci.length, IGRACA)} ({procitana.igraci.map(imeIgraca).join(', ')}) {tr('i', 'and')}{' '}
              {uzBroj(procitana.analize.length, SNIMAK)}.
            </p>
            {procitana.ostecenih > 0 && (
              <p>{tr('Oštećeno je i ne može da se vrati', 'Damaged and cannot be restored')}: {uzBroj(procitana.ostecenih, SNIMAK)}.</p>
            )}
            {zamenjuje > 0 && (
              <p>
                {tr(
                  `Zameniće ono što je ovde, jer je u kopiji novije: ${uzBroj(zamenjuje, SNIMAK)}.`,
                  `It will replace what is here, because the backup has newer versions: ${uzBroj(zamenjuje, SNIMAK)}.`,
                )}
              </p>
            )}
            <button type="button" onClick={() => vrati(procitana)}>{tr('Vrati podatke', 'Restore data')}</button>
          </>
        )}
      </section>

      {poruka && <p className={poruka.lose ? 'greska' : 'dobro'} role="status">{poruka.tekst()}</p>}

      <Potvrda
        tekst={tr('Obriši sve podatke', 'Delete all data')}
        pitanje={tr(
          `Briše se sve: ${sve[0]} i ${sve[1]}. Ovo može da se vrati samo iz rezervne kopije.`,
          `Everything will be deleted: ${sve[0]} and ${sve[1]}. This can be restored only from a backup.`,
        )}
        potvrdi={tr('Obriši sve', 'Delete everything')}
        radi={() => {
          skladiste.obrisiSve();
          setProcitana(null);
          setPoruka({ tekst: () => tr('Svi podaci su obrisani.', 'All data has been deleted.') });
        }}
      />
    </>
  );
}
