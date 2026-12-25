import { useState } from 'react';
import { Polje, Potvrda, Zaglavlje } from '../delovi.tsx';
import { type Reci, SNIMAK, uzBroj } from '../izvestaj.ts';
import { tr } from '../jezik.ts';
import type { Strana } from '../obrada/tacke.ts';
import { type Igrac, imeIgraca, uzrast } from '../podaci.ts';
import type { Skladiste } from '../usePodaci.ts';

const GODINA: Reci = { sr: ['godina', 'godine', 'godina'], en: ['year old', 'years old'] };

function Izmena({ igrac, sacuvaj, odustani }: { igrac: Igrac; sacuvaj: (i: Igrac) => void; odustani: () => void }) {
  const [ime, setIme] = useState(() => imeIgraca(igrac));
  const [rodjen, setRodjen] = useState(igrac.rodjen === null ? '' : String(igrac.rodjen));
  const [ruka, setRuka] = useState<Strana | ''>(igrac.ruka ?? '');
  const ovaGodina = new Date().getFullYear();
  const godina = Number(rodjen);
  const dobraGodina = rodjen === '' || (Number.isInteger(godina) && godina >= ovaGodina - 100 && godina <= ovaGodina - 3);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!ime.trim() || !dobraGodina) return;
        sacuvaj({ ...igrac, ime: ime.trim(), rodjen: rodjen === '' ? null : godina, ruka: ruka || null, izmenjeno: Date.now() });
      }}
    >
      <Polje naziv={tr('Ime ili nadimak', 'Name or nickname')}>
        <input value={ime} maxLength={40} required autoComplete="off" onChange={(e) => setIme(e.target.value)} />
      </Polje>
      <Polje naziv={tr('Godina rođenja', 'Year of birth')}>
        <input value={rodjen} inputMode="numeric" maxLength={4} placeholder={tr('nije upisano', 'not entered')} onChange={(e) => setRodjen(e.target.value.trim())} />
      </Polje>
      {!dobraGodina && (
        <p className="greska" role="alert">{tr('Upiši godinu sa četiri cifre, ili ostavi prazno.', 'Enter a four-digit year, or leave it empty.')}</p>
      )}
      <p className="tiho">
        {tr('Od uzrasta zavise saveti. Podaci ostaju samo na ovom uređaju.', 'The tips depend on age. The data stays only on this device.')}
      </p>
      <Polje naziv={tr('Šutira', 'Shoots with')}>
        <select value={ruka} onChange={(e) => setRuka(e.target.value as Strana | '')}>
          <option value="">{tr('Prepoznaj iz snimka', 'Recognize from the clip')}</option>
          <option value="desna">{tr('Desnom rukom', 'Right hand')}</option>
          <option value="leva">{tr('Levom rukom', 'Left hand')}</option>
        </select>
      </Polje>
      <button type="submit">{tr('Sačuvaj', 'Save')}</button>
      <button type="button" className="sporedno" onClick={odustani}>{tr('Odustani', 'Cancel')}</button>
    </form>
  );
}

export function Igraci({ skladiste }: { skladiste: Skladiste }) {
  const { podaci, aktivan } = skladiste;
  /** Igrač koji se menja. Novi još nije na spisku. */
  const [menja, setMenja] = useState<Igrac | null>(null);
  const { igraci, analize } = podaci!;
  const snimaka = (i: Igrac) => analize.filter((a) => a.igrac === i.id).length;
  const sacuvaj = (i: Igrac) => {
    skladiste.upisi({ igraci: [i] });
    if (!igraci.some((x) => x.id === i.id)) skladiste.izaberiIgraca(i.id);
    setMenja(null);
  };
  const forma = menja && <Izmena key={menja.id} igrac={menja} sacuvaj={sacuvaj} odustani={() => setMenja(null)} />;
  return (
    <>
      <Zaglavlje naslov={tr('Igrači', 'Players')} ispod={tr('Novi snimci se upisuju aktivnom igraču.', 'New clips go to the active player.')} />
      {igraci.map((i) => {
        const godina = uzrast(i, Date.now());
        const n = snimaka(i);
        const snimci = uzBroj(n, SNIMAK);
        return (
          <section key={i.id}>
            <label className="osoba">
              <input type="radio" name="igrac" checked={i.id === aktivan.id} onChange={() => skladiste.izaberiIgraca(i.id)} />
              <span>
                <strong>{imeIgraca(i)}</strong>
                <span className="tiho">
                  {[
                    godina !== null && uzBroj(godina, GODINA),
                    i.ruka && (i.ruka === 'desna' ? tr('šutira desnom', 'shoots right-handed') : tr('šutira levom', 'shoots left-handed')),
                    snimci,
                  ].filter(Boolean).join(', ')}
                </span>
              </span>
              {i.id === aktivan.id && <span className="znacka">{tr('Aktivan', 'Active')}</span>}
            </label>
            {menja?.id === i.id ? forma : (
              <button type="button" className="sporedno" onClick={() => setMenja(i)}>{tr('Izmeni', 'Edit')}</button>
            )}
            {menja?.id === i.id && igraci.length > 1 && (
              <Potvrda
                tekst={tr('Obriši igrača', 'Delete player')}
                pitanje={tr(
                  `Briše se ${imeIgraca(i)}${n ? ` i ${snimci} iz istorije` : ''}. Ovo može da se vrati samo iz rezervne kopije.`,
                  `${imeIgraca(i)}${n ? ` and ${snimci} in the history` : ''} will be deleted. This can be restored only from a backup.`,
                )}
                potvrdi={tr('Obriši', 'Delete')}
                radi={() => {
                  skladiste.obrisiIgraca(i.id);
                  setMenja(null);
                }}
              />
            )}
          </section>
        );
      })}
      {menja && !igraci.some((i) => i.id === menja.id) ? (
        <section><h2>{tr('Novi igrač', 'New player')}</h2>{forma}</section>
      ) : (
        <button
          type="button"
          onClick={() => setMenja({ id: crypto.randomUUID(), ime: '', rodjen: null, ruka: null, izmenjeno: 0 })}
        >
          {tr('Dodaj igrača', 'Add player')}
        </button>
      )}
    </>
  );
}
