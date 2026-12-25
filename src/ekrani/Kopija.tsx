import { useState } from 'react';
import { Potvrda, Zaglavlje } from '../delovi.tsx';
import { kratakDatum, megabajta, type Reci, sati, SNIMAK, uzBroj } from '../izvestaj.ts';
import { porukaGreske, tr } from '../jezik.ts';
import { imeIgraca, napraviKopiju, type Podaci, procitajKopiju, spoji } from '../podaci.ts';
import type { Skladiste } from '../usePodaci.ts';

const KLJUC = 'poslednja-kopija';
const IGRACA: Reci = { sr: ['igrač', 'igrača', 'igrača'], en: ['player', 'players'] };

/** Na primer: 24. 12. 2026. u 9:05. */
const kada = (vreme: number) => tr(`${kratakDatum(vreme)} u ${sati(vreme)}`, `${kratakDatum(vreme)} at ${sati(vreme)}`);

function preuzmi(sadrzaj: string, ime: string) {
  const adresa = URL.createObjectURL(new Blob([sadrzaj], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = adresa;
  a.download = ime;
  a.click();
  setTimeout(() => URL.revokeObjectURL(adresa), 60_000);
}

export function Kopija({ skladiste }: { skladiste: Skladiste }) {
  const podaci = skladiste.podaci!;
  const [poslednja, setPoslednja] = useState(() => Number(localStorage.getItem(KLJUC)) || null);
  const [procitana, setProcitana] = useState<(Podaci & { napravljena: number }) | null>(null);
  /** Tekst se pravi pri crtanju, da poruka koja je na ekranu promeni jezik zajedno sa ostalim. */
  const [poruka, setPoruka] = useState<{ tekst: () => string; lose?: boolean } | null>(null);
  const posle = podaci.analize.filter((a) => a.izmenjeno > (poslednja ?? 0)).length;

  function izvezi() {
    const sada = Date.now();
    const sadrzaj = napraviKopiju(podaci, sada);
    const ime = `${tr('rezervna-kopija-basket-ai', 'basket-ai-backup')}-${new Date(sada).toLocaleDateString('sv')}.json`;
    preuzmi(sadrzaj, ime);
    localStorage.setItem(KLJUC, String(sada));
    setPoslednja(sada);
    setPoruka({
      tekst: () => `${tr('Kopija je među preuzetim fajlovima', 'The backup is in your downloads')}: ${ime} (${megabajta(sadrzaj.length)}).`,
    });
  }

  async function otvori(f: File | undefined) {
    setPoruka(null);
    setProcitana(null);
    if (!f) return;
    try {
      setProcitana(procitajKopiju(await f.text()));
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
        <button type="button" onClick={izvezi}>{tr('Napravi kopiju', 'Make a backup')}</button>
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
