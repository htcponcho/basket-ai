import { useState } from 'react';
import { Potvrda, Zaglavlje } from '../delovi.tsx';
import { kratakDatum, megabajta, sati, SNIMAK, uzBroj } from '../izvestaj.ts';
import { napraviKopiju, type Podaci, procitajKopiju, spoji } from '../podaci.ts';
import type { Skladiste } from '../usePodaci.ts';

const KLJUC = 'poslednja-kopija';
const IGRACA = ['igrač', 'igrača', 'igrača'] as const;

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
  const [poruka, setPoruka] = useState<{ tekst: string; lose?: boolean } | null>(null);
  const posle = podaci.analize.filter((a) => a.izmenjeno > (poslednja ?? 0)).length;

  function izvezi() {
    const sada = Date.now();
    const sadrzaj = napraviKopiju(podaci, sada);
    const ime = `rezervna-kopija-basket-ai-${new Date(sada).toLocaleDateString('sv')}.json`;
    preuzmi(sadrzaj, ime);
    localStorage.setItem(KLJUC, String(sada));
    setPoslednja(sada);
    setPoruka({ tekst: `Kopija je u preuzimanjima telefona: ${ime} (${megabajta(sadrzaj.length)}).` });
  }

  async function otvori(f: File | undefined) {
    setPoruka(null);
    setProcitana(null);
    if (!f) return;
    try {
      setProcitana(procitajKopiju(await f.text()));
    } catch (e) {
      setPoruka({ tekst: e instanceof Error ? e.message : String(e), lose: true });
    }
  }

  function vrati(kopija: Podaci) {
    const s = spoji(podaci, kopija);
    skladiste.upisi(s.upisi);
    setProcitana(null);
    const delovi = [
      `Dodato: ${uzBroj(s.novih, SNIMAK)}.`,
      s.zamenjenih > 0 && `Zamenjeno novijim iz kopije: ${uzBroj(s.zamenjenih, SNIMAK)}.`,
      s.istih > 0 && `Na telefonu već isti ili noviji: ${uzBroj(s.istih, SNIMAK)}.`,
    ];
    setPoruka({ tekst: delovi.filter(Boolean).join(' ') });
  }

  return (
    <>
      <Zaglavlje naslov="Rezervna kopija" />
      <section>
        <h2>Izvoz</h2>
        <p>
          Podaci postoje samo na ovom telefonu. Kopija je jedan fajl sa svim igračima i brojevima, bez snimaka i slika. Prebaci
          je i na računar, da ostane ako se telefon izgubi ili pokvari.
        </p>
        <p className="tiho">
          {poslednja === null
            ? 'Još nije napravljena nijedna kopija.'
            : `Poslednja kopija: ${kratakDatum(poslednja)} u ${sati(poslednja)}. Posle nje ${posle ? `je novo ili izmenjeno: ${uzBroj(posle, SNIMAK)}` : 'nema promena'}.`}
        </p>
        <button type="button" onClick={izvezi}>Napravi kopiju</button>
      </section>

      <section>
        <h2>Uvoz</h2>
        <p>Uvoz ništa ne briše. Dodaje ono čega nema, a od dva ista zapisa ostaje noviji.</p>
        <label className="dugme sporedno">
          Izaberi kopiju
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
              Kopija od {kratakDatum(procitana.napravljena)} u {sati(procitana.napravljena)}:{' '}
              {uzBroj(procitana.igraci.length, IGRACA)} ({procitana.igraci.map((i) => i.ime).join(', ')}) i{' '}
              {uzBroj(procitana.analize.length, SNIMAK)}.
            </p>
            <button type="button" onClick={() => vrati(procitana)}>Vrati podatke</button>
          </>
        )}
      </section>

      {poruka && <p className={poruka.lose ? 'greska' : 'dobro'} role="status">{poruka.tekst}</p>}

      <Potvrda
        tekst="Obriši sve podatke"
        pitanje={`Briše se sve: ${uzBroj(podaci.igraci.length, IGRACA)} i ${uzBroj(podaci.analize.length, SNIMAK)}. Ovo može da se vrati samo iz rezervne kopije.`}
        potvrdi="Obriši sve"
        radi={() => {
          skladiste.obrisiSve();
          setProcitana(null);
          setPoruka({ tekst: 'Svi podaci su obrisani.' });
        }}
      />
    </>
  );
}
